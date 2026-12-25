import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { QuerySalesDto, UpsertSaleDto } from './dto/sale.dto.js';

const FRENCH_DAYS = [
  'Dimanche',
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
];

function toUtcDate(dateStr: string): Date {
  return new Date(`${dateStr.slice(0, 10)}T00:00:00.000Z`);
}

function frenchDayName(date: Date): string {
  return FRENCH_DAYS[date.getUTCDay()];
}

@Injectable()
export class SalesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QuerySalesDto = {}) {
    const where: Prisma.DailySaleWhereInput = {};
    if (query.from || query.to) {
      where.date = {
        ...(query.from && { gte: toUtcDate(query.from) }),
        ...(query.to && { lte: toUtcDate(query.to) }),
      };
    }

    return this.prisma.dailySale.findMany({
      where,
      orderBy: { date: 'asc' },
    });
  }

  async upsert(dto: UpsertSaleDto) {
    const targetDate = toUtcDate(dto.date);
    const dayOfWeek = dto.dayOfWeek?.trim() || frenchDayName(targetDate);

    return this.prisma.dailySale.upsert({
      where: { date: targetDate },
      create: {
        date: targetDate,
        dayOfWeek,
        studentEffectif: dto.studentEffectif ?? null,
        mealsServed: dto.mealsServed,
        losses: dto.losses ?? null,
        stockout: dto.stockout ?? false,
        notes: dto.notes?.trim() ?? null,
      },
      update: {
        dayOfWeek,
        ...(dto.studentEffectif !== undefined && {
          studentEffectif: dto.studentEffectif,
        }),
        mealsServed: dto.mealsServed,
        ...(dto.losses !== undefined && { losses: dto.losses }),
        ...(dto.stockout !== undefined && { stockout: dto.stockout }),
        ...(dto.notes !== undefined && { notes: dto.notes.trim() }),
      },
    });
  }

  async exportForTraining() {
    const sales = await this.prisma.dailySale.findMany({
      orderBy: { date: 'asc' },
    });

    return sales.map((s) => ({
      date: s.date.toISOString().slice(0, 10),
      jour_semaine: s.dayOfWeek ?? frenchDayName(s.date),
      effectif_etudiants: s.studentEffectif,
      ventes_repas_1euro: s.mealsServed,
    }));
  }
}
