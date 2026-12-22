import { ListingStatus, PromotionStatus, VerificationStatus } from '@prisma/client';
import {
  buildSearchListingsWhere,
  buildSearchOrderBy,
  serializePublicListing,
} from './search.helpers';

describe('Search query builder & public privacy serializer', () => {
  it('ALWAYS restricts public search to APPROVED and non-deleted listings', () => {
    const where = buildSearchListingsWhere({ city: 'Mumbai', category: 'clothing-fashion' });
    expect(where.status).toBe(ListingStatus.APPROVED);
    expect(where.deletedAt).toBeNull();
    expect(where.city).toEqual({ equals: 'Mumbai', mode: 'insensitive' });
  });

  it('adds overlapping availability exclusion when startDate and endDate are supplied', () => {
    const where = buildSearchListingsWhere({
      startDate: '2026-12-25',
      endDate: '2026-12-28',
    });
    expect(where.availability).toBeDefined();
  });

  it('supports price and verifiedOwner filters & sorting', () => {
    const where = buildSearchListingsWhere({
      minPrice: 20000,
      maxPrice: 90000,
      verifiedOwner: 'true',
      minRating: 4,
    });
    expect(where.dailyRatePaise).toEqual({ gte: 20000, lte: 90000 });
    expect(where.owner).toBeDefined();
    expect(buildSearchOrderBy('price_asc')).toEqual([{ dailyRatePaise: 'asc' }]);
    expect(buildSearchOrderBy('newest')).toEqual([{ createdAt: 'desc' }]);
  });

  it('strips exact owner address fields and marks active promotion as sponsored', () => {
    const serialized = serializePublicListing({
      id: 'l-1',
      title: 'Test Sherwani',
      slug: 'test-sherwani',
      description: 'desc',
      city: 'Mumbai',
      localityArea: 'Bandra West',
      condition: 'NEW_LIKE',
      includedAccessoriesJson: ['Stole'],
      replacementValuePaise: 850000,
      dailyRatePaise: 65000,
      weekendRatePaise: null,
      weeklyRatePaise: null,
      minRentalDays: 1,
      maxRentalDays: 7,
      securityDepositPaise: 200000,
      avgRating: 4.8,
      reviewCount: 10,
      createdAt: new Date('2026-12-01T00:00:00Z'),
      category: { name: 'Clothing & Fashion', slug: 'clothing-fashion' },
      subcategory: { name: 'Sherwanis', slug: 'sherwanis' },
      images: [{ url: '/images/sherwani.svg', altText: 's', isPrimary: true }],
      promotions: [
        { status: PromotionStatus.ACTIVE, endsAt: new Date(Date.now() + 86400000) },
      ],
      owner: {
        createdAt: new Date('2025-01-01T00:00:00Z'),
        profile: {
          fullName: 'Rohan D',
          displayName: 'Rohan',
          avatarUrl: null,
          ratingAsOwner: 4.9,
          reviewCountOwner: 12,
        },
        ownerVerification: { status: VerificationStatus.VERIFIED },
      },
    }) as Record<string, unknown>;

    expect(serialized.localityArea).toBe('Bandra West');
    expect(serialized.addressLine1).toBeUndefined();
    expect(serialized.pincode).toBeUndefined();
    expect(serialized.isSponsored).toBe(true);
  });
});
