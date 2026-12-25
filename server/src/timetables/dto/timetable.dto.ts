import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';

export class TimetableDayItemDto {
  @IsDateString()
  date: string;

  @IsInt()
  @Min(0)
  nbCours: number;

  @IsInt()
  @Min(0)
  effectifPronote: number;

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

export class ImportTimetablesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TimetableDayItemDto)
  days: TimetableDayItemDto[];
}

export class QueryTimetablesDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
