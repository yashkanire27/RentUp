const WORD_DIGIT_MAP = {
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

const UPI_REGEX =
  /[a-z0-9._-]{2,}@(ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|upi|ibl|axl|apl|fbl|icici|hdfcbank|sbi|kotak)/i;
const EMAIL_REGEX = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const EXTERNAL_LINK_REGEX =
  /\b(wa\.me|api\.whatsapp\.com|t\.me|telegram\.me|razorpay\.me|paypal\.me|paytm\.me|upi:\/\/pay)\b/i;
const DIRECT_PAY_REGEX =
  /\b(pay\s+direct(ly)?|direct\s+payment|outside\s+(the\s+)?(app|platform)|avoid\s+(commission|fees?)|gpay\s+me|phonepe\s+me|paytm\s+me|cash\s+on\s+pickup|transfer\s+directly|neft|imps|rtgs)\b/i;
const CONTACT_PHRASE_REGEX =
  /\b(whatsapp|what's\s*app|watsapp|call\s+me|text\s+me|dm\s+on\s+(insta|instagram|telegram)|my\s+number|share\s+number)\b/i;

export function normalizeText(raw) {
  let text = String(raw || '').replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '').toLowerCase();
  text = text
    .replace(/\s*(\[at\]|\(at\)|\bat\b)\s*/gi, '@')
    .replace(/\s*(\[dot\]|\(dot\)|\bdot\b)\s*/gi, '.');
  text = text.replace(
    /\b(zero|oh|one|two|three|four|five|six|seven|eight|nine)\b/gi,
    (m) => WORD_DIGIT_MAP[m.toLowerCase()] ?? m
  );
  return text.replace(/\s+/g, ' ').trim();
}

function hasIndianPhone(normalized) {
  const runs = normalized.match(/(?:\+?\d[\s\-._()]*){8,14}/g) ?? [];
  return runs.some((m) => {
    const d = m.replace(/\D/g, '');
    return /^[6-9]\d{9}$/.test(d) || /^0[6-9]\d{9}$/.test(d) || /^91[6-9]\d{9}$/.test(d);
  });
}

export function analyzeMessageForBypass(rawBody) {
  const normalized = normalizeText(rawBody);
  const reasons = [];
  let riskScore = 0;

  if (hasIndianPhone(normalized)) {
    riskScore += 80;
    reasons.push('PHONE_NUMBER_DETECTED');
  }
  if (UPI_REGEX.test(normalized)) {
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
  if (DIRECT_PAY_REGEX.test(normalized)) {
    riskScore += 70;
    reasons.push('DIRECT_PAYMENT_ATTEMPT');
  }
  if (CONTACT_PHRASE_REGEX.test(normalized)) {
    riskScore += 40;
    reasons.push('OFF_PLATFORM_CONTACT_PHRASE');
  }

  let moderationAction = 'ALLOW';
  if (riskScore >= 70) moderationAction = 'BLOCK';
  else if (riskScore >= 30) moderationAction = 'FLAG';

  return { moderationAction, riskScore: Math.min(100, riskScore), reasons };
}
