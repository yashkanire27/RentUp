# TECHNICAL_DECISIONS.md

Architecture Decision Records (ADRs) for RentUp / Borrowly.

---

## ADR-001: Monorepo Structure with npm Workspaces

- **Status:** Accepted
- **Context:** Only `npm 11.21.3` and Node `v26.14.0` are installed on the development machine (`pnpm` and `docker` are not installed). We need clean separation between frontend, backend, and shared contracts without extra global tooling.
- **Decision:** Use **npm workspaces** with:
  - `apps/web` — Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide icons
  - `apps/api` — NestJS modular monolith, TypeScript, Prisma ORM, Socket.IO
  - `packages/shared` — Shared types, enums, constants, brand config helpers, Zod/validation contracts
- **Consequences:** Single lockfile, zero extra package manager installation, easy API type sharing across web and future React Native / Flutter / native mobile clients.

---

## ADR-002: Modular Monolith Backend (NestJS)

- **Status:** Accepted
- **Context:** The prompt explicitly cautions against unnecessary microservices while requiring strong domain separation, scalability, and mobile readiness.
- **Decision:** Build `apps/api` as a **NestJS modular monolith** with clean domain modules (`auth`, `users`, `verification`, `categories`, `listings`, `search`, `bookings`, `chat`, `moderation`, `payments`, `ledger`, `deposits`, `payouts`, `handover`, `disputes`, `reviews`, `promotions`, `ads`, `notifications`, `admin`, `settings`, `audit`).
- **Consequences:** Transactional consistency across bookings, deposits, commissions, and ledger writes in a single PostgreSQL database; simple local development and deployment; modules can be extracted later if scale demands.

---

## ADR-003: PostgreSQL + Prisma ORM with Integer Paise Monetary Storage

- **Status:** Accepted
- **Context:** Marketplace financial data (rentals, deposits, commissions, cancellation fees, refunds, payouts, boosts, ads) must never suffer floating-point rounding errors.
- **Decision:** Use **PostgreSQL** with **Prisma ORM**. Store all monetary values as **integer paise** (`BigInt` or `Int` with `currency = 'INR'`, e.g., ₹15,000 = `1500000` paise). Format to `₹` only at the presentation layer. Use raw SQL migrations where Prisma cannot express PostgreSQL `CHECK` constraints, partial unique indexes, or exclusion constraints.
- **Consequences:** Exact arithmetic, auditable double-entry-style `financial_ledger`, and database-enforced invariants.

---

## ADR-004: Configurable Brand Identity

- **Status:** Accepted
- **Context:** Repository is named `RentUp`, working brand name is `Borrowly` (temporary).
- **Decision:** Centralize all brand strings (name, tagline, support email, domain, currency, default cities) in environment variables (`NEXT_PUBLIC_BRAND_NAME`, `APP_BRAND_NAME`, etc.) and `packages/shared` defaults. No hardcoded brand strings scattered in components or email templates.
- **Consequences:** Rebranding requires changing config/env values and brand assets only.

---

## ADR-005: Hard ₹15,000 Replacement-Value Ceiling (No Admin Override)

- **Status:** Accepted
- **Context:** Non-negotiable business rule prohibiting items with replacement value above ₹15,000 across all categories and workflows, with zero administrator override.
- **Decision:** Enforce `MAX_REPLACEMENT_VALUE_PAISE = 1500000` (₹15,000) in **four layers**:
  1. Frontend form validation (immediate UX feedback)
  2. Shared validation constants (`packages/shared`)
  3. Backend service & DTO validation on create, edit, bulk import, and admin update
  4. PostgreSQL `CHECK (replacement_value_paise > 0 AND replacement_value_paise <= 1500000)` constraint on `listings`
- **Consequences:** Impossible to bypass via API tampering, import scripts, or admin tools.

---

## ADR-006: Payment Provider Abstraction & Live-Payment Gate (India)

- **Status:** Accepted
- **Context:** Indian P2P rentals require UPI-first payments, marketplace/vendor splits, refund handling, dispute settlement holds, and strict regulatory compliance (no informal escrow/wallet without licensed provider backing).
- **Decision:** Design a `PaymentProvider` adapter interface supporting:
  - `createOrder`, `verifyPayment`, `parseWebhook`, `createRefund`, `createTransfer`/`holdSettlement`/`releaseSettlement`, `getSettlementStatus`.
  - Evaluate **Razorpay (Route)** vs **Cashfree (Easy Split / PG)** prior to Phase 8 live activation (documenting findings on UPI intent/collect, split settlements, delayed payouts, deposit custody legality, partial refunds, and dispute holds).
  - Implement a **SandboxMockProvider** + provider SDK adapter skeleton in Phase 8.
  - Enforce `LIVE_PAYMENTS_ENABLED=false` kill-switch until legal/provider approval and credentials are explicitly configured.
- **Consequences:** Safe end-to-end development and testing without risking compliance violations or real funds.

---

## ADR-007: Verification & KYC Abstraction (Non-Aadhaar-Only)

- **Status:** Accepted
- **Context:** Renters should not face mandatory government ID verification at signup; owners must complete identity, address/location, profile photo, and payout verification before publishing their first listing. Aadhaar cannot be the sole verification option.
- **Decision:** Support multiple ID document types (`PAN`, `PASSPORT`, `DRIVING_LICENCE`, `VOTER_ID`, `AADHAAR_MASKED_OR_DIGILOCKER`) behind a `VerificationProvider` interface. Store only provider references, masked identifiers, status, and encrypted/private object keys — never expose ID docs publicly or to other users.
- **Consequences:** Flexible compliance, minimal friction for renters, strong trust baseline for owners.

---

## ADR-008: S3-Compatible Storage Abstraction

- **Status:** Accepted
- **Context:** Listing photos, handover/return condition photos, damage-claim evidence, profile avatars, and private KYC files require distinct public vs private access levels.
- **Decision:** Use a `StorageProvider` interface targeting S3-compatible buckets (AWS S3 / Cloudflare R2 / MinIO), separating **public media** (listing photos, avatars) from **private media** (KYC docs, handover/return evidence, dispute evidence served via short-lived signed URLs after RBAC checks). Provide a guarded local-filesystem adapter strictly for local dev when S3 env vars are absent.
- **Consequences:** Portable across cloud providers; zero leaking of private evidence or KYC files.

---

## ADR-009: Mobile-Ready API Contract

- **Status:** Accepted
- **Context:** Responsive web ships first; Android and iOS apps follow.
- **Decision:** Expose versioned REST endpoints under `/api/v1`, stateless JWT access tokens + rotating refresh tokens (supporting both `HttpOnly` cookies for web and `Authorization: Bearer` header for mobile), standardized JSON envelopes, cursor/page pagination, and a `NotificationProvider` interface prepared for Firebase Cloud Messaging (FCM).
- **Consequences:** Future mobile apps reuse the exact same backend without refactoring auth or business logic.

---

## ADR-010: Anti-Circumvention Chat Moderation Pipeline

- **Status:** Accepted
- **Context:** Direct off-platform deals bypass fees, deposits, and dispute protection. Excessive false positives hurt legitimate size/availability conversations.
- **Decision:** Run incoming chat messages through a multi-stage server-side analyzer before broadcast/persistence:
  1. Normalization (lowercase, strip spaces/zero-width chars, leet/word-number conversion e.g. "nine eight seven...")
  2. Pattern detectors (Indian mobile numbers, email addresses, UPI handles `@ybl`/`@okaxis`/`@paytm`, WhatsApp/Telegram handles, payment URLs)
  3. Risk-scoring rules (contextual keywords like "pay direct", "gpay me", "call me on", combined with obfuscated patterns)
  4. Action tiers: `ALLOW` (low risk), `FLAG_FOR_REVIEW` (medium risk — allow with warning banner + moderation queue), `BLOCK_AND_LOG` (high risk — reject or redact + create moderation audit record)
- **Consequences:** Strong bypass deterrence with human review path for false positives.

---

## ADR-011: Server-Authoritative 12-Hour Inspection Countdown

- **Status:** Accepted
- **Context:** Deposit refund fairness requires an unambiguous clock independent of user device time.
- **Decision:** Store `returned_at` (UTC, server clock) and `inspection_deadline_at = returned_at + 12 hours` in PostgreSQL upon return confirmation. Run a periodic scheduled worker (`@nestjs/schedule`) that scans `INSPECTION_PENDING` bookings where `inspection_deadline_at <= NOW()` and no open `damage_claim` / `dispute` exists, then atomically transitions status and initiates the full deposit refund via idempotent payment/ledger operations.
- **Consequences:** Auditable, tamper-proof, restart-safe timer behavior.

---

## ADR-012: Node.js v26 Compatibility Verification

- **Status:** Verified (Next.js 15.5.31, NestJS 10.4.x, Prisma 5.22.0 & Jest all compile and pass tests on Node v26.14.0)
- **Context:** Host machine runs Node.js `v26.14.0`, which is newer than typical LTS releases (Node 20/22).
- **Decision:** Verify compatibility of Next.js, NestJS, Prisma, and Jest during Phase 1/2 installation. Document any required engine flags or LTS pinning in `DEPLOYMENT.md` (Docker/hosting will pin a supported Node LTS image such as Node 22 LTS).
- **Consequences:** Avoids surprises between local dev and production runtimes.
