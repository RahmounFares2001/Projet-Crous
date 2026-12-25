import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { PredictionsService } from './predictions.service.js';

describe('PredictionsService', () => {
  const sampleRun = {
    id: 1,
    modelName: 'LightGBM',
    modelVersion: 'v1',
    trainMinDate: new Date('2026-09-02T00:00:00.000Z'),
    trainMaxDate: new Date('2026-11-30T00:00:00.000Z'),
    trainRows: 58,
    valMae: 73.89,
    valRmse: 82.3,
    horizonDays: 2,
    notes: null,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
  };

  const samplePredictions = [
    {
      id: 1,
      runId: 1,
      targetDate: new Date('2026-12-01T00:00:00.000Z'),
      dayOfWeek: 'Mardi',
      nbCours: 56,
      effectifPronote: 2014,
      estimatedEffectif: 792,
      predictedMeals: 800,
      marginError: 62,
      isOpen: true,
      isHoliday: false,
      isUniversityVacation: false,
      isWeekend: false,
      isRamadan: false,
      isM2Internship: false,
      isM1Internship: false,
      isL2Internship: false,
      createdAt: new Date(),
    },
    {
      id: 2,
      runId: 1,
      targetDate: new Date('2026-12-02T00:00:00.000Z'),
      dayOfWeek: 'Mercredi',
      nbCours: 33,
      effectifPronote: 808,
      estimatedEffectif: 407,
      predictedMeals: 402,
      marginError: 62,
      isOpen: true,
      isHoliday: false,
      isUniversityVacation: false,
      isWeekend: false,
      isRamadan: false,
      isM2Internship: false,
      isM1Internship: false,
      isL2Internship: false,
      createdAt: new Date(),
    },
  ];

  let prismaMock: {
    predictionRun: {
      findFirst: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
    };
    dailyPrediction: {
      findMany: ReturnType<typeof vi.fn>;
      createMany: ReturnType<typeof vi.fn>;
    };
    dailySale: {
      findMany: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let service: PredictionsService;

  beforeEach(() => {
    prismaMock = {
      predictionRun: {
        findFirst: vi.fn().mockResolvedValue(sampleRun),
        findUnique: vi.fn().mockResolvedValue(sampleRun),
        findMany: vi.fn().mockResolvedValue([sampleRun]),
        create: vi.fn().mockResolvedValue(sampleRun),
      },
      dailyPrediction: {
        findMany: vi.fn().mockResolvedValue(samplePredictions),
        createMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
      dailySale: {
        findMany: vi.fn().mockResolvedValue([
          {
            date: new Date('2026-12-01T00:00:00.000Z'),
            mealsServed: 780,
          },
        ]),
      },
      $transaction: vi.fn(async (fn) => fn(prismaMock)),
    };
    service = new PredictionsService(prismaMock as unknown as PrismaService);
  });

  it('computes dashboard KPIs from predictions', async () => {
    const kpi = await service.getKpi({});
    expect(kpi.totalMeals).toBe(1202);
    expect(kpi.averageMeals).toBe(601);
    expect(kpi.peakDay?.predictedMeals).toBe(800);
    expect(kpi.nextService?.predictedMeals).toBe(800);
    expect(kpi.openDaysCount).toBe(2);
  });

  it('throws NotFoundException for unknown runId', async () => {
    prismaMock.predictionRun.findUnique.mockResolvedValueOnce(null);
    await expect(service.findPredictions({ runId: 999 })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('compares past predictions against actual sales and computes MAE', async () => {
    const result = await service.compareWithActuals({});
    expect(result.count).toBe(1);
    expect(result.mae).toBe(20);
    expect(result.items[0]).toEqual(
      expect.objectContaining({
        date: '2026-12-01',
        predictedMeals: 800,
        actualMeals: 780,
        error: 20,
      }),
    );
  });

  it('imports a prediction run transactionally', async () => {
    const res = await service.importRun({
      trainMinDate: '2026-09-02',
      trainMaxDate: '2026-11-30',
      trainRows: 58,
      valMae: 73.89,
      predictions: [
        {
          targetDate: '2026-12-01',
          dayOfWeek: 'Mardi',
          nbCours: 56,
          effectifPronote: 2014,
          estimatedEffectif: 792,
          predictedMeals: 800,
        },
      ],
    });
    expect(res.importedCount).toBe(1);
    expect(prismaMock.dailyPrediction.createMany).toHaveBeenCalledTimes(1);
  });
});
