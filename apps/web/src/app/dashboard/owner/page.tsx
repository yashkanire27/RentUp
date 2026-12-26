'use client';

import * as React from 'react';
import Link from 'next/link';
import { formatINRFromPaise } from '@rentup/shared';
import { DashboardNav } from '@/components/dashboard/dashboard-nav';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonStyles } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui/table';
import { ApiError, apiRequest } from '@/lib/api-client';

interface OwnerListing {
  id: string;
  title: string;
  city: string;
  status: string;
  dailyRatePaise: number;
  securityDepositPaise: number;
  viewsCount: number;
  clicksCount: number;
  _count?: { bookings: number };
}

interface OwnerBooking {
  id: string;
  bookingCode: string;
  status: string;
  startDate: string;
  endDate: string;
  rentalAmountPaise: number;
  ownerNetEarningsPaise: number;
  listing: { title: string; city: string };
}

interface OwnerFinanceSummary {
  totals: {
    grossRentalPaise: number;
    commissionPaise: number;
    netEarningsPaise: number;
    paidOutPaise: number;
    pendingEarningsPaise: number;
  };
  payouts: Array<{
    id: string;
    grossRentalPaise: number;
    commissionPaise: number;
    netAmountPaise: number;
    status: string;
  }>;
}

interface PromotionPackage {
  id: string;
  name: string;
  promotionType: string;
  durationDays: number;
  pricePaise: number;
}

interface PromotionAnalytics {
  promotions: Array<{
    id: string;
    status: string;
    impressionsCount: number;
    clicksCount: number;
    bookingRequestsCount: number;
    listing: { title: string };
    package: { name: string; pricePaise: number };
  }>;
  summary: {
    totalPromotions: number;
    activeCount: number;
    totalSpendPaise: number;
    totalImpressions: number;
    totalClicks: number;
    totalBookingRequests: number;
  };
}

export default function OwnerDashboardPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [actionMessage, setActionMessage] = React.useState('');
  const [listings, setListings] = React.useState<OwnerListing[]>([]);
  const [bookings, setBookings] = React.useState<OwnerBooking[]>([]);
  const [finance, setFinance] = React.useState<OwnerFinanceSummary | null>(null);
  const [packages, setPackages] = React.useState<PromotionPackage[]>([]);
  const [promoAnalytics, setPromoAnalytics] = React.useState<PromotionAnalytics | null>(null);
  const [selectedBoostListing, setSelectedBoostListing] = React.useState('');
  const [selectedPackage, setSelectedPackage] = React.useState('');

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [lst, bk, fin, pkgs, ana] = await Promise.all([
        apiRequest<{ listings: OwnerListing[] }>('/listings/mine'),
        apiRequest<{ asOwner: OwnerBooking[] }>('/bookings/mine'),
        apiRequest<OwnerFinanceSummary>('/finance/owner/summary'),
        apiRequest<{ packages: PromotionPackage[] }>('/promotions/packages').catch(() => ({
          packages: [],
        })),
        apiRequest<PromotionAnalytics>('/promotions/mine/analytics').catch(() => null),
      ]);
      const loadedListings = lst.listings ?? [];
      setListings(loadedListings);
      setBookings(bk.asOwner ?? []);
      setFinance(fin);
      setPackages(pkgs.packages ?? []);
      setPromoAnalytics(ana);
      const firstApproved = loadedListings.find((l) => l.status === 'APPROVED');
      setSelectedBoostListing((prev) => prev || firstApproved?.id || '');
      setSelectedPackage((prev) => prev || pkgs.packages?.[0]?.id || '');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Sign in with a running API & PostgreSQL database to load owner dashboard data.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleBookingDecision(bookingId: string, action: 'accept' | 'reject') {
    setActionMessage('');
    setError('');
    try {
      await apiRequest(`/bookings/${bookingId}/${action}`, { method: 'POST', body: '{}' });
      setActionMessage(`Booking ${action === 'accept' ? 'accepted' : 'rejected'} successfully.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed.');
    }
  }

  async function handlePurchaseBoost() {
    if (!selectedBoostListing || !selectedPackage) return;
    setActionMessage('');
    setError('');
    try {
      await apiRequest('/promotions/purchase', {
        method: 'POST',
        body: JSON.stringify({
          listingId: selectedBoostListing,
          packageId: selectedPackage,
        }),
      });
      setActionMessage('Sandbox listing boost activated! Sponsored label will appear in discovery.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not purchase boost.');
    }
  }

  const activeListings = listings.filter((l) => l.status === 'APPROVED').length;
  const pendingRequests = bookings.filter((b) => b.status === 'REQUESTED').length;
  const activeRentals = bookings.filter((b) => b.status === 'ACTIVE').length;
  const completedRentals = bookings.filter((b) => b.status === 'COMPLETED').length;

  return (
    <div className="container-app py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">Owner Dashboard</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage listings, rental requests, commissions, and ledger-reconciled payouts.
          </p>
        </div>
        <Link href="/list-item" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
          List a new item
        </Link>
      </div>

      <DashboardNav />

      {error ? <Alert variant="warning" title="Live data unavailable">{error}</Alert> : null}
      {actionMessage ? <Alert variant="success">{actionMessage}</Alert> : null}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading owner metrics from API...</p>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total listings', value: String(listings.length), sub: `${activeListings} active` },
              { label: 'Pending requests', value: String(pendingRequests), sub: `${activeRentals} active rentals` },
              {
                label: 'Gross rental earnings',
                value: formatINRFromPaise(finance?.totals.grossRentalPaise ?? 0),
                sub: `${completedRentals} completed`,
              },
              {
                label: 'Pending payouts',
                value: formatINRFromPaise(finance?.totals.pendingEarningsPaise ?? 0),
                sub: `Commission: ${formatINRFromPaise(finance?.totals.commissionPaise ?? 0)}`,
              },
            ].map((kpi) => (
              <Card key={kpi.label} className="p-5 space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
                  {kpi.label}
                </p>
                <p className="font-display text-2xl font-bold tabular-nums text-ink">
                  {kpi.value}
                </p>
                <p className="text-xs text-ink-muted">{kpi.sub}</p>
              </Card>
            ))}
          </div>

          {/* Bookings Table */}
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">Owner bookings</h2>
            {bookings.length === 0 ? (
              <EmptyState
                title="No bookings yet"
                description="Incoming rental requests for your approved listings will appear here."
              />
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Code</TableHeaderCell>
                    <TableHeaderCell>Listing</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Net earnings</TableHeaderCell>
                    <TableHeaderCell>Actions</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {bookings.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-mono text-xs">
                        <Link href={`/bookings/${b.id}`} className="text-brand underline">
                          {b.bookingCode}
                        </Link>
                      </TableCell>
                      <TableCell className="font-medium">{b.listing.title}</TableCell>
                      <TableCell>
                        <Badge variant={b.status === 'REQUESTED' ? 'warning' : 'brand'}>
                          {b.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="tabular-nums font-medium">
                        {formatINRFromPaise(b.ownerNetEarningsPaise)}
                      </TableCell>
                      <TableCell>
                        {b.status === 'REQUESTED' ? (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleBookingDecision(b.id, 'accept')}
                            >
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleBookingDecision(b.id, 'reject')}
                            >
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-ink-subtle">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>

          {/* Listings Table */}
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">Your listings</h2>
            {listings.length === 0 ? (
              <EmptyState
                title="No listings created"
                description="Complete owner verification on your Account page to publish your first listing."
                action={
                  <Link href="/account" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                    Go to verification
                  </Link>
                }
              />
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Title</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Rate / day</TableHeaderCell>
                    <TableHeaderCell>Deposit</TableHeaderCell>
                    <TableHeaderCell>Views / Requests</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {listings.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="font-medium">{l.title}</TableCell>
                      <TableCell>
                        <Badge variant={l.status === 'APPROVED' ? 'success' : 'neutral'}>
                          {l.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatINRFromPaise(l.dailyRatePaise)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatINRFromPaise(l.securityDepositPaise)}
                      </TableCell>
                      <TableCell className="tabular-nums text-ink-muted">
                        {l.viewsCount} / {l._count?.bookings ?? 0}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>

          {/* Boost & Promotions */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-ink">Listing boosts &amp; promotion analytics</h2>
                <p className="text-xs text-ink-muted">
                  Only APPROVED listings can be promoted. Sponsored items are always clearly labelled.
                </p>
              </div>
              {promoAnalytics ? (
                <Badge variant="brand">
                  Spend: {formatINRFromPaise(promoAnalytics.summary.totalSpendPaise)} • Active:{' '}
                  {promoAnalytics.summary.activeCount}
                </Badge>
              ) : null}
            </div>

            {packages.length > 0 && listings.some((l) => l.status === 'APPROVED') ? (
              <Card className="p-5 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1">
                  <label className="block text-xs font-medium text-ink">Approved listing</label>
                  <select
                    value={selectedBoostListing}
                    onChange={(e) => setSelectedBoostListing(e.target.value)}
                    className="h-10 w-full rounded-xl border border-line-strong bg-surface px-3 text-sm"
                  >
                    {listings
                      .filter((l) => l.status === 'APPROVED')
                      .map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="flex-1 space-y-1">
                  <label className="block text-xs font-medium text-ink">Boost package</label>
                  <select
                    value={selectedPackage}
                    onChange={(e) => setSelectedPackage(e.target.value)}
                    className="h-10 w-full rounded-xl border border-line-strong bg-surface px-3 text-sm"
                  >
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {formatINRFromPaise(p.pricePaise)}
                      </option>
                    ))}
                  </select>
                </div>
                <Button size="md" onClick={handlePurchaseBoost}>
                  Boost (Sandbox)
                </Button>
              </Card>
            ) : null}

            {promoAnalytics && promoAnalytics.promotions.length > 0 ? (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Listing</TableHeaderCell>
                    <TableHeaderCell>Package</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Impressions / Clicks / Requests</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {promoAnalytics.promotions.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.listing.title}</TableCell>
                      <TableCell>{p.package.name}</TableCell>
                      <TableCell>
                        <Badge variant={p.status === 'ACTIVE' ? 'success' : 'neutral'}>
                          {p.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="tabular-nums text-ink-muted">
                        {p.impressionsCount} / {p.clicksCount} / {p.bookingRequestsCount}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState
                title="No active promotions"
                description="Boost an approved listing to increase visibility in search and city feeds."
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}
