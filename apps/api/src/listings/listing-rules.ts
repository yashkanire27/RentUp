import { BadRequestException } from '@nestjs/common';
import {
  ListingStatus,
  MAX_REPLACEMENT_VALUE_INR,
  MAX_REPLACEMENT_VALUE_PAISE,
  formatINRFromPaise,
} from '@rentup/shared';

const PROHIBITED_ELECTRONICS_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Smartphone', regex: /\b(iphone|smartphone|android phone|pixel \d|galaxy s\d|oneplus)\b/i },
  { label: 'Laptop', regex: /\b(laptop|macbook|thinkpad|ultrabook|chromebook)\b/i },
  { label: 'Tablet', regex: /\b(ipad|tablet|galaxy tab)\b/i },
  { label: 'Gaming console', regex: /\b(ps5|ps4|playstation|xbox|nintendo switch|gaming console)\b/i },
  { label: 'Drone', regex: /\b(drone|dji mavic|dji mini|quadcopter)\b/i },
  { label: 'Camera / expensive lens', regex: /\b(dslr|mirrorless|canon eos|sony alpha|nikon z|telephoto lens)\b/i },
];

export interface DepositPolicyBounds {
  depositMinBps: number;
  depositRecommendedBps: number;
  depositMaxBps: number;
}

export function calculateDepositBoundsPaise(
  replacementValuePaise: number,
  policy: DepositPolicyBounds
): { minPaise: number; recommendedPaise: number; maxPaise: number } {
  const minPaise = Math.max(100, Math.round((replacementValuePaise * policy.depositMinBps) / 10000));
  const recommendedPaise = Math.max(
    minPaise,
    Math.round((replacementValuePaise * policy.depositRecommendedBps) / 10000)
  );
  const maxPaise = Math.min(
    replacementValuePaise,
    Math.round((replacementValuePaise * policy.depositMaxBps) / 10000)
  );
  return {
    minPaise: Math.min(minPaise, replacementValuePaise),
    recommendedPaise: Math.min(recommendedPaise, replacementValuePaise),
    maxPaise: Math.max(minPaise, maxPaise),
  };
}

/**
 * Enforces ALL non-negotiable listing business rules on create, edit, import & admin review.
 * No administrator override exists for the ₹15,000 ceiling or mandatory non-zero deposit.
 */
export function assertListingBusinessRules(input: {
  title: string;
  description: string;
  categorySlug: string;
  replacementValuePaise: number;
  securityDepositPaise: number;
  dailyRatePaise: number;
  minRentalDays: number;
  maxRentalDays: number;
  depositPolicy: DepositPolicyBounds;
}): void {
  if (!Number.isInteger(input.replacementValuePaise) || input.replacementValuePaise <= 0) {
    throw new BadRequestException({
      code: 'INVALID_REPLACEMENT_VALUE',
      message: 'Replacement value must be a positive integer in paise.',
    });
  }

  if (input.replacementValuePaise > MAX_REPLACEMENT_VALUE_PAISE) {
    throw new BadRequestException({
      code: 'REPLACEMENT_VALUE_EXCEEDED',
      message: `Item replacement value cannot exceed ₹${MAX_REPLACEMENT_VALUE_INR.toLocaleString('en-IN')}. No administrator override is permitted.`,
    });
  }

  if (!Number.isInteger(input.dailyRatePaise) || input.dailyRatePaise <= 0) {
    throw new BadRequestException({
      code: 'INVALID_DAILY_RATE',
      message: 'Daily rental price must be greater than ₹0.',
    });
  }

  if (!Number.isInteger(input.securityDepositPaise) || input.securityDepositPaise <= 0) {
    throw new BadRequestException({
      code: 'ZERO_DEPOSIT_NOT_ALLOWED',
      message: 'Every rental listing must have a non-zero refundable security deposit.',
    });
  }

  if (input.securityDepositPaise > input.replacementValuePaise) {
    throw new BadRequestException({
      code: 'DEPOSIT_EXCEEDS_REPLACEMENT_VALUE',
      message: 'Security deposit cannot exceed the item replacement value.',
    });
  }

  const bounds = calculateDepositBoundsPaise(input.replacementValuePaise, input.depositPolicy);
  if (
    input.securityDepositPaise < bounds.minPaise ||
    input.securityDepositPaise > bounds.maxPaise
  ) {
    throw new BadRequestException({
      code: 'DEPOSIT_OUTSIDE_POLICY_LIMITS',
      message: `Security deposit must be between ${formatINRFromPaise(bounds.minPaise)} and ${formatINRFromPaise(bounds.maxPaise)} for this category (recommended: ${formatINRFromPaise(bounds.recommendedPaise)}).`,
    });
  }

  if (input.minRentalDays < 1 || input.maxRentalDays < input.minRentalDays) {
    throw new BadRequestException({
      code: 'INVALID_RENTAL_DURATION',
      message: 'Minimum rental duration must be >= 1 day and <= maximum duration.',
    });
  }

  if (input.categorySlug === 'electronics-gadgets') {
    const combinedText = `${input.title} ${input.description}`;
    for (const pattern of PROHIBITED_ELECTRONICS_PATTERNS) {
      if (pattern.regex.test(combinedText)) {
        throw new BadRequestException({
          code: 'RESTRICTED_ELECTRONICS_ITEM',
          message: `Restricted electronics detected (${pattern.label}). Initially only selected affordable electronics (speakers, mini projectors, tripods, ring lights, microphones, LED lighting) are permitted.`,
        });
      }
    }
  }
}

const ALLOWED_MODERATION_TRANSITIONS: Record<ListingStatus, ListingStatus[]> = {
  [ListingStatus.DRAFT]: [ListingStatus.PENDING_APPROVAL, ListingStatus.REMOVED],
  [ListingStatus.PENDING_APPROVAL]: [ListingStatus.APPROVED, ListingStatus.REJECTED, ListingStatus.REMOVED],
  [ListingStatus.APPROVED]: [ListingStatus.PAUSED, ListingStatus.PENDING_APPROVAL, ListingStatus.REMOVED],
  [ListingStatus.REJECTED]: [ListingStatus.DRAFT, ListingStatus.PENDING_APPROVAL, ListingStatus.REMOVED],
  [ListingStatus.PAUSED]: [ListingStatus.APPROVED, ListingStatus.PENDING_APPROVAL, ListingStatus.REMOVED],
  [ListingStatus.REMOVED]: [],
};

export function assertValidListingTransition(from: ListingStatus, to: ListingStatus): void {
  const allowed = ALLOWED_MODERATION_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException({
      code: 'INVALID_LISTING_STATUS_TRANSITION',
      message: `Listing status cannot transition from ${from} to ${to}.`,
    });
  }
}
