import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import {
  DEFAULT_CANCELLATION_TIERS,
  INSPECTION_WINDOW_HOURS,
  MAX_REPLACEMENT_VALUE_INR,
  formatINR,
} from '@rentup/shared';
import { buttonStyles } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui/table';
import { brand } from '@/lib/brand';

export default function HowItWorksPage() {
  return (
    <div className="container-app py-10 space-y-14">
      <div className="max-w-2xl space-y-3">
        <Badge variant="brand">Transparent by design</Badge>
        <h1 className="text-3xl font-bold text-ink sm:text-4xl">How {brand.name} works</h1>
        <p className="text-sm text-ink-muted sm:text-base">
          Whether you are borrowing an outfit for a weekend wedding or earning from gear you rarely
          use, every booking follows clear, enforceable rules.
        </p>
      </div>

      {/* Renter vs Owner */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Smartphone className="h-5 w-5" />
            </div>
            <h2 className="text-xl font-bold text-ink">For renters</h2>
          </div>
          <ul className="space-y-2.5 text-sm text-ink-muted">
            {[
              'Sign up with mobile OTP — no government ID needed initially.',
              'Browse approved items under ₹15,000 replacement value in your city.',
              'Chat inside the app to confirm fit, condition and pickup timing.',
              'Pay zero separate platform fees — only rental + refundable deposit via UPI.',
              'Exact pickup address unlocks only after payment confirmation.',
              'Return on time and receive automatic deposit refund initiation if no claim is filed within 12 hours.',
            ].map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <UserCheck className="h-5 w-5" />
            </div>
            <h2 className="text-xl font-bold text-ink">For owners</h2>
          </div>
          <ul className="space-y-2.5 text-sm text-ink-muted">
            {[
              'Use the same account as your renter profile — switch effortlessly.',
              'Complete identity, address, profile photo and payout verification before publishing.',
              'Set daily pricing, availability and a mandatory non-zero deposit within category limits.',
              'Category-based commission is deducted only from rental earnings — never from deposits.',
              'Record handover & return condition photos with accessories checklist.',
              'Target payout initiation: within 1 business day after clean inspection.',
            ].map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Deposits & 12-hour inspection */}
      <section id="deposits" className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6 space-y-3">
          <div className="flex items-center gap-2 text-brand">
            <ShieldCheck className="h-5 w-5" />
            <h2 className="text-xl font-bold text-ink">Mandatory refundable security deposits</h2>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">
            Every listing and booking includes a non-zero refundable security deposit capped at the
            item&apos;s replacement value (which itself cannot exceed{' '}
            {formatINR(MAX_REPLACEMENT_VALUE_INR)}). Deposits are tracked completely separately from
            rental income and platform commissions.
          </p>
          <p className="text-sm leading-relaxed text-ink-muted">
            Owners cannot unilaterally deduct money from a deposit. Any claim requires clear
            photographic evidence and platform review. Normal wear and tear is not automatically
            chargeable.
          </p>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex items-center gap-2 text-accent">
            <Clock className="h-5 w-5" />
            <h2 className="text-xl font-bold text-ink">
              {INSPECTION_WINDOW_HOURS}-hour return inspection clock
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">
            Once return is confirmed on the platform, the server records the exact UTC return
            timestamp and begins a {INSPECTION_WINDOW_HOURS}-hour inspection window.
          </p>
          <p className="text-sm leading-relaxed text-ink-muted">
            If the owner submits no evidence-backed damage claim within {INSPECTION_WINDOW_HOURS}{' '}
            hours, the system automatically initiates a full deposit refund back to the renter.
          </p>
        </Card>
      </section>

      {/* Cancellation Table */}
      <section id="cancellation" className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-ink">Default cancellation policy</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Cancellation percentages are configurable by administrators and apply strictly to rental
            fees — never to refundable security deposits.
          </p>
        </div>

        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Cancellation timing</TableHeaderCell>
              <TableHeaderCell>Notes</TableHeaderCell>
              <TableHeaderCell>Charge on rental fee</TableHeaderCell>
              <TableHeaderCell>Security deposit refund</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {DEFAULT_CANCELLATION_TIERS.map((tier) => (
              <TableRow key={tier.label}>
                <TableCell className="font-medium">{tier.label}</TableCell>
                <TableCell className="text-ink-muted">{tier.windowDescription}</TableCell>
                <TableCell className="font-semibold tabular-nums">
                  {tier.renterChargePercent}%
                </TableCell>
                <TableCell className="font-semibold text-emerald-700 tabular-nums">
                  {tier.depositRefundPercent}% refundable
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href="/explore" className={buttonStyles({ variant: 'primary', size: 'lg' })}>
          Explore available items
        </Link>
        <Link href="/list-item" className={buttonStyles({ variant: 'outline', size: 'lg' })}>
          List an item
        </Link>
      </div>
    </div>
  );
}
