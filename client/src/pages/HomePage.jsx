import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, IndianRupee, MapPin, Search, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { api, BRAND_NAME } from '../services/api.js';
import { Badge, Button, Card } from '../components/ui.jsx';
import { CategoryIcon } from '../components/CategoryIcon.jsx';
import { ListingCard } from '../components/ListingCard.jsx';

export function HomePage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);

  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data.data.categories || [])).catch(() => {});
    api.get('/listings?featured=true&limit=6').then((r) => setFeatured(r.data.data.items || [])).catch(() => {});
  }, []);

  function onSearch(e) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (city) params.set('city', city);
    navigate(`/explore?${params.toString()}`);
  }

  return (
    <div className="space-y-16 pb-8">
      <section className="border-b border-line bg-gradient-to-b from-brand-soft/60 via-canvas to-canvas py-12 sm:py-16">
        <div className="container-app grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="brand">
              <Sparkles className="h-3.5 w-3.5" />
              Mumbai • Pune • Bengaluru
            </Badge>
            <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">
              Own less. Experience more.{' '}
              <span className="text-brand">Rent from people nearby.</span>
            </h1>
            <p className="max-w-xl text-base text-ink-muted sm:text-lg">
              Borrow wedding wear, speakers, projectors, tents &amp; guitars — or earn from items
              worth up to ₹15,000. Quick signup with Phone &amp; Email verification only.
            </p>
            <form
              onSubmit={onSearch}
              className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-2 shadow-soft sm:flex-row"
            >
              <div className="relative flex flex-1 items-center">
                <Search className="absolute left-3 h-4 w-4 text-ink-subtle" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search sherwanis, speakers, tents, guitars..."
                  className="h-11 w-full rounded-xl pl-9 pr-3 text-sm focus:outline-none"
                />
              </div>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-11 rounded-xl border border-line px-3 text-sm sm:w-40"
              >
                <option value="">All cities</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Pune">Pune</option>
                <option value="Bengaluru">Bengaluru</option>
              </select>
              <Button type="submit">Search</Button>
            </form>
          </div>
          <div className="grid grid-cols-2 gap-4 lg:col-span-5">
            <div className="space-y-4 pt-6">
              <Card className="overflow-hidden">
                <img src="/images/lehenga.jpg" alt="Festive lehenga" className="aspect-[4/3] w-full object-cover" />
                <p className="p-3 text-xs font-semibold">Festive Lehenga • ₹850/day</p>
              </Card>
              <Card className="overflow-hidden">
                <img src="/images/tent.jpg" alt="Camping tent" className="aspect-[4/3] w-full object-cover" />
                <p className="p-3 text-xs font-semibold">Camping Tent • ₹350/day</p>
              </Card>
            </div>
            <div className="space-y-4">
              <Card className="overflow-hidden">
                <img src="/images/speaker.jpg" alt="Bluetooth speaker" className="aspect-[4/3] w-full object-cover" />
                <p className="p-3 text-xs font-semibold">Bluetooth Speaker • ₹450/day</p>
              </Card>
              <div className="rounded-2xl bg-brand p-4 text-white shadow-soft">
                <Wallet className="h-5 w-5 text-emerald-200" />
                <p className="mt-2 font-display text-base font-bold leading-snug">
                  Turn unused gear into extra income
                </p>
                <p className="mt-1 text-xs text-emerald-100/90">No Aadhaar or PAN upload needed.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container-app grid gap-4 sm:grid-cols-3">
        {[
          { Icon: IndianRupee, title: '₹0 Renter Fee', desc: 'Pay only rental price and refundable deposit.' },
          { Icon: ShieldCheck, title: '₹15,000 Value Cap', desc: 'Safer, affordable everyday & occasion items.' },
          { Icon: Clock, title: '12h Return Window', desc: 'Auto-refund initiated if no claim in 12 hours.' },
        ].map((t) => (
          <Card key={t.title} className="flex gap-3 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <t.Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-semibold">{t.title}</p>
              <p className="text-xs text-ink-muted">{t.desc}</p>
            </div>
          </Card>
        ))}
      </section>

      <section className="container-app space-y-5">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-bold sm:text-3xl">Browse by category</h2>
          <Link to="/categories" className="text-sm font-semibold text-brand inline-flex items-center gap-1 hover:underline">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat) => (
            <Link
              key={cat._id}
              to={`/explore?category=${encodeURIComponent(cat.slug)}`}
              className="rounded-2xl border border-line bg-surface p-5 shadow-card hover:border-brand-border hover:shadow-card-hover transition"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <CategoryIcon name={cat.icon} />
              </div>
              <h3 className="mt-3 font-display text-base font-semibold">{cat.name}</h3>
              <p className="mt-1 text-xs text-ink-muted">{cat.description}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="container-app space-y-5">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-bold sm:text-3xl">Featured rentals</h2>
          <Link to="/explore" className="text-sm font-semibold text-brand inline-flex items-center gap-1 hover:underline">
            Explore all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((item) => (
            <ListingCard key={item._id} listing={item} />
          ))}
        </div>
      </section>

      <section className="container-app">
        <div className="rounded-3xl bg-brand p-8 text-white flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl space-y-2">
            <h2 className="text-2xl font-bold sm:text-3xl">Ready to earn on {BRAND_NAME}?</h2>
            <p className="text-sm text-emerald-100">
              Just verify your phone number and email — list your first item in under 2 minutes.
            </p>
            <div className="flex gap-3 pt-1 text-xs text-emerald-100">
              {['Mumbai', 'Pune', 'Bengaluru'].map((c) => (
                <span key={c} className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-accent" /> {c}
                </span>
              ))}
            </div>
          </div>
          <Link to="/list-item">
            <Button variant="accent" size="lg">
              List an item <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
