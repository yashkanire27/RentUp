'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, Search } from 'lucide-react';
import { INITIAL_CITIES } from '@rentup/shared';
import { Button } from '@/components/ui/button';

export function HeroSearchBar() {
  const router = useRouter();
  const [query, setQuery] = React.useState('');
  const [city, setCity] = React.useState('');

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (city) params.set('city', city);
    const qs = params.toString();
    router.push(qs ? `/explore?${qs}` : '/explore');
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-2 shadow-soft sm:flex-row sm:items-center"
      role="search"
      aria-label="Search rentals"
    >
      <div className="relative flex flex-1 items-center">
        <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-subtle" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search sherwanis, speakers, tents, guitars..."
          className="h-11 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
        />
      </div>

      <div className="hidden h-7 w-px bg-line sm:block" aria-hidden="true" />

      <div className="relative flex items-center sm:w-44">
        <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-accent" />
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          aria-label="Select city"
          className="h-11 w-full appearance-none rounded-xl bg-transparent pl-9 pr-4 text-sm font-medium text-ink focus:outline-none"
        >
          <option value="">All cities</option>
          {INITIAL_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <Button type="submit" size="md" className="sm:px-6">
        Search
      </Button>
    </form>
  );
}
