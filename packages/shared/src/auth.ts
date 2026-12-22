export function normalizeIndianPhoneE164(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  return null;
}

export function maskIdentifier(value: string, visibleEnd = 4): string {
  const cleaned = value.trim();
  if (cleaned.length <= visibleEnd) {
    return 'X'.repeat(cleaned.length);
  }
  if (cleaned.includes('@')) {
    const [local, domain] = cleaned.split('@');
    const keep = Math.min(2, local.length);
    return `${local.slice(0, keep)}${'*'.repeat(Math.max(2, local.length - keep))}@${domain}`;
  }
  return `${'X'.repeat(Math.max(4, cleaned.length - visibleEnd))}${cleaned.slice(-visibleEnd)}`;
}
