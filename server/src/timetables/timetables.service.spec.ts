import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TimetablesService } from './timetables.service.js';

describe('TimetablesService', () => {
  let prismaMock: {
    timetableDailySummary: {
      findMany: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let service: TimetablesService;

  beforeEach(() => {
    prismaMock = {
      timetableDailySummary: {
        findMany: vi.fn().mockResolvedValue([]),
        upsert: vi.fn().mockResolvedValue({}),
      },
      $transaction: vi.fn(async (ops) => Promise.all(ops)),
    };
    service = new TimetablesService(prismaMock as unknown as PrismaService);
  });

  it('imports daily PRONOTE summaries transactionally', async () => {
    const res = await service.importDays({
      days: [
        {
          date: '2026-12-01',
          nbCours: 56,
          effectifPronote: 2014,
          isHoliday: false,
          isUniversityVacation: false,
          isWeekend: false,
          isRamadan: false,
          isM2Internship: false,
          isM1Internship: false,
          isL2Internship: false,
        },
      ],
    });

    expect(res).toEqual({ importedCount: 1 });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.timetableDailySummary.upsert).toHaveBeenCalledTimes(1);
  });

  it('handles empty days array cleanly', async () => {
    const res = await service.importDays({ days: [] });
    expect(res).toEqual({ importedCount: 0 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });
});
