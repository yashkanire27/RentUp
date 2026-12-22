import { OtpPurpose } from '@rentup/shared';
import { hashOtp, safeCompareHex } from './otp.service';

describe('OTP hashing & timing-safe verification', () => {
  const secret = 'test-secret-min-32-chars-for-hashing';

  it('produces deterministic SHA-256 hash and verifies with timing-safe compare', () => {
    const h1 = hashOtp('+919876543210', OtpPurpose.LOGIN, '123456', secret);
    const h2 = hashOtp('+919876543210', OtpPurpose.LOGIN, '123456', secret);
    expect(safeCompareHex(h1, h2)).toBe(true);
  });

  it('rejects wrong OTP code', () => {
    const h1 = hashOtp('+919876543210', OtpPurpose.LOGIN, '123456', secret);
    const h2 = hashOtp('+919876543210', OtpPurpose.LOGIN, '654321', secret);
    expect(safeCompareHex(h1, h2)).toBe(false);
  });

  it('binds OTP hash to purpose so login OTP cannot be reused for payout change', () => {
    const loginHash = hashOtp('+919876543210', OtpPurpose.LOGIN, '123456', secret);
    const payoutHash = hashOtp('+919876543210', OtpPurpose.PAYOUT_CHANGE, '123456', secret);
    expect(safeCompareHex(loginHash, payoutHash)).toBe(false);
  });
});
