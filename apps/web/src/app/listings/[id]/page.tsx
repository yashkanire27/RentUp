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
  MessageCircle,
  ShieldCheck,
  Star,
} from 'lucide-react';
import {
  INSPECTION_WINDOW_HOURS,
  VerificationStatus,
  formatINRFromPaise,
} from '@rentup/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { buttonStyles } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getListingById } from '@/lib/preview-listings';

const conditionLabels: Record<string, string> = {
  NEW_LIKE: 'Like New',
  EXCELLENT: 'Excellent',
  GOOD: 'Good',
  FAIR: 'Fair',
};

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const listing = getListingById(id);

  if (!listing) {
    notFound();
  }

  const isVerified = listing.owner.verificationStatus === VerificationStatus.VERIFIED;
  const exampleTotalPaise = listing.dailyRatePaise + listing.securityDepositPaise;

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
        {/* Left column */}
        <div className="space-y-6 lg:col-span-7">
          <div className="overflow-hidden rounded-3xl border border-line bg-stone-100 shadow-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={listing.imageUrl}
              alt={listing.title}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">{listing.categoryName}</Badge>
              <Badge variant="neutral">{listing.subcategory}</Badge>
              <Badge variant="success">{conditionLabels[listing.condition] ?? listing.condition}</Badge>
              {listing.isSponsored ? <Badge variant="warning">Sponsored</Badge> : null}
              <Badge variant="neutral">Phase 1 Preview</Badge>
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
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                <Calendar className="h-4 w-4" />
                {listing.availableLabel}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
              {listing.description}
            </p>
          </div>

          {/* Item attributes */}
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

          {/* Included accessories */}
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

          {/* Privacy notice */}
          <Alert variant="info" title="Exact pickup address protected">
            Only the approximate locality ({listing.localityArea}, {listing.city}) is shown
            publicly. The exact handover address unlocks only after your booking is confirmed and
            paid through the platform.
          </Alert>
        </div>

        {/* Right sticky booking preview card */}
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

            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-muted">1-day rental (example)</span>
                <span className="font-medium tabular-nums text-ink">
                  {formatINRFromPaise(listing.dailyRatePaise)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Platform fee for renter</span>
                <span className="font-semibold text-emerald-700">₹0</span>
              </div>
              <div className="flex justify-between">
                <span className="inline-flex items-center gap-1 text-ink-muted">
                  <ShieldCheck className="h-4 w-4 text-brand" />
                  Refundable security deposit
                </span>
                <span className="font-medium tabular-nums text-ink">
                  {formatINRFromPaise(listing.securityDepositPaise)}
                </span>
              </div>
              <div className="flex justify-between border-t border-line pt-3 text-base font-bold text-ink">
                <span>Example checkout total</span>
                <span className="tabular-nums">{formatINRFromPaise(exampleTotalPaise)}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <Link
                href={`/login?next=${encodeURIComponent(`/listings/${listing.id}`)}`}
                className={buttonStyles({ variant: 'primary', size: 'lg', fullWidth: true })}
              >
                Sign in to request rental
              </Link>
              <Link
                href={`/login?next=${encodeURIComponent(`/listings/${listing.id}`)}`}
                className={buttonStyles({ variant: 'outline', size: 'md', fullWidth: true })}
              >
                <MessageCircle className="h-4 w-4" />
                Chat with owner in-app
              </Link>
            </div>

            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ink-subtle">
              <Lock className="h-3.5 w-3.5" />
              UPI-first • Booking &amp; payments connect in Phases 6 &amp; 8
            </p>

            {/* Owner summary */}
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
                  {listing.owner.responseTime} • {INSPECTION_WINDOW_HOURS}-hour return inspection
                  protection
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
