import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, ShieldCheck, Star } from 'lucide-react';
import { formatINR } from '../services/api.js';
import { Badge } from './ui.jsx';

export function ListingCard({ listing }) {
  const image = listing.images?.[0] || '/images/sherwani.svg';
  const bothVerified = listing.owner?.isPhoneVerified && listing.owner?.isEmailVerified;

  return (
    <Link
      to={`/listings/${listing._id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100">
        <img
          src={image}
          alt={listing.title}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute left-3 top-3 flex gap-1.5">
          {listing.isFeatured ? <Badge variant="warning">Featured</Badge> : null}
        </div>
        <div className="absolute bottom-3 left-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-ink/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
            <MapPin className="h-3 w-3 text-emerald-300" />
            {listing.location?.city}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="truncate font-medium">
            {listing.subcategory || listing.category?.name}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-ink shrink-0">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {Number(listing.ratingAvg || 0).toFixed(1)}
          </span>
        </div>

        <h3 className="mt-1.5 line-clamp-2 font-display text-base font-semibold text-ink group-hover:text-brand">
          {listing.title}
        </h3>

        <div className="mt-2 flex items-center gap-1.5 text-xs text-ink-muted">
          {bothVerified ? (
            <span className="inline-flex items-center gap-1 font-medium text-brand">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Phone &amp; Email Verified
            </span>
          ) : (
            <span>{listing.location?.area}</span>
          )}
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-end justify-between border-t border-line pt-3">
            <div>
              <p className="font-display text-lg font-bold tabular-nums text-ink">
                {formatINR(listing.rentalPrice)}
                <span className="text-xs font-normal text-ink-muted">
                  {' '}
                  / {String(listing.rentalPriceUnit || 'DAY').toLowerCase()}
                </span>
              </p>
              <p className="text-[11px] font-medium text-emerald-700">₹0 renter fee</p>
            </div>
            <div className="text-right">
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-brand" />
                Deposit {formatINR(listing.securityDeposit)}
              </p>
              <p className="text-[10px] text-ink-subtle">Refundable</p>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
