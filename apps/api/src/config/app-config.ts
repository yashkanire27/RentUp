import {
  DEFAULT_BRAND_NAME,
  INITIAL_CITIES,
  INSPECTION_WINDOW_HOURS,
  MAX_REPLACEMENT_VALUE_INR,
  MAX_REPLACEMENT_VALUE_PAISE,
} from '@rentup/shared';

export interface AppConfig {
  nodeEnv: string;
  apiPort: number;
  corsOrigins: string[];
  brandName: string;
  supportEmail: string;
  supportedCities: string[];
  databaseUrl: string;
  jwtAccessSecret: string;
  jwtAccessExpiresIn: string;
  jwtRefreshSecret: string;
  jwtRefreshExpiresIn: string;
  livePaymentsEnabled: boolean;
  paymentProvider: string;
  otpProvider: string;
  devMockOtpEnabled: boolean;
  maxReplacementValueInr: number;
  maxReplacementValuePaise: number;
  inspectionWindowHours: number;
}

export function validateAndBuildConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV || 'development';
  const isProd = nodeEnv === 'production';

  const jwtAccessSecret =
    env.JWT_ACCESS_SECRET || (isProd ? '' : 'dev-only-change-me-access-secret-min-32-chars');
  const jwtRefreshSecret =
    env.JWT_REFRESH_SECRET || (isProd ? '' : 'dev-only-change-me-refresh-secret-min-32-chars');

  if (isProd && (jwtAccessSecret.length < 32 || jwtRefreshSecret.length < 32)) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be >= 32 chars in production.');
  }

  const livePaymentsEnabled = env.LIVE_PAYMENTS_ENABLED === 'true';
  const paymentProvider = env.PAYMENT_PROVIDER || 'sandbox_mock';

  if (livePaymentsEnabled && paymentProvider === 'sandbox_mock') {
    throw new Error(
      'LIVE_PAYMENTS_ENABLED cannot be true when PAYMENT_PROVIDER is sandbox_mock.'
    );
  }

  if (livePaymentsEnabled && paymentProvider === 'razorpay') {
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET || !env.RAZORPAY_WEBHOOK_SECRET) {
      throw new Error(
        'Razorpay live credentials (KEY_ID, KEY_SECRET, WEBHOOK_SECRET) are required for live payments.'
      );
    }
  }

  if (livePaymentsEnabled && paymentProvider === 'cashfree') {
    if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET_KEY || !env.CASHFREE_WEBHOOK_SECRET) {
      throw new Error(
        'Cashfree live credentials (APP_ID, SECRET_KEY, WEBHOOK_SECRET) are required for live payments.'
      );
    }
  }

  const devMockOtpEnabled = !isProd && env.DEV_MOCK_OTP_ENABLED !== 'false';
  if (isProd && env.DEV_MOCK_OTP_ENABLED === 'true') {
    throw new Error('DEV_MOCK_OTP_ENABLED must never be true in production.');
  }

  const supportedCities = (env.SUPPORTED_CITIES || INITIAL_CITIES.join(','))
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

  const corsOrigins = (env.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  return {
    nodeEnv,
    apiPort: Number(env.API_PORT || env.PORT || 4000),
    corsOrigins,
    brandName: env.APP_BRAND_NAME || DEFAULT_BRAND_NAME,
    supportEmail: env.SUPPORT_EMAIL || 'support@borrowly.example',
    supportedCities,
    databaseUrl: env.DATABASE_URL || '',
    jwtAccessSecret,
    jwtAccessExpiresIn: env.JWT_ACCESS_EXPIRES_IN || '15m',
    jwtRefreshSecret,
    jwtRefreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN || '30d',
    livePaymentsEnabled,
    paymentProvider,
    otpProvider: env.OTP_PROVIDER || 'mock',
    devMockOtpEnabled,
    // Hard-coded non-negotiable limit (cannot be overridden by env or admin)
    maxReplacementValueInr: MAX_REPLACEMENT_VALUE_INR,
    maxReplacementValuePaise: MAX_REPLACEMENT_VALUE_PAISE,
    inspectionWindowHours: Number(env.INSPECTION_WINDOW_HOURS || INSPECTION_WINDOW_HOURS),
  };
}
