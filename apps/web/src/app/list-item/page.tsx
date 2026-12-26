'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  INITIAL_CATEGORIES,
  ItemCondition,
  MAX_REPLACEMENT_VALUE_INR,
  formatINR,
  inrToPaise,
} from '@rentup/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonStyles } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ApiError, apiRequest } from '@/lib/api-client';

interface ApiCategory {
  id: string;
  slug: string;
  name: string;
  subcategories: Array<{ id: string; name: string }>;
}

interface ApiAddress {
  id: string;
  label: string;
  city: string;
  localityArea: string;
}

export default function ListItemPage() {
  const [categories, setCategories] = React.useState<ApiCategory[]>([]);
  const [addresses, setAddresses] = React.useState<ApiAddress[]>([]);
  const [apiConnected, setApiConnected] = React.useState(false);

  const [categoryId, setCategoryId] = React.useState('');
  const [categorySlug, setCategorySlug] = React.useState('clothing-fashion');
  const [subcategoryId, setSubcategoryId] = React.useState('');
  const [addressId, setAddressId] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [condition, setCondition] = React.useState<ItemCondition>(ItemCondition.EXCELLENT);
  const [replacementValue, setReplacementValue] = React.useState('8000');
  const [dailyRate, setDailyRate] = React.useState('500');
  const [deposit, setDeposit] = React.useState('2000');
  const [minDays, setMinDays] = React.useState('1');
  const [maxDays, setMaxDays] = React.useState('7');
  const [accessories, setAccessories] = React.useState('');

  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [success, setSuccess] = React.useState('');

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const catRes = await apiRequest<{ categories: ApiCategory[] }>('/categories');
        if (!cancelled && catRes.categories?.length) {
          setCategories(catRes.categories);
          setCategoryId(catRes.categories[0].id);
          setCategorySlug(catRes.categories[0].slug);
          setSubcategoryId(catRes.categories[0].subcategories[0]?.id ?? '');
          setApiConnected(true);
        }
      } catch {
        setApiConnected(false);
      }

      try {
        const addrRes = await apiRequest<{ addresses: ApiAddress[] }>('/users/me/addresses');
        if (!cancelled && addrRes.addresses?.length) {
          setAddresses(addrRes.addresses);
          setAddressId(addrRes.addresses[0].id);
        }
      } catch {
        // User may not be signed in yet
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const numericValue = Number(replacementValue);
  const numericDeposit = Number(deposit);
  const isOverCap = !Number.isNaN(numericValue) && numericValue > MAX_REPLACEMENT_VALUE_INR;
  const isZeroDeposit = !Number.isNaN(numericDeposit) && numericDeposit <= 0;
  const depositOverValue =
    !Number.isNaN(numericDeposit) && !Number.isNaN(numericValue) && numericDeposit > numericValue;

  const selectedCategory = categories.find((c) => c.id === categoryId);

  async function handleSubmit(submitForReview: boolean) {
    setError('');
    setSuccess('');
    if (isOverCap) {
      setError(`Rejected: Items above ${formatINR(MAX_REPLACEMENT_VALUE_INR)} are strictly prohibited.`);
      return;
    }
    if (isZeroDeposit) {
      setError('Mandatory non-zero refundable security deposit is required.');
      return;
    }
    if (depositOverValue) {
      setError('Security deposit cannot exceed item replacement value.');
      return;
    }
    if (!apiConnected || !categoryId || !subcategoryId || !addressId) {
      setError(
        'Connect PostgreSQL + sign in and add a pickup address on /account to save a live listing.'
      );
      return;
    }

    setBusy(true);
    try {
      const created = await apiRequest<{ listing: { id: string; status: string } }>('/listings', {
        method: 'POST',
        body: JSON.stringify({
          categoryId,
          subcategoryId,
          addressId,
          title: title.trim(),
          description: description.trim(),
          condition,
          replacementValuePaise: inrToPaise(numericValue),
          dailyRatePaise: inrToPaise(Number(dailyRate)),
          securityDepositPaise: inrToPaise(numericDeposit),
          minRentalDays: Number(minDays) || 1,
          maxRentalDays: Number(maxDays) || 7,
          includedAccessories: accessories
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean),
        }),
      });

      if (submitForReview) {
        await apiRequest(`/listings/${created.listing.id}/submit`, { method: 'POST' });
        setSuccess('Listing created and submitted for admin approval!');
      } else {
        setSuccess('Draft listing saved! You can submit it once owner verification is complete.');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save listing.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-app py-10 space-y-8">
      <div className="max-w-2xl space-y-3">
        <Badge variant="accent">Earn from unused belongings</Badge>
        <h1 className="text-3xl font-bold text-ink sm:text-4xl">List an item on Borrowly</h1>
        <p className="text-sm text-ink-muted sm:text-base">
          Turn wedding outfits, speakers, camping tents, or guitars into monthly side income.
          Items are strictly capped at {formatINR(MAX_REPLACEMENT_VALUE_INR)} replacement value.
        </p>
      </div>

      {!apiConnected ? (
        <Alert variant="warning" title="Live API / PostgreSQL not connected">
          You can test the ₹15,000 hard-cap &amp; deposit validator below right now. Connect
          PostgreSQL and start <code>apps/api</code> to save and submit real listings.
        </Alert>
      ) : null}

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}

      <div className="grid gap-8 lg:grid-cols-12">
        <Card className="p-6 space-y-5 lg:col-span-7">
          <h2 className="text-xl font-bold text-ink">Listing details &amp; pricing</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            {apiConnected ? (
              <Select
                label="Category"
                value={categoryId}
                onChange={(e) => {
                  const found = categories.find((c) => c.id === e.target.value);
                  setCategoryId(e.target.value);
                  setCategorySlug(found?.slug ?? '');
                  setSubcategoryId(found?.subcategories[0]?.id ?? '');
                }}
                options={categories.map((c) => ({ label: c.name, value: c.id }))}
              />
            ) : (
              <Select
                label="Category"
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                options={INITIAL_CATEGORIES.map((c) => ({ label: c.name, value: c.slug }))}
              />
            )}

            {apiConnected && selectedCategory ? (
              <Select
                label="Subcategory"
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                options={selectedCategory.subcategories.map((s) => ({
                  label: s.name,
                  value: s.id,
                }))}
              />
            ) : (
              <Select
                label="Condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as ItemCondition)}
                options={[
                  { label: 'Like New', value: ItemCondition.NEW_LIKE },
                  { label: 'Excellent', value: ItemCondition.EXCELLENT },
                  { label: 'Good', value: ItemCondition.GOOD },
                  { label: 'Fair', value: ItemCondition.FAIR },
                ]}
              />
            )}
          </div>

          <Input
            label="Listing title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Ivory & Gold Wedding Sherwani (Size L)"
          />

          <div className="space-y-1.5">
            <label htmlFor="desc" className="block text-sm font-medium text-ink">
              Description
            </label>
            <textarea
              id="desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include size, condition, occasion, and care instructions (min 20 chars)"
              className="w-full rounded-xl border border-line-strong bg-surface p-3 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Replacement value (₹)"
              type="number"
              min={1}
              value={replacementValue}
              onChange={(e) => setReplacementValue(e.target.value)}
              error={
                isOverCap
                  ? `Max ${formatINR(MAX_REPLACEMENT_VALUE_INR)} (no admin override).`
                  : undefined
              }
            />
            <Input
              label="Daily rate (₹)"
              type="number"
              min={1}
              value={dailyRate}
              onChange={(e) => setDailyRate(e.target.value)}
            />
            <Input
              label="Refundable deposit (₹)"
              type="number"
              min={1}
              value={deposit}
              onChange={(e) => setDeposit(e.target.value)}
              error={
                isZeroDeposit
                  ? 'Must be > ₹0'
                  : depositOverValue
                    ? 'Cannot exceed replacement value'
                    : undefined
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Min rental days"
              type="number"
              min={1}
              value={minDays}
              onChange={(e) => setMinDays(e.target.value)}
            />
            <Input
              label="Max rental days"
              type="number"
              min={1}
              max={90}
              value={maxDays}
              onChange={(e) => setMaxDays(e.target.value)}
            />
          </div>

          {addresses.length > 0 ? (
            <Select
              label="Pickup address (exact address stays private until confirmed payment)"
              value={addressId}
              onChange={(e) => setAddressId(e.target.value)}
              options={addresses.map((a) => ({
                label: `${a.label} — ${a.localityArea}, ${a.city}`,
                value: a.id,
              }))}
            />
          ) : null}

          <Input
            label="Included accessories (comma-separated)"
            value={accessories}
            onChange={(e) => setAccessories(e.target.value)}
            placeholder="Garment cover, stole, hanger"
          />

          {isOverCap ? (
            <Alert variant="danger" title="Exceeds ₹15,000 hard limit">
              Rejected across UI, API, admin tools, and PostgreSQL CHECK constraint.
            </Alert>
          ) : categorySlug === 'electronics-gadgets' ? (
            <Alert variant="warning" title="Electronics restrictions apply">
              Selected affordable electronics only (speakers, mini projectors, tripods, ring lights,
              microphones, LED lighting). Phones, laptops, tablets, consoles, drones &amp; expensive
              cameras are blocked.
            </Alert>
          ) : null}

          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              type="button"
              disabled={busy || isOverCap || isZeroDeposit || depositOverValue}
              onClick={() => handleSubmit(true)}
            >
              Submit for approval
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || isOverCap || isZeroDeposit || depositOverValue}
              onClick={() => handleSubmit(false)}
            >
              Save draft
            </Button>
          </div>
        </Card>

        <Card className="p-6 space-y-4 lg:col-span-5 h-fit">
          <div className="flex items-center gap-2 text-brand">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="text-lg font-bold text-ink">Before your first listing goes live</h2>
          </div>
          <ul className="space-y-3 text-sm text-ink-muted">
            {[
              'Mobile OTP verification (during account signup)',
              'Identity verification via compliant provider (not Aadhaar-only)',
              'Address / location verification (exact address stays private)',
              'Profile photo & verified payout account details',
              'Acceptance of owner policies & admin listing approval',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Link href="/account" className={buttonStyles({ variant: 'secondary', fullWidth: true })}>
            Go to Account &amp; Verification
          </Link>
          <div className="border-t border-line pt-4 flex items-start gap-2 text-xs text-ink-subtle">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              Listings stay hidden from search until approved. Mandatory non-zero deposits apply to
              every published listing.
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
