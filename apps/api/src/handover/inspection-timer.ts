import { BadRequestException } from '@nestjs/common';
import { INSPECTION_WINDOW_HOURS } from '@rentup/shared';

export function computeInspectionDeadlineUtc(returnedAt: Date): Date {
  return new Date(returnedAt.getTime() + INSPECTION_WINDOW_HOURS * 60 * 60 * 1000);
}

export function isInspectionExpiredWithoutClaim(input: {
  inspectionDeadlineAt: Date | null;
  now: Date;
  hasOpenClaim: boolean;
}): boolean {
  if (!input.inspectionDeadlineAt || input.hasOpenClaim) {
    return false;
  }
  return input.now.getTime() >= input.inspectionDeadlineAt.getTime();
}

export function assertDamageClaimAllowed(input: {
  inspectionDeadlineAt: Date | null;
  now: Date;
  evidenceKeys: string[];
  claimedAmountPaise: number;
  depositAmountPaise: number;
}): void {
  if (!input.evidenceKeys || input.evidenceKeys.length === 0) {
    throw new BadRequestException({
      code: 'EVIDENCE_REQUIRED',
      message: 'Damage claims require at least one uploaded evidence photo. Owners cannot unilaterally deduct deposits.',
    });
  }
  if (!input.inspectionDeadlineAt || input.now.getTime() > input.inspectionDeadlineAt.getTime()) {
    throw new BadRequestException({
      code: 'INSPECTION_WINDOW_EXPIRED',
      message: `Damage claims must be submitted within ${INSPECTION_WINDOW_HOURS} hours of the recorded return confirmation timestamp.`,
    });
  }
  if (input.claimedAmountPaise <= 0 || input.claimedAmountPaise > input.depositAmountPaise) {
    throw new BadRequestException({
      code: 'INVALID_CLAIM_AMOUNT',
      message: 'Claimed amount must be positive and cannot exceed the held security deposit.',
    });
  }
}

export function computeDisputeSettlement(input: {
  depositAmountPaise: number;
  approvedDeductionPaise: number;
}): { approvedDeductionPaise: number; renterRefundPaise: number } {
  if (input.approvedDeductionPaise < 0 || input.approvedDeductionPaise > input.depositAmountPaise) {
    throw new BadRequestException({
      code: 'INVALID_DEDUCTION_AMOUNT',
      message: 'Approved deduction must be between ₹0 and the held security deposit.',
    });
  }
  return {
    approvedDeductionPaise: input.approvedDeductionPaise,
    renterRefundPaise: input.depositAmountPaise - input.approvedDeductionPaise,
  };
}
