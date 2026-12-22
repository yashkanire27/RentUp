import { ListingStatus as PrismaListingStatus, LedgerBucket, ModerationAction } from '@prisma/client';
import {
  BookingStatus,
  ListingStatus,
  VerificationStatus,
} from '@rentup/shared';
import { evaluateOwnerPublishReadiness } from '../verification/verification.service';
import { assertListingBusinessRules, assertValidListingTransition } from '../listings/listing-rules';
import { buildSearchListingsWhere } from '../search/search.helpers';
import {
  assertValidBookingTransition,
  calculateBookingPricing,
  calculateCancellationOutcome,
  canRevealExactPickupAddress,
} from '../bookings/booking-rules';
import {
  buildBookingConfirmationLedgerEntries,
  reconcileOwnerTotals,
} from '../payments/ledger.service';
import {
  computeHmacSha256Hex,
  verifyHmacSha256Hex,
} from '../payments/payment-provider.interface';
import {
  assertDamageClaimAllowed,
  computeDisputeSettlement,
  computeInspectionDeadlineUtc,
  isInspectionExpiredWithoutClaim,
} from '../handover/inspection-timer';
import { analyzeMessageForBypass } from '../moderation/anti-bypass.service';
import { assertListingEligibleForBoost } from '../promotions/promotions.module';
import { isAdAllowedOnPage } from '../ads/ads.module';
import { assertAdminSettingMutable } from '../admin/admin.module';

const defaultDepositPolicy = {
  depositMinBps: 1500,
  depositRecommendedBps: 2500,
  depositMaxBps: 5000,
};

describe('Phase 13 — 17 Critical Marketplace Scenarios (Domain/Logic Verification)', () => {
  it('Scenarios 1 & 2: verified owner readiness & valid listing approval transition', () => {
    const ready = evaluateOwnerPublishReadiness({
      verificationStatus: VerificationStatus.VERIFIED,
      hasAddressVerified: true,
      hasProfilePhoto: true,
      hasVerifiedPayoutAccount: true,
      hasAcceptedOwnerPolicies: true,
    });
    expect(ready.canPublish).toBe(true);

    expect(() =>
      assertListingBusinessRules({
        title: 'Ivory Sherwani (Size L)',
        description: 'Worn once, freshly dry-cleaned silk-blend sherwani with stole.',
        categorySlug: 'clothing-fashion',
        replacementValuePaise: 850000,
        securityDepositPaise: 200000,
        dailyRatePaise: 65000,
        minRentalDays: 1,
        maxRentalDays: 7,
        depositPolicy: defaultDepositPolicy,
      })
    ).not.toThrow();

    expect(() =>
      assertValidListingTransition(ListingStatus.PENDING_APPROVAL, ListingStatus.APPROVED)
    ).not.toThrow();
  });

  it('Scenario 3: rejects ₹20,000 item with NO admin override', () => {
    expect(() =>
      assertListingBusinessRules({
        title: 'High Value Outfit',
        description: 'Expensive designer outfit above the hard cap.',
        categorySlug: 'clothing-fashion',
        replacementValuePaise: 2000000,
        securityDepositPaise: 400000,
        dailyRatePaise: 150000,
        minRentalDays: 1,
        maxRentalDays: 7,
        depositPolicy: defaultDepositPolicy,
      })
    ).toThrow(/15,000/);
    expect(() => assertAdminSettingMutable('policy.hard_limits')).toThrow(/cannot be overridden/);
  });

  it('Scenarios 4, 5, 6, 7: search APPROVED-only, booking pricing, webhook HMAC & confirmation ledger', () => {
    const where = buildSearchListingsWhere({ city: 'Mumbai', startDate: '2026-12-25', endDate: '2026-12-27' });
    expect(where.status).toBe(ListingStatus.APPROVED);
    expect(where.deletedAt).toBeNull();

    expect(() => assertValidBookingTransition(BookingStatus.REQUESTED, BookingStatus.ACCEPTED)).not.toThrow();
    expect(canRevealExactPickupAddress(BookingStatus.PAYMENT_PENDING)).toBe(false);
    expect(canRevealExactPickupAddress(BookingStatus.CONFIRMED)).toBe(true);

    const pricing = calculateBookingPricing({
      dailyRatePaise: 65000,
      rentalDays: 2,
      securityDepositPaise: 200000,
      commissionRateBps: 1500,
    });
    expect(pricing.totalPayablePaise).toBe(330000); // ₹0 renter fee
    expect(pricing.commissionAmountPaise).toBe(19500); // deposit excluded

    const payload = JSON.stringify({ eventType: 'payment.captured', orderId: 'order_sbx_1' });
    const sig = computeHmacSha256Hex(payload, 'whsec_test');
    expect(verifyHmacSha256Hex(payload, sig, 'whsec_test')).toBe(true);

    const ledger = buildBookingConfirmationLedgerEntries({
      bookingId: 'b1',
      paymentId: 'p1',
      renterId: 'r1',
      ownerId: 'o1',
      rentalAmountPaise: pricing.rentalAmountPaise,
      securityDepositPaise: pricing.securityDepositPaise,
      commissionAmountPaise: pricing.commissionAmountPaise,
      ownerNetEarningsPaise: pricing.ownerNetEarningsPaise,
    });
    const totals = reconcileOwnerTotals(ledger.map((e) => ({ bucket: e.bucket, amountPaise: e.amountPaise })));
    expect(totals.netEarningsPaise).toBe(110500);
    expect(ledger.find((e) => e.bucket === LedgerBucket.SECURITY_DEPOSIT)?.amountPaise).toBe(200000);
  });

  it('Scenarios 8, 9, 10, 11, 12, 13: 12h auto-refund timer & evidence-backed damage dispute', () => {
    const returnedAt = new Date('2026-12-22T06:00:00.000Z');
    const deadline = computeInspectionDeadlineUtc(returnedAt);

    expect(
      isInspectionExpiredWithoutClaim({
        inspectionDeadlineAt: deadline,
        now: new Date('2026-12-22T18:01:00.000Z'),
        hasOpenClaim: false,
      })
    ).toBe(true);

    expect(() =>
      assertDamageClaimAllowed({
        inspectionDeadlineAt: deadline,
        now: new Date('2026-12-22T10:00:00.000Z'),
        evidenceKeys: ['private/damage-1.jpg'],
        claimedAmountPaise: 50000,
        depositAmountPaise: 200000,
      })
    ).not.toThrow();

    expect(
      isInspectionExpiredWithoutClaim({
        inspectionDeadlineAt: deadline,
        now: new Date('2026-12-22T20:00:00.000Z'),
        hasOpenClaim: true,
      })
    ).toBe(false);

    expect(
      computeDisputeSettlement({ depositAmountPaise: 200000, approvedDeductionPaise: 50000 })
    ).toEqual({ approvedDeductionPaise: 50000, renterRefundPaise: 150000 });
  });

  it('Scenario 14: renter & owner cancellation intervals with 100% deposit refund', () => {
    const start = new Date('2026-12-30T10:00:00.000Z');
    expect(
      calculateCancellationOutcome({
        rentalAmountPaise: 100000,
        securityDepositPaise: 200000,
        rentalStartDate: start,
        cancelledAt: new Date('2026-12-25T10:00:00.000Z'),
        cancelledByRole: 'RENTER',
      }).cancellationChargePercent
    ).toBe(0);
    expect(
      calculateCancellationOutcome({
        rentalAmountPaise: 100000,
        securityDepositPaise: 200000,
        rentalStartDate: start,
        cancelledAt: new Date('2026-12-28T10:00:00.000Z'),
        cancelledByRole: 'RENTER',
      }).cancellationChargePercent
    ).toBe(5);
    expect(
      calculateCancellationOutcome({
        rentalAmountPaise: 100000,
        securityDepositPaise: 200000,
        rentalStartDate: start,
        cancelledAt: new Date('2026-12-30T02:00:00.000Z'),
        cancelledByRole: 'RENTER',
      }).depositRefundPaise
    ).toBe(200000);
    expect(
      calculateCancellationOutcome({
        rentalAmountPaise: 100000,
        securityDepositPaise: 200000,
        rentalStartDate: start,
        cancelledAt: new Date('2026-12-30T09:00:00.000Z'),
        cancelledByRole: 'OWNER',
      }).cancellationChargePercent
    ).toBe(0);
  });

  it('Scenarios 15, 16, 17: anti-bypass chat, boost gating, ad guard & admin moderation', () => {
    expect(analyzeMessageForBypass('GPay me on rohan@ybl or 9876543210').action).toBe(
      ModerationAction.BLOCK_AND_LOG
    );
    expect(() => assertListingEligibleForBoost(PrismaListingStatus.APPROVED)).not.toThrow();
    expect(() => assertListingEligibleForBoost(PrismaListingStatus.PENDING_APPROVAL)).toThrow();
    expect(isAdAllowedOnPage('checkout')).toBe(false);
    expect(isAdAllowedOnPage('chat')).toBe(false);
    expect(isAdAllowedOnPage('dispute')).toBe(false);
    expect(() =>
      assertValidListingTransition(ListingStatus.PENDING_APPROVAL, ListingStatus.REJECTED)
    ).not.toThrow();
  });
});
