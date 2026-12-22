import {
  assertDamageClaimAllowed,
  computeDisputeSettlement,
  computeInspectionDeadlineUtc,
  isInspectionExpiredWithoutClaim,
} from './inspection-timer';

describe('12-hour inspection timer & dispute settlement rules', () => {
  const returnedAt = new Date('2026-12-22T10:00:00.000Z');
  const deadline = computeInspectionDeadlineUtc(returnedAt);

  it('sets inspection deadline to exactly 12 hours after server UTC return timestamp', () => {
    expect(deadline.toISOString()).toBe('2026-12-22T22:00:00.000Z');
  });

  it('auto-refunds only when 12h elapsed and NO open claim exists', () => {
    // 11h 59m -> NOT expired
    expect(
      isInspectionExpiredWithoutClaim({
        inspectionDeadlineAt: deadline,
        now: new Date('2026-12-22T21:59:00.000Z'),
        hasOpenClaim: false,
      })
    ).toBe(false);

    // 12h 00m, no claim -> AUTO REFUND
    expect(
      isInspectionExpiredWithoutClaim({
        inspectionDeadlineAt: deadline,
        now: new Date('2026-12-22T22:00:00.000Z'),
        hasOpenClaim: false,
      })
    ).toBe(true);

    // 13h, open claim -> HOLD FOR DISPUTE REVIEW
    expect(
      isInspectionExpiredWithoutClaim({
        inspectionDeadlineAt: deadline,
        now: new Date('2026-12-22T23:00:00.000Z'),
        hasOpenClaim: true,
      })
    ).toBe(false);
  });

  it('requires evidence photos and rejects claims filed after 12h', () => {
    expect(() =>
      assertDamageClaimAllowed({
        inspectionDeadlineAt: deadline,
        now: new Date('2026-12-22T15:00:00.000Z'),
        evidenceKeys: [],
        claimedAmountPaise: 50000,
        depositAmountPaise: 200000,
      })
    ).toThrow(/evidence/);

    expect(() =>
      assertDamageClaimAllowed({
        inspectionDeadlineAt: deadline,
        now: new Date('2026-12-22T22:05:00.000Z'),
        evidenceKeys: ['private/ev1.jpg'],
        claimedAmountPaise: 50000,
        depositAmountPaise: 200000,
      })
    ).toThrow(/12 hours/);

    expect(() =>
      assertDamageClaimAllowed({
        inspectionDeadlineAt: deadline,
        now: new Date('2026-12-22T18:00:00.000Z'),
        evidenceKeys: ['private/ev1.jpg'],
        claimedAmountPaise: 50000,
        depositAmountPaise: 200000,
      })
    ).not.toThrow();
  });

  it('computes exact partial dispute deduction and blocks over-deposit deduction', () => {
    expect(
      computeDisputeSettlement({
        depositAmountPaise: 200000,
        approvedDeductionPaise: 45000,
      })
    ).toEqual({
      approvedDeductionPaise: 45000,
      renterRefundPaise: 155000,
    });

    expect(() =>
      computeDisputeSettlement({
        depositAmountPaise: 200000,
        approvedDeductionPaise: 250000,
      })
    ).toThrow(/between/);
  });
});
