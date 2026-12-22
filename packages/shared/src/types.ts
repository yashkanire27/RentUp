import { ItemCondition, VerificationStatus } from './enums';
import { SupportedCity } from './constants';

export interface ListingSummary {
  id: string;
  title: string;
  description: string;
  categorySlug: string;
  categoryName: string;
  subcategory: string;
  city: SupportedCity;
  localityArea: string;
  condition: ItemCondition;
  replacementValuePaise: number;
  dailyRatePaise: number;
  weekendRatePaise?: number;
  weeklyRatePaise?: number;
  securityDepositPaise: number;
  minRentalDays: number;
  maxRentalDays: number;
  includedAccessories: string[];
  imageUrl: string;
  galleryUrls: string[];
  owner: {
    name: string;
    initials: string;
    verificationStatus: VerificationStatus;
    rating: number;
    reviewCount: number;
    responseTime: string;
    memberSince: string;
  };
  rating: number;
  reviewCount: number;
  isFeatured?: boolean;
  isSponsored?: boolean;
  availableLabel: string;
  attributes: Record<string, string>;
  createdAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
  };
  timestamp: string;
}
