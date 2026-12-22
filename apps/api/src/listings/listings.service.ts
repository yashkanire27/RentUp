import { randomBytes } from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AvailabilityBlockType } from '@prisma/client';
import { ListingStatus, UserRole } from '@rentup/shared';
import { PrismaService } from '../prisma/prisma.service';
import { VerificationService } from '../verification/verification.service';
import {
  BlockAvailabilityDto,
  CreateListingDto,
  ModerateListingDto,
  UpdateListingDto,
} from './dto/listings.dto';
import {
  assertListingBusinessRules,
  assertValidListingTransition,
} from './listing-rules';

function makeSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return `${base}-${randomBytes(4).toString('hex')}`;
}

@Injectable()
export class ListingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly verificationService: VerificationService
  ) {}

  async createDraft(ownerId: string, dto: CreateListingDto) {
    await this.prisma.assertConnected();

    const [category, subcategory, address] = await Promise.all([
      this.prisma.category.findFirst({ where: { id: dto.categoryId, isActive: true } }),
      this.prisma.subcategory.findFirst({
        where: { id: dto.subcategoryId, categoryId: dto.categoryId, isActive: true },
      }),
      this.prisma.address.findFirst({
        where: { id: dto.addressId, userId: ownerId, deletedAt: null },
      }),
    ]);

    if (!category || !subcategory) {
      throw new BadRequestException({
        code: 'INVALID_CATEGORY',
        message: 'Selected category or subcategory is invalid or inactive.',
      });
    }
    if (subcategory.isRestricted) {
      throw new BadRequestException({
        code: 'SUBCATEGORY_RESTRICTED',
        message: subcategory.restrictionReason || 'This subcategory is not currently permitted.',
      });
    }
    if (!address) {
      throw new BadRequestException({
        code: 'INVALID_ADDRESS',
        message: 'Pickup address not found for this account.',
      });
    }

    const minDays = dto.minRentalDays ?? 1;
    const maxDays = dto.maxRentalDays ?? 14;

    assertListingBusinessRules({
      title: dto.title,
      description: dto.description,
      categorySlug: category.slug,
      replacementValuePaise: dto.replacementValuePaise,
      securityDepositPaise: dto.securityDepositPaise,
      dailyRatePaise: dto.dailyRatePaise,
      minRentalDays: minDays,
      maxRentalDays: maxDays,
      depositPolicy: category,
    });

    const attributeEntries = Object.entries(dto.attributes ?? {});

    const listing = await this.prisma.listing.create({
      data: {
        ownerId,
        categoryId: category.id,
        subcategoryId: subcategory.id,
        addressId: address.id,
        city: address.city,
        localityArea: address.localityArea,
        title: dto.title.trim(),
        slug: makeSlug(dto.title),
        description: dto.description.trim(),
        condition: dto.condition,
        includedAccessoriesJson: (dto.includedAccessories ?? []) as Prisma.InputJsonValue,
        replacementValuePaise: dto.replacementValuePaise,
        dailyRatePaise: dto.dailyRatePaise,
        weekendRatePaise: dto.weekendRatePaise,
        weeklyRatePaise: dto.weeklyRatePaise,
        minRentalDays: minDays,
        maxRentalDays: maxDays,
        securityDepositPaise: dto.securityDepositPaise,
        status: ListingStatus.DRAFT,
        attributes: {
          create: attributeEntries.map(([key, value]) => ({
            attributeKey: key.trim(),
            attributeValue: String(value).trim(),
          })),
        },
        images: dto.images?.length
          ? {
              create: dto.images.map((img, index) => ({
                storageKey: img.storageKey,
                url: img.url,
                altText: img.altText ?? dto.title.trim(),
                sortOrder: index,
                isPrimary: index === 0,
              })),
            }
          : undefined,
      },
      include: { images: true, attributes: true, category: true, subcategory: true },
    });

    return { listing };
  }

  async updateListing(ownerId: string, listingId: string, dto: UpdateListingDto) {
    await this.prisma.assertConnected();
    const existing = await this.prisma.listing.findFirst({
      where: { id: listingId, deletedAt: null },
      include: { category: true },
    });

    if (!existing) {
      throw new NotFoundException({ code: 'LISTING_NOT_FOUND', message: 'Listing not found.' });
    }
    if (existing.ownerId !== ownerId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'You can only edit your own listings.' });
    }

    assertListingBusinessRules({
      title: dto.title ?? existing.title,
      description: dto.description ?? existing.description,
      categorySlug: existing.category.slug,
      replacementValuePaise: dto.replacementValuePaise ?? existing.replacementValuePaise,
      securityDepositPaise: dto.securityDepositPaise ?? existing.securityDepositPaise,
      dailyRatePaise: dto.dailyRatePaise ?? existing.dailyRatePaise,
      minRentalDays: dto.minRentalDays ?? existing.minRentalDays,
      maxRentalDays: dto.maxRentalDays ?? existing.maxRentalDays,
      depositPolicy: existing.category,
    });

    // Material edits to an APPROVED listing send it back to PENDING_APPROVAL.
    const nextStatus =
      existing.status === ListingStatus.APPROVED ? ListingStatus.PENDING_APPROVAL : existing.status;

    const updated = await this.prisma.listing.update({
      where: { id: listingId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.condition !== undefined ? { condition: dto.condition } : {}),
        ...(dto.replacementValuePaise !== undefined
          ? { replacementValuePaise: dto.replacementValuePaise }
          : {}),
        ...(dto.dailyRatePaise !== undefined ? { dailyRatePaise: dto.dailyRatePaise } : {}),
        ...(dto.securityDepositPaise !== undefined
          ? { securityDepositPaise: dto.securityDepositPaise }
          : {}),
        ...(dto.minRentalDays !== undefined ? { minRentalDays: dto.minRentalDays } : {}),
        ...(dto.maxRentalDays !== undefined ? { maxRentalDays: dto.maxRentalDays } : {}),
        ...(dto.includedAccessories !== undefined
          ? { includedAccessoriesJson: dto.includedAccessories as Prisma.InputJsonValue }
          : {}),
        status: nextStatus,
      },
      include: { images: true, attributes: true },
    });

    return { listing: updated };
  }

  async submitForApproval(ownerId: string, listingId: string) {
    await this.prisma.assertConnected();
    // Gate: owner cannot publish without complete KYC, address, photo, payout & policies
    await this.verificationService.assertOwnerCanPublish(ownerId);

    const existing = await this.prisma.listing.findFirst({
      where: { id: listingId, deletedAt: null },
      include: { category: true },
    });
    if (!existing) {
      throw new NotFoundException({ code: 'LISTING_NOT_FOUND', message: 'Listing not found.' });
    }
    if (existing.ownerId !== ownerId) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Not your listing.' });
    }

    assertValidListingTransition(existing.status as ListingStatus, ListingStatus.PENDING_APPROVAL);
    assertListingBusinessRules({
      title: existing.title,
      description: existing.description,
      categorySlug: existing.category.slug,
      replacementValuePaise: existing.replacementValuePaise,
      securityDepositPaise: existing.securityDepositPaise,
      dailyRatePaise: existing.dailyRatePaise,
      minRentalDays: existing.minRentalDays,
      maxRentalDays: existing.maxRentalDays,
      depositPolicy: existing.category,
    });

    const listing = await this.prisma.listing.update({
      where: { id: listingId },
      data: { status: ListingStatus.PENDING_APPROVAL, rejectionReason: null },
    });
    return { listing };
  }

  async pauseListing(ownerId: string, listingId: string) {
    await this.prisma.assertConnected();
    const existing = await this.prisma.listing.findFirst({
      where: { id: listingId, ownerId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException({ code: 'LISTING_NOT_FOUND', message: 'Listing not found.' });
    }
    assertValidListingTransition(existing.status as ListingStatus, ListingStatus.PAUSED);
    const listing = await this.prisma.listing.update({
      where: { id: listingId },
      data: { status: ListingStatus.PAUSED },
    });
    return { listing };
  }

  async softDeleteListing(ownerId: string, listingId: string) {
    await this.prisma.assertConnected();
    const existing = await this.prisma.listing.findFirst({
      where: { id: listingId, ownerId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException({ code: 'LISTING_NOT_FOUND', message: 'Listing not found.' });
    }
    const activeBookings = await this.prisma.booking.count({
      where: {
        listingId,
        status: {
          in: [
            'ACCEPTED',
            'PAYMENT_PENDING',
            'CONFIRMED',
            'READY_FOR_HANDOVER',
            'ACTIVE',
            'RETURN_PENDING',
            'INSPECTION_PENDING',
            'DISPUTED',
          ],
        },
      },
    });
    if (activeBookings > 0) {
      throw new BadRequestException({
        code: 'LISTING_HAS_ACTIVE_BOOKINGS',
        message: 'Cannot remove a listing with active or upcoming bookings.',
      });
    }

    await this.prisma.listing.update({
      where: { id: listingId },
      data: { status: ListingStatus.REMOVED, deletedAt: new Date() },
    });
    return { removed: true };
  }

  async listMine(ownerId: string) {
    await this.prisma.assertConnected();
    const listings = await this.prisma.listing.findMany({
      where: { ownerId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        category: { select: { name: true, slug: true, commissionRateBps: true } },
        subcategory: { select: { name: true } },
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
        _count: { select: { bookings: true } },
      },
    });
    return { listings };
  }

  async blockAvailability(ownerId: string, listingId: string, dto: BlockAvailabilityDto) {
    await this.prisma.assertConnected();
    const listing = await this.prisma.listing.findFirst({
      where: { id: listingId, ownerId, deletedAt: null },
    });
    if (!listing) {
      throw new NotFoundException({ code: 'LISTING_NOT_FOUND', message: 'Listing not found.' });
    }
    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    if (end < start) {
      throw new BadRequestException({
        code: 'INVALID_DATE_RANGE',
        message: 'End date must be on or after start date.',
      });
    }
    const block = await this.prisma.listingAvailability.create({
      data: {
        listingId,
        startDate: start,
        endDate: end,
        blockType: AvailabilityBlockType.OWNER_BLOCK,
      },
    });
    return { block };
  }

  async moderateListing(
    listingId: string,
    admin: { id: string; role: UserRole },
    dto: ModerateListingDto
  ) {
    await this.prisma.assertConnected();
    const existing = await this.prisma.listing.findFirst({
      where: { id: listingId, deletedAt: null },
      include: { category: true },
    });
    if (!existing) {
      throw new NotFoundException({ code: 'LISTING_NOT_FOUND', message: 'Listing not found.' });
    }

    assertValidListingTransition(existing.status as ListingStatus, dto.decision);

    if (dto.decision === ListingStatus.APPROVED) {
      // No admin override: re-enforce ₹15,000 cap, non-zero deposit & electronics rules
      assertListingBusinessRules({
        title: existing.title,
        description: existing.description,
        categorySlug: existing.category.slug,
        replacementValuePaise: existing.replacementValuePaise,
        securityDepositPaise: existing.securityDepositPaise,
        dailyRatePaise: existing.dailyRatePaise,
        minRentalDays: existing.minRentalDays,
        maxRentalDays: existing.maxRentalDays,
        depositPolicy: existing.category,
      });
    }

    if (dto.decision === ListingStatus.REJECTED && !dto.rejectionReason?.trim()) {
      throw new BadRequestException({
        code: 'REJECTION_REASON_REQUIRED',
        message: 'Rejection reason is required.',
      });
    }

    const [listing] = await this.prisma.$transaction([
      this.prisma.listing.update({
        where: { id: listingId },
        data: {
          status: dto.decision,
          moderatedBy: admin.id,
          moderatedAt: new Date(),
          rejectionReason:
            dto.decision === ListingStatus.REJECTED ? dto.rejectionReason?.trim() : null,
        },
      }),
      this.prisma.adminAuditLog.create({
        data: {
          actorId: admin.id,
          actorRole: admin.role,
          action: `LISTING_MODERATED_${dto.decision}`,
          entityType: 'listing',
          entityId: listingId,
          beforeJson: { status: existing.status },
          afterJson: {
            status: dto.decision,
            rejectionReason: dto.rejectionReason ?? null,
          },
        },
      }),
    ]);

    return { listing };
  }
}
