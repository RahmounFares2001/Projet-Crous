import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FormulaCategory } from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { FormulasService } from './formulas.service.js';

describe('FormulasService', () => {
  const sampleFormula = {
    id: 'frm_1',
    name: 'Formule Étudiant 1 €',
    category: FormulaCategory.BOURSIER_1_EURO,
    priceCents: 100,
    description: 'Menu complet tarif social',
    active: true,
    availableDays: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'],
    tags: ['Tarif social'],
    createdAt: new Date('2026-12-01T10:00:00Z'),
    updatedAt: new Date('2026-12-01T10:00:00Z'),
    menu: {
      id: 'mnu_1',
      formulaId: 'frm_1',
      entree: 'Carottes râpées',
      mainCourse: 'Poulet rôti',
      sideDish: 'Haricots verts',
      dessert: 'Yaourt nature',
      drink: 'Eau fraîche',
      extras: [],
      updatedAt: new Date('2026-12-01T10:00:00Z'),
    },
  };

  let prismaMock: {
    formula: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };
  let service: FormulasService;

  beforeEach(() => {
    prismaMock = {
      formula: {
        findMany: vi.fn().mockResolvedValue([sampleFormula]),
        findUnique: vi.fn().mockResolvedValue(sampleFormula),
        create: vi.fn().mockResolvedValue(sampleFormula),
        update: vi.fn().mockResolvedValue(sampleFormula),
        delete: vi.fn().mockResolvedValue(sampleFormula),
      },
    };
    service = new FormulasService(prismaMock as unknown as PrismaService);
  });

  it('lists formulas filtered by category, active status, and search', async () => {
    await service.findAll({
      category: FormulaCategory.BOURSIER_1_EURO,
      active: 'true',
      search: 'poulet',
    });

    expect(prismaMock.formula.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          category: FormulaCategory.BOURSIER_1_EURO,
          active: true,
        }),
        include: { menu: true },
      }),
    );
  });

  it('throws NotFoundException when formula does not exist', async () => {
    prismaMock.formula.findUnique.mockResolvedValueOnce(null);
    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });

  it('creates a formula with its nested menu', async () => {
    const created = await service.create({
      name: 'Formule Étudiant 1 €',
      category: FormulaCategory.BOURSIER_1_EURO,
      priceCents: 100,
      menu: {
        entree: 'Carottes râpées',
        mainCourse: 'Poulet rôti',
        sideDish: 'Haricots verts',
        dessert: 'Yaourt nature',
        drink: 'Eau fraîche',
      },
    });

    expect(created.id).toBe('frm_1');
    expect(prismaMock.formula.create).toHaveBeenCalledTimes(1);
  });

  it('toggles active status', async () => {
    prismaMock.formula.update.mockResolvedValueOnce({
      ...sampleFormula,
      active: false,
    });
    const updated = await service.toggleActive('frm_1');
    expect(updated.active).toBe(false);
    expect(prismaMock.formula.update).toHaveBeenCalledWith({
      where: { id: 'frm_1' },
      data: { active: false },
      include: { menu: true },
    });
  });

  it('deletes an existing formula', async () => {
    const result = await service.remove('frm_1');
    expect(result).toEqual({ deleted: true, id: 'frm_1' });
    expect(prismaMock.formula.delete).toHaveBeenCalledWith({
      where: { id: 'frm_1' },
    });
  });
});
