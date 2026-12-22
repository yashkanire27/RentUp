'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import {
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  VerificationStatus,
  type ListingSummary,
} from '@rentup/shared';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { EmptyState } from '@/components/ui/empty-state';
import { ListingCardSkeleton } from '@/components/ui/loading-state';
import { ListingCard } from '@/components/marketplace/listing-card';
import { apiRequest } from '@/lib/api-client';
import { PREVIEW_LISTINGS } from '@/lib/preview-listings';

type SortOption = 'relevance' | 'price_asc' | 'price_desc' | 'newest';

export function ExploreClient() {
  const searchParams = useSearchParams();

  const [query, setQuery] = React.useState(searchParams.get('q') ?? '');
  const [city, setCity] = React.useState(searchParams.get('city') ?? '');
  const [category, setCategory] = React.useState(searchParams.get('category') ?? '');
  const [maxPriceRupees, setMaxPriceRupees] = React.useState('');
  const [verifiedOnly, setVerifiedOnly] = React.useState(false);
  const [sort, setSort] = React.useState<SortOption>('relevance');

  const [loading, setLoading] = React.useState(true);
  const [usingPreviewFallback, setUsingPreviewFallback] = React.useState(false);
  const [liveItems, setLiveItems] = React.useState<ListingSummary[]>([]);

  React.useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (city) params.set('city', city);
      if (category) params.set('category', category);
      if (maxPriceRupees && Number(maxPriceRupees) > 0) {
        params.set('maxPrice', String(Math.round(Number(maxPriceRupees) * 100)));
      }
      if (verifiedOnly) params.set('verifiedOwner', 'true');
      if (sort) params.set('sort', sort);

      try {
        const res = await apiRequest<{ items: ListingSummary[] }>(
          `/search/listings?${params.toString()}`
        );
        if (!cancelled) {
          setLiveItems(res.items ?? []);
          setUsingPreviewFallback(false);
        }
      } catch {
        // Explicit fallback ONLY when API/PostgreSQL isn't reachable in local preview
        if (!cancelled) {
          setUsingPreviewFallback(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, city, category, maxPriceRupees, verifiedOnly, sort]);

  const previewFiltered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const maxPaise = maxPriceRupees ? Number(maxPriceRupees) * 100 : null;
    const results = PREVIEW_LISTINGS.filter((item) => {
      if (city && item.city !== city) return false;
      if (category && item.categorySlug !== category) return false;
      if (verifiedOnly && item.owner.verificationStatus !== VerificationStatus.VERIFIED) {
        return false;
      }
      if (maxPaise !== null && !Number.isNaN(maxPaise) && maxPaise > 0 && item.dailyRatePaise > maxPaise) {
        return false;
      }
      if (q) {
        const haystack = [
          item.title,
          item.description,
          item.categoryName,
          item.subcategory,
          item.city,
          item.localityArea,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    const sorted = [...results];
    if (sort === 'price_asc') sorted.sort((a, b) => a.dailyRatePaise - b.dailyRatePaise);
    else if (sort === 'price_desc') sorted.sort((a, b) => b.dailyRatePaise - a.dailyRatePaise);
    else if (sort === 'newest') sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return sorted;
  }, [query, city, category, maxPriceRupees, verifiedOnly, sort]);

  const displayedListings = usingPreviewFallback ? previewFiltered : liveItems;
  const hasFilters = Boolean(query || city || category || maxPriceRupees || verifiedOnly);

  function resetFilters() {
    setQuery('');
    setCity('');
    setCategory('');
    setMaxPriceRupees('');
    setVerifiedOnly(false);
    setSort('relevance');
  }

  return (
    <div className="container-app py-10 space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold text-ink">Explore rentals</h1>
            <Badge variant={usingPreviewFallback ? 'warning' : 'success'}>
              {usingPreviewFallback ? 'Preview Fallback' : 'Live DB Search'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            Zero separate renter fee • Mandatory refundable deposits • Max item value ₹15,000
          </p>
        </div>
        <p className="text-sm font-medium text-ink-muted">
          Showing <span className="font-semibold text-ink">{displayedListings.length}</span>{' '}
          {displayedListings.length === 1 ? 'listing' : 'listings'}
        </p>
      </div>

      {usingPreviewFallback ? (
        <Alert variant="warning" title="Database/API offline — showing preview catalogue">
          Could not reach <code>/api/v1/search/listings</code>. Connect PostgreSQL and start{' '}
          <code>apps/api</code> to search live approved database records.
        </Alert>
      ) : null}

      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search items, brands, occasions..."
              leftIcon={<Search className="h-4 w-4" />}
              aria-label="Search listings"
            />
          </div>

          <div className="lg:col-span-2">
            <Select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="All cities"
              aria-label="Filter by city"
              options={INITIAL_CITIES.map((c) => ({ label: c, value: c }))}
            />
          </div>

          <div className="lg:col-span-2">
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="All categories"
              aria-label="Filter by category"
              options={INITIAL_CATEGORIES.map((c) => ({ label: c.name, value: c.slug }))}
            />
          </div>

          <div className="lg:col-span-2">
            <Input
              type="number"
              min={0}
              value={maxPriceRupees}
              onChange={(e) => setMaxPriceRupees(e.target.value)}
              placeholder="Max ₹/day"
              aria-label="Maximum daily price in rupees"
            />
          </div>

          <div className="lg:col-span-2">
            <Select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              aria-label="Sort listings"
              options={[
                { label: 'Sort: Relevance', value: 'relevance' },
                { label: 'Price: Low to high', value: 'price_asc' },
                { label: 'Price: High to low', value: 'price_desc' },
                { label: 'Recently added', value: 'newest' },
              ]}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="h-4 w-4 rounded border-line-strong text-brand focus:ring-brand"
              />
              Verified owners only
            </label>
            {city ? (
              <Badge variant="brand">
                {city}
                <button type="button" onClick={() => setCity('')} aria-label="Remove city filter" className="ml-1">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ) : null}
            {category ? (
              <Badge variant="brand">
                {INITIAL_CATEGORIES.find((c) => c.slug === category)?.name ?? category}
                <button type="button" onClick={() => setCategory('')} aria-label="Remove category filter" className="ml-1">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ) : null}
          </div>

          {hasFilters ? (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <ListingCardSkeleton key={i} />
          ))}
        </div>
      ) : displayedListings.length === 0 ? (
        <EmptyState
          title="No matching rentals found"
          description="Try widening your search keyword, selecting another city, or raising your maximum daily price."
          action={
            <Button variant="primary" size="sm" onClick={resetFilters}>
              Reset all filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {displayedListings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}
    </div>
  );
}
