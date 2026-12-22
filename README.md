# RentUp — Borrowly Peer-to-Peer Rental Marketplace

> **Working Brand Name:** **Borrowly** (configurable via `NEXT_PUBLIC_BRAND_NAME` / `APP_BRAND_NAME`; repository name: `RentUp`)  
> **Target Market:** India (Initial Cities: Mumbai, Pune, Bengaluru)  
> **Architecture:** Responsive Next.js frontend + NestJS modular monolith API + PostgreSQL (Prisma ORM) + Socket.IO real-time messaging

---

## Product Overview

Borrowly is a peer-to-peer rental marketplace enabling individuals to safely rent out rarely used belongings (up to a strict **₹15,000** maximum replacement value) across categories including Clothing & Fashion, Accessories, selected Electronics & Gadgets, Travel & Outdoor, Home & Living, Events & Parties, Sports & Fitness, and Musical Instruments.

A single registered user account can operate as both a **Renter** and an **Owner** (with additional verification required before publishing a first listing).

---

## Non-Negotiable Rules

1. **Maximum replacement value:** ₹15,000 (1,500,000 paise) — enforced at UI, API, admin, and database `CHECK` constraint levels with **no admin override**.
2. **Mandatory non-zero refundable security deposit:** Every listing and booking must have a deposit `> 0` and `<= replacement_value`.
3. **Zero renter platform fee:** Platform commission is deducted only from owner rental earnings (category-configurable, locked at booking confirmation). Security deposits are never commissionable.
4. **UPI-first, platform-only payments:** No card-dependent flows, no UPI PIN collection/storage, no direct owner payments. Server-side webhook verification and sandbox-first integration.
5. **12-hour return inspection window:** Triggered from server-recorded return confirmation timestamp. No evidence-backed claim within 12 hours automatically initiates a full deposit refund.
6. **Configurable cancellation policy:** Defaults: `>72h` = 0%, `24–72h` = 5%, `<24h` = 10%, owner cancel = 0% to renter (full refund). Applied only to rental fee, never the security deposit.

---

## Target Monorepo Structure

```text
rentup/
├── apps/
│   ├── web/                 # Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide (Phase 1+)
│   └── api/                 # NestJS modular monolith, REST /api/v1, Socket.IO, Prisma (Phase 2+)
├── packages/
│   └── shared/              # Shared TypeScript types, enums, constants, validation schemas (Phase 1/2+)
├── docs/                    # Additional phase notes, diagrams & ADRs (as needed)
├── .env.example             # Environment variable template
├── .gitignore
├── ARCHITECTURE.md          # System design, module boundaries, roadmap
├── DATABASE_SCHEMA.md       # Normalized relational schema & constraints
├── API_DOCUMENTATION.md     # REST & Socket.IO API contract
├── SECURITY.md              # Security controls, RBAC, privacy & anti-bypass rules
├── TESTING.md               # Test strategy & 17 critical end-to-end scenarios
├── DEPLOYMENT.md            # Infrastructure, backups, live-payment gate
├── TECHNICAL_DECISIONS.md   # Architecture Decision Records (ADRs)
└── PROJECT_STATUS.md        # Live phase-by-phase progress tracker
```

*(Note: `apps/` and `packages/` will be scaffolded starting in Phase 1 and Phase 2.)*

---

## Local Environment Prerequisites

| Tool | Detected Status (Phase 0) | Notes |
| --- | --- | --- |
| Node.js | `v26.14.0` installed | Verify Next.js / NestJS / Prisma compatibility in Phases 1–2 |
| npm | `11.21.3` installed | Used as workspace package manager (`npm workspaces`) |
| Git | `2.56.1.windows.2` installed | Connected to `origin/main` |
| PostgreSQL | **Not detected** | Required before Phase 2 migrations (install locally via `winget`, Docker, or use a cloud PostgreSQL DB) |
| Redis | Not detected (optional for dev) | Optional for dev; recommended for Socket.IO scaling & job queues in production |

---

## Development Setup (Planned — updated as phases ship)

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Install workspace dependencies (available starting Phase 1)
npm install

# 3. Database setup (available starting Phase 2)
npm run db:migrate --workspace=apps/api
npm run db:seed --workspace=apps/api

# 4. Run dev servers (available starting Phase 1/2)
npm run dev:web
npm run dev:api
```

---

## Development Roadmap

- **Phase 0:** Existing Project Inspection & Architecture *(Complete)*
- **Phase 1:** Design System & Frontend Foundation *(Complete)*
- **Phase 2:** Database & Backend Foundation *(Code Complete — awaiting PostgreSQL `DATABASE_URL` to run migrations & seed)*
- **Phase 3:** Authentication & Verification *(Code Complete — live DB/SMS credentials pending)*
- **Phase 4:** Categories & Listing Management *(Code Complete — live DB/S3 pending)*
- **Phase 5:** Marketplace Search & Discovery *(Code Complete — live DB pending)*
- **Phase 6:** Booking Engine *(Code Complete — live DB pending)*
- **Phase 7:** In-App Messaging & Anti-Bypass *(Code Complete — live DB pending)*
- **Phase 8:** Payments, Deposits & Payouts *(Code Complete — Sandbox only, live payments blocked)*
- **Phase 9:** Handover, Return & Disputes *(Code Complete — live DB pending)*
- **Phase 10:** Owner & Renter Dashboards *(Code Complete — live DB pending)*
- **Phase 11:** Listing Boost & Advertising *(Code Complete — live DB/ads disabled)*
- **Phase 12:** Admin & Moderation *(Code Complete — live DB pending)*
- **Phase 13:** Testing & Quality Assurance *(Unit/Logic & HTTP Security PASSED — live DB E2E pending)*
- **Phase 14:** Deployment Preparation *(Complete — Dockerfiles, CI & deployment docs ready; not deployed)*

---

## Documentation Index

- [PROJECT_STATUS.md](./PROJECT_STATUS.md)
- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [TECHNICAL_DECISIONS.md](./TECHNICAL_DECISIONS.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
- [SECURITY.md](./SECURITY.md)
- [TESTING.md](./TESTING.md)
- [DEPLOYMENT.md](./DEPLOYMENT.md)
- [.env.example](./.env.example)
