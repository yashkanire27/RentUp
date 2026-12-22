import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  UserRole,
  VerificationStatus,
  maskIdentifier,
} from '@rentup/shared';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddPayoutAccountDto,
  ReviewOwnerVerificationDto,
  SubmitOwnerVerificationDto,
} from './dto/verification.dto';

export interface OwnerPublishReadiness {
  canPublish: boolean;
  missingRequirements: string[];
  verificationStatus: VerificationStatus;
}

export function evaluateOwnerPublishReadiness(input: {
  verificationStatus: VerificationStatus;
  hasAddressVerified: boolean;
  hasProfilePhoto: boolean;
  hasVerifiedPayoutAccount: boolean;
  hasAcceptedOwnerPolicies: boolean;
}): OwnerPublishReadiness {
  const missingRequirements: string[] = [];

  if (input.verificationStatus !== VerificationStatus.VERIFIED) {
    missingRequirements.push(`Identity verification must be VERIFIED (currently ${input.verificationStatus}).`);
  }
  if (!input.hasAddressVerified) {
    missingRequirements.push('Address or location verification is required.');
  }
  if (!input.hasProfilePhoto) {
    missingRequirements.push('A profile photo is required.');
  }
  if (!input.hasVerifiedPayoutAccount) {
    missingRequirements.push('A verified payout account (UPI or bank) is required.');
  }
  if (!input.hasAcceptedOwnerPolicies) {
    missingRequirements.push('Owner policies must be accepted.');
  }

  return {
    canPublish: missingRequirements.length === 0,
    missingRequirements,
    verificationStatus: input.verificationStatus,
  };
}

@Injectable()
export class VerificationService {
  constructor(private readonly prisma: PrismaService) {}

  async submitOwnerVerification(userId: string, dto: SubmitOwnerVerificationDto) {
    await this.prisma.assertConnected();

    if (!dto.acceptOwnerPolicies) {
      throw new BadRequestException({
        code: 'OWNER_POLICIES_REQUIRED',
        message: 'You must accept the owner policies to submit verification.',
      });
    }

    // Store only masked reference & private S3 key; never store raw ID numbers in plain text.
    const maskedIdRef = maskIdentifier(dto.documentNumber, 4);

    const [verification] = await this.prisma.$transaction([
      this.prisma.ownerVerification.upsert({
        where: { userId },
        update: {
          status: VerificationStatus.PENDING,
          idDocumentType: dto.idDocumentType,
          maskedIdRef,
          providerName: process.env.KYC_PROVIDER || 'manual_sandbox',
          privateDocKey: dto.privateDocKey.trim(),
          rejectionReason: null,
          submittedAt: new Date(),
        },
        create: {
          userId,
          status: VerificationStatus.PENDING,
          idDocumentType: dto.idDocumentType,
          maskedIdRef,
          providerName: process.env.KYC_PROVIDER || 'manual_sandbox',
          privateDocKey: dto.privateDocKey.trim(),
          submittedAt: new Date(),
        },
        select: {
          id: true,
          status: true,
          idDocumentType: true,
          maskedIdRef: true,
          addressVerifiedAt: true,
          rejectionReason: true,
          submittedAt: true,
          verifiedAt: true,
        },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: {
          isOwnerEnabled: true,
          ownerPolicyAcceptedAt: new Date(),
        },
      }),
    ]);

    return { verification };
  }

  async getOwnerStatus(userId: string): Promise<OwnerPublishReadiness & { verification: unknown }> {
    await this.prisma.assertConnected();

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        ownerVerification: {
          select: {
            id: true,
            status: true,
            idDocumentType: true,
            maskedIdRef: true,
            addressVerifiedAt: true,
            rejectionReason: true,
            submittedAt: true,
            verifiedAt: true,
          },
        },
        payoutAccounts: {
          where: { verificationStatus: VerificationStatus.VERIFIED },
          select: { id: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });
    }

    const readiness = evaluateOwnerPublishReadiness({
      verificationStatus: (user.ownerVerification?.status as VerificationStatus) ?? VerificationStatus.UNVERIFIED,
      hasAddressVerified: Boolean(user.ownerVerification?.addressVerifiedAt),
      hasProfilePhoto: Boolean(user.profile?.avatarUrl),
      hasVerifiedPayoutAccount: user.payoutAccounts.length > 0,
      hasAcceptedOwnerPolicies: Boolean(user.ownerPolicyAcceptedAt),
    });

    return {
      ...readiness,
      verification: user.ownerVerification,
    };
  }

  async assertOwnerCanPublish(userId: string): Promise<void> {
    const status = await this.getOwnerStatus(userId);
    if (!status.canPublish) {
      throw new ForbiddenException({
        code: 'OWNER_VERIFICATION_INCOMPLETE',
        message: 'Complete owner verification before publishing a listing.',
        details: status.missingRequirements,
      });
    }
  }

  async addPayoutAccount(userId: string, dto: AddPayoutAccountDto) {
    await this.prisma.assertConnected();

    const maskedIdentifier = maskIdentifier(dto.identifier, 4);

    await this.prisma.payoutAccount.updateMany({
      where: { userId },
      data: { isPrimary: false },
    });

    const payoutAccount = await this.prisma.payoutAccount.create({
      data: {
        userId,
        accountType: dto.accountType,
        maskedIdentifier,
        beneficiaryName: dto.beneficiaryName.trim(),
        verificationStatus: VerificationStatus.PENDING,
        isPrimary: true,
      },
      select: {
        id: true,
        accountType: true,
        maskedIdentifier: true,
        beneficiaryName: true,
        verificationStatus: true,
        isPrimary: true,
        createdAt: true,
      },
    });

    return { payoutAccount };
  }

  async listPayoutAccounts(userId: string) {
    await this.prisma.assertConnected();
    const payoutAccounts = await this.prisma.payoutAccount.findMany({
      where: { userId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        accountType: true,
        maskedIdentifier: true,
        beneficiaryName: true,
        verificationStatus: true,
        isPrimary: true,
        createdAt: true,
      },
    });
    return { payoutAccounts };
  }

  async reviewOwnerVerification(
    verificationId: string,
    reviewer: { id: string; role: UserRole },
    dto: ReviewOwnerVerificationDto
  ) {
    await this.prisma.assertConnected();

    const allowedDecisions: VerificationStatus[] = [
      VerificationStatus.VERIFIED,
      VerificationStatus.REJECTED,
      VerificationStatus.SUSPENDED,
    ];
    if (!allowedDecisions.includes(dto.decision)) {
      throw new BadRequestException({
        code: 'INVALID_DECISION',
        message: 'Decision must be VERIFIED, REJECTED, or SUSPENDED.',
      });
    }

    const existing = await this.prisma.ownerVerification.findUnique({
      where: { id: verificationId },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'VERIFICATION_NOT_FOUND',
        message: 'Owner verification record not found.',
      });
    }

    if (dto.decision === VerificationStatus.REJECTED && !dto.rejectionReason?.trim()) {
      throw new BadRequestException({
        code: 'REJECTION_REASON_REQUIRED',
        message: 'Rejection reason is required when rejecting verification.',
      });
    }

    const [updated] = await this.prisma.$transaction([
      this.prisma.ownerVerification.update({
        where: { id: verificationId },
        data: {
          status: dto.decision,
          reviewedBy: reviewer.id,
          rejectionReason:
            dto.decision === VerificationStatus.REJECTED ? dto.rejectionReason?.trim() : null,
          ...(dto.decision === VerificationStatus.VERIFIED ? { verifiedAt: new Date() } : {}),
          ...(dto.markAddressVerified ? { addressVerifiedAt: new Date() } : {}),
        },
        select: {
          id: true,
          userId: true,
          status: true,
          idDocumentType: true,
          maskedIdRef: true,
          addressVerifiedAt: true,
          rejectionReason: true,
          verifiedAt: true,
        },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: reviewer.id,
          actorRole: reviewer.role,
          action: `OWNER_VERIFICATION_${dto.decision}`,
          entityType: 'owner_verification',
          entityId: verificationId,
          beforeJson: { status: existing.status },
          afterJson: {
            status: dto.decision,
            markAddressVerified: Boolean(dto.markAddressVerified),
          },
        },
      }),
    ]);

    return { verification: updated };
  }
}
