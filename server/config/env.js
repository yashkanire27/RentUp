import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

export const env = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  brandName: process.env.APP_BRAND_NAME || 'RentUp',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rentup',
  redisUrl: process.env.REDIS_URL || '',
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || (isProd ? '' : 'rentup_dev_access_secret_min_32_characters_long'),
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || (isProd ? '' : 'rentup_dev_refresh_secret_min_32_characters_long'),
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    from: process.env.SMTP_FROM || 'noreply@rentup.example',
  },
  smsApiKey: process.env.SMS_PROVIDER_API_KEY || '',
  devMockOtpEnabled: !isProd && process.env.DEV_MOCK_OTP_ENABLED !== 'false',
  devMockOtpCode: (process.env.DEV_MOCK_OTP_CODE || '123456').replace(/\D/g, '').slice(0, 6) || '123456',
};

if (isProd && (env.jwtAccessSecret.length < 32 || env.jwtRefreshSecret.length < 32)) {
  throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be >= 32 characters in production.');
}
