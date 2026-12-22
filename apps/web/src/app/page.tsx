import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  IndianRupee,
  MapPin,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  INSPECTION_WINDOW_HOURS,
  MAX_REPLACEMENT_VALUE_INR,
  formatINR,
} from '@rentup/shared';
import { buttonStyles } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CategoryCard } from '@/components/marketplace/category-card';
import { ListingCard } from '@/components/marketplace/listing-card';
import { HeroSearchBar } from '@/components/marketplace/hero-search-bar';
import { PREVIEW_LISTINGS } from '@/lib/preview-listings';
import { brand } from '@/lib/brand';

const trustHighlights = [
  {
    icon: IndianRupee,
    title: '₹0 Renter Platform Fee',
    description: 'Pay only the rental price and refundable deposit. Commission applies to owners only.',
  },
  {
    icon: ShieldCheck,
    title: `Hard ${formatINR(MAX_REPLACEMENT_VALUE_INR)} Value Cap`,
    description: 'Only affordable everyday & occasion items — safer for both owners and renters.',
  },
  {
    icon: Clock,
    title: `${INSPECTION_WINDOW_HOURS}-Hour Return Window`,
    description: 'No damage claim within 12 hours of return confirmation? Full deposit refund initiates.',
  },
  {
    icon: BadgeCheck,
    title: 'Verified Owners & UPI-First',
    description: 'ID, address & payout checks before listing. All payments happen safely inside the platform.',
  },
];

const steps = [
  {
    step: '01',
    title: 'Discover nearby & request',
    description:
      'Filter by city, category, price and dates. Chat safely inside the app to confirm fit, accessories or pickup timing.',
  },
  {
    step: '02',
    title: 'Pay securely via UPI',
    description:
      'No separate renter fees. Your refundable security deposit is tracked separately from the owner’s rental earnings.',
  },
  {
    step: '03',
    title: 'Meet, use & return easily',
    description:
      'Record handover & return photos together. After the 12-hour inspection window, your deposit refund is initiated.',
  },
];

export default function HomePage() {
  const featured = PREVIEW_LISTINGS.filter((item) => item.isFeatured).slice(0, 6);

  return (
    <div className="space-y-20 pb-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-brand-soft/60 via-canvas to-canvas pt-10 pb-16 sm:pt-14 sm:pb-20">
        <div
          className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-accent/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 rounded-full bg-brand/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="container-app relative grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="brand" className="px-3 py-1 text-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Launching in Mumbai, Pune &amp; Bengaluru
            </Badge>

            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[3.5rem]">
              Own less. Experience more.{' '}
              <span className="text-brand">Rent from people nearby.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
              Borrow wedding sherwanis, weekend camping tents, Bluetooth speakers, guitars &amp;
              more — or turn rarely used items worth up to {formatINR(MAX_REPLACEMENT_VALUE_INR)}{' '}
              into extra income.
            </p>

            <HeroSearchBar />

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-ink-muted">
              <span>Popular searches:</span>
              {['Sherwani', 'Mini projector', 'Camping tent', 'Guitar'].map((term) => (
                <Link
                  key={term}
                  href={`/explore?q=${encodeURIComponent(term)}`}
                  className="underline decoration-line-strong underline-offset-4 transition hover:text-brand hover:decoration-brand"
                >
                  {term}
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-4 pt-6">
                <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/lehenga.jpg"
                    alt="Terracotta embroidered festive lehenga"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <div className="p-3">
                    <p className="truncate text-xs font-semibold text-ink">Festive Lehenga</p>
                    <p className="text-[11px] font-medium text-brand">₹850/day • Pune</p>
                  </div>
                </div>
                <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/tent.jpg"
                    alt="2-person camping dome tent"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <div className="p-3">
                    <p className="truncate text-xs font-semibold text-ink">Camping Dome Tent</p>
                    <p className="text-[11px] font-medium text-brand">₹350/day • Pune</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/speaker.jpg"
                    alt="Portable Bluetooth party speaker"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <div className="p-3">
                    <p className="truncate text-xs font-semibold text-ink">Bluetooth Speaker</p>
                    <p className="text-[11px] font-medium text-brand">₹450/day • Bengaluru</p>
                  </div>
                </div>
                <div className="rounded-2xl border border-brand-border bg-brand p-4 text-white shadow-soft">
                  <Wallet className="h-5 w-5 text-emerald-200" />
                  <p className="mt-3 font-display text-lg font-bold leading-tight">
                    Earn from what sits in your closet
                  </p>
                  <p className="mt-1.5 text-xs text-emerald-100/90">
                    One account works for both renting and lending.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Strip */}
      <section className="container-app">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {trustHighlights.map((item) => (
            <div
              key={item.title}
              className="flex gap-3.5 rounded-2xl border border-line bg-surface p-5 shadow-card"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <item.icon className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-sm font-semibold text-ink">{item.title}</h2>
                <p className="text-xs leading-relaxed text-ink-muted">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories Section */}
      <section className="container-app space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">
              Multi-category marketplace
            </p>
            <h2 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">Browse by category</h2>
          </div>
          <Link
            href="/categories"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
          >
            View all categories &amp; rules
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {INITIAL_CATEGORIES.map((category) => (
            <CategoryCard key={category.slug} category={category} />
          ))}
        </div>
      </section>

      {/* Featured Listings */}
      <section className="container-app space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                Popular near you
              </p>
              <Badge variant="neutral">Phase 1 UI Preview</Badge>
            </div>
            <h2 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">Featured rentals</h2>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
          >
            Explore all items
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-line bg-surface py-16">
        <div className="container-app space-y-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">
              Built for trust
            </p>
            <h2 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">
              How {brand.name} works
            </h2>
            <p className="mt-2 text-sm text-ink-muted sm:text-base">
              Simple, transparent local pickup and return — with mandatory refundable deposits and
              no informal off-platform payments.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {steps.map((item) => (
              <div key={item.step} className="rounded-2xl border border-line bg-canvas p-6">
                <span className="font-display text-3xl font-extrabold text-brand/25">
                  {item.step}
                </span>
                <h3 className="mt-3 font-display text-lg font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.description}</p>
              </div>
            ))}
          </div>

          <div>
            <Link href="/how-it-works" className={buttonStyles({ variant: 'outline', size: 'md' })}>
              Read deposit &amp; cancellation policies
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Cities & Owner CTA */}
      <section className="container-app">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-3xl border border-line bg-surface p-7 shadow-card lg:col-span-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                Starting local
              </p>
              <h2 className="mt-1 text-2xl font-bold text-ink">Now live in 3 cities</h2>
              <p className="mt-2 text-sm text-ink-muted">
                Exact pickup addresses are always kept private until a booking is confirmed and
                paid.
              </p>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3">
              {INITIAL_CITIES.map((city) => (
                <Link
                  key={city}
                  href={`/explore?city=${encodeURIComponent(city)}`}
                  className="flex flex-col items-center justify-center rounded-2xl border border-line bg-canvas p-4 text-center transition hover:border-brand hover:bg-brand-soft"
                >
                  <MapPin className="h-5 w-5 text-brand" />
                  <span className="mt-2 text-sm font-semibold text-ink">{city}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-3xl bg-brand p-8 text-white shadow-soft lg:col-span-7 lg:p-10">
            <div
              className="pointer-events-none absolute -bottom-16 -right-12 h-64 w-64 rounded-full bg-white/10"
              aria-hidden="true"
            />
            <div className="relative max-w-xl space-y-4">
              <Badge className="border-white/20 bg-white/15 text-white">
                Turn idle items into income
              </Badge>
              <h2 className="text-2xl font-bold leading-tight sm:text-3xl">
                Have a sherwani worn once or a projector gathering dust?
              </h2>
              <p className="text-sm leading-relaxed text-emerald-100/95 sm:text-base">
                Set your own daily price, choose rental dates, and add a mandatory refundable
                security deposit. We verify every owner before publishing to keep the community
                safe.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/list-item"
                  className={buttonStyles({
                    variant: 'accent',
                    size: 'lg',
                  })}
                >
                  Start listing an item
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/register"
                  className={buttonStyles({
                    variant: 'outline',
                    size: 'lg',
                    className: 'border-white/30 bg-transparent text-white hover:bg-white/10 hover:border-white/60',
                  })}
                >
                  Create free account
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
