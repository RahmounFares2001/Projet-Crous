import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ImportPredictionRunDto,
  QueryPredictionsDto,
} from './dto/prediction.dto.js';

function toUtcDate(dateStr: string): Date {
  return new Date(`${dateStr.slice(0, 10)}T00:00:00.000Z`);
}

@Injectable()
export class PredictionsService {
  constructor(private readonly prisma: PrismaService) {}

  async listRuns() {
    return this.prisma.predictionRun.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { predictions: true } },
      },
    });
  }

  private async resolveRun(runId?: number) {
    if (runId !== undefined) {
      const run = await this.prisma.predictionRun.findUnique({
        where: { id: runId },
      });
      if (!run) {
        throw new NotFoundException(`Campagne de prédiction introuvable : ${runId}`);
      }
      return run;
    }

    return this.prisma.predictionRun.findFirst({
      orderBy: { createdAt: 'desc' },
    });
  }

  async findPredictions(query: QueryPredictionsDto = {}) {
    const run = await this.resolveRun(query.runId);
    if (!run) {
      return { run: null, predictions: [] };
    }

    const where: Prisma.DailyPredictionWhereInput = { runId: run.id };
    if (query.from || query.to) {
      where.targetDate = {
        ...(query.from && { gte: toUtcDate(query.from) }),
        ...(query.to && { lte: toUtcDate(query.to) }),
      };
    }
    if (query.onlyOpen === 'true') {
      where.isOpen = true;
    }

    const predictions = await this.prisma.dailyPrediction.findMany({
      where,
      orderBy: { targetDate: 'asc' },
    });

    return { run, predictions };
  }

  async getKpi(query: QueryPredictionsDto = {}) {
    const { run, predictions } = await this.findPredictions(query);
    const openDays = predictions.filter((p) => p.isOpen);

    const totalMeals = predictions.reduce((sum, p) => sum + p.predictedMeals, 0);
    const totalCourses = predictions.reduce((sum, p) => sum + p.nbCours, 0);
    const averageMeals =
      openDays.length > 0 ? Math.round(totalMeals / openDays.length) : 0;
    const averageEffectif =
      openDays.length > 0
        ? Math.round(
            openDays.reduce((sum, p) => sum + p.estimatedEffectif, 0) /
              openDays.length,
          )
        : 0;
    const minMeals =
      openDays.length > 0
        ? Math.min(...openDays.map((p) => p.predictedMeals))
        : 0;

    const peakDay =
      openDays.length > 0
        ? openDays.reduce((best, cur) =>
            cur.predictedMeals > best.predictedMeals ? cur : best,
          )
        : null;

    const specialDaysCount = predictions.filter(
      (p) =>
        p.isHoliday ||
        p.isUniversityVacation ||
        p.isWeekend ||
        p.isRamadan ||
        p.isM2Internship ||
        p.isM1Internship ||
        p.isL2Internship,
    ).length;

    return {
      run,
      nextService: openDays[0] ?? null,
      totalMeals,
      averageMeals,
      minMeals,
      peakDay,
      averageEffectif,
      totalCourses,
      openDaysCount: openDays.length,
      totalDaysCount: predictions.length,
      specialDaysCount,
    };
  }

  async compareWithActuals(query: QueryPredictionsDto = {}) {
    const { run, predictions } = await this.findPredictions(query);
    if (!run || predictions.length === 0) {
      return { run, count: 0, mae: null, items: [] };
    }

    const salesWhere: Prisma.DailySaleWhereInput = {};
    if (query.from || query.to) {
      salesWhere.date = {
        ...(query.from && { gte: toUtcDate(query.from) }),
        ...(query.to && { lte: toUtcDate(query.to) }),
      };
    }

    const sales = await this.prisma.dailySale.findMany({
      where: salesWhere,
      orderBy: { date: 'asc' },
    });

    const salesByDate = new Map<string, number>();
    for (const s of sales) {
      salesByDate.set(s.date.toISOString().slice(0, 10), s.mealsServed);
    }

    const items = predictions
      .map((p) => {
        const iso = p.targetDate.toISOString().slice(0, 10);
        const actualMeals = salesByDate.get(iso);
        if (actualMeals === undefined) return null;
        const error = p.predictedMeals - actualMeals;
        return {
          date: iso,
          dayOfWeek: p.dayOfWeek,
          predictedMeals: p.predictedMeals,
          actualMeals,
          error,
          absError: Math.abs(error),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const mae =
      items.length > 0
        ? Number(
            (
              items.reduce((sum, item) => sum + item.absError, 0) / items.length
            ).toFixed(2),
          )
        : null;

    return { run, count: items.length, mae, items };
  }

  async importRun(dto: ImportPredictionRunDto) {
    return this.prisma.$transaction(async (tx) => {
      const run = await tx.predictionRun.create({
        data: {
          modelName: dto.modelName?.trim() || 'LightGBM',
          modelVersion: dto.modelVersion?.trim() ?? null,
          trainMinDate: toUtcDate(dto.trainMinDate),
          trainMaxDate: toUtcDate(dto.trainMaxDate),
          trainRows: dto.trainRows,
          valMae: dto.valMae ?? null,
          valRmse: dto.valRmse ?? null,
          horizonDays: dto.horizonDays ?? dto.predictions.length,
          notes: dto.notes?.trim() ?? null,
        },
      });

      if (dto.predictions.length > 0) {
        await tx.dailyPrediction.createMany({
          data: dto.predictions.map((p) => ({
            runId: run.id,
            targetDate: toUtcDate(p.targetDate),
            dayOfWeek: p.dayOfWeek.trim(),
            nbCours: p.nbCours,
            effectifPronote: p.effectifPronote,
            estimatedEffectif: p.estimatedEffectif,
            predictedMeals: p.predictedMeals,
            marginError: p.marginError ?? 62,
            isOpen: p.isOpen ?? p.nbCours > 0,
            isHoliday: p.isHoliday ?? false,
            isUniversityVacation: p.isUniversityVacation ?? false,
            isWeekend: p.isWeekend ?? false,
            isRamadan: p.isRamadan ?? false,
            isM2Internship: p.isM2Internship ?? false,
            isM1Internship: p.isM1Internship ?? false,
            isL2Internship: p.isL2Internship ?? false,
          })),
        });
      }

      return {
        ...run,
        importedCount: dto.predictions.length,
      };
    });
  }
}
