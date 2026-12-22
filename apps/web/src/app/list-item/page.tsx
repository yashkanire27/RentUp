'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  INITIAL_CATEGORIES,
  MAX_REPLACEMENT_VALUE_INR,
  formatINR,
} from '@rentup/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { buttonStyles } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export default function ListItemPage() {
  const [replacementValue, setReplacementValue] = React.useState('8000');
  const [category, setCategory] = React.useState('clothing-fashion');

  const numericValue = Number(replacementValue);
  const isOverCap = !Number.isNaN(numericValue) && numericValue > MAX_REPLACEMENT_VALUE_INR;
  const isValidPositive = !Number.isNaN(numericValue) && numericValue > 0 && !isOverCap;

  return (
    <div className="container-app py-10 space-y-10">
      <div className="max-w-2xl space-y-3">
        <Badge variant="accent">Earn from unused belongings</Badge>
        <h1 className="text-3xl font-bold text-ink sm:text-4xl">List an item on the marketplace</h1>
        <p className="text-sm text-ink-muted sm:text-base">
          Turn wedding outfits, speakers, camping tents, or guitars into monthly side income.
          Full listing creation &amp; image upload connect to the backend in Phase 4.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <Card className="p-6 space-y-5 lg:col-span-7">
          <div>
            <h2 className="text-xl font-bold text-ink">Quick eligibility check</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Test our non-negotiable {formatINR(MAX_REPLACEMENT_VALUE_INR)} replacement-value rule
              before creating your owner listing.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={INITIAL_CATEGORIES.map((c) => ({ label: c.name, value: c.slug }))}
            />

            <Input
              label="Estimated replacement value (₹)"
              type="number"
              min={1}
              value={replacementValue}
              onChange={(e) => setReplacementValue(e.target.value)}
              error={
                isOverCap
                  ? `Rejected: Items above ${formatINR(MAX_REPLACEMENT_VALUE_INR)} are strictly not permitted (no admin override).`
                  : undefined
              }
              helperText={`Maximum allowed: ${formatINR(MAX_REPLACEMENT_VALUE_INR)}`}
            />
          </div>

          {isOverCap ? (
            <Alert variant="danger" title="Exceeds ₹15,000 hard limit">
              This item cannot be listed, edited, imported, or approved even by administrators.
              Backend &amp; database CHECK constraints enforce this strictly.
            </Alert>
          ) : isValidPositive ? (
            <Alert variant="success" title="Eligible replacement value">
              At {formatINR(numericValue)}, this item meets the value ceiling. A non-zero refundable
              security deposit (capped at {formatINR(numericValue)}) will be required before
              publishing.
            </Alert>
          ) : null}

          {category === 'electronics-gadgets' ? (
            <Alert variant="warning" title="Electronics restrictions apply">
              Only selected affordable items (Bluetooth speakers, mini projectors, tripods, ring
              lights, microphones, LED lighting) are permitted. Smartphones, laptops, tablets,
              consoles, drones &amp; expensive cameras are blocked.
            </Alert>
          ) : null}

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/register" className={buttonStyles({ variant: 'primary', size: 'lg' })}>
              Continue to owner sign up
            </Link>
            <Link href="/categories" className={buttonStyles({ variant: 'outline', size: 'lg' })}>
              Review allowed categories
            </Link>
          </div>
        </Card>

        <Card className="p-6 space-y-4 lg:col-span-5">
          <div className="flex items-center gap-2 text-brand">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="text-lg font-bold text-ink">Before your first listing goes live</h2>
          </div>
          <p className="text-sm text-ink-muted">
            To protect renters and owners, owners complete these steps once before publishing:
          </p>
          <ul className="space-y-3 text-sm text-ink-muted">
            {[
              'Mobile OTP verification (during account signup)',
              'Identity verification via compliant provider (Aadhaar is NOT the only option)',
              'Address / location verification (exact address stays private)',
              'Profile photo upload',
              'Verified payout account details (UPI / bank)',
              'Acceptance of owner policies & admin listing approval',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-line pt-4 flex items-start gap-2 text-xs text-ink-subtle">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              Listings remain hidden from search until reviewed and approved. Mandatory non-zero
              deposits apply to every published listing.
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
