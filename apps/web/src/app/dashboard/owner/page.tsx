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

export default function OwnerDashboardPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [actionMessage, setActionMessage] = React.useState('');
  const [listings, setListings] = React.useState<OwnerListing[]>([]);
  const [bookings, setBookings] = React.useState<OwnerBooking[]>([]);
  const [finance, setFinance] = React.useState<OwnerFinanceSummary | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [lst, bk, fin] = await Promise.all([
        apiRequest<{ listings: OwnerListing[] }>('/listings/mine'),
        apiRequest<{ asOwner: OwnerBooking[] }>('/bookings/mine'),
        apiRequest<OwnerFinanceSummary>('/finance/owner/summary'),
      ]);
      setListings(lst.listings ?? []);
      setBookings(bk.asOwner ?? []);
      setFinance(fin);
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
                      <TableCell className="font-mono text-xs">{b.bookingCode}</TableCell>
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
        </>
      )}
    </div>
  );
}
