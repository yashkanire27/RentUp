import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  IdDocumentType,
  PayoutAccountType,
  VerificationStatus,
} from '@rentup/shared';

export class SubmitOwnerVerificationDto {
  @IsEnum(IdDocumentType)
  idDocumentType!: IdDocumentType;

  @IsString()
  @MinLength(4)
  @MaxLength(40)
  documentNumber!: string;

  @IsString()
  @MinLength(5)
  @MaxLength(300)
  privateDocKey!: string;

  @IsBoolean()
  acceptOwnerPolicies!: boolean;
}

export class AddPayoutAccountDto {
  @IsEnum(PayoutAccountType)
  accountType!: PayoutAccountType;

  @IsString()
  @MinLength(4)
  @MaxLength(60)
  identifier!: string; // UPI ID or Bank account number — masked before storage!

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  beneficiaryName!: string;
}

export class ReviewOwnerVerificationDto {
  @IsEnum(VerificationStatus)
  decision!: VerificationStatus;

  @IsOptional()
  @IsBoolean()
  markAddressVerified?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  rejectionReason?: string;
}
