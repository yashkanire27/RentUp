import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import {
  DepositStatus,
  DisputeStatus,
  DisputeType,
  PayoutStatus,
  Prisma,
} from '@prisma/client';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { BookingStatus, UserRole } from '@rentup/shared';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentsModule } from '../payments/payments.module';
import { PaymentsService } from '../payments/payments.service';
import { NotificationsModule, NotificationsService } from '../notifications/notifications.module';
import {
  assertDamageClaimAllowed,
  computeDisputeSettlement,
  isInspectionExpiredWithoutClaim,
} from '../handover/inspection-timer';

export class CreateDamageClaimDto {
  @IsInt()
  @Min(100)
  claimedAmountPaise!: number;

  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  description!: string;

  @IsArray()
  @IsString({ each: true })
  evidenceKeys!: string[];
}

export class AddEvidenceDto {
  @IsArray()
  @IsString({ each: true })
  evidenceKeys!: string[];
}

export class ResolveDisputeDto {
  @IsEnum(DisputeStatus)
  decision!: DisputeStatus;

  @IsOptional()
  @IsInt()
  @Min(0)
  approvedDeductionPaise?: number;

  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  resolutionNotes!: string;
}

@Injectable()
export class DisputesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly notifications: NotificationsService
  ) {}

  async submitDamageClaim(ownerId: string, bookingId: string, dto: CreateDamageClaimDto) {
    await this.prisma.assertConnected();
    const now = new Date();

    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { securityDeposit: true },
    });
    if (!booking) throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' });
    if (booking.ownerId !== ownerId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Only the listing owner can submit a damage claim.',
      });
    }
    if (booking.status !== BookingStatus.INSPECTION_PENDING) {
      throw new BadRequestException({
        code: 'CLAIM_NOT_ALLOWED',
        message: `Damage claims can only be filed during INSPECTION_PENDING (current: ${booking.status}).`,
      });
    }
    if (!booking.securityDeposit) {
      throw new BadRequestException({
        code: 'DEPOSIT_MISSING',
        message: 'No held security deposit found for this booking.',
      });
    }

    assertDamageClaimAllowed({
      inspectionDeadlineAt: booking.inspectionDeadlineAt,
      now,
      evidenceKeys: dto.evidenceKeys,
      claimedAmountPaise: dto.claimedAmountPaise,
      depositAmountPaise: booking.securityDeposit.amountPaise,
    });

    const dispute = await this.prisma.$transaction(async (tx) => {
      const created = await tx.dispute.create({
        data: {
          bookingId,
          raisedBy: ownerId,
          againstUserId: booking.renterId,
          type: DisputeType.DAMAGE_CLAIM,
          status: DisputeStatus.OPEN,
          claimedAmountPaise: dto.claimedAmountPaise,
          description: dto.description.trim(),
          evidenceKeysJson: dto.evidenceKeys as Prisma.InputJsonValue,
        },
      });

      await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: BookingStatus.DISPUTED,
          events: {
            create: {
              actorId: ownerId,
              fromStatus: booking.status,
              toStatus: BookingStatus.DISPUTED,
              note: 'Evidence-backed damage claim submitted within 12h window. Deposit held pending review.',
            },
          },
        },
      });

      await tx.securityDeposit.update({
        where: { bookingId },
        data: { status: DepositStatus.CLAIM_OPEN },
      });

      await tx.ownerPayout.updateMany({
        where: { bookingId },
        data: { status: PayoutStatus.ON_HOLD_DISPUTE },
      });

      return created;
    });

    await this.notifications.createInApp({
      userId: booking.renterId,
      title: 'Damage claim opened for review',
      body: `The owner filed an evidence-backed claim on ${booking.bookingCode}. Support will review both sides.`,
      data: { bookingId, disputeId: dispute.id },
    });

    return { dispute };
  }

  async listMine(userId: string) {
    await this.prisma.assertConnected();
    const disputes = await this.prisma.dispute.findMany({
      where: { OR: [{ raisedBy: userId }, { againstUserId: userId }] },
      orderBy: { createdAt: 'desc' },
      include: { booking: { select: { bookingCode: true, status: true } } },
    });
    return { disputes };
  }

  async addEvidence(userId: string, disputeId: string, evidenceKeys: string[]) {
    await this.prisma.assertConnected();
    const dispute = await this.prisma.dispute.findUnique({ where: { id: disputeId } });
    if (!dispute) throw new NotFoundException({ code: 'DISPUTE_NOT_FOUND', message: 'Dispute not found.' });
    if (dispute.raisedBy !== userId && dispute.againstUserId !== userId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not authorized.' });
    }
    const existingKeys = Array.isArray(dispute.evidenceKeysJson)
      ? (dispute.evidenceKeysJson as string[])
      : [];
    const updated = await this.prisma.dispute.update({
      where: { id: disputeId },
      data: {
        evidenceKeysJson: [...existingKeys, ...evidenceKeys] as Prisma.InputJsonValue,
      },
    });
    return { dispute: updated };
  }

  /**
   * Scans INSPECTION_PENDING bookings whose 12-hour server deadline has passed with NO open claim.
   * Automatically initiates full deposit refund and marks owner payout eligible.
   */
  async processExpiredInspections(now = new Date()) {
    await this.prisma.assertConnected();

    const candidates = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.INSPECTION_PENDING,
        inspectionDeadlineAt: { lte: now },
      },
      include: {
        securityDeposit: true,
        disputes: {
          where: {
            status: {
              in: [DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW, DisputeStatus.AWAITING_EVIDENCE],
            },
          },
          select: { id: true },
        },
      },
    });

    const processedIds: string[] = [];

    for (const b of candidates) {
      const shouldAutoRefund = isInspectionExpiredWithoutClaim({
        inspectionDeadlineAt: b.inspectionDeadlineAt,
        now,
        hasOpenClaim: b.disputes.length > 0,
      });
      if (!shouldAutoRefund) continue;

      if (b.securityDeposit && b.securityDeposit.amountPaise > b.securityDeposit.refundedPaise) {
        const remaining = b.securityDeposit.amountPaise - b.securityDeposit.refundedPaise;
        await this.payments.initiateDepositRefund({
          bookingId: b.id,
          amountPaise: remaining,
          reason: 'Automatic refund: no damage claim filed within 12-hour inspection window.',
          idempotencyKey: `auto_12h_rfnd_${b.id}`,
        });
      }

      await this.payments.markPayoutEligible(b.id);

      await this.prisma.booking.update({
        where: { id: b.id },
        data: {
          status: BookingStatus.COMPLETED,
          completedAt: now,
          events: {
            create: {
              fromStatus: BookingStatus.INSPECTION_PENDING,
              toStatus: BookingStatus.COMPLETED,
              note: '12-hour inspection expired with no claim. Full deposit refund initiated & payout marked eligible.',
            },
          },
        },
      });

      processedIds.push(b.id);
    }

    return { scanned: candidates.length, processedBookingIds: processedIds };
  }

  async resolveDispute(
    disputeId: string,
    staff: { id: string; role: UserRole },
    dto: ResolveDisputeDto
  ) {
    await this.prisma.assertConnected();
    const dispute = await this.prisma.dispute.findUnique({
      where: { id: disputeId },
      include: { booking: { include: { securityDeposit: true } } },
    });
    if (!dispute) throw new NotFoundException({ code: 'DISPUTE_NOT_FOUND', message: 'Dispute not found.' });
    if (!dispute.booking.securityDeposit) {
      throw new BadRequestException({ code: 'DEPOSIT_MISSING', message: 'Deposit missing.' });
    }

    const deduction =
      dto.decision === DisputeStatus.RESOLVED_PARTIAL_DEDUCTION
        ? dto.approvedDeductionPaise ?? 0
        : 0;

    const settlement = computeDisputeSettlement({
      depositAmountPaise: dispute.booking.securityDeposit.amountPaise,
      approvedDeductionPaise: deduction,
    });

    if (settlement.renterRefundPaise > 0) {
      await this.payments.initiateDepositRefund({
        bookingId: dispute.bookingId,
        amountPaise: settlement.renterRefundPaise,
        reason: `Dispute resolved (${dto.decision}): ${dto.resolutionNotes}`,
        initiatedBy: staff.id,
        idempotencyKey: `dispute_res_rfnd_${dispute.id}`,
      });
    }

    await this.payments.markPayoutEligible(dispute.bookingId);

    const [resolved] = await this.prisma.$transaction([
      this.prisma.dispute.update({
        where: { id: disputeId },
        data: {
          status: dto.decision,
          approvedDeductionPaise: settlement.approvedDeductionPaise,
          assignedStaffId: staff.id,
          resolutionNotes: dto.resolutionNotes.trim(),
          resolvedAt: new Date(),
        },
      }),
      this.prisma.booking.update({
        where: { id: dispute.bookingId },
        data: {
          status: BookingStatus.COMPLETED,
          completedAt: new Date(),
          events: {
            create: {
              actorId: staff.id,
              fromStatus: dispute.booking.status,
              toStatus: BookingStatus.COMPLETED,
              note: `Dispute resolved (${dto.decision}). Approved deduction: ₹${(settlement.approvedDeductionPaise / 100).toFixed(0)}.`,
            },
          },
        },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: staff.id,
          actorRole: staff.role,
          action: `DISPUTE_RESOLVED_${dto.decision}`,
          entityType: 'dispute',
          entityId: disputeId,
          afterJson: settlement,
        },
      }),
    ]);

    return { dispute: resolved, settlement };
  }
}

@Controller()
export class DisputesController {
  constructor(private readonly disputes: DisputesService) {}

  @Post('bookings/:id/damage-claims')
  submitClaim(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') bookingId: string,
    @Body() dto: CreateDamageClaimDto
  ) {
    return this.disputes.submitDamageClaim(user.id, bookingId, dto);
  }

  @Get('disputes/mine')
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.disputes.listMine(user.id);
  }

  @Post('disputes/:id/evidence')
  addEvidence(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AddEvidenceDto
  ) {
    return this.disputes.addEvidence(user.id, id, dto.evidenceKeys);
  }

  @Roles(UserRole.ADMIN)
  @Post('disputes/admin/process-expired-inspections')
  processExpired() {
    return this.disputes.processExpiredInspections();
  }

  @Roles(UserRole.ADMIN, UserRole.SUPPORT_MODERATOR)
  @Post('disputes/admin/:id/resolve')
  resolveDispute(
    @Param('id') id: string,
    @CurrentUser() staff: AuthenticatedUser,
    @Body() dto: ResolveDisputeDto
  ) {
    return this.disputes.resolveDispute(id, staff, dto);
  }
}

@Module({
  imports: [PaymentsModule, NotificationsModule],
  controllers: [DisputesController],
  providers: [DisputesService],
  exports: [DisputesService],
})
export class DisputesModule {}
