import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateCategoryDto {
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  slug!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  iconName?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5000)
  commissionRateBps?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10000)
  depositMinBps?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10000)
  depositRecommendedBps?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10000)
  depositMaxBps?: number;

  @IsOptional()
  @IsArray()
  attributeSchema?: Record<string, unknown>[];

  @IsOptional()
  @IsArray()
  restrictedKeywords?: string[];
}

export class UpdateCategoryPolicyDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5000)
  commissionRateBps?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10000)
  depositMinBps?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10000)
  depositRecommendedBps?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10000)
  depositMaxBps?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
