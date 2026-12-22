import { BookingStatus } from '@rentup/shared';
import {
  assertValidBookingTransition,
  calculateBookingPricing,
  calculateCancellationOutcome,
  calculateRentalDays,
  canRevealExactPickupAddress,
} from './booking-rules';

describe('Booking rules & state machine', () => {
  it('calculates inclusive rental days accurately and rejects inverted dates', () => {
    expect(calculateRentalDays(new Date('2026-12-25'), new Date('2026-12-25'))).toBe(1);
    expect(calculateRentalDays(new Date('2026-12-25'), new Date('2026-12-27'))).toBe(3);
    expect(() =>
      calculateRentalDays(new Date('2026-12-28'), new Date('2026-12-25'))
    ).toThrow(/on or after/);
  });

  it('charges ZERO renter fee and excludes security deposit from commission', () => {
    const pricing = calculateBookingPricing({
      dailyRatePaise: 65000, // ₹650
      rentalDays: 2, // ₹1,300
      securityDepositPaise: 200000, // ₹2,000
      commissionRateBps: 1500, // 15%
    });
    expect(pricing.rentalAmountPaise).toBe(130000);
    expect(pricing.totalPayablePaise).toBe(330000); // ₹1,300 + ₹2,000 (₹0 renter fee)
    expect(pricing.commissionAmountPaise).toBe(19500); // 15% of ₹1,300 ONLY (NOT ₹3,300!)
    expect(pricing.ownerNetEarningsPaise).toBe(110500);
  });

  it('rejects zero-deposit bookings', () => {
    expect(() =>
      calculateBookingPricing({
        dailyRatePaise: 50000,
        rentalDays: 1,
        securityDepositPaise: 0,
        commissionRateBps: 1500,
      })
    ).toThrow(/non-zero/);
  });

  it('applies default cancellation tiers strictly to rental fee with 100% deposit refund', () => {
    const start = new Date('2026-12-30T10:00:00Z');
    // > 72h -> 0%
    expect(
      calculateCancellationOutcome({
        rentalAmountPaise: 100000,
        securityDepositPaise: 200000,
        rentalStartDate: start,
        cancelledAt: new Date('2026-12-26T00:00:00Z'),
        cancelledByRole: 'RENTER',
      })
    ).toEqual({
      cancellationChargePercent: 0,
      cancellationFeePaise: 0,
      rentalRefundPaise: 100000,
      depositRefundPaise: 200000,
    });

    // 24–72h -> 5%
    expect(
      calculateCancellationOutcome({
        rentalAmountPaise: 100000,
        securityDepositPaise: 200000,
        rentalStartDate: start,
        cancelledAt: new Date('2026-12-28T10:00:00Z'), // 48h before
        cancelledByRole: 'RENTER',
      })
    ).toEqual({
      cancellationChargePercent: 5,
      cancellationFeePaise: 5000,
      rentalRefundPaise: 95000,
      depositRefundPaise: 200000,
    });

    // < 24h -> 10%
    expect(
      calculateCancellationOutcome({
        rentalAmountPaise: 100000,
        securityDepositPaise: 200000,
        rentalStartDate: start,
        cancelledAt: new Date('2026-12-30T00:00:00Z'), // 10h before
        cancelledByRole: 'RENTER',
      })
    ).toEqual({
      cancellationChargePercent: 10,
      cancellationFeePaise: 10000,
      rentalRefundPaise: 90000,
      depositRefundPaise: 200000,
    });

    // Owner cancellation -> 0% renter fee & full refund
    expect(
      calculateCancellationOutcome({
        rentalAmountPaise: 100000,
        securityDepositPaise: 200000,
        rentalStartDate: start,
        cancelledAt: new Date('2026-12-30T09:00:00Z'),
        cancelledByRole: 'OWNER',
      })
    ).toEqual({
      cancellationChargePercent: 0,
      cancellationFeePaise: 0,
      rentalRefundPaise: 100000,
      depositRefundPaise: 200000,
    });
  });

  it('validates booking lifecycle transitions & exact address reveal gate', () => {
    expect(() =>
      assertValidBookingTransition(BookingStatus.REQUESTED, BookingStatus.ACCEPTED)
    ).not.toThrow();
    expect(() =>
      assertValidBookingTransition(BookingStatus.REQUESTED, BookingStatus.ACTIVE)
    ).toThrow(/cannot transition/);
    expect(canRevealExactPickupAddress(BookingStatus.REQUESTED)).toBe(false);
    expect(canRevealExactPickupAddress(BookingStatus.PAYMENT_PENDING)).toBe(false);
    expect(canRevealExactPickupAddress(BookingStatus.CONFIRMED)).toBe(true);
    expect(canRevealExactPickupAddress(BookingStatus.ACTIVE)).toBe(true);
  });
});
