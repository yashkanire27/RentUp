'use client';

import * as React from 'react';
import { formatINRFromPaise } from '@rentup/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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

interface OverviewStats {
  totalUsers: number;
  verifiedOwners: number;
  totalListings: number;
  pendingListings: number;
  activeBookings: number;
  completedBookings: number;
  pendingRefunds: number;
  openDisputes: number;
  grossRentalVolumePaise: number;
  platformCommissionPaise: number;
  boostRevenuePaise: number;
  adRevenuePaise: number;
}

interface AdminListingRow {
  id: string;
  title: string;
  city: string;
  status: string;
  replacementValuePaise: number;
  securityDepositPaise: number;
}

interface AuditLogRow {
  id: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
}

export default function AdminDashboardPage() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [overview, setOverview] = React.useState<OverviewStats | null>(null);
  const [pendingListings, setPendingListings] = React.useState<AdminListingRow[]>([]);
  const [auditLogs, setAuditLogs] = React.useState<AuditLogRow[]>([]);

  const loadAdminData = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, lst, logs] = await Promise.all([
        apiRequest<OverviewStats>('/admin/analytics/overview'),
        apiRequest<{ listings: AdminListingRow[] }>('/admin/listings?status=PENDING_APPROVAL'),
        apiRequest<{ logs: AuditLogRow[] }>('/admin/audit-logs'),
      ]);
      setOverview(ov);
      setPendingListings(lst.listings ?? []);
      setAuditLogs(logs.logs ?? []);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Admin authentication and PostgreSQL connection are required to view this dashboard.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  async function moderateListing(listingId: string, decision: 'APPROVED' | 'REJECTED') {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/listings/admin/${listingId}/moderate`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          ...(decision === 'REJECTED' ? { rejectionReason: 'Rejected during admin review.' } : {}),
        }),
      });
      setNotice(`Listing ${decision.toLowerCase()} and recorded in audit log.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Moderation action failed.');
    }
  }

  return (
    <div className="container-app py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold text-ink">Admin &amp; Moderation</h1>
            <Badge variant="danger">RBAC Protected</Badge>
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            Monitor marketplace KPIs, review listings &amp; disputes, and inspect append-only audit
            logs. Admins cannot override the ₹15,000 hard item limit.
          </p>
        </div>
      </div>

      {error ? <Alert variant="warning" title="Admin API unavailable">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading admin overview...</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Users / Verified owners', value: `${overview?.totalUsers ?? 0} / ${overview?.verifiedOwners ?? 0}` },
              { label: 'Listings / Pending', value: `${overview?.totalListings ?? 0} / ${overview?.pendingListings ?? 0}` },
              { label: 'Active / Completed bookings', value: `${overview?.activeBookings ?? 0} / ${overview?.completedBookings ?? 0}` },
              { label: 'Open disputes / Refunds', value: `${overview?.openDisputes ?? 0} / ${overview?.pendingRefunds ?? 0}` },
              { label: 'Gross rental volume', value: formatINRFromPaise(overview?.grossRentalVolumePaise ?? 0) },
              { label: 'Platform commission', value: formatINRFromPaise(overview?.platformCommissionPaise ?? 0) },
              { label: 'Boost revenue', value: formatINRFromPaise(overview?.boostRevenuePaise ?? 0) },
              { label: 'Advertising revenue', value: formatINRFromPaise(overview?.adRevenuePaise ?? 0) },
            ].map((item) => (
              <Card key={item.label} className="p-5 space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
                  {item.label}
                </p>
                <p className="font-display text-2xl font-bold tabular-nums text-ink">
                  {item.value}
                </p>
              </Card>
            ))}
          </div>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">Pending listing approvals</h2>
            {pendingListings.length === 0 ? (
              <EmptyState
                title="No listings awaiting approval"
                description="Submitted owner listings will appear here for moderation review."
              />
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Title</TableHeaderCell>
                    <TableHeaderCell>City</TableHeaderCell>
                    <TableHeaderCell>Replacement value</TableHeaderCell>
                    <TableHeaderCell>Deposit</TableHeaderCell>
                    <TableHeaderCell>Actions</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pendingListings.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="font-medium">{l.title}</TableCell>
                      <TableCell>{l.city}</TableCell>
                      <TableCell className="tabular-nums">
                        {formatINRFromPaise(l.replacementValuePaise)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatINRFromPaise(l.securityDepositPaise)}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => moderateListing(l.id, 'APPROVED')}>
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => moderateListing(l.id, 'REJECTED')}
                          >
                            Reject
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-ink">Audit logs (append-only)</h2>
            {auditLogs.length === 0 ? (
              <EmptyState
                title="No audit events yet"
                description="Sensitive administrative and moderation actions are logged automatically."
              />
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Action</TableHeaderCell>
                    <TableHeaderCell>Role</TableHeaderCell>
                    <TableHeaderCell>Entity</TableHeaderCell>
                    <TableHeaderCell>Timestamp</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {auditLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-xs">{log.action}</TableCell>
                      <TableCell>{log.actorRole}</TableCell>
                      <TableCell className="text-ink-muted">
                        {log.entityType}:{log.entityId}
                      </TableCell>
                      <TableCell className="text-xs text-ink-subtle">
                        {new Date(log.createdAt).toLocaleString()}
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
