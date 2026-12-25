import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ImportTimetablesDto,
  QueryTimetablesDto,
} from './dto/timetable.dto.js';

function toUtcDate(dateStr: string): Date {
  return new Date(`${dateStr.slice(0, 10)}T00:00:00.000Z`);
}

@Injectable()
export class TimetablesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryTimetablesDto = {}) {
    const where: Prisma.TimetableDailySummaryWhereInput = {};
    if (query.from || query.to) {
      where.date = {
        ...(query.from && { gte: toUtcDate(query.from) }),
        ...(query.to && { lte: toUtcDate(query.to) }),
      };
    }

    return this.prisma.timetableDailySummary.findMany({
      where,
      orderBy: { date: 'asc' },
    });
  }

  async importDays(dto: ImportTimetablesDto) {
    if (dto.days.length === 0) {
      return { importedCount: 0 };
    }

    await this.prisma.$transaction(
      dto.days.map((d) => {
        const date = toUtcDate(d.date);
        const payload = {
          nbCours: d.nbCours,
          effectifPronote: d.effectifPronote,
          isHoliday: d.isHoliday ?? false,
          isUniversityVacation: d.isUniversityVacation ?? false,
          isWeekend: d.isWeekend ?? false,
          isRamadan: d.isRamadan ?? false,
          isM2Internship: d.isM2Internship ?? false,
          isM1Internship: d.isM1Internship ?? false,
          isL2Internship: d.isL2Internship ?? false,
        };
        return this.prisma.timetableDailySummary.upsert({
          where: { date },
          create: { date, ...payload },
          update: payload,
        });
      }),
    );

    return { importedCount: dto.days.length };
  }
}
