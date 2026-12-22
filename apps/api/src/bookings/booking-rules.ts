import { BadRequestException } from '@nestjs/common';
import { BookingStatus } from '@rentup/shared';

export const ALLOWED_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  [BookingStatus.REQUESTED]: [
    BookingStatus.ACCEPTED,
    BookingStatus.REJECTED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.ACCEPTED]: [BookingStatus.PAYMENT_PENDING, BookingStatus.CANCELLED],
  [BookingStatus.REJECTED]: [],
  [BookingStatus.PAYMENT_PENDING]: [
    BookingStatus.CONFIRMED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.CONFIRMED]: [
    BookingStatus.READY_FOR_HANDOVER,
    BookingStatus.CANCELLED,
    BookingStatus.DISPUTED,
  ],
  [BookingStatus.READY_FOR_HANDOVER]: [
    BookingStatus.ACTIVE,
    BookingStatus.CANCELLED,
    BookingStatus.DISPUTED,
  ],
  [BookingStatus.ACTIVE]: [
    BookingStatus.RETURN_PENDING,
    BookingStatus.INSPECTION_PENDING,
    BookingStatus.DISPUTED,
  ],
  [BookingStatus.RETURN_PENDING]: [
    BookingStatus.INSPECTION_PENDING,
    BookingStatus.DISPUTED,
  ],
  [BookingStatus.INSPECTION_PENDING]: [
    BookingStatus.COMPLETED,
    BookingStatus.DISPUTED,
  ],
  [BookingStatus.COMPLETED]: [],
  [BookingStatus.CANCELLED]: [],
  [BookingStatus.DISPUTED]: [BookingStatus.COMPLETED],
};

export function assertValidBookingTransition(from: BookingStatus, to: BookingStatus): void {
  const allowed = ALLOWED_BOOKING_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException({
      code: 'INVALID_BOOKING_TRANSITION',
      message: `Booking cannot transition from ${from} to ${to}.`,
    });
  }
}

export function calculateRentalDays(startDate: Date, endDate: Date): number {
  const startUtc = Date.UTC(
    startDate.getUTCFullYear(),
    startDate.getUTCMonth(),
    startDate.getUTCDate()
  );
  const endUtc = Date.UTC(
    endDate.getUTCFullYear(),
    endDate.getUTCMonth(),
    endDate.getUTCDate()
  );
  if (endUtc < startUtc) {
    throw new BadRequestException({
      code: 'INVALID_DATE_RANGE',
      message: 'End date must be on or after start date.',
    });
  }
  return Math.floor((endUtc - startUtc) / (24 * 60 * 60 * 1000)) + 1;
}

/**
 * Authoritative booking pricing breakdown.
 * - Zero separate renter platform fee.
 * - Commission is deducted ONLY from owner rental earnings.
 * - Security deposit is NEVER commissionable.
 */
export function calculateBookingPricing(input: {
  dailyRatePaise: number;
  rentalDays: number;
  securityDepositPaise: number;
  commissionRateBps: number;
}) {
  if (input.securityDepositPaise <= 0) {
    throw new BadRequestException({
      code: 'ZERO_DEPOSIT_NOT_ALLOWED',
      message: 'Every booking must have a non-zero refundable security deposit.',
    });
  }

  const rentalAmountPaise = input.dailyRatePaise * input.rentalDays;
  const totalPayablePaise = rentalAmountPaise + input.securityDepositPaise;
  const commissionAmountPaise = Math.round(
    (rentalAmountPaise * input.commissionRateBps) / 10000
  );
  const ownerNetEarningsPaise = rentalAmountPaise - commissionAmountPaise;

  return {
    rentalAmountPaise,
    securityDepositPaise: input.securityDepositPaise,
    totalPayablePaise, // zero renter fee
    commissionRateBpsSnapshot: input.commissionRateBps,
    commissionAmountPaise,
    ownerNetEarningsPaise,
  };
}

export interface CancellationPolicyConfig {
  over72hPercent: number;
  between24And72hPercent: number;
  under24hPercent: number;
}

export const DEFAULT_CANCELLATION_PERCENTAGES: CancellationPolicyConfig = {
  over72hPercent: 0,
  between24And72hPercent: 5,
  under24hPercent: 10,
};

/**
 * Computes cancellation charge on rental fee ONLY.
 * Refundable security deposit is ALWAYS 100% refundable on pre-handover cancellation.
 */
export function calculateCancellationOutcome(input: {
  rentalAmountPaise: number;
  securityDepositPaise: number;
  rentalStartDate: Date;
  cancelledAt: Date;
  cancelledByRole: 'RENTER' | 'OWNER';
  policy?: CancellationPolicyConfig;
}) {
  const policy = input.policy ?? DEFAULT_CANCELLATION_PERCENTAGES;

  if (input.cancelledByRole === 'OWNER') {
    return {
      cancellationChargePercent: 0,
      cancellationFeePaise: 0,
      rentalRefundPaise: input.rentalAmountPaise,
      depositRefundPaise: input.securityDepositPaise,
    };
  }

  const hoursUntilStart =
    (input.rentalStartDate.getTime() - input.cancelledAt.getTime()) / (60 * 60 * 1000);

  let percent = policy.over72hPercent;
  if (hoursUntilStart < 24) {
    percent = policy.under24hPercent;
  } else if (hoursUntilStart <= 72) {
    percent = policy.between24And72hPercent;
  }

  const cancellationFeePaise = Math.round((input.rentalAmountPaise * percent) / 100);
  const rentalRefundPaise = input.rentalAmountPaise - cancellationFeePaise;

  return {
    cancellationChargePercent: percent,
    cancellationFeePaise,
    rentalRefundPaise,
    depositRefundPaise: input.securityDepositPaise, // ALWAYS 100% refundable
  };
}

const ADDRESS_VISIBLE_STATUSES = new Set<BookingStatus>([
  BookingStatus.CONFIRMED,
  BookingStatus.READY_FOR_HANDOVER,
  BookingStatus.ACTIVE,
  BookingStatus.RETURN_PENDING,
  BookingStatus.INSPECTION_PENDING,
  BookingStatus.COMPLETED,
  BookingStatus.DISPUTED,
]);

export function canRevealExactPickupAddress(status: BookingStatus): boolean {
  return ADDRESS_VISIBLE_STATUSES.has(status);
}
