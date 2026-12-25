import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { FormulaCategory } from '../../generated/prisma/enums.js';

export class FormulaMenuDto {
  @IsString()
  @MinLength(1)
  entree: string;

  @IsString()
  @MinLength(1)
  mainCourse: string;

  @IsString()
  @MinLength(1)
  sideDish: string;

  @IsString()
  @MinLength(1)
  dessert: string;

  @IsString()
  @MinLength(1)
  drink: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  extras?: string[];
}

export class UpdateFormulaMenuDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  entree?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  mainCourse?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  sideDish?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  dessert?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  drink?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  extras?: string[];
}

export class CreateFormulaDto {
  @IsString()
  @MinLength(1)
  name: string;

  @IsEnum(FormulaCategory)
  category: FormulaCategory;

  @IsInt()
  @Min(0)
  priceCents: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  availableDays?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ValidateNested()
  @Type(() => FormulaMenuDto)
  menu: FormulaMenuDto;
}

export class UpdateFormulaDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsEnum(FormulaCategory)
  category?: FormulaCategory;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceCents?: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  availableDays?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateFormulaMenuDto)
  menu?: UpdateFormulaMenuDto;
}

export class QueryFormulasDto {
  @IsOptional()
  @IsEnum(FormulaCategory)
  category?: FormulaCategory;

  @IsOptional()
  @IsString()
  active?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
