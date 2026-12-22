# PAYMENT_PROVIDER_EVALUATION.md

Indian marketplace payment gateway evaluation for **RentUp / Borrowly** (UPI-first, peer-to-peer rentals).

> **Compliance Rule:** Real-money payments remain **hard-blocked** (`LIVE_PAYMENTS_ENABLED=false`) until a licensed Indian provider confirms the exact operating model below in writing and merchant onboarding is complete. Do **not** operate an informal escrow or stored-value wallet.

---

## Evaluation Matrix: Razorpay (Route) vs Cashfree (Easy Split / PG)

| Capability Required | Razorpay (Route) | Cashfree (PG + Easy Split) | Verification Required Before Go-Live |
| --- | --- | --- | --- |
| UPI-first flow (Intent, Collect, QR) | Supported | Supported | Confirm zero card-forced checkout screens & UPI fallback UX |
| Marketplace / vendor split settlements | Supported via Linked Accounts | Supported via Vendors | Confirm onboarding friction & KYC requirements for individual peer owners |
| Category-based commission deduction | Supported (`transfer` amount calc) | Supported (`split` % or flat) | Verify commission can be locked per booking & excludes deposit |
| Delayed owner payout (until post-return inspection) | Supported via `on_hold` / `on_hold_until` | Supported via scheduled/hold settlement | Confirm maximum allowed hold duration & RBI PA/PG compliance |
| Full & partial refunds | Supported | Supported | Confirm proportional/independent refund rules after splits are created |
| Refundable security deposit handling | Needs explicit compliance approval | Needs explicit compliance approval | **Critical:** Never treat deposits as revenue or informal escrow. Verify whether deposits must be split/held in nodal/escrow account, pre-auth/mandate, or separate refund-tracked order |
| Dispute-related settlement holds | Supported via transfer hold | Supported via hold/adjustment APIs | Verify SLA when owner files an evidence-backed damage claim |
| Webhook signing & idempotency | HMAC-SHA256 (`X-Razorpay-Signature`) | HMAC-SHA256 (`x-webhook-signature`) | Verified in Phase 8 adapter skeleton via timing-safe compare |
| Sandbox environment | Available | Available | Use sandbox keys before staging QA |

---

## Current Phase 8 Implementation Status

- **Active provider:** `SandboxMockPaymentProvider` (`PAYMENT_PROVIDER=sandbox_mock`, `LIVE_PAYMENTS_ENABLED=false`)
- **Never stored/collected:** UPI PINs, bank passwords, raw card numbers
- **Live activation gate:** See [DEPLOYMENT.md](./DEPLOYMENT.md) §5

## Recommended Next Step Before Real-Money Launch

1. Submit written business-model note (P2P rentals, ₹15,000 cap, zero renter fee, mandatory refundable deposit, 12-hour post-return inspection) to both **Razorpay Route** and **Cashfree Easy Split** merchant compliance teams.
2. Confirm exact legal & GST/TCS treatment for refundable deposits and owner payouts with a CA/legal advisor in India.
3. Implement the selected provider adapter (`RazorpayProvider` or `CashfreeProvider`) behind `PaymentProvider` using sandbox credentials first.
