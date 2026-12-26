# TESTING.md

Testing strategy and critical end-to-end scenario matrix for **RentUp / Borrowly**.

---

## 1. Test Pyramid & Planned Tooling

| Layer | Tooling | Scope |
| --- | --- | --- |
| Unit Tests | Jest (API) / Vitest (Web & Shared) | Business rule validators (₹15k cap, deposit limits, cancellation tiers, commission calc, anti-bypass detection, booking state machine) |
| Integration / API Tests | Jest + Supertest + test PostgreSQL | Auth/RBAC guards, Prisma transactions, DB `CHECK` constraints, webhook idempotency, ledger reconciliation, signed URL access |
| Concurrency Tests | Parallel Supertest / Promise.allSettled | Two renters attempting overlapping bookings simultaneously — only one succeeds |
| E2E Tests | Playwright | Critical full-stack user journeys on desktop & mobile viewports |
| Static Checks | `tsc --noEmit`, ESLint, `next build`, `nest build` | Type safety, lint cleanliness, production buildability |

---

## 2. 17 Mandatory Critical Scenarios (Phase 13 Gate)

| # | Scenario | Target Phase | Verification |
| --- | --- | --- | --- |
| 1 | Owner registers and verifies account (OTP + KYC + payout account) | 3 | API + E2E |
| 2 | Owner creates and publishes a valid listing (after admin approval) | 4 | API + E2E |
| 3 | Owner attempts to list an item worth ₹20,000 and is rejected (UI, API, admin, DB) | 4 / 12 | Unit + API + DB |
| 4 | Renter searches and requests a listing | 5 / 6 | API + E2E |
| 5 | Owner accepts the booking | 6 | API + E2E |
| 6 | Renter pays through sandbox UPI-first payment | 8 | API + E2E |
| 7 | Booking becomes confirmed (webhook verified + commission locked) | 8 | API + Integration |
| 8 | Handover is recorded (timestamp, photos, accessories checklist) | 9 | API + E2E |
| 9 | Renter returns item (server UTC timestamp recorded) | 9 | API + E2E |
| 10 | Owner submits no damage claim within 12 hours | 9 | Integration (time-controlled) |
| 11 | Full deposit refund is initiated automatically | 9 | Integration + Ledger |
| 12 | Owner payout is initiated per configured policy (deposit excluded from commission) | 8 / 9 | Integration + Ledger |
| 13 | Damage dispute is raised with evidence and reviewed by support/admin | 9 / 12 | API + E2E |
| 14 | Renter cancels at `>72h` (0%), `24–72h` (5%), `<24h` (10%); owner cancels (0% renter fee); deposit always 100% refundable | 6 / 8 | Unit + API |
| 15 | User attempts to share phone/UPI/direct payment details in chat | 7 | Unit + API + WS |
| 16 | Owner purchases a listing boost for an approved listing (unapproved rejected) | 11 | API + E2E |
| 17 | Admin approves or rejects a listing (audited; cannot override ₹15,000 cap) | 12 | API + E2E |

---

## 3. Additional Required Negative & Security Tests

- Duplicate webhook delivery produces exactly one ledger entry group.
- Failed payment leaves booking unconfirmed and deposit unheld.
- Unapproved listings never appear in search or public detail endpoints.
- Unauthorized users cannot read other users' conversations, bookings, KYC refs, or private evidence URLs.
- Exact owner address is omitted from API responses prior to `CONFIRMED`.
- Zero-deposit listing/booking rejected at API and DB levels.
- Zero ads rendered on checkout, payment, chat, dispute, and booking confirmation pages.
- Responsive layout verified across mobile (`375px`), tablet (`768px`), and desktop (`1280px+`).

---

## 4. Test Status Log

### Phase 0
- Workspace inspection, documentation creation, and `.gitignore`/`.env.example` hygiene checks passed.

### Phase 1
- `npm run build:shared`: **PASSED**
- `npm run typecheck` (`@rentup/shared` & `@rentup/web`): **PASSED**
- `npm run lint` (`next lint`): **PASSED** (`No ESLint warnings or errors`)
- `npm run build:web` (`Next.js 15.5.31`): **PASSED** (all 10 static/dynamic routes compiled)
- HTTP smoke tests against `http://localhost:3000`: **PASSED** (8/8 routes + 6/6 image assets returned `200 OK`)
- Interactive browser visual & mobile viewport audit: **Blocked locally** (Chrome remote debugging `DevToolsActivePort` not enabled on host). Re-run once enabled or verify manually at `http://localhost:3000`.

### Phase 2
- `prisma validate` & `prisma generate` (40 models, Prisma `v5.22.0`): **PASSED**
- `0001_initial_schema/migration.sql` generated via `prisma migrate diff` + non-negotiable `CHECK`, `btree_gist` exclusion, and GIN FTS index (UTF-8 without BOM): **PASSED**
- `npm run build:api` (`nest build`): **PASSED**
- `npm run typecheck --workspace=apps/api` (`tsc --noEmit`): **PASSED**
- `npm run test:api` (`jest`): **PASSED** (2 suites, 11/11 tests)
- Live API HTTP smoke tests (`localhost:4000`): **PASSED** (`/health` degraded with clear DB status, `/config/public` cap=15000 sandbox mode, `/auth/me` → 401, `/auth/admin-check` → 401, `/categories` → 503 without DB)
- Live PostgreSQL `prisma migrate deploy` + `prisma db seed`: **Pending** local/hosted `DATABASE_URL`

### Phase 3
- `npm run typecheck` (shared, web, api): **PASSED**
- `npm run lint` (`next lint`): **PASSED** (`No ESLint warnings or errors`)
- `npm run test:api` (`jest`): **PASSED** (4 suites, 18/18 tests — config limits, RBAC guards, OTP hash/purpose binding/timing-safe compare, owner publish readiness, Indian phone normalization, ID/UPI masking)
- `npm run build` (`@rentup/shared`, `next build` 11 routes incl. `/account`, `nest build`): **PASSED**
- Live OTP → DB registration/KYC integration test: **Pending** PostgreSQL `DATABASE_URL`

### Phase 4
- `npm run build:api` (`nest build`): **PASSED**
- `npm run typecheck --workspace=apps/api` (`tsc --noEmit`): **PASSED**
- `npm run test:api` (`jest`): **PASSED** (6 suites, 31/31 tests — added ₹15,000 cap/₹20,000 reject, zero-deposit reject, deposit bounds, restricted electronics blocker, moderation state transitions, category BPS policy validation, media MIME/size allowlist)
- Live DB listing creation/moderation integration test: **Pending** PostgreSQL `DATABASE_URL`

### Phase 5
- `npm run typecheck` (shared, web, api): **PASSED**
- `npm run lint` (`next lint`): **PASSED** (`No ESLint warnings or errors`)
- `npm run test:api` (`jest`): **PASSED** (7 suites, 35/35 tests — added `APPROVED`-only enforcement, date overlap exclusion filter, price/verified/rating filters, sort mapping, exact address stripping & sponsored flag serialization)
- `npm run build` (shared + `next build` + `nest build`): **PASSED**

### Phase 6
- `npm run build:api` (`nest build`): **PASSED**
- `npm run typecheck --workspace=apps/api`: **PASSED**
- `npm run test:api` (`jest`): **PASSED** (8 suites, 40/40 tests — added inclusive rental days, zero renter fee & non-commissionable deposit check, zero-deposit reject, `>72h`/`24–72h`/`<24h`/owner cancellation tiers with 100% deposit refund, booking lifecycle transitions, and exact pickup address reveal gate)
- Live DB concurrency overlap test: **Pending** PostgreSQL `DATABASE_URL`

### Phase 7
- `npm run build:api` (`nest build`): **PASSED**
- `npm run typecheck --workspace=apps/api`: **PASSED**
- `npm run test:api` (`jest`): **PASSED** (9 suites, 46/46 tests — added anti-bypass tests: clean rental talk allowed with 0 false positives, plain/dashed/word-encoded phone numbers blocked, UPI handles & direct payment requests blocked, obfuscated emails & `wa.me` links blocked, ambiguous WhatsApp mentions flagged for review)
- Live WebSocket/DB messaging test: **Pending** PostgreSQL `DATABASE_URL`

### Phase 8
- `npm run build:api` (`nest build`): **PASSED**
- `npm run typecheck --workspace=apps/api`: **PASSED**
- `npm run test:api` (`jest`): **PASSED** (10 suites, 50/50 tests — added HMAC-SHA256 webhook signature valid/tampered checks, ledger bucket separation excluding security deposit from commission, owner earnings reconciliation, and sandbox live-payment kill-switch)
- Live webhook idempotency & DB ledger integration test: **Pending** PostgreSQL `DATABASE_URL`

### Phase 9
- `npm run build:api` (`nest build`): **PASSED**
- `npm run typecheck --workspace=apps/api`: **PASSED**
- `npm run test:api` (`jest`): **PASSED** (11 suites, 54/54 tests — added exact +12h UTC inspection deadline, auto-refund only when elapsed with no open claim, evidence-required & post-12h claim rejection, dispute partial deduction cap)
- Live DB auto-refund timer & dispute integration test: **Pending** PostgreSQL `DATABASE_URL`

### Phase 10
- `npm run typecheck --workspace=apps/web`: **PASSED**
- `npm run lint` (`next lint`): **PASSED** (`No ESLint warnings or errors`)
- `npm run build:web` (`Next.js 15.5.31`): **PASSED** (13 routes incl. `/dashboard/owner` & `/dashboard/renter`)
- Authenticated live dashboard QA: **Pending** PostgreSQL `DATABASE_URL` & running API

### Phase 11
- `npm run build:api` (`nest build`): **PASSED**
- `npm run typecheck --workspace=apps/api`: **PASSED**
- `npm run test:api` (`jest`): **PASSED** (12 suites, 57/57 tests — added `APPROVED`-only boost enforcement, exact 3/7/15-day window math, and sensitive-page ad guard blocking checkout/payment/chat/messages/disputes/booking-confirm)

### Phase 12
- `npm run typecheck` (shared, web, api): **PASSED**
- `npm run lint` (`next lint`): **PASSED** (`No ESLint warnings or errors`)
- `npm run test:api` (`jest`): **PASSED** (13 suites, 59/59 tests — added immutable `policy.hard_limits` admin override blocker & editable setting allowlist)
- `npm run build` (`shared` + `next build` 14 routes incl. `/admin` + `nest build`): **PASSED**

### Phase 13 (QA Consolidation & Live HTTP Security Smoke Test)
- `npm run typecheck` (all 3 workspaces): **PASSED**
- `npm run lint` (`next lint`): **PASSED** (`No ESLint warnings or errors`)
- `npm run test:api` (`jest`): **PASSED** (**14 suites, 65/65 tests** — including `src/qa/critical-scenarios.spec.ts` covering domain/logic assertions for all 17 mandatory scenarios)
- `npm run build` (`@rentup/shared`, `next build` 14 routes, `nest build`): **PASSED**
- Live HTTP NestJS DI & Security Smoke Test (`http://localhost:4000/api/v1`): **PASSED**
  - `/health` → `degraded`, `livePayments=False`
  - `/config/public` → `brand=Borrowly`, `cap=15000`, `mode=sandbox`
  - `/ads/slot/web_home_banner?page=checkout` → `ADS_PROHIBITED_ON_SENSITIVE_PAGE`
  - `/ads/slot/web_home_banner?page=chat` → `ADS_PROHIBITED_ON_SENSITIVE_PAGE`
  - `/ads/slot/web_home_banner?page=home` → `ADS_DISABLED`
  - 12/12 protected endpoints (`/auth/me`, `/admin/analytics/overview`, `/admin/audit-logs`, `/listings/mine`, `/bookings/mine`, `/chat/conversations`, `/moderation/messages`, `/finance/owner/summary`, `/finance/renter/summary`, `/disputes/mine`, `/promotions/mine/analytics`, `/notifications`) → HTTP `401`
- **Not yet marked production-ready — pending external infrastructure:**
  - Live PostgreSQL E2E tests (migrations, seed, booking concurrency race condition, webhook DB deduplication, 12h auto-refund job against real DB)
  - Chrome visual/mobile-viewport Playwright audit (`DevToolsActivePort` not enabled on host)

### Post-Phase 14 Web Flow Expansion (2026-12-26)
- Added `/messages` (Socket.IO + REST chat UI), `/bookings/[id]` (checkout/lifecycle/12h timer/claims/reviews), interactive `ListingActions` on `/listings/[id]`, and full API-backed listing creation form on `/list-item`.
- `npm run typecheck` (all 3 workspaces): **PASSED**
- `npm run lint` (`next lint`): **PASSED** (`No ESLint warnings or errors`)
- `npm run test:api` (`jest`): **PASSED** (14 suites, 65/65 tests)
- `npm run build` (shared + `next build` 15 routes + `nest build`): **PASSED**

### Live PostgreSQL 16.16 Verification (2026-12-26)
- Installed real PostgreSQL `16.16` in user space (`%LOCALAPPDATA%\borrowly-pg16`, zero repo pollution) and configured gitignored `.env`.
- Created UTF-8 `borrowly_dev` database (caught & fixed Windows `WIN1252` default encoding incompatibility with `₹` in `migration.sql`!).
- `prisma migrate deploy` (`0001_initial_schema` — 40 tables, `CHECK` constraints, `btree_gist` exclusion, GIN FTS index): **PASSED**
- `prisma db seed`: **PASSED**
- `GET /api/v1/health`: **`status: "ok"`, `database.connected: true`, `livePaymentsEnabled: false`**
- Live DB Constraint & E2E Suite (**22/22 assertions PASSED**):
  - `GET /categories` (8 categories) & `GET /search/listings?city=Mumbai` (address stripped)
  - Direct SQL `₹20,000` listing rejected by `chk_listings_replacement_value_cap` (`23514`)
  - Direct SQL `₹0` deposit rejected by `chk_listings_security_deposit_valid` (`23514`)
  - Direct SQL overlapping `BOOKING_CONFIRMED` rejected by `btree_gist` exclusion (`23P01`)
  - Invalid phone rejected (`400`) → Mock dev OTP → Register (no mandatory ID) → JWT → `GET /users/me`
  - `POST /bookings` (`₹0` renter fee, address hidden) → Sandbox UPI order → Tampered HMAC rejected (`401`) → Valid HMAC confirms → Duplicate webhook ignored → Exact 3 `financial_ledger` rows → Exact address unlocked → Live chat blocks phone/UPI bypass & logs audit record
- **Live E2E Suite 2 (6 rich seeded listings + loginable dev phones `+919000000001..4`):**
  - All 6 seeded approved listings across Mumbai, Pune & Bengaluru returned by `/search/listings`
  - Renter blocked from `/admin/analytics/overview` (`403`); Admin KPIs live; Admin `policy.hard_limits` override blocked (`400 HARD_LIMIT_IMMUTABLE`)
  - `POST /listings` `₹20,000` rejected (`400`); Boost rejected on `DRAFT` (`BOOST_REQUIRES_APPROVED_LISTING`); Sandbox boost activated on `APPROVED`
  - Full live booking → accept → sandbox UPI order → HMAC confirm → dual handover (`ACTIVE`) → owner return confirm (`INSPECTION_PENDING` + UTC 12h timer) → simulated 12h+1m elapsed → auto-refund sweep → `COMPLETED` + `REFUND_INITIATED` (full deposit) + `owner_payouts.status = ELIGIBLE` + mutual 5★ review submitted!
