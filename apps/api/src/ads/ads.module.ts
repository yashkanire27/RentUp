import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AdEventType, AdvertiserStatus, CampaignStatus } from '@prisma/client';
import {
  IsDateString,
  IsEmail,
  IsEnum,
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

// Sensitive pages where advertisements are STRICTLY PROHIBITED
const AD_BLOCKED_PAGE_PATTERNS = [
  'checkout',
  'payment',
  'chat',
  'message',
  'dispute',
  'booking-confirm',
  'booking_confirm',
  'bookings',
];

export function isAdAllowedOnPage(pageContext?: string): boolean {
  if (!pageContext) return false;
  const lower = pageContext.toLowerCase();
  return !AD_BLOCKED_PAGE_PATTERNS.some((blocked) => lower.includes(blocked));
}

export class CreateAdvertiserDto {
  @IsString()
  companyName!: string;

  @IsString()
  contactName!: string;

  @IsEmail()
  contactEmail!: string;

  @IsOptional()
  @IsString()
  gstin?: string;
}

export class CreateCampaignDto {
  @IsUUID()
  advertiserId!: string;

  @IsUUID()
  placementId!: string;

  @IsString()
  title!: string;

  @IsString()
  creativeUrl!: string;

  @IsString()
  targetUrl!: string;

  @IsDateString()
  startsAt!: string;

  @IsDateString()
  endsAt!: string;

  @IsInt()
  @Min(100)
  budgetPaise!: number;
}

export class UpdateCampaignStatusDto {
  @IsEnum(CampaignStatus)
  status!: CampaignStatus;
}

export class TrackAdEventDto {
  @IsEnum(AdEventType)
  eventType!: AdEventType;

  @IsOptional()
  @IsString()
  city?: string;
}

@Controller('ads')
export class AdsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('slot/:slotKey')
  async getSlotAd(
    @Param('slotKey') slotKey: string,
    @Query('page') pageContext?: string,
    @Query('city') city?: string
  ) {
    if (!isAdAllowedOnPage(pageContext)) {
      return { ad: null, blockedReason: 'ADS_PROHIBITED_ON_SENSITIVE_PAGE' };
    }
    if (process.env.ADS_ENABLED !== 'true') {
      return { ad: null, blockedReason: 'ADS_DISABLED' };
    }

    await this.prisma.assertConnected();
    const now = new Date();
    const placement = await this.prisma.adPlacement.findUnique({
      where: { slotKey },
      include: {
        campaigns: {
          where: {
            status: CampaignStatus.ACTIVE,
            startsAt: { lte: now },
            endsAt: { gte: now },
            advertiser: { status: AdvertiserStatus.APPROVED },
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!placement || !placement.isActive || !placement.isEligiblePage) {
      return { ad: null };
    }

    const campaign = placement.campaigns[0] ?? null;
    if (!campaign) return { ad: null };

    const targets = Array.isArray(campaign.cityTargetingJson)
      ? (campaign.cityTargetingJson as string[])
      : [];
    if (city && targets.length > 0 && !targets.includes(city)) {
      return { ad: null };
    }

    return {
      ad: {
        campaignId: campaign.id,
        title: campaign.title,
        creativeUrl: campaign.creativeUrl,
        targetUrl: campaign.targetUrl,
        label: 'Sponsored',
        provider: placement.provider,
      },
    };
  }

  @Public()
  @Post(':campaignId/event')
  async trackEvent(
    @Param('campaignId') campaignId: string,
    @Body() dto: TrackAdEventDto
  ) {
    await this.prisma.assertConnected();
    await this.prisma.$transaction([
      this.prisma.adEvent.create({
        data: { campaignId, eventType: dto.eventType, city: dto.city },
      }),
      this.prisma.adCampaign.update({
        where: { id: campaignId },
        data:
          dto.eventType === AdEventType.CLICK
            ? { clicksCount: { increment: 1 } }
            : { impressionsCount: { increment: 1 } },
      }),
    ]);
    return { tracked: true };
  }

  @Roles(UserRole.ADMIN)
  @Get('admin/advertisers')
  async listAdvertisers() {
    await this.prisma.assertConnected();
    const advertisers = await this.prisma.advertiser.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { campaigns: true } } },
    });
    return { advertisers };
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/advertisers')
  async createAdvertiser(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: CreateAdvertiserDto
  ) {
    await this.prisma.assertConnected();
    const [advertiser] = await this.prisma.$transaction([
      this.prisma.advertiser.create({
        data: {
          companyName: dto.companyName.trim(),
          contactName: dto.contactName.trim(),
          contactEmail: dto.contactEmail.toLowerCase().trim(),
          gstin: dto.gstin?.trim(),
          status: AdvertiserStatus.APPROVED,
          approvedBy: admin.id,
        },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: admin.id,
          actorRole: admin.role,
          action: 'ADVERTISER_APPROVED',
          entityType: 'advertiser',
          entityId: dto.companyName.trim(),
        },
      }),
    ]);
    return { advertiser };
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/campaigns')
  async createCampaign(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: CreateCampaignDto
  ) {
    await this.prisma.assertConnected();
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    if (endsAt <= startsAt) {
      throw new BadRequestException({
        code: 'INVALID_SCHEDULE',
        message: 'Campaign end date must be after start date.',
      });
    }

    const [campaign] = await this.prisma.$transaction([
      this.prisma.adCampaign.create({
        data: {
          advertiserId: dto.advertiserId,
          placementId: dto.placementId,
          title: dto.title.trim(),
          creativeUrl: dto.creativeUrl.trim(),
          targetUrl: dto.targetUrl.trim(),
          startsAt,
          endsAt,
          budgetPaise: dto.budgetPaise,
          status: CampaignStatus.PENDING_APPROVAL,
          reviewedBy: admin.id,
        },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: admin.id,
          actorRole: admin.role,
          action: 'AD_CAMPAIGN_CREATED',
          entityType: 'ad_campaign',
          entityId: dto.title.trim(),
        },
      }),
    ]);
    return { campaign };
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/campaigns/:id/status')
  async updateCampaignStatus(
    @Param('id') id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdateCampaignStatusDto
  ) {
    await this.prisma.assertConnected();
    const existing = await this.prisma.adCampaign.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException({ code: 'CAMPAIGN_NOT_FOUND', message: 'Campaign not found.' });

    const [campaign] = await this.prisma.$transaction([
      this.prisma.adCampaign.update({
        where: { id },
        data: { status: dto.status, reviewedBy: admin.id },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: admin.id,
          actorRole: admin.role,
          action: `AD_CAMPAIGN_${dto.status}`,
          entityType: 'ad_campaign',
          entityId: id,
          beforeJson: { status: existing.status },
          afterJson: { status: dto.status },
        },
      }),
    ]);
    return { campaign };
  }
}

@Module({
  controllers: [AdsController],
})
export class AdsModule {}
