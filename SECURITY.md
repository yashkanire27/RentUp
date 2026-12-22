# SECURITY.md

Security architecture, access controls, privacy protections, and compliance notes for **RentUp / Borrowly**.

---

## 1. Role-Based Access Control (RBAC)

A single user account (`USER`) can act as both **renter** and **owner** (with ownership verified before listing publication). Resource-level ownership checks apply in addition to role checks.

| Capability | Guest | Renter (`USER`) | Verified Owner (`USER`) | Support/Moderator | Admin |
| --- | --- | --- | --- | --- | --- |
| Browse/search approved listings | Yes | Yes | Yes | Yes | Yes |
| View exact pickup address before payment | No | No | Own only | Audit only | Audit only |
| View exact pickup address after `CONFIRMED` | No | Assigned booking | Assigned booking | Support need | Yes |
| Request bookings & pay via platform | No | Yes | Yes | No | No |
| Publish listings | No | No | Yes (verified + `<= ₹15,000`) | No | No (cannot override ₹15k) |
| Review reported messages & damage claims | No | No | No | Yes | Yes |
| Approve/reject KYC & view private ID refs | No | No | Own status only | No | Scoped permission |
| Configure commissions, deposit rules, settings | No | No | No | No | Yes (audited) |
| View immutable financial ledger & payouts | No | Own records | Own records | No | Yes (audited) |

---

## 2. Core Security Controls

- **Authentication & Sessions:**
  - Short-lived JWT access tokens + rotating hashed refresh tokens stored in PostgreSQL.
  - Web cookies use `HttpOnly`, `SameSite=Lax`, `Secure` in production.
  - OTP codes stored as salted hashes, single-use, short TTL (5 min), capped attempts (5), per-phone and per-IP rate limiting to prevent SMS pumping/abuse.
- **Authorization & Input Validation:**
  - Global NestJS `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`).
  - Every protected endpoint verifies both authentication and resource ownership / RBAC.
  - All SQL goes through Prisma parameterized queries; any raw SQL migrations/constraints never interpolate user input.
- **XSS / CSRF / Headers:**
  - `helmet` security headers, strict CORS allowlist, CSRF protection for cookie-authenticated mutations, output sanitization on user-generated descriptions/messages.
- **File Uploads & Private Media:**
  - Allowlist MIME types & magic-byte validation (`image/jpeg`, `image/png`, `image/webp`; PDF only for private KYC if enabled), strict file-size caps, randomized UUID storage keys.
  - Public bucket only for approved listing images & avatars.
  - Private bucket for KYC docs, handover/return photos, and dispute evidence — served solely via short-lived signed URLs after RBAC checks.
- **Financial & Webhook Security:**
  - Never collect, log, or store UPI PINs, bank passwords, or raw card numbers.
  - HMAC signature verification on raw webhook bodies.
  - `UNIQUE(provider, provider_event_id)` + `idempotency_key` prevent double-posting.
  - `LIVE_PAYMENTS_ENABLED=false` hard-blocks live gateway calls until approved and explicitly enabled.
- **Anti-Circumvention (Chat):**
  - Server-side detection for phone numbers, WhatsApp/Telegram handles, emails, UPI VPAs, payment links, and obfuscated bypass attempts.
  - Risk-scoring tiers minimize false positives while logging moderation audit trails.
- **Audit Logging:**
  - Append-only `admin_audit_logs` records actor, role, action, target entity, before/after state (redacting secrets/PII), IP hash, and timestamp.
- **Secrets Management:**
  - All secrets provided via environment variables. `.env` is gitignored. Never commit credentials.

---

## 3. Privacy & Indian Data Protection Considerations

- Align data handling with India's **Digital Personal Data Protection Act (DPDP Act, 2023)**:
  - Explicit consent capture (`terms_accepted_at`, `owner_policy_accepted_at`).
  - Data minimization: no mandatory government ID for initial renter signup; Aadhaar is never the sole KYC method.
  - Masked identifiers exposed in API responses and dashboards.
  - Support account deletion/anonymization requests while preserving legally required financial/audit records.
- Location privacy: only city and approximate locality are shown publicly; exact addresses unlock strictly after confirmed payment.
