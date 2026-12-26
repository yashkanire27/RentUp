import React from 'react';
import { CheckCircle2, Clock, MailCheck, PhoneCall, ShieldCheck } from 'lucide-react';
import { Card } from '../components/ui.jsx';

export function HowItWorksPage() {
  return (
    <div className="container-app py-10 space-y-10">
      <div className="max-w-2xl space-y-2">
        <h1 className="text-3xl font-bold">How RentUp works</h1>
        <p className="text-ink-muted">
          Simple, approachable peer-to-peer renting with Phone &amp; Email verification — no Aadhaar
          or PAN card uploads required.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {[
          { Icon: PhoneCall, title: '1. Sign up & verify', desc: 'Register with name, email, and mobile. Verify Phone OTP and Email OTP to unlock listing creation.' },
          { Icon: MailCheck, title: '2. Request & chat safely', desc: 'Browse freely, chat in-app (anti-bypass protected), and confirm dates with zero renter platform fee.' },
          { Icon: Clock, title: '3. Handover & 12h return', desc: 'Exact pickup address unlocks on confirmation. Full refundable deposit initiates automatically if no claim in 12h.' },
        ].map((s) => (
          <Card key={s.title} className="p-6 space-y-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <s.Icon className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold">{s.title}</h2>
            <p className="text-sm text-ink-muted">{s.desc}</p>
          </Card>
        ))}
      </div>

      <Card className="p-6 space-y-3">
        <div className="flex items-center gap-2 text-brand">
          <ShieldCheck className="h-5 w-5" />
          <h2 className="text-lg font-bold text-ink">Cancellation &amp; Deposit Policy</h2>
        </div>
        <ul className="space-y-2 text-sm text-ink-muted">
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-brand shrink-0 mt-0.5" /> &gt;72h before rental: 0% cancellation fee on rental amount</li>
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-brand shrink-0 mt-0.5" /> 24–72h before rental: 5% fee on rental amount</li>
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-brand shrink-0 mt-0.5" /> &lt;24h before rental: 10% fee on rental amount</li>
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-brand shrink-0 mt-0.5" /> Owner cancellation: 0% renter fee &amp; full refund</li>
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-brand shrink-0 mt-0.5" /> Security deposits are always 100% refundable on pre-handover cancellations</li>
        </ul>
      </Card>
    </div>
  );
}
