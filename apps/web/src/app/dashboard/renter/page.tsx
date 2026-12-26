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

interface RenterBooking {
  id: string;
  bookingCode: string;
  status: string;
  rentalAmountPaise: number;
  securityDepositPaise: number;
  listing: { id: string; title: string; city: string };
}

interface DepositRecord {
  id: string;
  amountPaise: number;
  refundedPaise: number;
  status: string;
  booking: { bookingCode: string; status: string };
}

interface SavedItem {
  id: string;
  title: string;
  city: string;
  dailyRatePaise: number;
}

export default function RenterDashboardPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [bookings, setBookings] = React.useState<RenterBooking[]>([]);
  const [deposits, setDeposits] = React.useState<DepositRecord[]>([]);
  const [saved, setSaved] = React.useState<SavedItem[]>([]);
  const [disputeCount, setDisputeCount] = React.useState(0);
  const [conversationCount, setConversationCount] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const [bk, fin, sv, dp, cv] = await Promise.all([
          apiRequest<{ asRenter: RenterBooking[] }>('/bookings/mine'),
          apiRequest<{ deposits: DepositRecord[] }>('/finance/renter/summary'),
          apiRequest<{ items: SavedItem[] }>('/users/me/saved'),
          apiRequest<{ disputes: unknown[] }>('/disputes/mine'),
          apiRequest<{ conversations: unknown[] }>('/chat/conversations'),
        ]);
        if (!cancelled) {
          setBookings(bk.asRenter ?? []);
          setDeposits(fin.deposits ?? []);
          setSaved(sv.items ?? []);
          setDisputeCount(dp.disputes?.length ?? 0);
          setConversationCount(cv.conversations?.length ?? 0);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Sign in with a running API & PostgreSQL database to load renter dashboard data.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="container-app py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">Renter Dashboard</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Track bookings, refundable security deposits, saved items, and conversations.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/messages" className={buttonStyles({ variant: 'outline', size: 'sm' })}>
            Messages
          </Link>
          <Link href="/explore" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
            Explore rentals
          </Link>
        </div>
      </div>

      <DashboardNav />

      {error ? <Alert variant="warning" title="Live data unavailable">{error}</Alert> : null}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading renter dashboard from API...</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total bookings', value: String(bookings.length) },
              { label: 'Tracked deposits', value: String(deposits.length) },
              { label: 'Saved listings', value: String(saved.length) },
              { label: 'Chats / Disputes', value: `${conversationCount} / ${disputeCount}` },
            ].map((kpi) => (
              <Card key={kpi.label} className="p-5 space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
                  {kpi.label}
                </p>
                <p className="font-display text-2xl font-bold tabular-nums text-ink">
                  {kpi.value}
                </p>
              </Card>
            ))}
          </div>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">Your bookings</h2>
            {bookings.length === 0 ? (
              <EmptyState
                title="No bookings yet"
                description="Browse approved items nearby to send your first rental request."
                action={
                  <Link href="/explore" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
                    Browse listings
                  </Link>
                }
              />
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Code</TableHeaderCell>
                    <TableHeaderCell>Item</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Rental</TableHeaderCell>
                    <TableHeaderCell>Refundable deposit</TableHeaderCell>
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
                        <Badge variant="brand">{b.status}</Badge>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatINRFromPaise(b.rentalAmountPaise)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatINRFromPaise(b.securityDepositPaise)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">Security deposit &amp; refund status</h2>
            {deposits.length === 0 ? (
              <EmptyState
                title="No security deposits recorded"
                description="Deposits appear here once a booking payment is verified."
              />
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Booking</TableHeaderCell>
                    <TableHeaderCell>Held amount</TableHeaderCell>
                    <TableHeaderCell>Refunded</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {deposits.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-mono text-xs">{d.booking.bookingCode}</TableCell>
                      <TableCell className="tabular-nums">
                        {formatINRFromPaise(d.amountPaise)}
                      </TableCell>
                      <TableCell className="tabular-nums text-emerald-700 font-medium">
                        {formatINRFromPaise(d.refundedPaise)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={d.status.includes('REFUND') ? 'success' : 'warning'}>
                          {d.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">Saved listings</h2>
            {saved.length === 0 ? (
              <EmptyState
                title="No saved items yet"
                description="Tap Save on any listing page to keep favourites handy here."
              />
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Title</TableHeaderCell>
                    <TableHeaderCell>City</TableHeaderCell>
                    <TableHeaderCell>Daily rate</TableHeaderCell>
                    <TableHeaderCell>Action</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {saved.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">
                        <Link href={`/listings/${item.id}`} className="text-brand hover:underline">
                          {item.title}
                        </Link>
                      </TableCell>
                      <TableCell>{item.city}</TableCell>
                      <TableCell className="tabular-nums">
                        {formatINRFromPaise(item.dailyRatePaise)}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await apiRequest(`/users/me/saved/${item.id}`, {
                                method: 'DELETE',
                              });
                              setSaved((prev) => prev.filter((s) => s.id !== item.id));
                            } catch (err) {
                              setError(
                                err instanceof ApiError
                                  ? err.message
                                  : 'Could not remove saved listing.'
                              );
                            }
                          }}
                        >
                          Remove
                        </Button>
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
