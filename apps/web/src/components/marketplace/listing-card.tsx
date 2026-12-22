import Link from 'next/link';
import { BadgeCheck, MapPin, ShieldCheck, Star } from 'lucide-react';
import {
  VerificationStatus,
  formatINRFromPaise,
  type ListingSummary,
} from '@rentup/shared';
import { Badge } from '@/components/ui/badge';

export function ListingCard({ listing }: { listing: ListingSummary }) {
  const isVerified = listing.owner.verificationStatus === VerificationStatus.VERIFIED;

  return (
    <Link
      href={`/listings/${listing.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-card-hover"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={listing.imageUrl}
          alt={listing.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {listing.isSponsored ? (
            <Badge variant="warning" className="bg-amber-50/95 backdrop-blur-sm">
              Sponsored
            </Badge>
          ) : null}
          {listing.isFeatured && !listing.isSponsored ? (
            <Badge variant="brand" className="bg-brand-soft/95 backdrop-blur-sm">
              Featured
            </Badge>
          ) : null}
        </div>
        <div className="absolute bottom-3 left-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-ink/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
            <MapPin className="h-3 w-3 text-emerald-300" />
            {listing.city}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="truncate font-medium">{listing.subcategory}</span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-ink">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {listing.rating.toFixed(1)}
            <span className="text-ink-subtle">({listing.reviewCount})</span>
          </span>
        </div>

        <h3 className="mt-1.5 line-clamp-2 font-display text-base font-semibold leading-snug text-ink group-hover:text-brand">
          {listing.title}
        </h3>

        <div className="mt-2 flex items-center gap-1.5 text-xs text-ink-muted">
          {isVerified ? (
            <span className="inline-flex items-center gap-1 font-medium text-brand">
              <BadgeCheck className="h-3.5 w-3.5" />
              Verified owner
            </span>
          ) : (
            <span>Owner</span>
          )}
          <span className="text-ink-subtle">•</span>
          <span className="truncate">{listing.localityArea.replace(' (approx. area)', '')}</span>
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-end justify-between border-t border-line pt-3">
            <div>
              <p className="font-display text-lg font-bold tabular-nums text-ink">
                {formatINRFromPaise(listing.dailyRatePaise)}
                <span className="text-xs font-normal text-ink-muted"> / day</span>
              </p>
              <p className="text-[11px] font-medium text-emerald-700">₹0 renter fee</p>
            </div>
            <div className="text-right">
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-brand" />
                Deposit {formatINRFromPaise(listing.securityDepositPaise)}
              </p>
              <p className="text-[10px] text-ink-subtle">Refundable</p>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
