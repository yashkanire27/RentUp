import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Module,
  NotFoundException,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import {
  AccountStatus,
  DisputeStatus,
  LedgerBucket,
  ListingStatus,
  Prisma,
  RefundStatus,
  VerificationStatus,
} from '@prisma/client';
import { IsEnum, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { BookingStatus, UserRole } from '@rentup/shared';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';

export function assertAdminSettingMutable(settingKey: string): void {
  const immutableKeys = new Set([
    'policy.hard_limits',
    'maxReplacementValuePaise',
    'maxReplacementValueInr',
  ]);
  if (immutableKeys.has(settingKey.trim())) {
    throw new BadRequestException({
      code: 'HARD_LIMIT_IMMUTABLE',
      message:
        'The ₹15,000 maximum replacement value rule is non-negotiable and cannot be overridden by administrators.',
    });
  }
}

export class UpdateUserStatusDto {
  @IsEnum(AccountStatus)
  status!: AccountStatus;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

export class UpdatePlatformSettingDto {
  @IsObject()
  value!: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;
}

@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles(UserRole.ADMIN)
  @Get('analytics/overview')
  async getOverview() {
    await this.prisma.assertConnected();
    const [
      totalUsers,
      verifiedOwners,
      totalListings,
      pendingListings,
      activeBookings,
      completedBookings,
      pendingRefunds,
      openDisputes,
      ledgerGroups,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.ownerVerification.count({ where: { status: VerificationStatus.VERIFIED } }),
      this.prisma.listing.count({ where: { deletedAt: null } }),
      this.prisma.listing.count({
        where: { status: ListingStatus.PENDING_APPROVAL, deletedAt: null },
      }),
      this.prisma.booking.count({ where: { status: BookingStatus.ACTIVE } }),
      this.prisma.booking.count({ where: { status: BookingStatus.COMPLETED } }),
      this.prisma.refund.count({
        where: { status: { in: [RefundStatus.REQUESTED, RefundStatus.INITIATED, RefundStatus.PROCESSING] } },
      }),
      this.prisma.dispute.count({
        where: {
          status: {
            in: [DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW, DisputeStatus.AWAITING_EVIDENCE],
          },
        },
      }),
      this.prisma.financialLedger.groupBy({
        by: ['bucket'],
        _sum: { amountPaise: true },
      }),
    ]);

    const sumByBucket = (bucket: LedgerBucket) =>
      ledgerGroups.find((g) => g.bucket === bucket)?._sum.amountPaise ?? 0;

    return {
      totalUsers,
      verifiedOwners,
      totalListings,
      pendingListings,
      activeBookings,
      completedBookings,
      pendingRefunds,
      openDisputes,
      grossRentalVolumePaise: sumByBucket(LedgerBucket.RENTAL_GROSS),
      platformCommissionPaise: sumByBucket(LedgerBucket.PLATFORM_COMMISSION),
      boostRevenuePaise: sumByBucket(LedgerBucket.BOOST_REVENUE),
      adRevenuePaise: sumByBucket(LedgerBucket.AD_REVENUE),
      depositsHeldTotalPaise: sumByBucket(LedgerBucket.SECURITY_DEPOSIT),
    };
  }

  @Roles(UserRole.ADMIN)
  @Get('users')
  async listUsers() {
    await this.prisma.assertConnected();
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        phoneE164: true,
        email: true,
        role: true,
        status: true,
        isOwnerEnabled: true,
        createdAt: true,
        profile: { select: { fullName: true, city: true } },
        ownerVerification: { select: { status: true } },
      },
    });
    return { users };
  }

  @Roles(UserRole.ADMIN)
  @Patch('users/:id/status')
  async updateUserStatus(
    @Param('id') id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdateUserStatusDto
  ) {
    await this.prisma.assertConnected();
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });

    const [updated] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { status: dto.status },
        select: { id: true, status: true, role: true },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: admin.id,
          actorRole: admin.role,
          action: `USER_STATUS_${dto.status}`,
          entityType: 'user',
          entityId: id,
          beforeJson: { status: existing.status },
          afterJson: { status: dto.status, reason: dto.reason ?? null },
        },
      }),
    ]);
    return { user: updated };
  }

  @Roles(UserRole.ADMIN)
  @Get('verifications')
  async listVerifications() {
    await this.prisma.assertConnected();
    // Never expose raw private doc keys in bulk list view
    const verifications = await this.prisma.ownerVerification.findMany({
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        userId: true,
        status: true,
        idDocumentType: true,
        maskedIdRef: true,
        addressVerifiedAt: true,
        submittedAt: true,
        verifiedAt: true,
        user: { select: { profile: { select: { fullName: true, city: true } } } },
      },
    });
    return { verifications };
  }

  @Roles(UserRole.ADMIN, UserRole.SUPPORT_MODERATOR)
  @Get('listings')
  async listAllListings(@Query('status') status?: ListingStatus) {
    await this.prisma.assertConnected();
    const listings = await this.prisma.listing.findMany({
      where: {
        deletedAt: null,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        category: { select: { name: true, slug: true } },
        owner: { select: { profile: { select: { fullName: true } } } },
      },
    });
    return { listings };
  }

  @Roles(UserRole.ADMIN)
  @Get('bookings')
  async listBookings() {
    await this.prisma.assertConnected();
    const bookings = await this.prisma.booking.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { listing: { select: { title: true, city: true } } },
    });
    return { bookings };
  }

  @Roles(UserRole.ADMIN)
  @Get('payments')
  async listPayments() {
    await this.prisma.assertConnected();
    const [payments, deposits, refunds, payouts] = await Promise.all([
      this.prisma.payment.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.securityDeposit.findMany({ orderBy: { updatedAt: 'desc' }, take: 50 }),
      this.prisma.refund.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.ownerPayout.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    return { payments, deposits, refunds, payouts };
  }

  @Roles(UserRole.ADMIN, UserRole.SUPPORT_MODERATOR)
  @Get('disputes')
  async listDisputes() {
    await this.prisma.assertConnected();
    const disputes = await this.prisma.dispute.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { booking: { select: { bookingCode: true, status: true } } },
    });
    return { disputes };
  }

  @Roles(UserRole.ADMIN)
  @Get('settings')
  async listSettings() {
    await this.prisma.assertConnected();
    const settings = await this.prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
    return { settings };
  }

  @Roles(UserRole.ADMIN)
  @Patch('settings/:key')
  async updateSetting(
    @Param('key') key: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdatePlatformSettingDto
  ) {
    assertAdminSettingMutable(key);
    await this.prisma.assertConnected();

    const existing = await this.prisma.platformSetting.findUnique({ where: { key } });
    const [setting] = await this.prisma.$transaction([
      this.prisma.platformSetting.upsert({
        where: { key },
        update: {
          valueJson: dto.value as Prisma.InputJsonValue,
          ...(dto.description ? { description: dto.description } : {}),
          updatedBy: admin.id,
        },
        create: {
          key,
          valueJson: dto.value as Prisma.InputJsonValue,
          description: dto.description,
          updatedBy: admin.id,
        },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: admin.id,
          actorRole: admin.role,
          action: 'PLATFORM_SETTING_UPDATED',
          entityType: 'platform_setting',
          entityId: key,
          beforeJson: (existing?.valueJson ?? null) as Prisma.InputJsonValue,
          afterJson: dto.value as Prisma.InputJsonValue,
        },
      }),
    ]);

    return { setting };
  }

  @Roles(UserRole.ADMIN)
  @Get('audit-logs')
  async listAuditLogs() {
    await this.prisma.assertConnected();
    const logs = await this.prisma.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
    return { logs };
  }
}

@Module({
  controllers: [AdminController],
})
export class AdminModule {}
