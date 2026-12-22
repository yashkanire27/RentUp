import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ItemCondition, ListingStatus } from '@rentup/shared';

export class CreateListingDto {
  @IsUUID()
  categoryId!: string;

  @IsUUID()
  subcategoryId!: string;

  @IsUUID()
  addressId!: string;

  @IsString()
  @MinLength(5)
  @MaxLength(120)
  title!: string;

  @IsString()
  @MinLength(20)
  @MaxLength(2000)
  description!: string;

  @IsEnum(ItemCondition)
  condition!: ItemCondition;

  @IsInt()
  @Min(100)
  @Max(1_500_000) // ₹15,000 hard limit (service also validates & DB CHECK enforces)
  replacementValuePaise!: number;

  @IsInt()
  @Min(100)
  dailyRatePaise!: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  weekendRatePaise?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  weeklyRatePaise?: number;

  @IsInt()
  @Min(1)
  securityDepositPaise!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  minRentalDays?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(90)
  maxRentalDays?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  includedAccessories?: string[];

  @IsOptional()
  @IsObject()
  attributes?: Record<string, string>;

  @IsOptional()
  @IsArray()
  images?: Array<{ storageKey: string; url: string; altText?: string }>;
}

export class UpdateListingDto {
  @IsOptional()
  @IsString()
  @MinLength(5)
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(20)
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsEnum(ItemCondition)
  condition?: ItemCondition;

  @IsOptional()
  @IsInt()
  @Min(100)
  replacementValuePaise?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  dailyRatePaise?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  securityDepositPaise?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  minRentalDays?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(90)
  maxRentalDays?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  includedAccessories?: string[];

  @IsOptional()
  @IsObject()
  attributes?: Record<string, string>;
}

export class ModerateListingDto {
  @IsEnum(ListingStatus)
  decision!: ListingStatus;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  rejectionReason?: string;
}

export class BlockAvailabilityDto {
  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;
}
