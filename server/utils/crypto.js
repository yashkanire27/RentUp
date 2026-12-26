import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  return null;
}

export function hashSecretValue(namespace, identifier, value) {
  return crypto
    .createHash('sha256')
    .update(`${env.jwtAccessSecret}:${namespace}:${identifier}:${value}`)
    .digest('hex');
}

export function safeCompareHex(a, b) {
  const bufA = Buffer.from(String(a || ''), 'hex');
  const bufB = Buffer.from(String(b || ''), 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateOtpCode() {
  if (env.devMockOtpEnabled) return env.devMockOtpCode.padStart(6, '0').slice(0, 6);
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function generateOpaqueToken() {
  return crypto.randomBytes(32).toString('hex');
}
