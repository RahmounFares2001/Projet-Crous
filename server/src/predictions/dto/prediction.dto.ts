import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class DailyPredictionItemDto {
  @IsDateString()
  targetDate: string;

  @IsString()
  dayOfWeek: string;

  @IsInt()
  @Min(0)
  nbCours: number;

  @IsInt()
  @Min(0)
  effectifPronote: number;

  @IsInt()
  @Min(0)
  estimatedEffectif: number;

  @IsInt()
  @Min(0)
  predictedMeals: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  marginError?: number;

  @IsOptional()
  @IsBoolean()
  isOpen?: boolean;

  @IsOptional()
  @IsBoolean()
  isHoliday?: boolean;

  @IsOptional()
  @IsBoolean()
  isUniversityVacation?: boolean;

  @IsOptional()
  @IsBoolean()
  isWeekend?: boolean;

  @IsOptional()
  @IsBoolean()
  isRamadan?: boolean;

  @IsOptional()
  @IsBoolean()
  isM2Internship?: boolean;

  @IsOptional()
  @IsBoolean()
  isM1Internship?: boolean;

  @IsOptional()
  @IsBoolean()
  isL2Internship?: boolean;
}

export class ImportPredictionRunDto {
  @IsOptional()
  @IsString()
  modelName?: string;

  @IsOptional()
  @IsString()
  modelVersion?: string;

  @IsDateString()
  trainMinDate: string;

  @IsDateString()
  trainMaxDate: string;

  @IsInt()
  @Min(1)
  trainRows: number;

  @IsOptional()
  @IsNumber()
  valMae?: number;

  @IsOptional()
  @IsNumber()
  valRmse?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  horizonDays?: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DailyPredictionItemDto)
  predictions: DailyPredictionItemDto[];
}

export class QueryPredictionsDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  runId?: number;

  @IsOptional()
  @IsString()
  onlyOpen?: string;
}
