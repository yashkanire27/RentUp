import React, { useEffect, useState } from 'react';
import { api, extractErrorMessage, formatINR } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Alert, Badge, Button, Card, Loader } from '../components/ui.jsx';

export function AdminPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [listings, setListings] = useState([]);
  const [reports, setReports] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const [ov, us, ls, rp, dp] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/users').catch(() => ({ data: { data: { users: [] } } })),
        api.get('/admin/listings'),
        api.get('/admin/reports'),
        api.get('/admin/disputes'),
      ]);
      setStats(ov.data.data);
      setUsers(us.data.data.users || []);
      setListings(ls.data.data.listings || []);
      setReports(rp.data.data.reports || []);
      setDisputes(dp.data.data.disputes || []);
    } catch (err) {
      toast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user && (user.role === 'ADMIN' || user.role === 'MODERATOR')) load();
    else setLoading(false);
  }, [user]);

  if (!user || (user.role !== 'ADMIN' && user.role !== 'MODERATOR')) {
    return (
      <div className="container-app py-14">
        <Alert variant="danger">Admin or Moderator access required.</Alert>
      </div>
    );
  }

  if (loading) return <Loader />;

  return (
    <div className="container-app py-10 space-y-8">
      <h1 className="text-3xl font-bold">Admin Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Users / Verified', `${stats?.totalUsers ?? 0} / ${stats?.verifiedUsers ?? 0}`],
          ['Listings / Featured', `${stats?.totalListings ?? 0} / ${stats?.featuredListings ?? 0}`],
          ['Open Reports / Disputes', `${stats?.openReports ?? 0} / ${stats?.openDisputes ?? 0}`],
          ['Boost Revenue', formatINR(stats?.promotionRevenue ?? 0)],
        ].map(([k, v]) => (
          <Card key={k} className="p-5">
            <p className="text-xs uppercase text-ink-subtle">{k}</p>
            <p className="font-display text-2xl font-bold mt-1">{v}</p>
          </Card>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Listings Management</h2>
        <div className="grid gap-2">
          {listings.map((l) => (
            <Card key={l._id} className="p-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-sm">{l.title}</p>
                <p className="text-xs text-ink-muted">{l.category?.name} • {formatINR(l.rentalPrice)}/day • {l.status}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={async () => { await api.patch(`/admin/listings/${l._id}`, { isFeatured: !l.isFeatured }); toast('Featured toggled.'); load(); }}>
                  {l.isFeatured ? 'Unfeature' : 'Feature'}
                </Button>
                <Button size="sm" variant="danger" onClick={async () => { await api.patch(`/admin/listings/${l._id}`, { status: 'REMOVED' }); toast('Listing removed.'); load(); }}>
                  Remove
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Users</h2>
        <div className="grid gap-2">
          {users.map((u) => (
            <Card key={u.id} className="p-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-sm">{u.name} ({u.role})</p>
                <p className="text-xs text-ink-muted">{u.email} • {u.phone}</p>
              </div>
              <Button size="sm" variant="outline" onClick={async () => { await api.patch(`/admin/users/${u.id}/suspend`, { isSuspended: !u.isSuspended }); toast('User status updated.'); load(); }}>
                {u.isSuspended ? 'Unsuspend' : 'Suspend'}
              </Button>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Reported Items ({reports.length})</h2>
        {reports.map((r) => (
          <Card key={r._id} className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">{r.targetType} • <Badge>{r.status}</Badge></p>
              <p className="text-xs text-ink-muted">{r.reason}</p>
            </div>
            {r.status === 'OPEN' ? (
              <Button size="sm" onClick={async () => { await api.patch(`/admin/reports/${r._id}`, { status: 'ACTION_TAKEN' }); toast('Report resolved.'); load(); }}>Resolve</Button>
            ) : null}
          </Card>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Disputes ({disputes.length})</h2>
        {disputes.map((d) => (
          <Card key={d._id} className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">{d.code} — {d.listing?.title}</p>
              <p className="text-xs text-ink-muted">Claim: {formatINR(d.damageClaim?.amount)} — {d.damageClaim?.description}</p>
            </div>
            <Button size="sm" onClick={async () => { await api.post(`/admin/disputes/${d._id}/resolve`, { approvedDeduction: 0 }); toast('Dispute resolved (full refund).'); load(); }}>
              Full Refund
            </Button>
          </Card>
        ))}
      </section>
    </div>
  );
}
