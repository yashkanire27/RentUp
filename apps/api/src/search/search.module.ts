import {
  Controller,
  Delete,
  Get,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { AvailabilityBlockType, ListingStatus, PromotionStatus } from '@prisma/client';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SearchListingsQueryDto } from './search.dto';
import {
  buildSearchListingsWhere,
  buildSearchOrderBy,
  serializePublicListing,
} from './search.helpers';

@Controller()
export class SearchController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('search/listings')
  async searchListings(@Query() query: SearchListingsQueryDto) {
    await this.prisma.assertConnected();
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = buildSearchListingsWhere(query);
    const orderBy = buildSearchOrderBy(query.sort);

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.listing.count({ where }),
      this.prisma.listing.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          category: { select: { name: true, slug: true } },
          subcategory: { select: { name: true, slug: true } },
          images: { orderBy: { sortOrder: 'asc' }, select: { url: true, altText: true, isPrimary: true } },
          promotions: {
            where: { status: PromotionStatus.ACTIVE, endsAt: { gt: new Date() } },
            select: { status: true, endsAt: true },
          },
          owner: {
            select: {
              createdAt: true,
              profile: {
                select: {
                  fullName: true,
                  displayName: true,
                  avatarUrl: true,
                  ratingAsOwner: true,
                  reviewCountOwner: true,
                },
              },
              ownerVerification: { select: { status: true } },
            },
          },
        },
      }),
    ]);

    const items = rows
      .map((r) => serializePublicListing(r))
      .sort((a, b) => Number(b.isSponsored) - Number(a.isSponsored));

    return {
      items,
      meta: { page, limit, total },
    };
  }

  @Public()
  @Get('listings/:id')
  async getPublicListingDetail(@Param('id') id: string) {
    await this.prisma.assertConnected();

    const listing = await this.prisma.listing.findFirst({
      where: {
        id,
        status: ListingStatus.APPROVED,
        deletedAt: null,
      },
      include: {
        category: { select: { name: true, slug: true } },
        subcategory: { select: { name: true, slug: true } },
        images: { orderBy: { sortOrder: 'asc' }, select: { url: true, altText: true, isPrimary: true } },
        attributes: { select: { attributeKey: true, attributeValue: true } },
        promotions: {
          where: { status: PromotionStatus.ACTIVE, endsAt: { gt: new Date() } },
          select: { status: true, endsAt: true },
        },
        availability: {
          where: {
            blockType: {
              in: [AvailabilityBlockType.OWNER_BLOCK, AvailabilityBlockType.BOOKING_CONFIRMED],
            },
            endDate: { gte: new Date() },
          },
          select: { startDate: true, endDate: true },
        },
        reviews: {
          where: { isHidden: false },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            rating: true,
            comment: true,
            createdAt: true,
            reviewer: { select: { profile: { select: { displayName: true, fullName: true } } } },
          },
        },
        owner: {
          select: {
            createdAt: true,
            profile: {
              select: {
                fullName: true,
                displayName: true,
                avatarUrl: true,
                ratingAsOwner: true,
                reviewCountOwner: true,
              },
            },
            ownerVerification: { select: { status: true } },
          },
        },
      },
    });

    if (!listing) {
      throw new NotFoundException({
        code: 'LISTING_NOT_FOUND',
        message: 'Listing not found or not currently available.',
      });
    }

    // Best-effort view count increment
    this.prisma.listing
      .update({ where: { id }, data: { viewsCount: { increment: 1 } } })
      .catch(() => undefined);

    return {
      listing: serializePublicListing(listing),
      blockedDateRanges: listing.availability,
      reviews: listing.reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        reviewerName: r.reviewer.profile?.displayName || r.reviewer.profile?.fullName || 'Renter',
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  @Get('users/me/saved')
  async listSaved(@CurrentUser() user: AuthenticatedUser) {
    await this.prisma.assertConnected();
    const rows = await this.prisma.savedListing.findMany({
      where: { userId: user.id, listing: { status: ListingStatus.APPROVED, deletedAt: null } },
      include: {
        listing: {
          include: {
            category: { select: { name: true, slug: true } },
            subcategory: { select: { name: true, slug: true } },
            images: { orderBy: { sortOrder: 'asc' }, select: { url: true, altText: true, isPrimary: true } },
            owner: {
              select: {
                createdAt: true,
                profile: {
                  select: {
                    fullName: true,
                    displayName: true,
                    avatarUrl: true,
                    ratingAsOwner: true,
                    reviewCountOwner: true,
                  },
                },
                ownerVerification: { select: { status: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { items: rows.map((r) => serializePublicListing(r.listing)) };
  }

  @Post('users/me/saved/:listingId')
  async saveListing(
    @CurrentUser() user: AuthenticatedUser,
    @Param('listingId') listingId: string
  ) {
    await this.prisma.assertConnected();
    const exists = await this.prisma.listing.findFirst({
      where: { id: listingId, status: ListingStatus.APPROVED, deletedAt: null },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException({ code: 'LISTING_NOT_FOUND', message: 'Listing not found.' });
    }
    await this.prisma.savedListing.upsert({
      where: { userId_listingId: { userId: user.id, listingId } },
      update: {},
      create: { userId: user.id, listingId },
    });
    return { saved: true };
  }

  @Delete('users/me/saved/:listingId')
  async unsaveListing(
    @CurrentUser() user: AuthenticatedUser,
    @Param('listingId') listingId: string
  ) {
    await this.prisma.assertConnected();
    await this.prisma.savedListing.deleteMany({
      where: { userId: user.id, listingId },
    });
    return { saved: false };
  }
}

@Module({
  controllers: [SearchController],
})
export class SearchModule {}
