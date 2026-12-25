import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class UpsertSaleDto {
  @IsDateString()
  date: string;

  @IsOptional()
  @IsString()
  dayOfWeek?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  studentEffectif?: number;

  @IsInt()
  @Min(0)
  mealsServed: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  losses?: number;

  @IsOptional()
  @IsBoolean()
  stockout?: boolean;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class QuerySalesDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
