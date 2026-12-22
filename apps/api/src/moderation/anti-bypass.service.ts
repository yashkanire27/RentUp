import { Injectable } from '@nestjs/common';
import { ModerationAction } from '@prisma/client';

export interface AntiBypassAnalysis {
  action: ModerationAction;
  riskScore: number;
  reasons: string[];
  normalizedPreview: string;
}

const WORD_DIGIT_MAP: Record<string, string> = {
  zero: '0',
  oh: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
};

const UPI_HANDLES_REGEX =
  /[a-z0-9._-]{2,}@(ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|upi|ibl|axl|apl|fbl|icici|hdfcbank|sbi|kotak|jupiteraxis)/i;

const EMAIL_REGEX = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;

const EXTERNAL_LINK_REGEX =
  /\b(wa\.me|api\.whatsapp\.com|whatsapp\.com\/channel|t\.me|telegram\.me|razorpay\.me|paypal\.me|paytm\.me|bit\.ly|tinyurl\.com|upi:\/\/pay)\b/i;

const DIRECT_PAYMENT_PHRASE_REGEX =
  /\b(pay\s+direct(ly)?|direct\s+payment|outside\s+(the\s+)?(app|platform)|avoid\s+(commission|fees?)|gpay\s+me|phonepe\s+me|paytm\s+me|cash\s+on\s+pickup|transfer\s+directly|neft|imps|rtgs|bank\s+details)\b/i;

const CONTACT_CHANNEL_PHRASE_REGEX =
  /\b(whatsapp|what's\s*app|watsapp|wa\s+number|call\s+me|text\s+me|dm\s+on\s+(insta|instagram|telegram)|telegram\s+(id|handle)|my\s+number|share\s+number|contact\s+number)\b/i;

export function normalizeMessageText(raw: string): string {
  // Remove zero-width & invisible formatting chars
  let text = raw.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '').toLowerCase();

  // Normalize obfuscated email markers
  text = text
    .replace(/\s*(\[at\]|\(at\)|\bat\b)\s*/gi, '@')
    .replace(/\s*(\[dot\]|\(dot\)|\bdot\b)\s*/gi, '.');

  // Convert spelled-out single digits (e.g., "nine eight seven...") to digits
  text = text.replace(
    /\b(zero|oh|one|two|three|four|five|six|seven|eight|nine)\b/gi,
    (match) => WORD_DIGIT_MAP[match.toLowerCase()] ?? match
  );

  return text.replace(/\s+/g, ' ').trim();
}

export function extractCollapsedDigitRuns(normalized: string): string[] {
  // Collapse digit sequences separated by spaces, dashes, dots, underscores, or parentheses
  const matches = normalized.match(/(?:\+?\d[\s\-._()]*){8,14}/g) ?? [];
  return matches.map((m) => m.replace(/\D/g, ''));
}

export function hasIndianPhoneNumber(normalized: string): boolean {
  const runs = extractCollapsedDigitRuns(normalized);
  for (const digits of runs) {
    // 10-digit mobile starting 6-9, or 11-digit with leading 0, or 12-digit with 91
    if (/^[6-9]\d{9}$/.test(digits)) return true;
    if (/^0[6-9]\d{9}$/.test(digits)) return true;
    if (/^91[6-9]\d{9}$/.test(digits)) return true;
  }
  return false;
}

/**
 * Multi-stage anti-circumvention analyzer.
 * Tuned to catch contact/payment bypass while keeping normal rental discussions
 * (sizes, measurements, rental dates, prices, condition) flowing cleanly.
 */
export function analyzeMessageForBypass(rawBody: string): AntiBypassAnalysis {
  const normalized = normalizeMessageText(rawBody);
  const reasons: string[] = [];
  let riskScore = 0;

  if (hasIndianPhoneNumber(normalized)) {
    riskScore += 80;
    reasons.push('PHONE_NUMBER_DETECTED');
  }

  if (UPI_HANDLES_REGEX.test(normalized)) {
    riskScore += 85;
    reasons.push('UPI_HANDLE_DETECTED');
  }

  if (EMAIL_REGEX.test(normalized)) {
    riskScore += 75;
    reasons.push('EMAIL_ADDRESS_DETECTED');
  }

  if (EXTERNAL_LINK_REGEX.test(normalized)) {
    riskScore += 80;
    reasons.push('EXTERNAL_CONTACT_OR_PAYMENT_LINK');
  }

  if (DIRECT_PAYMENT_PHRASE_REGEX.test(normalized)) {
    riskScore += 70;
    reasons.push('DIRECT_PAYMENT_ATTEMPT');
  }

  if (CONTACT_CHANNEL_PHRASE_REGEX.test(normalized)) {
    riskScore += 40;
    reasons.push('OFF_PLATFORM_CONTACT_PHRASE');
  }

  let action: ModerationAction = ModerationAction.ALLOW;
  if (riskScore >= 70) {
    action = ModerationAction.BLOCK_AND_LOG;
  } else if (riskScore >= 30) {
    action = ModerationAction.FLAG_FOR_REVIEW;
  }

  return {
    action,
    riskScore: Math.min(100, riskScore),
    reasons,
    normalizedPreview: normalized.slice(0, 120),
  };
}

@Injectable()
export class AntiBypassService {
  analyze(body: string): AntiBypassAnalysis {
    return analyzeMessageForBypass(body);
  }
}
