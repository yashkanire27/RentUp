export const DEFAULT_BRAND_NAME = 'Borrowly';
export const DEFAULT_BRAND_TAGLINE = 'Rent smarter across Mumbai, Pune & Bengaluru';
export const DEFAULT_CURRENCY = 'INR';

/**
 * Non-negotiable business rule: Maximum item replacement value.
 * No administrator override permitted. Enforced in UI, API, and DB CHECK constraint.
 */
export const MAX_REPLACEMENT_VALUE_INR = 15000;
export const MAX_REPLACEMENT_VALUE_PAISE = MAX_REPLACEMENT_VALUE_INR * 100; // 1,500,000 paise

export const INSPECTION_WINDOW_HOURS = 12;

export const INITIAL_CITIES = ['Mumbai', 'Pune', 'Bengaluru'] as const;
export type SupportedCity = (typeof INITIAL_CITIES)[number];

export interface CancellationTier {
  label: string;
  windowDescription: string;
  renterChargePercent: number;
  depositRefundPercent: number;
}

export const DEFAULT_CANCELLATION_TIERS: readonly CancellationTier[] = [
  {
    label: 'More than 72 hours before rental',
    windowDescription: 'Free cancellation',
    renterChargePercent: 0,
    depositRefundPercent: 100,
  },
  {
    label: '24–72 hours before rental',
    windowDescription: 'Small fee on rental amount only',
    renterChargePercent: 5,
    depositRefundPercent: 100,
  },
  {
    label: 'Less than 24 hours before rental',
    windowDescription: 'Applied to rental amount only',
    renterChargePercent: 10,
    depositRefundPercent: 100,
  },
  {
    label: 'Owner cancellation (any time before handover)',
    windowDescription: 'Full refund of rental fee & deposit',
    renterChargePercent: 0,
    depositRefundPercent: 100,
  },
] as const;

export const RESTRICTED_ELECTRONICS_ITEMS: readonly string[] = [
  'Smartphones',
  'Laptops',
  'Tablets',
  'Gaming consoles',
  'Drones',
  'Expensive cameras and lenses',
  'High-value audio systems',
] as const;

export interface BrandConfig {
  name: string;
  tagline: string;
  supportEmail: string;
  currency: string;
  cities: readonly string[];
}

export function getBrandConfig(env?: {
  NEXT_PUBLIC_BRAND_NAME?: string;
  NEXT_PUBLIC_BRAND_TAGLINE?: string;
  SUPPORT_EMAIL?: string;
}): BrandConfig {
  return {
    name: env?.NEXT_PUBLIC_BRAND_NAME?.trim() || DEFAULT_BRAND_NAME,
    tagline: env?.NEXT_PUBLIC_BRAND_TAGLINE?.trim() || DEFAULT_BRAND_TAGLINE,
    supportEmail: env?.SUPPORT_EMAIL?.trim() || 'support@borrowly.example',
    currency: DEFAULT_CURRENCY,
    cities: INITIAL_CITIES,
  };
}
