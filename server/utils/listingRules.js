import { MAX_REPLACEMENT_VALUE_INR, INSPECTION_WINDOW_HOURS } from './constants.js';
import { ApiError } from './apiError.js';

const PROHIBITED_ELECTRONICS = [
  { label: 'Smartphone', regex: /\b(iphone|smartphone|android phone|pixel \d|galaxy s\d|oneplus)\b/i },
  { label: 'Laptop', regex: /\b(laptop|macbook|thinkpad|ultrabook|chromebook)\b/i },
  { label: 'Tablet', regex: /\b(ipad|tablet|galaxy tab)\b/i },
  { label: 'Gaming console', regex: /\b(ps5|ps4|playstation|xbox|nintendo switch|gaming console)\b/i },
  { label: 'Drone', regex: /\b(drone|dji mavic|dji mini|quadcopter)\b/i },
  { label: 'Camera / expensive lens', regex: /\b(dslr|mirrorless|canon eos|sony alpha|nikon z|telephoto lens)\b/i },
];

export function assertListingRules({ title, description, categorySlug, replacementValue, rentalPrice, securityDeposit }) {
  if (!Number.isFinite(replacementValue) || replacementValue <= 0) {
    throw new ApiError(400, 'INVALID_REPLACEMENT_VALUE', 'Replacement value must be greater than ₹0.');
  }
  if (replacementValue > MAX_REPLACEMENT_VALUE_INR) {
    throw new ApiError(
      400,
      'REPLACEMENT_VALUE_EXCEEDED',
      `Item replacement value cannot exceed ₹${MAX_REPLACEMENT_VALUE_INR.toLocaleString('en-IN')} (no admin override).`
    );
  }
  if (!Number.isFinite(rentalPrice) || rentalPrice <= 0) {
    throw new ApiError(400, 'INVALID_RENTAL_PRICE', 'Rental price must be greater than ₹0.');
  }
  if (!Number.isFinite(securityDeposit) || securityDeposit <= 0) {
    throw new ApiError(400, 'ZERO_DEPOSIT_NOT_ALLOWED', 'Every listing requires a non-zero refundable security deposit.');
  }
  if (securityDeposit > replacementValue) {
    throw new ApiError(400, 'DEPOSIT_EXCEEDS_VALUE', 'Security deposit cannot exceed item replacement value.');
  }

  if (categorySlug === 'electronics-gadgets') {
    const combined = `${title || ''} ${description || ''}`;
    for (const p of PROHIBITED_ELECTRONICS) {
      if (p.regex.test(combined)) {
        throw new ApiError(
          400,
          'RESTRICTED_ELECTRONICS',
          `Restricted electronics item (${p.label}). Only selected affordable electronics are permitted.`
        );
      }
    }
  }
}

export function calculateCancellationFee({ rentalAmount, securityDeposit, startDate, cancelledAt, byOwner }) {
  if (byOwner) {
    return { chargePercent: 0, feeAmount: 0, rentalRefund: rentalAmount, depositRefund: securityDeposit };
  }
  const hoursBefore = (new Date(startDate).getTime() - new Date(cancelledAt).getTime()) / (60 * 60 * 1000);
  let chargePercent = 0;
  if (hoursBefore < 24) chargePercent = 10;
  else if (hoursBefore <= 72) chargePercent = 5;
  const feeAmount = Math.round((rentalAmount * chargePercent) / 100);
  return {
    chargePercent,
    feeAmount,
    rentalRefund: rentalAmount - feeAmount,
    depositRefund: securityDeposit, // always 100% refundable
  };
}

export function computeInspectionDeadline(returnedAt) {
  return new Date(new Date(returnedAt).getTime() + INSPECTION_WINDOW_HOURS * 60 * 60 * 1000);
}
