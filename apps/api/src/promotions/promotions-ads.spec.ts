import { ListingStatus } from '@prisma/client';
import {
  assertListingEligibleForBoost,
  computePromotionWindow,
} from './promotions.module';
import { isAdAllowedOnPage } from '../ads/ads.module';

describe('Listing boost eligibility & sensitive-page ad guard', () => {
  it('permits boosting ONLY APPROVED listings', () => {
    expect(() => assertListingEligibleForBoost(ListingStatus.APPROVED)).not.toThrow();
    expect(() => assertListingEligibleForBoost(ListingStatus.DRAFT)).toThrow(/APPROVED/);
    expect(() => assertListingEligibleForBoost(ListingStatus.PENDING_APPROVAL)).toThrow(/APPROVED/);
    expect(() => assertListingEligibleForBoost(ListingStatus.REJECTED)).toThrow(/APPROVED/);
    expect(() => assertListingEligibleForBoost(ListingStatus.PAUSED)).toThrow(/APPROVED/);
  });

  it('computes exact 3/7/15-day boost duration windows', () => {
    const start = new Date('2026-12-22T00:00:00.000Z');
    expect(computePromotionWindow(start, 3).endsAt.toISOString()).toBe('2026-12-25T00:00:00.000Z');
    expect(computePromotionWindow(start, 7).endsAt.toISOString()).toBe('2026-12-29T00:00:00.000Z');
    expect(computePromotionWindow(start, 15).endsAt.toISOString()).toBe('2027-01-06T00:00:00.000Z');
  });

  it('blocks ads on checkout, payment, chat, dispute & booking confirmation pages', () => {
    expect(isAdAllowedOnPage('home')).toBe(true);
    expect(isAdAllowedOnPage('explore')).toBe(true);
    expect(isAdAllowedOnPage('categories')).toBe(true);

    expect(isAdAllowedOnPage('checkout')).toBe(false);
    expect(isAdAllowedOnPage('payment')).toBe(false);
    expect(isAdAllowedOnPage('chat')).toBe(false);
    expect(isAdAllowedOnPage('messages/123')).toBe(false);
    expect(isAdAllowedOnPage('disputes/abc')).toBe(false);
    expect(isAdAllowedOnPage('booking-confirm')).toBe(false);
    expect(isAdAllowedOnPage(undefined)).toBe(false);
  });
});
