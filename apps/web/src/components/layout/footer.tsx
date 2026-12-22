import Link from 'next/link';
import { ShieldCheck, MapPin } from 'lucide-react';
import { INITIAL_CITIES, MAX_REPLACEMENT_VALUE_INR, formatINR } from '@rentup/shared';
import { BrandLogo } from '@/components/brand/brand-logo';
import { brand } from '@/lib/brand';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line bg-ink text-stone-300">
      <div className="container-app py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <BrandLogo inverted />
            <p className="text-sm leading-relaxed text-stone-400">
              {brand.tagline}. Rent everyday essentials and occasion wear from verified neighbours
              with refundable security deposits and zero renter fees.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Max item value: {formatINR(MAX_REPLACEMENT_VALUE_INR)}
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
              Marketplace
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/explore" className="transition hover:text-white">
                  Explore listings
                </Link>
              </li>
              <li>
                <Link href="/categories" className="transition hover:text-white">
                  All categories
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="transition hover:text-white">
                  How it works
                </Link>
              </li>
              <li>
                <Link href="/list-item" className="transition hover:text-white">
                  List an item
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
              Account &amp; Trust
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/login" className="transition hover:text-white">
                  Sign in with OTP
                </Link>
              </li>
              <li>
                <Link href="/register" className="transition hover:text-white">
                  Create account
                </Link>
              </li>
              <li>
                <Link href="/how-it-works#deposits" className="transition hover:text-white">
                  Security deposit policy
                </Link>
              </li>
              <li>
                <Link href="/how-it-works#cancellation" className="transition hover:text-white">
                  Cancellation policy
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
              Launch Cities
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {INITIAL_CITIES.map((city) => (
                <li key={city}>
                  <Link
                    href={`/explore?city=${encodeURIComponent(city)}`}
                    className="inline-flex items-center gap-2 transition hover:text-white"
                  >
                    <MapPin className="h-3.5 w-3.5 text-accent" />
                    {city}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-xs text-stone-500">
              Preview build (Phase 1): UPI payments, OTP auth &amp; PostgreSQL listings wire up in
              upcoming phases.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-stone-500 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {brand.name} (RentUp). Configurable working brand name.
          </p>
          <p>UPI-first • No direct owner payments • 12-hour return inspection window</p>
        </div>
      </div>
    </footer>
  );
}
