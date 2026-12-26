import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { Send } from 'lucide-react';
import { api, extractErrorMessage, formatINR, WS_URL } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Alert, Badge, Button, Card, EmptyState, Loader } from '../components/ui.jsx';
import { VerificationBadges } from '../components/VerificationBadges.jsx';

function DashboardTabs({ active }) {
  const tabs = [
    { key: 'renter', to: '/dashboard/renter', label: 'Renter' },
    { key: 'owner', to: '/dashboard/owner', label: 'Owner' },
    { key: 'messages', to: '/messages', label: 'Messages' },
    { key: 'verify', to: '/verify', label: 'Verification' },
  ];
  return (
    <div className="flex flex-wrap gap-2 border-b border-line pb-4">
      {tabs.map((t) => (
        <Link
          key={t.key}
          to={t.to}
          className={`rounded-xl px-4 py-2 text-sm font-medium ${
            active === t.key ? 'bg-brand text-white' : 'border border-line bg-surface text-ink-muted hover:text-ink'
          }`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}

export function RenterDashboardPage() {
  const { user } = useAuth();
  const [rentals, setRentals] = useState([]);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return setLoading(false);
    Promise.all([api.get('/rentals/mine'), api.get('/users/me/saved')])
      .then(([r, s]) => {
        setRentals(r.data.data.asRenter || []);
        setSaved(s.data.data.items || []);
      })
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) return <div className="container-app py-14"><Alert variant="warning">Please <Link to="/login" className="underline">sign in</Link> to view your dashboard.</Alert></div>;

  return (
    <div className="container-app py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Renter Dashboard</h1>
          <VerificationBadges isPhoneVerified={user.isPhoneVerified} isEmailVerified={user.isEmailVerified} />
        </div>
        <Link to="/explore"><Button size="sm">Explore items</Button></Link>
      </div>
      <DashboardTabs active="renter" />
      {loading ? <Loader /> : (
        <>
          <section className="space-y-3">
            <h2 className="text-xl font-bold">Your Rentals ({rentals.length})</h2>
            {rentals.length === 0 ? <EmptyState title="No rentals yet" description="Browse approved listings to send your first request." /> : (
              <div className="grid gap-3">
                {rentals.map((r) => (
                  <Card key={r._id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <Link to={`/rentals/${r._id}`} className="font-semibold text-brand hover:underline">{r.code} — {r.listing?.title}</Link>
                      <p className="text-xs text-ink-muted">{formatINR(r.rentalAmount)} + {formatINR(r.securityDeposit)} deposit</p>
                    </div>
                    <Badge variant="brand">{r.status}</Badge>
                  </Card>
                ))}
              </div>
            )}
          </section>
          <section className="space-y-3">
            <h2 className="text-xl font-bold">Saved Listings ({saved.length})</h2>
            {saved.length === 0 ? <EmptyState title="No saved items" description="Tap Save on any listing to track it here." /> : (
              <div className="grid gap-3 sm:grid-cols-2">
                {saved.map((item) => (
                  <Card key={item._id} className="p-4 flex items-center justify-between gap-3">
                    <Link to={`/listings/${item._id}`} className="font-medium text-brand hover:underline truncate">{item.title}</Link>
                    <span className="text-sm font-semibold tabular-nums">{formatINR(item.rentalPrice)}/day</span>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export function OwnerDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [listings, setListings] = useState([]);
  const [rentals, setRentals] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const [l, r] = await Promise.all([api.get('/listings/mine'), api.get('/rentals/mine')]);
      setListings(l.data.data.listings || []);
      setRentals(r.data.data.asOwner || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) load();
    else setLoading(false);
  }, [user]);

  if (!user) return <div className="container-app py-14"><Alert variant="warning">Please <Link to="/login" className="underline">sign in</Link>.</Alert></div>;

  async function boostListing(listingId) {
    try {
      await api.post('/promotions', { listingId, type: 'FEATURED', durationDays: 7 });
      toast('7-day Featured boost activated!');
      load();
    } catch (err) {
      toast(extractErrorMessage(err), 'error');
    }
  }

  return (
    <div className="container-app py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Owner Dashboard</h1>
        <Link to="/list-item"><Button size="sm">+ List an item</Button></Link>
      </div>
      <DashboardTabs active="owner" />
      {loading ? <Loader /> : (
        <>
          <section className="space-y-3">
            <h2 className="text-xl font-bold">Incoming Rental Requests ({rentals.length})</h2>
            {rentals.length === 0 ? <EmptyState title="No requests yet" description="Requests on your listings will appear here." /> : (
              <div className="grid gap-3">
                {rentals.map((r) => (
                  <Card key={r._id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <Link to={`/rentals/${r._id}`} className="font-semibold text-brand hover:underline">{r.code} — {r.listing?.title}</Link>
                      <p className="text-xs text-ink-muted">Renter: {r.renter?.name} • Net: {formatINR(r.ownerNetEarnings)}</p>
                    </div>
                    <Badge variant="brand">{r.status}</Badge>
                  </Card>
                ))}
              </div>
            )}
          </section>
          <section className="space-y-3">
            <h2 className="text-xl font-bold">Your Listings ({listings.length})</h2>
            {listings.length === 0 ? <EmptyState title="No listings created" description="Publish your first listing to start earning." /> : (
              <div className="grid gap-3">
                {listings.map((l) => (
                  <Card key={l._id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <Link to={`/listings/${l._id}`} className="font-semibold hover:text-brand">{l.title}</Link>
                      <p className="text-xs text-ink-muted">{formatINR(l.rentalPrice)}/day • Deposit {formatINR(l.securityDeposit)} • Views: {l.viewsCount}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {l.isFeatured ? <Badge variant="warning">Featured</Badge> : (
                        <Button size="sm" variant="secondary" onClick={() => boostListing(l._id)}>Boost 7d (₹199)</Button>
                      )}
                      <Button size="sm" variant="outline" onClick={async () => {
                        await api.delete(`/listings/${l._id}`);
                        toast('Listing removed.');
                        load();
                      }}>Delete</Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export function MessagesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [params] = useSearchParams();
  const [convs, setConvs] = useState([]);
  const [activeId, setActiveId] = useState(params.get('c') || '');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const socketRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    api.get('/messages/conversations').then((r) => {
      const list = r.data.data.conversations || [];
      setConvs(list);
      setActiveId((prev) => prev || list[0]?._id || '');
    });
  }, [user]);

  useEffect(() => {
    if (!activeId) return;
    api.get(`/messages/${activeId}`).then((r) => setMessages(r.data.data.messages || []));
    const socket = io(`${WS_URL}/chat`, { withCredentials: true });
    socketRef.current = socket;
    socket.emit('conversation:join', { conversationId: activeId });
    socket.on('message:new', (msg) => {
      if (msg.conversation === activeId) {
        setMessages((prev) => (prev.some((x) => x._id === msg._id) ? prev : [...prev, msg]));
      }
    });
    return () => socket.disconnect();
  }, [activeId]);

  if (!user) return <div className="container-app py-14"><Alert variant="warning">Please <Link to="/login" className="underline">sign in</Link> to message owners.</Alert></div>;

  async function send(e) {
    e.preventDefault();
    if (!draft.trim() || !activeId) return;
    try {
      const { data } = await api.post(`/messages/${activeId}`, { body: draft.trim() });
      setMessages((prev) => (prev.some((x) => x._id === data.data.message._id) ? prev : [...prev, data.data.message]));
      setDraft('');
      if (data.data.warning) toast(data.data.warning);
    } catch (err) {
      toast(extractErrorMessage(err), 'error');
    }
  }

  return (
    <div className="container-app py-10 space-y-6">
      <h1 className="text-3xl font-bold">Messages</h1>
      <DashboardTabs active="messages" />
      <Alert variant="info">Do not share phone numbers, emails, UPI IDs, or direct payment links — anti-bypass protection is active.</Alert>
      {convs.length === 0 ? (
        <EmptyState title="No conversations yet" description="Tap Chat on any listing to ask questions." />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="p-3 space-y-1.5 lg:col-span-4">
            {convs.map((c) => (
              <button
                key={c._id}
                type="button"
                onClick={() => setActiveId(c._id)}
                className={`w-full rounded-xl p-3 text-left ${c._id === activeId ? 'bg-brand-soft text-brand' : 'hover:bg-canvas'}`}
              >
                <p className="truncate text-sm font-semibold">{c.listing?.title}</p>
                <p className="truncate text-xs text-ink-muted">{c.lastMessageText || 'No messages yet'}</p>
              </button>
            ))}
          </Card>
          <Card className="flex h-[480px] flex-col lg:col-span-8 overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-canvas/50">
              {messages.map((m) => {
                const mine = m.sender === user.id;
                return (
                  <div key={m._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${m.isRedacted ? 'bg-red-50 text-red-800 border border-red-200' : mine ? 'bg-brand text-white' : 'bg-surface border border-line'}`}>
                      {m.body}
                    </div>
                  </div>
                );
              })}
            </div>
            <form onSubmit={send} className="flex gap-2 border-t border-line p-3">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type a message..." className="h-11 flex-1 rounded-xl border border-line-strong px-3 text-sm focus:outline-none focus:border-brand" />
              <Button type="submit"><Send className="h-4 w-4" /> Send</Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
