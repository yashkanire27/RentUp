import { ListingStatus } from '@rentup/shared';
import {
  assertListingBusinessRules,
  assertValidListingTransition,
  calculateDepositBoundsPaise,
} from './listing-rules';

const basePolicy = {
  depositMinBps: 1500, // 15%
  depositRecommendedBps: 2500, // 25%
  depositMaxBps: 5000, // 50%
};

const validBase = {
  title: 'Ivory Embroidered Sherwani (Size L)',
  description: 'Worn once for a family wedding, freshly dry-cleaned with matching stole.',
  categorySlug: 'clothing-fashion',
  replacementValuePaise: 850000, // ₹8,500
  securityDepositPaise: 200000, // ₹2,000 (~23.5%)
  dailyRatePaise: 65000, // ₹650
  minRentalDays: 1,
  maxRentalDays: 7,
  depositPolicy: basePolicy,
};

describe('Listing business rules', () => {
  it('accepts a valid listing within ₹15,000 and deposit bounds', () => {
    expect(() => assertListingBusinessRules(validBase)).not.toThrow();
  });

  it('accepts an item at the exact ₹15,000 ceiling', () => {
    expect(() =>
      assertListingBusinessRules({
        ...validBase,
        replacementValuePaise: 1500000,
        securityDepositPaise: 300000,
      })
    ).not.toThrow();
  });

  it('rejects a ₹20,000 item with no admin override', () => {
    expect(() =>
      assertListingBusinessRules({
        ...validBase,
        replacementValuePaise: 2000000,
        securityDepositPaise: 400000,
      })
    ).toThrow(/15,000/);
  });

  it('rejects zero security deposit', () => {
    expect(() =>
      assertListingBusinessRules({
        ...validBase,
        securityDepositPaise: 0,
      })
    ).toThrow(/non-zero/);
  });

  it('rejects deposit exceeding replacement value', () => {
    expect(() =>
      assertListingBusinessRules({
        ...validBase,
        securityDepositPaise: 900000,
      })
    ).toThrow(/cannot exceed/);
  });

  it('rejects deposit below category minimum policy', () => {
    expect(() =>
      assertListingBusinessRules({
        ...validBase,
        securityDepositPaise: 50000, // ₹500 < 15% of ₹8,500 (₹1,275)
      })
    ).toThrow(/between/);
  });

  it('computes accurate category deposit bounds', () => {
    const b = calculateDepositBoundsPaise(1000000, basePolicy);
    expect(b).toEqual({
      minPaise: 150000,
      recommendedPaise: 250000,
      maxPaise: 500000,
    });
  });

  it('blocks restricted electronics (iPhone, laptop, drone, PS5, DSLR)', () => {
    expect(() =>
      assertListingBusinessRules({
        ...validBase,
        categorySlug: 'electronics-gadgets',
        title: 'Apple iPhone 14 slightly used',
      })
    ).toThrow(/Restricted electronics/);

    expect(() =>
      assertListingBusinessRules({
        ...validBase,
        categorySlug: 'electronics-gadgets',
        title: 'Compact DJI Mini 3 drone for weekend',
      })
    ).toThrow(/Restricted electronics/);
  });

  it('allows eligible affordable electronics like Bluetooth speakers', () => {
    expect(() =>
      assertListingBusinessRules({
        ...validBase,
        categorySlug: 'electronics-gadgets',
        title: 'Portable Bluetooth Party Speaker 40W',
        description: 'Great sound for home gatherings and small terrace parties.',
      })
    ).not.toThrow();
  });

  it('enforces valid moderation status transitions', () => {
    expect(() =>
      assertValidListingTransition(ListingStatus.DRAFT, ListingStatus.PENDING_APPROVAL)
    ).not.toThrow();
    expect(() =>
      assertValidListingTransition(ListingStatus.DRAFT, ListingStatus.APPROVED)
    ).toThrow(/cannot transition/);
    expect(() =>
      assertValidListingTransition(ListingStatus.PENDING_APPROVAL, ListingStatus.APPROVED)
    ).not.toThrow();
    expect(() =>
      assertValidListingTransition(ListingStatus.REMOVED, ListingStatus.APPROVED)
    ).toThrow(/cannot transition/);
  });
});
