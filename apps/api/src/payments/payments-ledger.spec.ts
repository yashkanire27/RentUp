import { LedgerBucket } from '@prisma/client';
import {
  SandboxMockPaymentProvider,
  computeHmacSha256Hex,
  verifyHmacSha256Hex,
} from './payment-provider.interface';
import {
  buildBookingConfirmationLedgerEntries,
  reconcileOwnerTotals,
} from './ledger.service';

describe('Payments HMAC, ledger separation & reconciliation', () => {
  it('verifies valid webhook HMAC-SHA256 signatures and rejects tampered payloads', () => {
    const secret = 'test-webhook-secret';
    const raw = JSON.stringify({ providerEventId: 'evt_1', eventType: 'payment.captured' });
    const sig = computeHmacSha256Hex(raw, secret);

    expect(verifyHmacSha256Hex(raw, sig, secret)).toBe(true);
    expect(verifyHmacSha256Hex(raw + ' ', sig, secret)).toBe(false);
    expect(verifyHmacSha256Hex(raw, 'badhex', secret)).toBe(false);
  });

  it('keeps security deposit strictly separate from commissionable rental income', () => {
    const entries = buildBookingConfirmationLedgerEntries({
      bookingId: 'b-1',
      paymentId: 'p-1',
      renterId: 'r-1',
      ownerId: 'o-1',
      rentalAmountPaise: 130000, // ₹1,300
      securityDepositPaise: 200000, // ₹2,000
      commissionAmountPaise: 19500, // 15% of ₹1,300 ONLY
      ownerNetEarningsPaise: 110500,
    });

    expect(entries).toHaveLength(3);
    const depositEntry = entries.find((e) => e.bucket === LedgerBucket.SECURITY_DEPOSIT);
    const commEntry = entries.find((e) => e.bucket === LedgerBucket.PLATFORM_COMMISSION);
    expect(depositEntry?.amountPaise).toBe(200000);
    expect(commEntry?.amountPaise).toBe(19500);
    // All legs tied by one entryGroupId
    expect(new Set(entries.map((e) => e.entryGroupId)).size).toBe(1);
  });

  it('reconciles owner earnings cleanly without counting deposits', () => {
    const totals = reconcileOwnerTotals([
      { bucket: LedgerBucket.RENTAL_GROSS, amountPaise: 130000 },
      { bucket: LedgerBucket.SECURITY_DEPOSIT, amountPaise: 200000 },
      { bucket: LedgerBucket.PLATFORM_COMMISSION, amountPaise: 19500 },
      { bucket: LedgerBucket.OWNER_PAYOUT, amountPaise: 50000 },
    ]);
    expect(totals.grossRentalPaise).toBe(130000);
    expect(totals.commissionPaise).toBe(19500);
    expect(totals.netEarningsPaise).toBe(110500);
    expect(totals.pendingEarningsPaise).toBe(60500);
  });

  it('blocks SandboxMockPaymentProvider when LIVE_PAYMENTS_ENABLED=true', async () => {
    const prev = process.env.LIVE_PAYMENTS_ENABLED;
    process.env.LIVE_PAYMENTS_ENABLED = 'true';
    const provider = new SandboxMockPaymentProvider();
    try {
      await expect(
        provider.createOrder({
          amountPaise: 100000,
          currency: 'INR',
          receipt: 'BRW-TEST',
          idempotencyKey: 'k1',
        })
      ).rejects.toThrow(/LIVE_PAYMENTS_BLOCKED_ON_SANDBOX|cannot process live/);
    } finally {
      if (prev === undefined) delete process.env.LIVE_PAYMENTS_ENABLED;
      else process.env.LIVE_PAYMENTS_ENABLED = prev;
    }
  });
});
