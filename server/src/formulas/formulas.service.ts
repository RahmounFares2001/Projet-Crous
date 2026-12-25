import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CreateFormulaDto,
  QueryFormulasDto,
  UpdateFormulaDto,
} from './dto/formula.dto.js';

@Injectable()
export class FormulasService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryFormulasDto = {}) {
    const where: Prisma.FormulaWhereInput = {};

    if (query.category) {
      where.category = query.category;
    }

    if (query.active === 'true') {
      where.active = true;
    } else if (query.active === 'false') {
      where.active = false;
    }

    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { menu: { entree: { contains: search, mode: 'insensitive' } } },
        { menu: { mainCourse: { contains: search, mode: 'insensitive' } } },
        { menu: { sideDish: { contains: search, mode: 'insensitive' } } },
        { menu: { dessert: { contains: search, mode: 'insensitive' } } },
      ];
    }

    return this.prisma.formula.findMany({
      where,
      include: { menu: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const formula = await this.prisma.formula.findUnique({
      where: { id },
      include: { menu: true },
    });
    if (!formula) {
      throw new NotFoundException(`Formule introuvable : ${id}`);
    }
    return formula;
  }

  async create(dto: CreateFormulaDto) {
    return this.prisma.formula.create({
      data: {
        name: dto.name.trim(),
        category: dto.category,
        priceCents: dto.priceCents,
        description: dto.description?.trim() ?? null,
        active: dto.active ?? true,
        availableDays: dto.availableDays ?? ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'],
        tags: dto.tags ?? [],
        menu: {
          create: {
            entree: dto.menu.entree.trim(),
            mainCourse: dto.menu.mainCourse.trim(),
            sideDish: dto.menu.sideDish.trim(),
            dessert: dto.menu.dessert.trim(),
            drink: dto.menu.drink.trim(),
            extras: dto.menu.extras ?? [],
          },
        },
      },
      include: { menu: true },
    });
  }

  async update(id: string, dto: UpdateFormulaDto) {
    await this.findOne(id);

    const data: Prisma.FormulaUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.category !== undefined) data.category = dto.category;
    if (dto.priceCents !== undefined) data.priceCents = dto.priceCents;
    if (dto.description !== undefined) data.description = dto.description.trim();
    if (dto.active !== undefined) data.active = dto.active;
    if (dto.availableDays !== undefined) data.availableDays = dto.availableDays;
    if (dto.tags !== undefined) data.tags = dto.tags;

    if (dto.menu) {
      const m = dto.menu;
      data.menu = {
        upsert: {
          create: {
            entree: m.entree?.trim() ?? 'Entrée du jour',
            mainCourse: m.mainCourse?.trim() ?? 'Plat du jour',
            sideDish: m.sideDish?.trim() ?? 'Accompagnement',
            dessert: m.dessert?.trim() ?? 'Dessert au choix',
            drink: m.drink?.trim() ?? 'Eau fraîche',
            extras: m.extras ?? [],
          },
          update: {
            ...(m.entree !== undefined && { entree: m.entree.trim() }),
            ...(m.mainCourse !== undefined && { mainCourse: m.mainCourse.trim() }),
            ...(m.sideDish !== undefined && { sideDish: m.sideDish.trim() }),
            ...(m.dessert !== undefined && { dessert: m.dessert.trim() }),
            ...(m.drink !== undefined && { drink: m.drink.trim() }),
            ...(m.extras !== undefined && { extras: m.extras }),
          },
        },
      };
    }

    return this.prisma.formula.update({
      where: { id },
      data,
      include: { menu: true },
    });
  }

  async toggleActive(id: string) {
    const existing = await this.findOne(id);
    return this.prisma.formula.update({
      where: { id },
      data: { active: !existing.active },
      include: { menu: true },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.formula.delete({ where: { id } });
    return { deleted: true, id };
  }
}
