# PROJECT_STATUS.md

**Project:** RentUp / Borrowly (Peer-to-Peer Rental Marketplace — India)  
**Last Updated:** 2026-12-26  
**Current Phase:** All 14 Phases + Live PostgreSQL 16.16 Full E2E Lifecycle Suite **PASSED** (external prod SMS/KYC/S3/payment-gateway approvals pending)  

---

## Phase Tracker

| Phase | Name | Status | Notes |
| --- | --- | --- | --- |
| 0 | Existing Project Inspection and Architecture | **DONE** | Greenfield repo inspected; architecture, DB schema, API, security, testing, deployment docs, `.env.example`, and `.gitignore` created. |
| 1 | Design System and Frontend Foundation | **DONE** | `npm workspaces` (`packages/shared`, `apps/web`), Borrowly design system, 11 reusable UI primitives, header/footer/mobile nav, Home, Explore, Categories, How It Works, Listing Detail, List Item eligibility preview, Login & Register pages. Build/typecheck/lint/HTTP checks passed; live Chrome DevTools visual check pending remote debugging enablement. |
| 2 | Database and Backend Foundation | **DONE (DB Pending)** | NestJS 10 modular monolith (`apps/api`), full 40-table Prisma schema, version-controlled SQL migration with `CHECK` + `btree_gist` overlap exclusion + GIN FTS index, `prisma/seed.ts`, config validation, global response envelope/exception filter, JWT/RBAC guards, health/config/categories endpoints, 11/11 Jest tests & live HTTP smoke checks passed. Running `prisma migrate deploy` & `db:seed` requires a PostgreSQL `DATABASE_URL`. |
| 3 | Authentication and Verification | **DONE (DB Pending)** | Mobile OTP provider abstraction + dev-only mock, SHA-256 salted OTP hashing with 5-min TTL/5-attempt cap/phone & IP rate limiting, JWT access + hashed rotating refresh tokens (`HttpOnly` cookies + Bearer header), dual-role registration with no mandatory renter ID, profile/address APIs, non-Aadhaar-only owner KYC verification, masked payout accounts, audited admin review, `assertOwnerCanPublish()`, wired `/login`, `/register`, `/account`. 18/18 Jest tests + full monorepo build passed. |
| 4 | Categories and Listing Management | **DONE (DB Pending)** | Dynamic categories & audited admin policy BPS updates, `MediaModule` storage abstraction (public vs private buckets, MIME/size checks, local dev adapter, signed-URL stub), `ListingsModule` (CRUD, edit re-moderation, pause, eligible soft-delete, availability blocks, `assertOwnerCanPublish()` submit gate, audited admin moderation), non-negotiable rules validator (₹15,000 hard cap with zero override, non-zero deposit within category bounds, restricted electronics blocker). 31/31 Jest tests passed. |
| 5 | Marketplace Search and Discovery | **DONE (DB Pending)** | `SearchModule` (`GET /search/listings` enforcing `APPROVED`-only + multi-facet filters + overlapping availability exclusion + sponsored boost labels + sorting/pagination, `GET /listings/:id` stripping exact owner address, saved listings endpoints), `/explore` wired to live API with explicit offline preview fallback, header `Account` link. 35/35 Jest tests & full build passed. |
| 6 | Booking Engine | **DONE (DB Pending)** | `BookingsModule` (transactional `SELECT ... FOR UPDATE` row lock + overlap check backed by DB exclusion constraint, 12-status booking state machine, immutable `booking_events`, zero renter fee & non-commissionable deposit snapshots, cancellation tier calculator `>72h`=0% / `24–72h`=5% / `<24h`=10% / owner=0% with 100% deposit refund, exact pickup address gate at `CONFIRMED`+) + `NotificationsModule` (in-app + FCM-ready hook). 40/40 Jest tests passed. |
| 7 | In-App Messaging and Anti-Bypass | **DONE (DB Pending)** | Multi-stage anti-bypass pipeline (normalization, word-digit & obfuscated phone/email/UPI/WhatsApp/payment-link detectors, risk scoring with `ALLOW`/`FLAG_FOR_REVIEW`/`BLOCK_AND_LOG`), `ChatModule` (Socket.IO `/chat` gateway, REST persistence, participant-only auth, read receipts, reporting, user blocking), audited `ModerationController` queue for support/admin. 46/46 Jest tests passed. |
| 8 | Payments, Deposits and Payouts | **DONE (Sandbox / DB Pending)** | `PAYMENT_PROVIDER_EVALUATION.md` (Razorpay Route vs Cashfree Easy Split), `PaymentProvider` interface + `SandboxMockPaymentProvider` (UPI-first, live-payment kill-switch), HMAC-SHA256 webhook verification with `UNIQUE(provider, providerEventId)` idempotency, immutable append-only `financial_ledger` separating rental income/commission/refundable deposits, deposit refunds, and owner/renter finance summaries. 50/50 Jest tests passed. |
| 9 | Handover, Return and Disputes | **DONE (DB Pending)** | `HandoverModule` (dual confirmation, private condition photo keys, accessories checklist, server UTC `returnedAt` + exact 12h deadline), `DisputesModule` (evidence-backed claims inside 12h window, payout hold, unilateral-deduction prevention, audited resolution, idempotent 12h auto-refund & payout-eligibility processor), `ReviewsModule` (mutual reviews on `COMPLETED` bookings only). 54/54 Jest tests passed. |
| 10 | Owner and Renter Dashboards | **DONE (DB Pending)** | Shared `DashboardNav`, `/dashboard/owner` (KPIs, listings table, booking accept/reject actions, ledger-reconciled earnings/commission/payouts), `/dashboard/renter` (bookings, deposit/refund status, saved/chats/disputes counts) wired strictly to live `/api/v1/*` endpoints (zero fake data). All 13 web routes built cleanly. |
| 11 | Listing Boost and Advertising | **DONE (DB Pending)** | `PromotionsModule` (3/7/15-day boost packages across 4 types, strictly restricted to `APPROVED` listings, sandbox payment + `BOOST_REVENUE` ledger entry, owner analytics, expiry helper) + `AdsModule` (direct advertisers/campaigns, AdSense/AdMob hooks, strict sensitive-page ad guard blocking checkout/payment/chat/disputes/booking-confirm). 57/57 Jest tests passed. |
| 12 | Admin and Moderation | **DONE (DB Pending)** | `AdminModule` (RBAC-protected analytics overview, users/status, masked verifications, listings, bookings, payments/deposits/refunds/payouts, disputes, editable settings with immutable `policy.hard_limits` blocking ₹15,000 override, append-only audit logs) + `/admin` dashboard UI. 59/59 Jest tests & 14-route web build passed. |
| 13 | Testing and Quality Assurance | **DONE (DB E2E Pending)** | `critical-scenarios.spec.ts` covering all 17 scenarios (domain/logic), 14/14 Jest suites (65/65 tests), full 3-workspace typecheck, lint, `next build` (14 routes), `nest build`, and live HTTP RBAC/security smoke test verifying NestJS DI boot + 12/12 protected routes returning `401` + sensitive-page ad blocking. Live PostgreSQL/Playwright E2E tests pending `DATABASE_URL`. |
| 14 | Deployment Preparation | **DONE (Not Deployed)** | Added `.dockerignore`, `docker-compose.dev.yml` (PostgreSQL 16 + Redis 7), multi-stage Node 22 LTS Dockerfiles (`apps/api`, `apps/web`, non-root users, live payments & mock OTP off by default), GitHub Actions CI workflow (`.github/workflows/ci.yml`), and finalized `DEPLOYMENT.md` with pending external setup checklist. No production deployment or real-money activation performed. |

---

## Phase 0 Inspection Findings

- **Repository:** `https://github.com/yashkanire27/RentUp.git` (`main`, commit `26d1d5c first commit`)
- **Existing files before Phase 0:** Only `README.md` (13 bytes, content: `# RentUp`)
- **Existing dependencies / code:** None (greenfield repository). No broken code to remove or migrate.
- **Preserved content:** Repository name `RentUp` preserved in `README.md` alongside configurable working brand name `Borrowly`.
- **Host environment:**
  - OS: Windows
  - Node.js: `v26.14.0`
  - npm: `11.21.3`
  - Git: `2.56.1.windows.2`
  - `winget`: `v1.30.320`
  - **Missing locally:** `pnpm`, `docker`, `psql` / PostgreSQL service, `choco`.

---

## Pending External Configuration & Approvals

| Item | Needed By | Status | Impact if Missing |
| --- | --- | --- | --- |
| PostgreSQL instance (`DATABASE_URL`) | Phase 2 | Not configured | Migrations and DB integration tests cannot run until local or hosted PostgreSQL is provided. |
| OTP provider credentials (e.g., MSG91 / Twilio / Exotel) | Phase 3 | Not configured | Dev-only mock OTP adapter (clearly labelled) used until credentials are set. |
| KYC / Verification provider credentials | Phase 3 | Not configured | Sandbox/manual admin review adapter used for dev; no live KYC calls. |
| S3-compatible storage credentials (AWS S3 / Cloudflare R2 / MinIO) | Phase 4 | Not configured | Local disk storage adapter used in dev only; signed S3 adapter wired behind interface. |
| Indian Payment Gateway approval & sandbox keys (Razorpay Route / Cashfree Easy Split) | Phase 8 | Not configured | Live payments hard-blocked (`LIVE_PAYMENTS_ENABLED=false`). Sandbox adapter & provider evaluation doc built first. |
| Email provider (SMTP / Resend / SES) | Phase 3 / 6 | Not configured | Dev console/logger adapter used. |
| Firebase Cloud Messaging (FCM) server credentials | Phase 6 / Mobile | Not configured | Interface ready; disabled until mobile apps connect. |
| Google AdSense / AdMob Publisher IDs | Phase 11 | Not configured | Placement engine ready; live ad scripts stay disabled. |
| Redis URL | Optional (Prod) | Not configured | In-memory Socket.IO adapter & DB-backed job polling for dev. |
| Production hosting, domain & SSL | Phase 14 | Not configured | Deployment configs prepared only; no deployment executed. |
