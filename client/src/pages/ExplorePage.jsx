import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, extractErrorMessage } from '../services/api.js';
import { Alert, Button, EmptyState, Input, Loader, Select } from '../components/ui.jsx';
import { ListingCard } from '../components/ListingCard.jsx';

export function ExplorePage() {
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('relevance');
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data.data.categories || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (city) params.set('city', city);
        if (category) params.set('category', category);
        if (maxPrice) params.set('maxPrice', maxPrice);
        if (sort) params.set('sort', sort);
        const { data } = await api.get(`/listings?${params.toString()}`);
        setItems(data.data.items || []);
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [q, city, category, maxPrice, sort]);

  return (
    <div className="container-app py-10 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Explore rentals</h1>
        <p className="text-sm text-ink-muted">
          Browse without logging in • ₹0 renter fee • Mandatory refundable deposits
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-4 shadow-card grid gap-3 md:grid-cols-5">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search items..." />
        <Select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="All cities"
          options={['Mumbai', 'Pune', 'Bengaluru'].map((c) => ({ label: c, value: c }))}
        />
        <Select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="All categories"
          options={categories.map((c) => ({ label: c.name, value: c.slug }))}
        />
        <Input type="number" min={0} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Max ₹/day" />
        <Select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          options={[
            { label: 'Sort: Relevance', value: 'relevance' },
            { label: 'Price: Low to High', value: 'price_asc' },
            { label: 'Price: High to Low', value: 'price_desc' },
            { label: 'Newest', value: 'newest' },
          ]}
        />
      </div>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {loading ? (
        <Loader text="Searching listings..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching rentals"
          description="Try clearing a filter or searching another city."
          action={
            <Button
              size="sm"
              onClick={() => {
                setQ('');
                setCity('');
                setCategory('');
                setMaxPrice('');
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ListingCard key={item._id} listing={item} />
          ))}
        </div>
      )}
    </div>
  );
}
