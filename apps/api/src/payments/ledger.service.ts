import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { LedgerBucket, LedgerEntryType, Prisma } from '@prisma/client';

export interface LedgerEntryDraft {
  entryGroupId: string;
  entryType: LedgerEntryType;
  bucket: LedgerBucket;
  amountPaise: number;
  bookingId?: string;
  paymentId?: string;
  refundId?: string;
  payoutId?: string;
  userId?: string;
  description: string;
  metadataJson?: Prisma.InputJsonValue;
}

/**
 * Pure builder separating rental income, platform commission, and refundable security deposit.
 * Security deposits are NEVER recorded as rental earnings or commissionable revenue.
 */
export function buildBookingConfirmationLedgerEntries(input: {
  bookingId: string;
  paymentId: string;
  renterId: string;
  ownerId: string;
  rentalAmountPaise: number;
  securityDepositPaise: number;
  commissionAmountPaise: number;
  ownerNetEarningsPaise: number;
}): LedgerEntryDraft[] {
  if (input.commissionAmountPaise > input.rentalAmountPaise) {
    throw new Error('Commission cannot exceed gross rental amount.');
  }
  if (input.rentalAmountPaise - input.commissionAmountPaise !== input.ownerNetEarningsPaise) {
    throw new Error('Owner net earnings reconciliation mismatch.');
  }

  const entryGroupId = randomUUID();
  const entries: LedgerEntryDraft[] = [
    {
      entryGroupId,
      entryType: LedgerEntryType.CREDIT,
      bucket: LedgerBucket.RENTAL_GROSS,
      amountPaise: input.rentalAmountPaise,
      bookingId: input.bookingId,
      paymentId: input.paymentId,
      userId: input.ownerId,
      description: 'Gross rental fee captured (renter platform fee: ₹0)',
    },
    {
      entryGroupId,
      entryType: LedgerEntryType.CREDIT,
      bucket: LedgerBucket.SECURITY_DEPOSIT,
      amountPaise: input.securityDepositPaise,
      bookingId: input.bookingId,
      paymentId: input.paymentId,
      userId: input.renterId,
      description: 'Refundable security deposit held separately (non-commissionable)',
    },
  ];

  if (input.commissionAmountPaise > 0) {
    entries.push({
      entryGroupId,
      entryType: LedgerEntryType.DEBIT,
      bucket: LedgerBucket.PLATFORM_COMMISSION,
      amountPaise: input.commissionAmountPaise,
      bookingId: input.bookingId,
      paymentId: input.paymentId,
      userId: input.ownerId,
      description: 'Category platform commission deducted from owner rental fee only',
    });
  }

  return entries;
}

export function buildDepositRefundLedgerEntry(input: {
  bookingId: string;
  paymentId: string;
  refundId: string;
  renterId: string;
  amountPaise: number;
  reason: string;
}): LedgerEntryDraft {
  return {
    entryGroupId: randomUUID(),
    entryType: LedgerEntryType.DEBIT,
    bucket: LedgerBucket.REFUND_DEPOSIT,
    amountPaise: input.amountPaise,
    bookingId: input.bookingId,
    paymentId: input.paymentId,
    refundId: input.refundId,
    userId: input.renterId,
    description: `Refundable security deposit refund initiated: ${input.reason}`,
  };
}

export function reconcileOwnerTotals(entries: Array<{ bucket: LedgerBucket; amountPaise: number }>) {
  let grossRentalPaise = 0;
  let commissionPaise = 0;
  let paidOutPaise = 0;

  for (const e of entries) {
    if (e.bucket === LedgerBucket.RENTAL_GROSS) grossRentalPaise += e.amountPaise;
    if (e.bucket === LedgerBucket.PLATFORM_COMMISSION) commissionPaise += e.amountPaise;
    if (e.bucket === LedgerBucket.OWNER_PAYOUT) paidOutPaise += e.amountPaise;
  }

  return {
    grossRentalPaise,
    commissionPaise,
    netEarningsPaise: grossRentalPaise - commissionPaise,
    paidOutPaise,
    pendingEarningsPaise: grossRentalPaise - commissionPaise - paidOutPaise,
  };
}

/**
 * Append-only immutable ledger writer (never updates or deletes rows).
 */
@Injectable()
export class LedgerService {
  async appendMany(tx: Prisma.TransactionClient, entries: LedgerEntryDraft[]): Promise<void> {
    if (entries.length === 0) return;
    await tx.financialLedger.createMany({
      data: entries.map((e) => ({
        entryGroupId: e.entryGroupId,
        entryType: e.entryType,
        bucket: e.bucket,
        amountPaise: e.amountPaise,
        currency: 'INR',
        bookingId: e.bookingId,
        paymentId: e.paymentId,
        refundId: e.refundId,
        payoutId: e.payoutId,
        userId: e.userId,
        description: e.description,
        metadataJson: e.metadataJson ?? {},
      })),
    });
  }
}
