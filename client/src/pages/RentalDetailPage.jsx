import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, extractErrorMessage, formatINR } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Alert, Badge, Button, Card, Input, Loader } from '../components/ui.jsx';

export function RentalDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const [rental, setRental] = useState(null);
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [claimAmount, setClaimAmount] = useState('');
  const [claimDesc, setClaimDesc] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/rentals/${id}`);
      setRental(data.data.rental);
      setUnlocked(data.data.pickupAddressUnlocked);
    } catch (err) {
      toast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Loader />;
  if (!rental) return <div className="container-app py-10"><Alert variant="danger">Rental not found.</Alert></div>;

  const isOwner = user?.id === rental.owner?._id;
  const isRenter = user?.id === rental.renter?._id;

  async function act(path, body = {}, msg = 'Updated!') {
    try {
      await api.post(`/rentals/${id}/${path}`, body);
      toast(msg);
      load();
    } catch (err) {
      toast(extractErrorMessage(err), 'error');
    }
  }

  return (
    <div className="container-app py-10 max-w-4xl space-y-6">
      <Link to={isOwner ? '/dashboard/owner' : '/dashboard/renter'} className="text-sm font-medium text-brand hover:underline">
        ← Back to dashboard
      </Link>

      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-xs text-ink-subtle">{rental.code}</p>
            <h1 className="text-2xl font-bold">{rental.listing?.title}</h1>
            <p className="text-sm text-ink-muted">
              {new Date(rental.startDate).toLocaleDateString()} – {new Date(rental.endDate).toLocaleDateString()} ({rental.rentalDays} days)
            </p>
          </div>
          <Badge variant="brand">{rental.status}</Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-sm border-t border-line pt-4">
          <div><p className="text-ink-subtle text-xs">Rental fee</p><p className="font-bold">{formatINR(rental.rentalAmount)}</p></div>
          <div><p className="text-ink-subtle text-xs">Refundable deposit</p><p className="font-bold">{formatINR(rental.securityDeposit)} ({rental.depositStatus})</p></div>
          <div><p className="text-ink-subtle text-xs">Total payable (₹0 renter fee)</p><p className="font-bold">{formatINR(rental.totalPayable)}</p></div>
        </div>

        {unlocked && rental.listing?.location?.pickupAddress ? (
          <Alert variant="success" title="Exact pickup address unlocked">{rental.listing.location.pickupAddress}</Alert>
        ) : (
          <Alert variant="info">Pickup area: {rental.listing?.location?.area}, {rental.listing?.location?.city}. Exact address unlocks after payment confirmation.</Alert>
        )}

        <div className="flex flex-wrap gap-2 pt-2">
          {isOwner && rental.status === 'REQUESTED' ? (
            <>
              <Button onClick={() => act('accept', {}, 'Request accepted!')}>Accept Request</Button>
              <Button variant="outline" onClick={() => act('reject', {}, 'Request declined.')}>Reject</Button>
            </>
          ) : null}
          {isRenter && rental.status === 'ACCEPTED' ? (
            <Button onClick={() => act('confirm-payment', {}, 'Sandbox UPI payment confirmed!')}>
              Confirm Sandbox UPI Payment ({formatINR(rental.totalPayable)})
            </Button>
          ) : null}
          {rental.status === 'CONFIRMED' ? (
            <Button onClick={() => act('handover', {}, 'Handover confirmed!')}>Confirm Handover</Button>
          ) : null}
          {(rental.status === 'ACTIVE' || rental.status === 'RETURN_PENDING') ? (
            <Button onClick={() => act('return', {}, isOwner ? '12h inspection started!' : 'Marked returned!')}>
              {isOwner ? 'Confirm Return (Start 12h Inspection)' : 'Mark Item Returned'}
            </Button>
          ) : null}
          {['REQUESTED', 'ACCEPTED', 'CONFIRMED'].includes(rental.status) ? (
            <Button variant="outline" onClick={() => act('cancel', {}, 'Rental cancelled per policy.')}>Cancel Rental</Button>
          ) : null}
        </div>

        {isOwner && rental.status === 'INSPECTION_PENDING' ? (
          <div className="border-t border-line pt-4 space-y-3">
            <h3 className="font-bold text-sm">Damage Claim (within 12h window)</h3>
            <Input label="Claim amount (₹)" type="number" value={claimAmount} onChange={(e) => setClaimAmount(e.target.value)} />
            <Input label="Description" value={claimDesc} onChange={(e) => setClaimDesc(e.target.value)} />
            <Button variant="danger" onClick={() => act('damage-claim', { amount: Number(claimAmount), description: claimDesc }, 'Damage claim opened.')}>
              Submit Damage Claim
            </Button>
          </div>
        ) : null}

        {rental.status === 'COMPLETED' ? (
          <div className="border-t border-line pt-4 space-y-3">
            <h3 className="font-bold text-sm">Leave a Review</h3>
            <Input label="Rating (1–5)" type="number" min={1} max={5} value={rating} onChange={(e) => setRating(e.target.value)} />
            <Input label="Comment" value={comment} onChange={(e) => setComment(e.target.value)} />
            <Button onClick={async () => {
              try { await api.post('/reviews', { rentalId: rental._id, rating: Number(rating), comment }); toast('Review posted!'); }
              catch (err) { toast(extractErrorMessage(err), 'error'); }
            }}>Submit Review</Button>
          </div>
        ) : null}
      </Card>

      <Card className="p-6 space-y-3">
        <h2 className="font-bold">Timeline</h2>
        <ul className="space-y-2 text-sm">
          {(rental.timeline || []).map((t, i) => (
            <li key={i} className="border-l-2 border-brand-border pl-3">
              <p className="font-semibold">{t.status}</p>
              <p className="text-xs text-ink-muted">{t.note}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
