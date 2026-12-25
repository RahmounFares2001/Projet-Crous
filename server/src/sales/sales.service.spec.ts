import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { SalesService } from './sales.service.js';

describe('SalesService', () => {
  const sampleSale = {
    id: 1,
    date: new Date('2026-12-01T00:00:00.000Z'),
    dayOfWeek: 'Mardi',
    studentEffectif: 792,
    mealsServed: 795,
    losses: 12,
    stockout: false,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  let prismaMock: {
    dailySale: {
      findMany: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
    };
  };
  let service: SalesService;

  beforeEach(() => {
    prismaMock = {
      dailySale: {
        findMany: vi.fn().mockResolvedValue([sampleSale]),
        upsert: vi.fn().mockResolvedValue(sampleSale),
      },
    };
    service = new SalesService(prismaMock as unknown as PrismaService);
  });

  it('upserts a daily sale and computes French day name when omitted', async () => {
    await service.upsert({
      date: '2026-12-01',
      studentEffectif: 792,
      mealsServed: 795,
    });

    expect(prismaMock.dailySale.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          dayOfWeek: 'Mardi',
          mealsServed: 795,
        }),
      }),
    );
  });

  it('exports sales formatted for ai-service LightGBM training', async () => {
    const rows = await service.exportForTraining();
    expect(rows).toEqual([
      {
        date: '2026-12-01',
        jour_semaine: 'Mardi',
        effectif_etudiants: 792,
        ventes_repas_1euro: 795,
      },
    ]);
  });
});
