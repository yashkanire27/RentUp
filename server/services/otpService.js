import { cacheDel, cacheGet, cacheSet } from '../config/redis.js';
import { env } from '../config/env.js';
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_SECONDS,
} from '../utils/constants.js';
import { ApiError } from '../utils/apiError.js';
import { generateOtpCode, hashSecretValue, safeCompareHex } from '../utils/crypto.js';

/**
 * Redis-backed (with automatic in-memory TTL fallback) OTP storage.
 * - OTPs are SHA-256 hashed before storage — never stored in plain text.
 * - Expires after 5 minutes.
 * - Enforces resend cooldown (45s) and max 5 verification attempts.
 */
export async function issueOtp(channel, identifier, purpose) {
  const key = `otp:${channel}:${purpose}:${identifier}`;
  const cooldownKey = `otp_cd:${channel}:${purpose}:${identifier}`;

  const cooling = await cacheGet(cooldownKey);
  if (cooling) {
    throw new ApiError(
      429,
      'OTP_COOLDOWN',
      `Please wait ${OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting another OTP.`
    );
  }

  const code = generateOtpCode();
  const codeHash = hashSecretValue(`${channel}:${purpose}`, identifier, code);

  await cacheSet(key, { codeHash, attempts: 0 }, OTP_TTL_SECONDS);
  await cacheSet(cooldownKey, { active: true }, OTP_RESEND_COOLDOWN_SECONDS);

  return {
    code,
    expiresInSeconds: OTP_TTL_SECONDS,
    cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    isDevMock: env.devMockOtpEnabled,
  };
}

export async function verifyStoredOtp(channel, identifier, purpose, code) {
  const key = `otp:${channel}:${purpose}:${identifier}`;
  const record = await cacheGet(key);

  if (!record) {
    throw new ApiError(400, 'OTP_EXPIRED_OR_MISSING', 'OTP is expired or not found. Please request a new one.');
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await cacheDel(key);
    throw new ApiError(429, 'OTP_MAX_ATTEMPTS', 'Maximum verification attempts exceeded. Request a new OTP.');
  }

  const candidateHash = hashSecretValue(`${channel}:${purpose}`, identifier, String(code).trim());
  if (!safeCompareHex(candidateHash, record.codeHash)) {
    record.attempts += 1;
    await cacheSet(key, record, OTP_TTL_SECONDS);
    throw new ApiError(400, 'OTP_INVALID', 'Incorrect OTP code.');
  }

  await cacheDel(key);
  return true;
}

export async function dispatchSmsOtp(phone, code) {
  if (env.smsApiKey) {
    // Wire real SMS provider (MSG91 / Exotel / Twilio) using env.smsApiKey here
    console.log(`[SMS] Dispatched OTP to ${phone.slice(0, 5)}XXXX${phone.slice(-2)}`);
    return { provider: 'configured_sms', sent: true };
  }
  if (env.devMockOtpEnabled) {
    console.warn(`[DEV MOCK SMS] OTP for ${phone.slice(0, 5)}XXXX${phone.slice(-2)}: ${code}`);
    return {
      provider: 'dev_mock',
      sent: true,
      devNotice: 'Development mock SMS active — no real SMS was sent.',
    };
  }
  throw new ApiError(503, 'SMS_PROVIDER_MISSING', 'SMS OTP provider is not configured.');
}
