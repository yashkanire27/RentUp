'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Clock,
  Lock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { formatINRFromPaise } from '@rentup/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ApiError, apiRequest } from '@/lib/api-client';

interface BookingDetail {
  id: string;
  bookingCode: string;
  status: string;
  renterId: string;
  ownerId: string;
  startDate: string;
  endDate: string;
  rentalDays: number;
  rentalAmountPaise: number;
  securityDepositPaise: number;
  totalPayablePaise: number;
  commissionAmountPaise: number;
  ownerNetEarningsPaise: number;
  returnedAt: string | null;
  inspectionDeadlineAt: string | null;
  listing: {
    id: string;
    title: string;
    city: string;
    localityArea: string;
    pickupAddress: {
      addressLine1: string;
      addressLine2: string | null;
      pincode: string;
      city: string;
      localityArea: string;
    } | null;
    pickupAddressHiddenReason: string | null;
  };
  events: Array<{
    id: string;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }>;
  securityDeposit: {
    status: string;
    amountPaise: number;
    refundedPaise: number;
  } | null;
}

export default function BookingDetailPage() {
  const params = useParams<{ id: string }>();
  const bookingId = params.id;

  const [myUserId, setMyUserId] = React.useState<string | null>(null);
  const [booking, setBooking] = React.useState<BookingDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [success, setSuccess] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  // Payment sandbox state
  const [upiIntentUri, setUpiIntentUri] = React.useState<string | null>(null);

  // Handover / return condition notes
  const [conditionNotes, setConditionNotes] = React.useState('');

  // Damage claim form
  const [claimRupees, setClaimRupees] = React.useState('');
  const [claimDesc, setClaimDesc] = React.useState('');
  const [evidenceKey, setEvidenceKey] = React.useState('private/damage-evidence-demo.jpg');

  // Review form
  const [rating, setRating] = React.useState(5);
  const [reviewComment, setReviewComment] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [me, detail] = await Promise.all([
        apiRequest<{ user?: { id: string }; id?: string }>('/auth/me'),
        apiRequest<{ booking: BookingDetail }>(`/bookings/${bookingId}`),
      ]);
      setMyUserId(me.user?.id ?? me.id ?? null);
      setBooking(detail.booking);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Sign in with a running API & PostgreSQL database to inspect this booking.'
      );
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function runAction(label: string, path: string, body: unknown = {}) {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiRequest<{ order?: { upiIntentUri?: string } }>(path, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (res.order?.upiIntentUri) {
        setUpiIntentUri(res.order.upiIntentUri);
      }
      setSuccess(label);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  const isOwner = Boolean(booking && myUserId && booking.ownerId === myUserId);
  const isRenter = Boolean(booking && myUserId && booking.renterId === myUserId);

  const inspectionHoursLeft = React.useMemo(() => {
    if (!booking?.inspectionDeadlineAt) return null;
    const diffMs = new Date(booking.inspectionDeadlineAt).getTime() - Date.now();
    return Math.max(0, Math.round((diffMs / (60 * 60 * 1000)) * 10) / 10);
  }, [booking?.inspectionDeadlineAt]);

  return (
    <div className="container-app py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={isOwner ? '/dashboard/owner' : '/dashboard/renter'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>
        <Badge variant="brand">Ad-free checkout &amp; booking space</Badge>
      </div>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading booking details...</p>
      ) : !booking ? (
        <Alert variant="warning">Booking could not be loaded.</Alert>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Card className="p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-ink-subtle">{booking.bookingCode}</p>
                  <h1 className="text-2xl font-bold text-ink">{booking.listing.title}</h1>
                  <p className="mt-1 text-sm text-ink-muted">
                    {new Date(booking.startDate).toLocaleDateString()} –{' '}
                    {new Date(booking.endDate).toLocaleDateString()} ({booking.rentalDays} day
                    {booking.rentalDays === 1 ? '' : 's'})
                  </p>
                </div>
                <Badge variant="brand" className="px-3 py-1">
                  {booking.status}
                </Badge>
              </div>

              {/* Exact address reveal gate */}
              {booking.listing.pickupAddress ? (
                <Alert variant="success" title="Exact pickup address unlocked">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 shrink-0" />
                    {booking.listing.pickupAddress.addressLine1}
                    {booking.listing.pickupAddress.addressLine2
                      ? `, ${booking.listing.pickupAddress.addressLine2}`
                      : ''}
                    , {booking.listing.pickupAddress.localityArea},{' '}
                    {booking.listing.pickupAddress.city} – {booking.listing.pickupAddress.pincode}
                  </span>
                </Alert>
              ) : (
                <Alert variant="info" title="Exact pickup address protected">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-4 w-4 shrink-0" />
                    Showing approximate area only ({booking.listing.localityArea},{' '}
                    {booking.listing.city}).{' '}
                    {booking.listing.pickupAddressHiddenReason ||
                      'Exact pickup address unlocks strictly after payment confirmation.'}
                  </span>
                </Alert>
              )}

              {/* 12-hour inspection countdown */}
              {booking.status === 'INSPECTION_PENDING' && booking.inspectionDeadlineAt ? (
                <Alert variant="warning" title="12-hour return inspection countdown active">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 shrink-0" />
                    {inspectionHoursLeft !== null ? `${inspectionHoursLeft} hour(s) remaining.` : ''}{' '}
                    Deadline: {new Date(booking.inspectionDeadlineAt).toLocaleString()}. If no
                    evidence-backed claim is submitted before deadline, full deposit refund
                    initiates automatically.
                  </span>
                </Alert>
              ) : null}
            </Card>

            {/* Lifecycle actions */}
            <Card className="p-6 space-y-4">
              <h2 className="text-lg font-bold text-ink">Next actions</h2>

              {isOwner && booking.status === 'REQUESTED' ? (
                <div className="flex flex-wrap gap-3">
                  <Button
                    disabled={busy}
                    onClick={() =>
                      runAction('Booking accepted.', `/bookings/${booking.id}/accept`)
                    }
                  >
                    Accept request
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      runAction('Booking rejected.', `/bookings/${booking.id}/reject`, {
                        reason: 'Dates unavailable',
                      })
                    }
                  >
                    Reject request
                  </Button>
                </div>
              ) : null}

              {isRenter &&
              (booking.status === 'ACCEPTED' || booking.status === 'PAYMENT_PENDING') ? (
                <div className="space-y-3">
                  <Button
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        'Sandbox UPI-first payment order created (no real money charged).',
                        `/payments/bookings/${booking.id}/initiate`
                      )
                    }
                  >
                    Pay via UPI (Sandbox) — {formatINRFromPaise(booking.totalPayablePaise)}
                  </Button>
                  {upiIntentUri ? (
                    <Alert variant="info" title="Sandbox UPI Intent URI generated">
                      <code className="break-all text-xs">{upiIntentUri}</code>
                      <p className="mt-1 text-xs">
                        Live payments are hard-blocked (`LIVE_PAYMENTS_ENABLED=false`). Confirmation
                        occurs via verified provider webhook.
                      </p>
                    </Alert>
                  ) : null}
                </div>
              ) : null}

              {(booking.status === 'CONFIRMED' || booking.status === 'READY_FOR_HANDOVER') ? (
                <div className="space-y-3">
                  <Input
                    label="Handover condition notes"
                    value={conditionNotes}
                    onChange={(e) => setConditionNotes(e.target.value)}
                    placeholder="e.g. Clean, no marks, all accessories checked"
                  />
                  <Button
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        'Handover confirmation recorded.',
                        `/bookings/${booking.id}/handover/confirm`,
                        { conditionNotes }
                      )
                    }
                  >
                    Confirm item handover
                  </Button>
                </div>
              ) : null}

              {(booking.status === 'ACTIVE' || booking.status === 'RETURN_PENDING') ? (
                <div className="space-y-3">
                  <Input
                    label="Return condition notes"
                    value={conditionNotes}
                    onChange={(e) => setConditionNotes(e.target.value)}
                    placeholder="Note condition at return"
                  />
                  <Button
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        'Return confirmation recorded.',
                        `/bookings/${booking.id}/return/confirm`,
                        { conditionNotes }
                      )
                    }
                  >
                    {isOwner ? 'Confirm return & start 12h inspection' : 'Mark item returned'}
                  </Button>
                </div>
              ) : null}

              {isOwner && booking.status === 'INSPECTION_PENDING' ? (
                <div className="space-y-3 border-t border-line pt-4">
                  <div className="flex items-center gap-2 text-accent font-semibold text-sm">
                    <ShieldAlert className="h-4 w-4" />
                    Submit evidence-backed damage claim (optional)
                  </div>
                  <p className="text-xs text-ink-muted">
                    Owners cannot unilaterally deduct deposits. Evidence is required and reviewed by
                    support staff.
                  </p>
                  <Input
                    label="Claim amount (₹)"
                    type="number"
                    min={1}
                    value={claimRupees}
                    onChange={(e) => setClaimRupees(e.target.value)}
                    placeholder="e.g. 500"
                  />
                  <Input
                    label="Evidence private file key"
                    value={evidenceKey}
                    onChange={(e) => setEvidenceKey(e.target.value)}
                  />
                  <Input
                    label="Damage description"
                    value={claimDesc}
                    onChange={(e) => setClaimDesc(e.target.value)}
                    placeholder="Describe exact damage beyond normal wear and tear"
                  />
                  <Button
                    variant="danger"
                    disabled={busy || !claimRupees || claimDesc.length < 10}
                    onClick={() =>
                      runAction(
                        'Damage claim submitted for support review.',
                        `/bookings/${booking.id}/damage-claims`,
                        {
                          claimedAmountPaise: Math.round(Number(claimRupees) * 100),
                          description: claimDesc,
                          evidenceKeys: [evidenceKey],
                        }
                      )
                    }
                  >
                    Submit damage claim
                  </Button>
                </div>
              ) : null}

              {['REQUESTED', 'ACCEPTED', 'PAYMENT_PENDING', 'CONFIRMED', 'READY_FOR_HANDOVER'].includes(
                booking.status
              ) ? (
                <div className="border-t border-line pt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      runAction('Booking cancelled per policy.', `/bookings/${booking.id}/cancel`, {
                        reason: 'Cancelled by user',
                      })
                    }
                  >
                    Cancel booking
                  </Button>
                  <p className="mt-1.5 text-xs text-ink-subtle">
                    Security deposit is always 100% refundable on cancellations before handover.
                  </p>
                </div>
              ) : null}

              {booking.status === 'COMPLETED' ? (
                <div className="space-y-3 border-t border-line pt-4">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
                    Leave a mutual review
                  </div>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        className={`h-9 w-9 rounded-lg border text-sm font-semibold ${
                          rating >= n
                            ? 'border-amber-400 bg-amber-50 text-amber-700'
                            : 'border-line bg-surface text-ink-subtle'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <Input
                    label="Review comment"
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="How was the rental experience?"
                  />
                  <Button
                    disabled={busy}
                    onClick={() =>
                      runAction('Review submitted!', `/bookings/${booking.id}/reviews`, {
                        rating,
                        comment: reviewComment,
                      })
                    }
                  >
                    Submit review
                  </Button>
                </div>
              ) : null}
            </Card>

            {/* Event timeline */}
            <Card className="p-6 space-y-4">
              <h2 className="text-lg font-bold text-ink">Booking history</h2>
              <ul className="space-y-3">
                {booking.events.map((ev) => (
                  <li key={ev.id} className="border-l-2 border-brand-border pl-4 text-sm">
                    <p className="font-semibold text-ink">{ev.toStatus}</p>
                    {ev.note ? <p className="text-xs text-ink-muted">{ev.note}</p> : null}
                    <p className="text-[11px] text-ink-subtle">
                      {new Date(ev.createdAt).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {/* Right payment summary */}
          <div className="lg:col-span-5">
            <Card className="sticky top-24 p-6 space-y-4">
              <h2 className="text-lg font-bold text-ink">Payment &amp; deposit breakdown</h2>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-ink-muted">Rental amount</span>
                  <span className="font-medium tabular-nums">
                    {formatINRFromPaise(booking.rentalAmountPaise)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">Platform fee for renter</span>
                  <span className="font-semibold text-emerald-700">₹0</span>
                </div>
                <div className="flex justify-between">
                  <span className="inline-flex items-center gap-1 text-ink-muted">
                    <ShieldCheck className="h-4 w-4 text-brand" />
                    Refundable security deposit
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatINRFromPaise(booking.securityDepositPaise)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-line pt-3 text-base font-bold text-ink">
                  <span>Total payable</span>
                  <span className="tabular-nums">
                    {formatINRFromPaise(booking.totalPayablePaise)}
                  </span>
                </div>
              </div>

              {isOwner ? (
                <div className="rounded-xl bg-canvas p-3.5 text-xs space-y-1">
                  <p className="font-semibold text-ink">Owner earnings snapshot</p>
                  <p className="text-ink-muted">
                    Commission (rental only): {formatINRFromPaise(booking.commissionAmountPaise)}
                  </p>
                  <p className="font-semibold text-brand">
                    Net owner earnings: {formatINRFromPaise(booking.ownerNetEarningsPaise)}
                  </p>
                </div>
              ) : null}

              {booking.securityDeposit ? (
                <div className="rounded-xl border border-line bg-brand-soft/40 p-3.5 text-xs space-y-1">
                  <p className="font-semibold text-brand">Deposit status</p>
                  <p className="text-ink">
                    {booking.securityDeposit.status} • Refunded:{' '}
                    {formatINRFromPaise(booking.securityDeposit.refundedPaise)} /{' '}
                    {formatINRFromPaise(booking.securityDeposit.amountPaise)}
                  </p>
                </div>
              ) : null}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
