import { validateAndBuildConfig } from './app-config';

describe('validateAndBuildConfig', () => {
  it('enforces default hard limits and disables live payments by default', () => {
    const cfg = validateAndBuildConfig({ NODE_ENV: 'development' });
    expect(cfg.maxReplacementValueInr).toBe(15000);
    expect(cfg.maxReplacementValuePaise).toBe(1500000);
    expect(cfg.livePaymentsEnabled).toBe(false);
    expect(cfg.inspectionWindowHours).toBe(12);
    expect(cfg.brandName).toBe('Borrowly');
  });

  it('ignores attempts to raise MAX_REPLACEMENT_VALUE via environment variables', () => {
    const cfg = validateAndBuildConfig({
      NODE_ENV: 'development',
      MAX_REPLACEMENT_VALUE_INR: '50000',
    });
    expect(cfg.maxReplacementValueInr).toBe(15000);
    expect(cfg.maxReplacementValuePaise).toBe(1500000);
  });

  it('blocks live payments when provider is sandbox_mock', () => {
    expect(() =>
      validateAndBuildConfig({
        NODE_ENV: 'development',
        LIVE_PAYMENTS_ENABLED: 'true',
        PAYMENT_PROVIDER: 'sandbox_mock',
      })
    ).toThrow(/LIVE_PAYMENTS_ENABLED/);
  });

  it('blocks live Razorpay payments without complete credentials', () => {
    expect(() =>
      validateAndBuildConfig({
        NODE_ENV: 'development',
        LIVE_PAYMENTS_ENABLED: 'true',
        PAYMENT_PROVIDER: 'razorpay',
        RAZORPAY_KEY_ID: 'rzp_live_123',
      })
    ).toThrow(/Razorpay live credentials/);
  });

  it('blocks DEV_MOCK_OTP_ENABLED in production', () => {
    expect(() =>
      validateAndBuildConfig({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: 'b'.repeat(32),
        DEV_MOCK_OTP_ENABLED: 'true',
      })
    ).toThrow(/DEV_MOCK_OTP_ENABLED/);
  });

  it('requires strong JWT secrets in production', () => {
    expect(() =>
      validateAndBuildConfig({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'short',
        JWT_REFRESH_SECRET: 'short',
      })
    ).toThrow(/JWT_ACCESS_SECRET/);
  });
});
