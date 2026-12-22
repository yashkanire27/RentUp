# DEPLOYMENT.md

Deployment architecture, environment checklist, and live-payment activation gates for **RentUp / Borrowly**.  
**Rule:** Do **not** deploy to production or activate real-money payments without explicit owner approval and confirmed provider credentials.

---

## 1. Environments

| Environment | Purpose | Payments | OTP / KYC | Ads |
| --- | --- | --- | --- | --- |
| Development | Local dev (`localhost:3000`, `localhost:4000`) | Sandbox mock (`LIVE_PAYMENTS_ENABLED=false`) | Dev mock clearly labelled | Disabled |
| Staging | Pre-release QA & provider sandbox testing | Gateway sandbox keys | Provider sandbox | Test IDs only |
| Production | Live marketplace (India region) | **Blocked until Gate §5 passes** | Live approved DLT/KYC | Approved Publisher IDs |

---

## 2. Recommended India-Region Stack (`ap-south-1` / Mumbai)

- **Runtime:** Node.js 22 LTS (pin in Docker/hosting config; local machine runs Node `v26.14.0` — see ADR-012)
- **Frontend (`apps/web`):** Vercel / AWS Amplify / containerized Next.js behind CDN + SSL
- **Backend (`apps/api`):** Containerized NestJS on AWS ECS/App Runner, Render, Railway, or Fly.io (Mumbai region)
- **Database:** Managed PostgreSQL 16+ (RDS / Neon / Supabase) with automated daily backups & point-in-time recovery (PITR)
- **Object Storage:** AWS S3 (`ap-south-1`) or Cloudflare R2 — separate public and private buckets with lifecycle policies & CORS locked to app domain
- **Redis (recommended in prod):** Upstash / ElastiCache for Socket.IO multi-instance adapter & distributed rate limiting
- **SSL & Domain:** HTTPS enforced everywhere; HSTS enabled; API on `api.<domain>`, Web on `<domain>`

---

## 3. Production Security & Operations Checklist

- [ ] Strong unique secrets for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, webhook secrets, encryption keys
- [ ] `NODE_ENV=production`, `DEV_MOCK_OTP_ENABLED=false`
- [ ] Database SSL required (`sslmode=require`) and least-privilege app DB role (no superuser)
- [ ] Prisma migrations applied via CI/CD (`prisma migrate deploy`, never `db push` in prod)
- [ ] Structured JSON logging (scrubbed of OTPs, tokens, KYC refs, full phone/addresses)
- [ ] Error tracking (e.g., Sentry) & uptime monitoring on `/api/v1/health`
- [ ] Automated DB backup restore drill tested
- [ ] Rate limiting & WAF enabled on `/auth/otp/*` and `/webhooks/*`
- [ ] Terms of Service, Privacy Policy (DPDP compliant), Refund/Cancellation & Damage Policies published

---

## 4. Local PostgreSQL Setup Options (Needed Before Phase 2)

During Phase 0 inspection, PostgreSQL and Docker were not detected on this Windows machine. Choose one before Phase 2:

1. **Local PostgreSQL via winget:** `winget install PostgreSQL.PostgreSQL.16`
2. **Docker Desktop** (if desired) running `postgres:16-alpine`
3. **Free/dev cloud PostgreSQL** (Neon / Supabase / Railway) and paste its URI into `.env` as `DATABASE_URL`

---

## 5. Real-Money Payment Activation Gate

Real-money transactions remain **hard-blocked** (`LIVE_PAYMENTS_ENABLED=false`) until ALL items below are verified and approved by the project owner:

1. Payment provider selection finalized (Razorpay Route vs Cashfree Easy Split)
2. Written confirmation from provider supporting:
   - UPI payments
   - Marketplace/vendor split settlements & commission deduction
   - Delayed owner payout until post-return inspection completes
   - Refundable security deposit handling without unauthorized wallet/escrow licensing issues
   - Full & partial refunds and dispute-related settlement holds
3. Merchant KYC & bank onboarding completed in provider dashboard
4. Live webhook endpoint registered over HTTPS with verified signing secret
5. Legal review of Indian payment/escrow/tax (GST/TDS/TCS if applicable) compliance
6. Full Phase 13 test suite passing on staging with provider sandbox
7. Explicit owner sign-off to set `LIVE_PAYMENTS_ENABLED=true`

---

## 6. Prepared Deployment Artifacts (Phase 14)

- `.dockerignore` — excludes secrets, `node_modules`, build artifacts, and dev uploads.
- `docker-compose.dev.yml` — PostgreSQL 16 + Redis 7 with healthchecks & persistent volumes.
- `apps/api/Dockerfile` — Node 22 LTS multi-stage image, non-root `nestjs` user, `LIVE_PAYMENTS_ENABLED=false` and `DEV_MOCK_OTP_ENABLED=false` defaults, `/api/v1/health` check.
- `apps/web/Dockerfile` — Node 22 LTS multi-stage image, non-root `nextjs` user, healthcheck.
- `.github/workflows/ci.yml` — automated CI pipeline (`prisma validate`, `generate`, `typecheck`, `lint`, `test:api`, `build`) with **no automatic production deploy or live-payment activation**.

### Pending External Setup Summary
1. PostgreSQL 16+ database (`DATABASE_URL`) — required for migrations, seed, and live E2E tests.
2. Indian DLT OTP provider credentials (`OTP_PROVIDER`, `OTP_API_KEY`, `OTP_SENDER_ID`, `OTP_TEMPLATE_ID`).
3. Non-Aadhaar-only KYC verification provider credentials (`KYC_PROVIDER`, `KYC_API_KEY`, `KYC_API_SECRET`).
4. S3-compatible object storage (`S3_PUBLIC_BUCKET`, `S3_PRIVATE_BUCKET`, keys) for listing media & private evidence.
5. Payment gateway written compliance confirmation & merchant keys (Razorpay Route or Cashfree Easy Split) before flipping `LIVE_PAYMENTS_ENABLED=true`.
6. Optional: Redis (`REDIS_URL`), SMTP/email, FCM credentials (mobile apps), AdSense/AdMob publisher IDs.
7. Hosting accounts, domain DNS, SSL certificates, Sentry/error tracking & automated backup drills.
