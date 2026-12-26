import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIndianPhone, hashSecretValue, safeCompareHex } from '../utils/crypto.js';
import { analyzeMessageForBypass } from '../utils/antiBypass.js';
import {
  assertListingRules,
  calculateCancellationFee,
  computeInspectionDeadline,
} from '../utils/listingRules.js';

test('normalizes valid Indian phone numbers and rejects invalid ones', () => {
  assert.equal(normalizeIndianPhone('9876543210'), '+919876543210');
  assert.equal(normalizeIndianPhone('+91 98765 43210'), '+919876543210');
  assert.equal(normalizeIndianPhone('0000000001'), null);
  assert.equal(normalizeIndianPhone('12345'), null);
});

test('hashes OTP deterministically and verifies timing-safely', () => {
  const h1 = hashSecretValue('phone:verify', '+919876543210', '123456');
  const h2 = hashSecretValue('phone:verify', '+919876543210', '123456');
  const h3 = hashSecretValue('email:verify', '+919876543210', '123456');
  assert.equal(safeCompareHex(h1, h2), true);
  assert.equal(safeCompareHex(h1, h3), false);
});

test('enforces ₹15,000 cap, non-zero deposit & restricted electronics', () => {
  assert.doesNotThrow(() =>
    assertListingRules({
      title: 'Wedding Sherwani',
      description: 'Clean ivory sherwani worn once',
      categorySlug: 'clothing-fashion',
      replacementValue: 15000,
      rentalPrice: 650,
      securityDeposit: 2000,
    })
  );
  assert.throws(
    () =>
      assertListingRules({
        title: 'Expensive Sherwani',
        description: 'Over limit',
        categorySlug: 'clothing-fashion',
        replacementValue: 20000,
        rentalPrice: 1500,
        securityDeposit: 3000,
      }),
    /15,000/
  );
  assert.throws(
    () =>
      assertListingRules({
        title: 'Free Deposit Item',
        description: 'Invalid',
        categorySlug: 'clothing-fashion',
        replacementValue: 5000,
        rentalPrice: 300,
        securityDeposit: 0,
      }),
    /non-zero/
  );
  assert.throws(
    () =>
      assertListingRules({
        title: 'Apple iPhone 15',
        description: 'Restricted electronics',
        categorySlug: 'electronics-gadgets',
        replacementValue: 12000,
        rentalPrice: 500,
        securityDeposit: 2000,
      }),
    /Restricted electronics/
  );
});

test('anti-bypass chat allows normal talk and blocks phones, UPI, emails & links', () => {
  assert.equal(
    analyzeMessageForBypass('Is size L chest 40 available for 25-27 Dec? ₹650 works!').moderationAction,
    'ALLOW'
  );
  assert.equal(analyzeMessageForBypass('Call me 9876543210').moderationAction, 'BLOCK');
  assert.equal(
    analyzeMessageForBypass('nine eight seven six five four three two one zero').moderationAction,
    'BLOCK'
  );
  assert.equal(analyzeMessageForBypass('Pay me on rohan@okaxis directly').moderationAction, 'BLOCK');
  assert.equal(analyzeMessageForBypass('Ping wa.me/919876543210').moderationAction, 'BLOCK');
  assert.equal(analyzeMessageForBypass('Share your whatsapp maybe?').moderationAction, 'FLAG');
});

test('cancellation policy keeps security deposit 100% refundable', () => {
  const start = new Date('2027-01-10T10:00:00Z');
  assert.equal(
    calculateCancellationFee({
      rentalAmount: 1000,
      securityDeposit: 2000,
      startDate: start,
      cancelledAt: new Date('2027-01-05T10:00:00Z'),
      byOwner: false,
    }).chargePercent,
    0
  );
  assert.equal(
    calculateCancellationFee({
      rentalAmount: 1000,
      securityDeposit: 2000,
      startDate: start,
      cancelledAt: new Date('2027-01-08T10:00:00Z'),
      byOwner: false,
    }).chargePercent,
    5
  );
  const late = calculateCancellationFee({
    rentalAmount: 1000,
    securityDeposit: 2000,
    startDate: start,
    cancelledAt: new Date('2027-01-10T02:00:00Z'),
    byOwner: false,
  });
  assert.equal(late.chargePercent, 10);
  assert.equal(late.depositRefund, 2000);
});

test('12-hour inspection deadline adds exactly 12 UTC hours', () => {
  const returned = new Date('2026-12-26T10:00:00.000Z');
  assert.equal(computeInspectionDeadline(returned).toISOString(), '2026-12-26T22:00:00.000Z');
});
