import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Check,
  Clock,
  Lock,
  MapPin,
  Star,
} from 'lucide-react';
import {
  INSPECTION_WINDOW_HOURS,
  VerificationStatus,
  formatINRFromPaise,
} from '@rentup/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ListingActions } from '@/components/marketplace/listing-actions';
import { getListingById } from '@/lib/preview-listings';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

const conditionLabels: Record<string, string> = {
  NEW_LIKE: 'Like New',
  EXCELLENT: 'Excellent',
  GOOD: 'Good',
  FAIR: 'Fair',
};

interface ResolvedListing {
  id: string;
  title: string;
  description: string;
  categoryName: string;
  subcategory: string;
  city: string;
  localityArea: string;
  condition: string;
  replacementValuePaise: number;
  dailyRatePaise: number;
  weekendRatePaise?: number | null;
  securityDepositPaise: number;
  minRentalDays: number;
  maxRentalDays: number;
  includedAccessories: string[];
  imageUrl: string | null;
  owner: {
    name: string;
    initials: string;
    verificationStatus: VerificationStatus;
    rating: number;
    reviewCount: number;
    responseTime?: string;
    memberSince: string;
  };
  rating: number;
  reviewCount: number;
  isSponsored?: boolean;
  availableLabel?: string;
  attributes: Record<string, string>;
  reviews?: Array<{ id: string; rating: number; comment: string | null; reviewerName: string }>;
  isPreviewFallback: boolean;
}

async function loadListing(id: string): Promise<ResolvedListing | null> {
  try {
    const res = await fetch(`${API_BASE}/listings/${encodeURIComponent(id)}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const json = (await res.json()) as {
        success?: boolean;
        data?: {
          listing: {
            id: string;
            title: string;
            description: string;
            categoryName: string;
            subcategory: string;
            city: string;
            localityArea: string;
            condition: string;
            replacementValuePaise: number;
            dailyRatePaise: number;
            weekendRatePaise: number | null;
            securityDepositPaise: number;
            minRentalDays: number;
            maxRentalDays: number;
            includedAccessories: string[];
            imageUrl: string | null;
            rating: number;
            reviewCount: number;
            isSponsored?: boolean;
            attributes: Record<string, string>;
            owner: {
              name: string;
              verificationStatus: VerificationStatus;
              rating: number;
              reviewCount: number;
              memberSince: string;
            };
          };
          reviews?: Array<{ id: string; rating: number; comment: string | null; reviewerName: string }>;
        };
      };
      if (json.success && json.data?.listing) {
        const l = json.data.listing;
        const initials = l.owner.name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() ?? '')
          .join('') || 'OW';
        return {
          ...l,
          owner: { ...l.owner, initials },
          reviews: json.data.reviews ?? [],
          isPreviewFallback: false,
        };
      }
    } else if (res.status === 404) {
      // Fall through to preview catalogue only for known Phase 1 preview IDs
      const preview = getListingById(id);
      return preview ? { ...preview, isPreviewFallback: true } : null;
    }
  } catch {
    // API/DB unreachable locally — allow preview fallback ONLY for preview IDs
  }

  const preview = getListingById(id);
  return preview ? { ...preview, isPreviewFallback: true } : null;
}

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const listing = await loadListing(id);

  if (!listing) {
    notFound();
  }

  const isVerified = listing.owner.verificationStatus === VerificationStatus.VERIFIED;

  return (
    <div className="container-app py-8 space-y-8">
      <Link
        href="/explore"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to explore
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="overflow-hidden rounded-3xl border border-line bg-stone-100 shadow-card">
            {listing.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={listing.imageUrl}
                alt={listing.title}
                className="aspect-[4/3] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center text-sm text-ink-subtle">
                No listing image uploaded
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">{listing.categoryName}</Badge>
              <Badge variant="neutral">{listing.subcategory}</Badge>
              <Badge variant="success">{conditionLabels[listing.condition] ?? listing.condition}</Badge>
              {listing.isSponsored ? <Badge variant="warning">Sponsored</Badge> : null}
              {listing.isPreviewFallback ? (
                <Badge variant="warning">Preview Fallback</Badge>
              ) : (
                <Badge variant="success">Live Listing</Badge>
              )}
            </div>

            <h1 className="text-2xl font-bold text-ink sm:text-3xl">{listing.title}</h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {listing.rating.toFixed(1)}
                <span className="font-normal text-ink-muted">({listing.reviewCount} reviews)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-accent" />
                {listing.localityArea}, {listing.city}
              </span>
              {listing.availableLabel ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                  <Calendar className="h-4 w-4" />
                  {listing.availableLabel}
                </span>
              ) : null}
            </div>

            <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
              {listing.description}
            </p>
          </div>

          <Card className="p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Item details</h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
                  Replacement value
                </dt>
                <dd className="mt-0.5 text-sm font-semibold tabular-nums text-ink">
                  {formatINRFromPaise(listing.replacementValuePaise)}{' '}
                  <span className="text-xs font-normal text-ink-muted">(within ₹15,000 limit)</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
                  Rental duration
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-ink">
                  {listing.minRentalDays}–{listing.maxRentalDays} days
                </dd>
              </div>
              {Object.entries(listing.attributes).map(([key, value]) => (
                <div key={key}>
                  <dt className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
                    {key}
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {listing.includedAccessories.length > 0 ? (
            <Card className="p-6 space-y-3">
              <h2 className="text-lg font-semibold text-ink">Included accessories</h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {listing.includedAccessories.map((acc) => (
                  <li key={acc} className="flex items-center gap-2 text-sm text-ink-muted">
                    <Check className="h-4 w-4 text-brand" />
                    {acc}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {listing.reviews && listing.reviews.length > 0 ? (
            <Card className="p-6 space-y-4">
              <h2 className="text-lg font-semibold text-ink">Recent reviews</h2>
              <ul className="space-y-3">
                {listing.reviews.map((rev) => (
                  <li key={rev.id} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink">{rev.reviewerName}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {rev.rating}/5
                      </span>
                    </div>
                    {rev.comment ? <p className="mt-1 text-sm text-ink-muted">{rev.comment}</p> : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Alert variant="info" title="Exact pickup address protected">
            Only the approximate locality ({listing.localityArea}, {listing.city}) is shown
            publicly. The exact handover address unlocks only after your booking is confirmed and
            paid through the platform.
          </Alert>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <Card className="sticky top-24 p-6 space-y-5">
            <div className="flex items-baseline justify-between gap-4 border-b border-line pb-4">
              <div>
                <p className="font-display text-3xl font-bold tabular-nums text-ink">
                  {formatINRFromPaise(listing.dailyRatePaise)}
                  <span className="text-sm font-normal text-ink-muted"> / day</span>
                </p>
                {listing.weekendRatePaise ? (
                  <p className="mt-1 text-xs text-ink-muted">
                    Weekend rate: {formatINRFromPaise(listing.weekendRatePaise)}
                  </p>
                ) : null}
              </div>
              <Badge variant="success">₹0 renter fee</Badge>
            </div>

            <ListingActions
              listingId={listing.id}
              dailyRatePaise={listing.dailyRatePaise}
              securityDepositPaise={listing.securityDepositPaise}
              minRentalDays={listing.minRentalDays}
              maxRentalDays={listing.maxRentalDays}
            />

            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ink-subtle">
              <Lock className="h-3.5 w-3.5" />
              UPI-first • No direct owner payments • Exact address locked until confirmed
            </p>

            <div className="border-t border-line pt-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft font-display text-sm font-bold text-brand">
                  {listing.owner.initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-semibold text-ink">{listing.owner.name}</p>
                    {isVerified ? (
                      <BadgeCheck className="h-4 w-4 shrink-0 text-brand" aria-label="Verified owner" />
                    ) : null}
                  </div>
                  <p className="text-xs text-ink-muted">
                    {listing.owner.rating.toFixed(1)}★ ({listing.owner.reviewCount}) • Member since{' '}
                    {listing.owner.memberSince}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
                <Clock className="h-3.5 w-3.5 text-brand" />
                <span>
                  {listing.owner.responseTime ? `${listing.owner.responseTime} • ` : ''}
                  {INSPECTION_WINDOW_HOURS}-hour return inspection protection
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
