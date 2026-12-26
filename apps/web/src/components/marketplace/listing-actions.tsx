'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Heart, MessageCircle, ShieldCheck } from 'lucide-react';
import { formatINRFromPaise } from '@rentup/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, apiRequest } from '@/lib/api-client';

export function ListingActions({
  listingId,
  dailyRatePaise,
  securityDepositPaise,
  minRentalDays,
  maxRentalDays,
}: {
  listingId: string;
  dailyRatePaise: number;
  securityDepositPaise: number;
  minRentalDays: number;
  maxRentalDays: number;
}) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const tomorrowDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [startDate, setStartDate] = React.useState(today);
  const [endDate, setEndDate] = React.useState(tomorrowDate);
  const [note, setNote] = React.useState('');
  const [saved, setSaved] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [info, setInfo] = React.useState('');

  const rentalDays = React.useMemo(() => {
    const s = new Date(startDate).getTime();
    const e = new Date(endDate).getTime();
    if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
    return Math.floor((e - s) / (24 * 60 * 60 * 1000)) + 1;
  }, [startDate, endDate]);

  const rentalTotalPaise = rentalDays > 0 ? rentalDays * dailyRatePaise : dailyRatePaise;
  const totalPayablePaise = rentalTotalPaise + securityDepositPaise;

  async function handleRequestBooking(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (rentalDays < minRentalDays || rentalDays > maxRentalDays) {
      setError(`Choose between ${minRentalDays} and ${maxRentalDays} rental days.`);
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ booking: { id: string } }>('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          listingId,
          startDate,
          endDate,
          note: note.trim() || undefined,
        }),
      });
      router.push(`/bookings/${res.booking.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? 'Please sign in first to send a booking request.'
            : err.message
          : 'Could not reach the API server.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleStartChat() {
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ conversation: { id: string } }>('/chat/conversations', {
        method: 'POST',
        body: JSON.stringify({ listingId }),
      });
      router.push(`/messages?conversationId=${encodeURIComponent(res.conversation.id)}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? 'Please sign in first to chat with the owner.'
            : err.message
          : 'Could not start conversation.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleSave() {
    setError('');
    setInfo('');
    try {
      await apiRequest(`/users/me/saved/${listingId}`, {
        method: saved ? 'DELETE' : 'POST',
      });
      setSaved((prev) => !prev);
      setInfo(saved ? 'Removed from saved listings.' : 'Saved to your renter dashboard.');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? 'Please sign in to save listings.'
            : err.message
          : 'Could not update saved state.'
      );
    }
  }

  return (
    <form onSubmit={handleRequestBooking} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Start date"
          type="date"
          min={today}
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          required
        />
        <Input
          label="End date"
          type="date"
          min={startDate || today}
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          required
        />
      </div>

      <Input
        label="Message to owner (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Occasion or preferred pickup window"
      />

      <div className="space-y-2.5 text-sm border-t border-line pt-3">
        <div className="flex justify-between">
          <span className="text-ink-muted">
            {rentalDays || 1} day{(rentalDays || 1) === 1 ? '' : 's'} ×{' '}
            {formatINRFromPaise(dailyRatePaise)}
          </span>
          <span className="font-medium tabular-nums text-ink">
            {formatINRFromPaise(rentalTotalPaise)}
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
          <span className="font-medium tabular-nums text-ink">
            {formatINRFromPaise(securityDepositPaise)}
          </span>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-base font-bold text-ink">
          <span>Checkout total</span>
          <span className="tabular-nums">{formatINRFromPaise(totalPayablePaise)}</span>
        </div>
      </div>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {info ? <Alert variant="success">{info}</Alert> : null}

      <div className="space-y-2.5">
        <Button type="submit" size="lg" fullWidth disabled={busy}>
          {busy ? 'Submitting...' : 'Request rental booking'}
        </Button>
        <div className="grid grid-cols-2 gap-2.5">
          <Button type="button" variant="outline" size="md" disabled={busy} onClick={handleStartChat}>
            <MessageCircle className="h-4 w-4" />
            Chat in-app
          </Button>
          <Button type="button" variant="outline" size="md" onClick={handleToggleSave}>
            <Heart className={`h-4 w-4 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} />
            {saved ? 'Saved' : 'Save'}
          </Button>
        </div>
      </div>
    </form>
  );
}
