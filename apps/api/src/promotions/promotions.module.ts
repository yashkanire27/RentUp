import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  LedgerBucket,
  LedgerEntryType,
  ListingStatus,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  PromotionStatus,
  PromotionType,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { UserRole } from '@rentup/shared';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentsModule } from '../payments/payments.module';
import { LedgerService } from '../payments/ledger.service';
import {
  PAYMENT_PROVIDER_TOKEN,
  PaymentProvider,
  SandboxMockPaymentProvider,
} from '../payments/payment-provider.interface';

export function assertListingEligibleForBoost(status: ListingStatus): void {
  if (status !== ListingStatus.APPROVED) {
    throw new BadRequestException({
      code: 'BOOST_REQUIRES_APPROVED_LISTING',
      message: `Only APPROVED listings can be promoted (current status: ${status}). Paid boosts never bypass moderation or verification.`,
    });
  }
}

export function computePromotionWindow(startsAt: Date, durationDays: number): {
  startsAt: Date;
  endsAt: Date;
} {
  return {
    startsAt,
    endsAt: new Date(startsAt.getTime() + durationDays * 24 * 60 * 60 * 1000),
  };
}

export class PurchaseBoostDto {
  @IsUUID()
  listingId!: string;

  @IsUUID()
  packageId!: string;
}

export class UpdatePromotionPackageDto {
  @IsOptional()
  @IsInt()
  @Min(100)
  pricePaise?: number;

  @IsOptional()
  @IsIn([3, 7, 15])
  durationDays?: number;

  @IsOptional()
  @IsString()
  placement?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@Injectable()
export class PromotionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    @Inject(PAYMENT_PROVIDER_TOKEN) private readonly provider: PaymentProvider
  ) {}

  async listActivePackages() {
    await this.prisma.assertConnected();
    const packages = await this.prisma.promotionPackage.findMany({
      where: { isActive: true },
      orderBy: [{ promotionType: 'asc' }, { durationDays: 'asc' }],
    });
    return { packages };
  }

  async purchaseBoost(ownerId: string, dto: PurchaseBoostDto) {
    await this.prisma.assertConnected();

    const [listing, pkg] = await Promise.all([
      this.prisma.listing.findFirst({ where: { id: dto.listingId, deletedAt: null } }),
      this.prisma.promotionPackage.findFirst({ where: { id: dto.packageId, isActive: true } }),
    ]);

    if (!listing) throw new NotFoundException({ code: 'LISTING_NOT_FOUND', message: 'Listing not found.' });
    if (listing.ownerId !== ownerId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'You can only boost your own listings.' });
    }
    assertListingEligibleForBoost(listing.status);

    if (!pkg) {
      throw new NotFoundException({ code: 'PACKAGE_NOT_FOUND', message: 'Promotion package not found.' });
    }

    const idempotencyKey = `boost_${listing.id}_${pkg.id}_${Date.now()}`;
    const order = await this.provider.createOrder({
      amountPaise: pkg.pricePaise,
      currency: 'INR',
      receipt: `BOOST-${listing.slug.slice(0, 12).toUpperCase()}`,
      idempotencyKey,
    });

    const { startsAt, endsAt } = computePromotionWindow(new Date(), pkg.durationDays);

    const result = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          idempotencyKey,
          paymentType: PaymentType.LISTING_BOOST,
          payerId: ownerId,
          provider: order.provider,
          providerOrderId: order.providerOrderId,
          method: order.isSandbox ? PaymentMethod.SANDBOX : PaymentMethod.UPI_INTENT,
          amountPaise: pkg.pricePaise,
          status: order.isSandbox ? PaymentStatus.CAPTURED : PaymentStatus.INITIATED,
          verifiedAt: order.isSandbox ? new Date() : null,
        },
      });

      const promotion = await tx.listingPromotion.create({
        data: {
          listingId: listing.id,
          ownerId,
          packageId: pkg.id,
          city: listing.city,
          categoryId:
            pkg.promotionType === PromotionType.CATEGORY_BOOST ? listing.categoryId : null,
          startsAt: order.isSandbox ? startsAt : null,
          endsAt: order.isSandbox ? endsAt : null,
          status: order.isSandbox ? PromotionStatus.ACTIVE : PromotionStatus.PENDING_PAYMENT,
        },
      });

      await tx.promotionPayment.create({
        data: {
          promotionId: promotion.id,
          paymentId: payment.id,
          amountPaise: pkg.pricePaise,
        },
      });

      if (order.isSandbox) {
        await this.ledger.appendMany(tx, [
          {
            entryGroupId: randomUUID(),
            entryType: LedgerEntryType.CREDIT,
            bucket: LedgerBucket.BOOST_REVENUE,
            amountPaise: pkg.pricePaise,
            paymentId: payment.id,
            userId: ownerId,
            description: `Listing boost purchased (sandbox): ${pkg.name}`,
          },
        ]);
      }

      return { promotion, payment, order };
    });

    return result;
  }

  async getOwnerAnalytics(ownerId: string) {
    await this.prisma.assertConnected();
    const promotions = await this.prisma.listingPromotion.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
      include: {
        listing: { select: { id: true, title: true } },
        package: { select: { name: true, promotionType: true, durationDays: true, pricePaise: true } },
        payment: { select: { amountPaise: true } },
      },
    });

    const totalSpendPaise = promotions.reduce(
      (sum, p) => sum + (p.payment?.amountPaise ?? 0),
      0
    );

    return {
      promotions,
      summary: {
        totalPromotions: promotions.length,
        activeCount: promotions.filter((p) => p.status === PromotionStatus.ACTIVE).length,
        totalSpendPaise,
        totalImpressions: promotions.reduce((s, p) => s + p.impressionsCount, 0),
        totalClicks: promotions.reduce((s, p) => s + p.clicksCount, 0),
        totalBookingRequests: promotions.reduce((s, p) => s + p.bookingRequestsCount, 0),
      },
    };
  }

  async updatePackage(
    packageId: string,
    admin: { id: string; role: UserRole },
    dto: UpdatePromotionPackageDto
  ) {
    await this.prisma.assertConnected();
    const existing = await this.prisma.promotionPackage.findUnique({ where: { id: packageId } });
    if (!existing) throw new NotFoundException({ code: 'PACKAGE_NOT_FOUND', message: 'Package not found.' });

    const [updated] = await this.prisma.$transaction([
      this.prisma.promotionPackage.update({
        where: { id: packageId },
        data: {
          ...(dto.pricePaise !== undefined ? { pricePaise: dto.pricePaise } : {}),
          ...(dto.durationDays !== undefined ? { durationDays: dto.durationDays } : {}),
          ...(dto.placement !== undefined ? { placement: dto.placement } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: admin.id,
          actorRole: admin.role,
          action: 'PROMOTION_PACKAGE_UPDATED',
          entityType: 'promotion_package',
          entityId: packageId,
          beforeJson: { pricePaise: existing.pricePaise, isActive: existing.isActive },
          afterJson: { ...dto },
        },
      }),
    ]);
    return { package: updated };
  }

  async expireElapsedPromotions(now = new Date()) {
    await this.prisma.assertConnected();
    const res = await this.prisma.listingPromotion.updateMany({
      where: {
        status: PromotionStatus.ACTIVE,
        endsAt: { lte: now },
      },
      data: { status: PromotionStatus.EXPIRED },
    });
    return { expiredCount: res.count };
  }
}

@Controller('promotions')
export class PromotionsController {
  constructor(private readonly promotions: PromotionsService) {}

  @Public()
  @Get('packages')
  listPackages() {
    return this.promotions.listActivePackages();
  }

  @Post('purchase')
  purchase(@CurrentUser() user: AuthenticatedUser, @Body() dto: PurchaseBoostDto) {
    return this.promotions.purchaseBoost(user.id, dto);
  }

  @Get('mine/analytics')
  myAnalytics(@CurrentUser() user: AuthenticatedUser) {
    return this.promotions.getOwnerAnalytics(user.id);
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/packages/:id')
  updatePackage(
    @Param('id') id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdatePromotionPackageDto
  ) {
    return this.promotions.updatePackage(id, admin, dto);
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/expire-elapsed')
  expireElapsed() {
    return this.promotions.expireElapsedPromotions();
  }
}

@Module({
  imports: [PaymentsModule],
  controllers: [PromotionsController],
  providers: [
    PromotionsService,
    { provide: PAYMENT_PROVIDER_TOKEN, useClass: SandboxMockPaymentProvider },
  ],
  exports: [PromotionsService],
})
export class PromotionsModule {}
