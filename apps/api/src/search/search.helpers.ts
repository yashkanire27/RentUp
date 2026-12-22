import {
  AvailabilityBlockType,
  ListingStatus,
  Prisma,
  PromotionStatus,
  VerificationStatus,
} from '@prisma/client';
import { SearchListingsQueryDto } from './search.dto';

/**
 * Builds the authoritative Prisma WHERE clause for public discovery.
 * Unapproved, paused, rejected, removed, or soft-deleted listings are ALWAYS excluded.
 */
export function buildSearchListingsWhere(
  query: SearchListingsQueryDto
): Prisma.ListingWhereInput {
  const where: Prisma.ListingWhereInput = {
    status: ListingStatus.APPROVED,
    deletedAt: null,
  };

  if (query.city?.trim()) {
    where.city = { equals: query.city.trim(), mode: 'insensitive' };
  }

  if (query.category?.trim()) {
    where.category = { slug: query.category.trim(), isActive: true };
  }

  if (query.subcategory?.trim()) {
    where.subcategory = { slug: query.subcategory.trim(), isActive: true };
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.dailyRatePaise = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
    };
  }

  if (query.duration !== undefined) {
    where.minRentalDays = { lte: query.duration };
    where.maxRentalDays = { gte: query.duration };
  }

  if (query.minRating !== undefined) {
    where.avgRating = { gte: query.minRating };
  }

  if (query.verifiedOwner === 'true') {
    where.owner = {
      ownerVerification: {
        status: VerificationStatus.VERIFIED,
      },
    };
  }

  if (query.q?.trim()) {
    const term = query.q.trim();
    where.OR = [
      { title: { contains: term, mode: 'insensitive' } },
      { description: { contains: term, mode: 'insensitive' } },
      { localityArea: { contains: term, mode: 'insensitive' } },
      { subcategory: { name: { contains: term, mode: 'insensitive' } } },
    ];
  }

  if (query.startDate && query.endDate) {
    const start = new Date(query.startDate);
    const end = new Date(query.endDate);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end >= start) {
      where.availability = {
        none: {
          blockType: {
            in: [AvailabilityBlockType.OWNER_BLOCK, AvailabilityBlockType.BOOKING_CONFIRMED],
          },
          startDate: { lte: end },
          endDate: { gte: start },
        },
      };
    }
  }

  return where;
}

export function buildSearchOrderBy(
  sort?: SearchListingsQueryDto['sort']
): Prisma.ListingOrderByWithRelationInput[] {
  switch (sort) {
    case 'price_asc':
      return [{ dailyRatePaise: 'asc' }];
    case 'price_desc':
      return [{ dailyRatePaise: 'desc' }];
    case 'newest':
      return [{ createdAt: 'desc' }];
    default:
      return [{ avgRating: 'desc' }, { viewsCount: 'desc' }, { createdAt: 'desc' }];
  }
}

/**
 * Strips all private owner fields (exact street address, pincode, phone, KYC refs)
 * before returning a listing on public discovery/detail endpoints.
 */
export function serializePublicListing(raw: {
  id: string;
  title: string;
  slug: string;
  description: string;
  city: string;
  localityArea: string;
  condition: string;
  includedAccessoriesJson: unknown;
  replacementValuePaise: number;
  dailyRatePaise: number;
  weekendRatePaise: number | null;
  weeklyRatePaise: number | null;
  minRentalDays: number;
  maxRentalDays: number;
  securityDepositPaise: number;
  avgRating: unknown;
  reviewCount: number;
  createdAt: Date;
  category: { name: string; slug: string };
  subcategory: { name: string; slug: string };
  images: Array<{ url: string; altText: string | null; isPrimary: boolean }>;
  attributes?: Array<{ attributeKey: string; attributeValue: string }>;
  promotions?: Array<{ status: PromotionStatus; endsAt: Date | null }>;
  owner: {
    profile: {
      fullName: string;
      displayName: string | null;
      avatarUrl: string | null;
      ratingAsOwner: unknown;
      reviewCountOwner: number;
    } | null;
    ownerVerification: { status: VerificationStatus } | null;
    createdAt: Date;
  };
}) {
  const now = Date.now();
  const hasActiveBoost = (raw.promotions ?? []).some(
    (p) => p.status === PromotionStatus.ACTIVE && (!p.endsAt || p.endsAt.getTime() > now)
  );

  return {
    id: raw.id,
    slug: raw.slug,
    title: raw.title,
    description: raw.description,
    city: raw.city,
    localityArea: raw.localityArea, // approximate area ONLY — exact address omitted
    condition: raw.condition,
    includedAccessories: Array.isArray(raw.includedAccessoriesJson)
      ? raw.includedAccessoriesJson
      : [],
    replacementValuePaise: raw.replacementValuePaise,
    dailyRatePaise: raw.dailyRatePaise,
    weekendRatePaise: raw.weekendRatePaise,
    weeklyRatePaise: raw.weeklyRatePaise,
    minRentalDays: raw.minRentalDays,
    maxRentalDays: raw.maxRentalDays,
    securityDepositPaise: raw.securityDepositPaise,
    rating: Number(raw.avgRating),
    reviewCount: raw.reviewCount,
    categoryName: raw.category.name,
    categorySlug: raw.category.slug,
    subcategory: raw.subcategory.name,
    subcategorySlug: raw.subcategory.slug,
    imageUrl: raw.images.find((i) => i.isPrimary)?.url ?? raw.images[0]?.url ?? null,
    galleryUrls: raw.images.map((i) => i.url),
    attributes: Object.fromEntries(
      (raw.attributes ?? []).map((a) => [a.attributeKey, a.attributeValue])
    ),
    isSponsored: hasActiveBoost,
    isFeatured: hasActiveBoost,
    owner: {
      name: raw.owner.profile?.displayName || raw.owner.profile?.fullName || 'Owner',
      avatarUrl: raw.owner.profile?.avatarUrl ?? null,
      verificationStatus: raw.owner.ownerVerification?.status ?? VerificationStatus.UNVERIFIED,
      rating: Number(raw.owner.profile?.ratingAsOwner ?? 0),
      reviewCount: raw.owner.profile?.reviewCountOwner ?? 0,
      memberSince: raw.owner.createdAt.getUTCFullYear().toString(),
    },
    createdAt: raw.createdAt.toISOString(),
  };
}
