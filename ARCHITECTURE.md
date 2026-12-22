# ARCHITECTURE.md

System architecture, module boundaries, business-rule enforcement, and phased roadmap for **RentUp / Borrowly**.

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Clients"]
        Web["Next.js Web App (Responsive)\napps/web"]
        Mobile["Future Android / iOS Apps\n(REST + Socket.IO + FCM)"]
    end

    subgraph Shared["Shared Contracts"]
        Pkg["packages/shared\n(types, enums, constants, rules)"]
    end

    subgraph API["NestJS Modular Monolith (apps/api)"]
        REST["REST Controllers (/api/v1)"]
        WS["Socket.IO Gateway (/chat, /notifications)"]
        Jobs["Scheduled Jobs (@nestjs/schedule)\n12h Inspection Timer, Boost Expiry"]
        Domain["Domain Modules & Services\n(Auth, Listings, Bookings, Ledger, etc.)"]
        Adapters["External Service Adapters\n(Payment, OTP, KYC, Storage, Email, FCM)"]
    end

    subgraph Data["Data & Infrastructure"]
        PG["PostgreSQL (Prisma ORM)\nPrimary Store + Immutable Ledger"]
        S3["S3-Compatible Storage\n(Public Media + Private KYC/Evidence)"]
        Redis["Redis (Optional Dev / Prod)\nSocket.IO Adapter + Rate Limits"]
    end

    subgraph External["External Providers (India)"]
        PGW["Payment Gateway\n(Razorpay / Cashfree — Sandbox First)"]
        OTP["Indian OTP Provider"]
        KYC["KYC / Verification Provider"]
        Ads["Google AdSense / AdMob"]
        FCM["Firebase Cloud Messaging"]
    end

    Web --> REST
    Web --> WS
    Mobile --> REST
    Mobile --> WS
    Web -.-> Pkg
    API -.-> Pkg
    REST --> Domain
    WS --> Domain
    Jobs --> Domain
    Domain --> PG
    Domain --> Adapters
    Adapters --> S3
    Adapters --> PGW
    Adapters --> OTP
    Adapters --> KYC
    Adapters --> FCM
    WS -.-> Redis
    Web -.-> Ads
```

---

## 2. Frontend / Backend Boundaries

### `apps/web` (Next.js App Router, React, TypeScript, Tailwind CSS, Lucide)
- **Responsibilities:**
  - Marketing & discovery UI (Home, Explore, Categories, How It Works, Listing Detail)
  - Auth UI (OTP sign-in/up, profile onboarding)
  - Renter Dashboard (`/dashboard/renter/*`)
  - Owner Dashboard (`/dashboard/owner/*`)
  - Admin & Support/Moderation Dashboard (`/admin/*`)
  - Real-time chat client (Socket.IO)
  - Client-side form validation (UX only — never authoritative)
  - Responsive mobile-first layout + accessible design system (`src/components/ui/*`)
- **Must NOT do:**
  - Calculate authoritative fees, commissions, deposits, cancellation charges, or payouts
  - Directly access PostgreSQL or hold provider secret keys
  - Render exact owner pickup addresses before booking status is `CONFIRMED`+
  - Render ads inside checkout, payment, chat, dispute, or booking confirmation screens

### `apps/api` (NestJS Modular Monolith)
- **Responsibilities:**
  - All authentication, OTP verification, session/JWT handling, and RBAC guards
  - Authoritative business rule enforcement (₹15,000 ceiling, non-zero deposit, commission lock, booking state transitions, 12-hour timer)
  - Transactional PostgreSQL writes & concurrency-safe booking availability locks
  - Immutable `financial_ledger` entries & idempotent payment webhook processing
  - Anti-bypass chat moderation pipeline
  - Signed URL generation for private media (KYC, handover/return evidence, disputes)
  - Admin audit logging for every sensitive action
  - Scheduled jobs (12-hour inspection auto-refund, expired payment cleanup, expired listing boost deactivation)

### `packages/shared`
- **Responsibilities:**
  - Brand configuration defaults
  - Domain enums (roles, listing statuses, booking statuses, verification statuses, payment/ledger types, cities)
  - Non-negotiable constants (`MAX_REPLACEMENT_VALUE_PAISE = 1500000`, default cancellation tiers, initial 8 categories, prohibited electronics list)
  - Shared DTO / API response TypeScript interfaces

---

## 3. NestJS Backend Module Map

| Module | Purpose |
| --- | --- |
| `config` | Typed environment validation & feature flags (`LIVE_PAYMENTS_ENABLED`, brand config) |
| `prisma` | PrismaService, transaction helpers, graceful shutdown |
| `health` | `/api/v1/health` readiness & liveness endpoints |
| `auth` | Mobile OTP send/verify, JWT access + refresh rotation, logout, RBAC guards/decorators |
| `users` | Profiles, saved listings, user blocks, account status |
| `verification` | Owner KYC submission, provider adapter, payout account verification, admin review |
| `categories` | Dynamic categories, subcategories, category-specific attribute schemas, commission & deposit policies |
| `listings` | CRUD, ₹15,000 rule enforcement, non-zero deposit rule, availability rules, moderation state machine |
| `media` | Upload validation, S3/local adapter, public vs private signed URLs |
| `search` | DB-backed faceted search, sorting, sponsored/featured placement injection, public masking |
| `bookings` | Concurrency-safe availability check, request/accept/reject, state machine, booking events, cancellation calc |
| `chat` | Conversations, messages, Socket.IO gateway, read receipts, reporting, blocking |
| `moderation` | Anti-bypass detection pipeline (normalize + regex + risk score), message report queue, user reports |
| `payments` | PaymentProvider adapter, UPI-first order creation, webhook verification, idempotency, failure handling |
| `ledger` | Immutable financial ledger (`CREDIT`/`DEBIT` entries separated by bucket) & reconciliation |
| `deposits` | Security deposit lifecycle (held, inspection, partial/full refund initiation) |
| `payouts` | Owner payout calculation, commission lock, 1-business-day target initiation, settlement tracking |
| `handover` | Pickup & return confirmations, timestamps, condition photos, accessories checklist |
| `disputes` | Evidence-backed damage claims, 12-hour timer enforcement, support/admin resolution |
| `reviews` | Mutual renter/owner reviews tied to `COMPLETED` bookings, rating aggregation |
| `promotions` | Listing boost packages (3/7/15 days), eligibility checks, payment, impression/click tracking |
| `ads` | Advertisers, campaigns, eligible placements, event tracking, AdSense/AdMob config |
| `notifications` | In-app notifications, email adapter, FCM push adapter (mobile-ready) |
| `settings` | Admin-editable `platform_settings` (cancellation defaults, inspection hours, boost pricing) |
| `audit` | Append-only `admin_audit_logs` interceptor/service |
| `admin` | Aggregated analytics, management endpoints, RBAC-scoped moderation tools |

---

## 4. Non-Negotiable Business Rules Enforcement Matrix

| Rule | Frontend | Backend Service | Database Constraint |
| --- | --- | --- | --- |
| Replacement value `<= ₹15,000` (no admin override) | Form max + error | Checked in create, edit, import, admin update | `CHECK (replacement_value_paise > 0 AND replacement_value_paise <= 1500000)` |
| Restricted electronics blocked (phones, laptops, tablets, consoles, drones, expensive cameras/lenses, high-value audio) | Category helper notice | Subcategory/keyword policy validator + moderation | `categories` / `subcategories` active flags + policy metadata |
| Non-zero refundable security deposit (`0 < deposit <= replacement_value`) | Required input + recommended range | Verified against category deposit policy & value | `CHECK (security_deposit_paise > 0 AND security_deposit_paise <= replacement_value_paise)` |
| No renter platform fee; commission only from owner rental fee | Price breakdown UI | Locked on `bookings` at confirmation; excludes deposit | Separate columns & ledger accounts |
| Overlapping confirmed bookings prohibited | Calendar disables booked dates | Transaction with row-level lock (`SELECT ... FOR UPDATE`) | `listing_availability` + PostgreSQL exclusion constraint (raw SQL migration) |
| Exact owner address hidden before confirmed payment | Public card/detail omits exact address | API serializer strips street/house/pincode details unless booking `CONFIRMED`+ | Stored in separate `addresses` table |
| Unapproved listings hidden from public | N/A | Public queries strictly filter `status = 'APPROVED'` | Indexed `listings.status` |
| 12-hour inspection timer from server return timestamp | Countdown display | Server sets `returned_at` & `inspection_deadline_at`; scheduled job auto-refunds | Non-null UTC timestamps on `bookings` / `handover_return_records` |
| Owners cannot unilaterally deduct deposits | No deduct action exposed | Claim requires evidence + support/admin resolution | `damage_claims` + `disputes` workflow |
| Duplicate webhooks cannot double-post money | N/A | `idempotency_key` + unique provider event ID in DB tx | `UNIQUE(provider, provider_event_id)` |
| Live payments disabled until provider approval | Sandbox badge shown | `LIVE_PAYMENTS_ENABLED` flag hard-checked at startup/init | Env-gated |

---

## 5. Planned Next.js App Router Structure (`apps/web`)

```text
apps/web/src/
├── app/
│   ├── (public)/
│   │   ├── page.tsx                  # Homepage
│   │   ├── explore/page.tsx          # Search & filters
│   │   ├── categories/page.tsx       # Category directory
│   │   ├── how-it-works/page.tsx     # Trust, deposits & process
│   │   └── listings/[id]/page.tsx    # Listing detail page
│   ├── (auth)/
│   │   ├── login/page.tsx            # Mobile OTP sign-in
│   │   └── register/page.tsx         # Renter/Owner onboarding
│   ├── dashboard/
│   │   ├── renter/                   # Bookings, payments, deposits, saved, reviews, messages
│   │   └── owner/                    # Overview, listings, bookings, finance, boosts, verification
│   ├── messages/                     # Real-time in-app chat (no ads)
│   ├── bookings/[id]/                # Booking lifecycle, payment (no ads), handover, return, dispute
│   └── admin/                        # Admin & support/moderation dashboard
├── components/
│   ├── ui/                           # Reusable Button, Input, Card, Modal, Badge, Table, Alert, etc.
│   ├── layout/                       # Header, Footer, MobileNav, DashboardShell
│   ├── marketplace/                  # ListingCard, CategoryGrid, SearchBar, FilterDrawer
│   └── brand/                        # Configurable brand logo & text helper
└── lib/                              # API client, auth context, formatters (paise -> ₹), env config
```

---

## 6. City & Category Initial Scope

- **Initial Cities:** Mumbai, Pune, Bengaluru (stored in DB/config so new cities can be added without code changes).
- **Initial Categories (dynamic DB-managed):**
  1. Clothing and Fashion (Sherwanis, Lehengas, Dresses, Suits, Jackets, Traditional outfits)
  2. Accessories (Handbags, Watches, Jewellery, Sunglasses)
  3. Electronics and Gadgets (Bluetooth speakers, Mini projectors, Tripods, Ring lights, Microphones, LED lighting — **no** smartphones, laptops, tablets, consoles, drones, expensive cameras/lenses, high-value audio)
  4. Travel and Outdoor (Suitcases, Backpacks, Camping equipment, Tents)
  5. Home and Living (Furniture, Home decor, Lamps, Eligible occasional-use appliances)
  6. Events and Parties (Decorations, Party equipment, Lighting, Event props)
  7. Sports and Fitness (Badminton rackets, Cricket kits, Sports equipment, Fitness equipment)
  8. Musical Instruments (Guitars, Keyboards, Musical accessories)

---

## 7. Implementation Roadmap (Phases 0–14)

See [PROJECT_STATUS.md](./PROJECT_STATUS.md) for live progress tracking. Each phase ends with build/test verification, error fixes, documentation updates, and a structured phase report before proceeding to the next phase.
