import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Flag, Heart, Lock, MapPin, MessageCircle, ShieldCheck, Star } from 'lucide-react';
import { api, extractErrorMessage, formatINR } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Alert, Badge, Button, Card, Input, Loader } from '../components/ui.jsx';
import { VerificationBadges } from '../components/VerificationBadges.jsx';

export function ListingDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [listing, setListing] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(tomorrow);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get(`/listings/${id}`)
      .then((r) => {
        setListing(r.data.data.listing);
        setReviews(r.data.data.reviews || []);
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loader text="Loading listing..." />;
  if (!listing) {
    return (
      <div className="container-app py-14">
        <Alert variant="danger">{error || 'Listing not found.'}</Alert>
      </div>
    );
  }

  const days = Math.max(
    1,
    Math.floor((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1
  );
  const rentalTotal = days * listing.rentalPrice;
  const totalPayable = rentalTotal + listing.securityDeposit;

  async function requestRental(e) {
    e.preventDefault();
    if (!user) return navigate('/login');
    setBusy(true);
    try {
      const { data } = await api.post('/rentals', { listingId: listing._id, startDate, endDate, note });
      toast('Rental request sent!');
      navigate(`/rentals/${data.data.rental._id}`);
    } catch (err) {
      toast(extractErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function chatOwner() {
    if (!user) return navigate('/login');
    try {
      const { data } = await api.post('/messages/conversations', { listingId: listing._id });
      navigate(`/messages?c=${data.data.conversation._id}`);
    } catch (err) {
      toast(extractErrorMessage(err), 'error');
    }
  }

  async function saveItem() {
    if (!user) return navigate('/login');
    try {
      await api.post(`/users/me/saved/${listing._id}`);
      toast('Saved to your dashboard!');
    } catch (err) {
      toast(extractErrorMessage(err), 'error');
    }
  }

  async function reportItem() {
    if (!user) return navigate('/login');
    try {
      await api.post('/reports', {
        targetType: 'LISTING',
        targetId: listing._id,
        reason: 'Reported by user from listing detail page.',
      });
      toast('Listing reported for review.');
    } catch (err) {
      toast(extractErrorMessage(err), 'error');
    }
  }

  return (
    <div className="container-app py-8 space-y-8">
      <Link to="/explore" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-brand">
        <ArrowLeft className="h-4 w-4" /> Back to explore
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="overflow-hidden rounded-3xl border border-line bg-stone-100 shadow-card">
            <img
              src={listing.images?.[0] || '/images/sherwani.svg'}
              alt={listing.title}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="brand">{listing.category?.name}</Badge>
              {listing.subcategory ? <Badge>{listing.subcategory}</Badge> : null}
              <Badge variant="success">{listing.condition}</Badge>
              {listing.isFeatured ? <Badge variant="warning">Featured</Badge> : null}
            </div>
            <h1 className="text-2xl font-bold sm:text-3xl">{listing.title}</h1>
            <div className="flex flex-wrap items-center gap-4 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {Number(listing.ratingAvg || 0).toFixed(1)} ({listing.ratingCount})
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4 text-accent" />
                {listing.location?.area}, {listing.location?.city}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted sm:text-base">{listing.description}</p>
          </div>

          {listing.includedAccessories?.length > 0 ? (
            <Card className="p-5 space-y-2.5">
              <h2 className="font-bold">Included accessories</h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {listing.includedAccessories.map((a) => (
                  <li key={a} className="flex items-center gap-2 text-sm text-ink-muted">
                    <Check className="h-4 w-4 text-brand" /> {a}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card className="p-5 space-y-3">
            <h2 className="font-bold">Reviews</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-ink-muted">No reviews yet.</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((r) => (
                  <div key={r._id} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
                    <p className="text-xs font-semibold">{r.reviewer?.name} • {r.rating}★</p>
                    <p className="text-sm text-ink-muted">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Alert variant="info" title="Exact address protected">
            Approximate area ({listing.location?.area}, {listing.location?.city}) is shown publicly. Exact pickup address unlocks after confirmed booking.
          </Alert>
        </div>

        <div className="lg:col-span-5">
          <Card className="sticky top-24 p-6 space-y-5">
            <div className="flex items-baseline justify-between border-b border-line pb-4">
              <p className="font-display text-3xl font-bold tabular-nums">
                {formatINR(listing.rentalPrice)}
                <span className="text-sm font-normal text-ink-muted"> / day</span>
              </p>
              <Badge variant="success">₹0 renter fee</Badge>
            </div>

            <form onSubmit={requestRental} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Input label="Start date" type="date" min={today} value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
                <Input label="End date" type="date" min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
              </div>
              <Input label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Occasion or pickup timing" />
              <div className="space-y-1.5 border-t border-line pt-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-ink-muted">{days} day(s) × {formatINR(listing.rentalPrice)}</span>
                  <span className="font-medium tabular-nums">{formatINR(rentalTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="inline-flex items-center gap-1 text-ink-muted"><ShieldCheck className="h-4 w-4 text-brand" /> Refundable deposit</span>
                  <span className="font-medium tabular-nums">{formatINR(listing.securityDeposit)}</span>
                </div>
                <div className="flex justify-between border-t border-line pt-2 font-bold text-base">
                  <span>Total payable</span>
                  <span className="tabular-nums">{formatINR(totalPayable)}</span>
                </div>
              </div>
              <Button type="submit" fullWidth size="lg" disabled={busy}>
                {busy ? 'Sending...' : 'Request Rental'}
              </Button>
            </form>

            <div className="grid grid-cols-3 gap-2">
              <Button variant="outline" size="sm" onClick={chatOwner}><MessageCircle className="h-4 w-4" /> Chat</Button>
              <Button variant="outline" size="sm" onClick={saveItem}><Heart className="h-4 w-4" /> Save</Button>
              <Button variant="ghost" size="sm" onClick={reportItem}><Flag className="h-4 w-4" /> Report</Button>
            </div>

            <div className="border-t border-line pt-4 space-y-2">
              <p className="text-sm font-bold">Listed by {listing.owner?.name}</p>
              <VerificationBadges
                isPhoneVerified={listing.owner?.isPhoneVerified}
                isEmailVerified={listing.owner?.isEmailVerified}
              />
              <p className="flex items-center gap-1 text-xs text-ink-subtle pt-1">
                <Lock className="h-3 w-3" /> Max item value ₹15,000 • Replacement value: {formatINR(listing.replacementValue)}
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
