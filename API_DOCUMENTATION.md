# API_DOCUMENTATION.md

REST API and Socket.IO contract specification for **RentUp / Borrowly**.  
Base URL (dev): `http://localhost:4000/api/v1`  
Versioning: URI prefix `/api/v1` (mobile-ready for future Android & iOS clients).

---

## 1. Conventions

### Authentication
- **Web:** `HttpOnly`, `Secure` (prod), `SameSite=Lax` cookies carrying access/refresh tokens (with CSRF protection on cookie-authenticated mutations).
- **Mobile / API clients:** `Authorization: Bearer <access_token>` header + refresh endpoint.

### Response Envelope
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100
  },
  "timestamp": "2026-12-22T09:00:00.000Z"
}
```

### Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "REPLACEMENT_VALUE_EXCEEDED",
    "message": "Item replacement value cannot exceed ₹15,000.",
    "details": []
  },
  "requestId": "req_...",
  "timestamp": "2026-12-22T09:00:00.000Z"
}
```

### Monetary Units
- API payloads return/accept monetary integers in **paise** (`amountPaise`, `dailyRatePaise`, `securityDepositPaise`, `replacementValuePaise`). Clients format to `₹` for display.

### Idempotency & Webhooks
- Payment initiation, refund initiation, and payout initiation accept `Idempotency-Key` header.
- Webhook endpoints verify provider HMAC signatures on raw request bodies before processing.

---

## 2. Planned Endpoint Index (Implemented Across Phases 2–12)

### Health & Public Config
- `GET /health` — Service & DB readiness check
- `GET /config/public` — Brand name, active cities, ₹15,000 rule constant, cancellation summary, sandbox payment indicator

### Auth & Verification (`/auth`, `/users`, `/verification`) — Phase 3
- `POST /auth/otp/request` — Send OTP (rate-limited; dev mock clearly labelled)
- `POST /auth/otp/verify` — Verify OTP, create/login user, issue tokens
- `POST /auth/refresh` — Rotate refresh token
- `POST /auth/logout` — Revoke refresh token
- `GET /users/me` / `PATCH /users/me` — Profile read/update
- `GET /users/me/addresses` / `POST /users/me/addresses` / `PATCH /users/me/addresses/:id`
- `POST /verification/owner/submit` — Submit owner KYC, doc ref, profile photo, address check
- `GET /verification/owner/status` — Current verification status
- `POST /verification/owner/payout-account` — Add/update payout details (UPI/bank)

### Categories & Listings (`/categories`, `/listings`, `/media`) — Phase 4
- `GET /categories` — Active categories, subcategories, attribute schemas, deposit policy metadata
- `POST /listings` — Create draft listing (enforces `<= ₹15,000` & `deposit > 0`)
- `PATCH /listings/:id` — Edit owner listing (re-enforces rules)
- `POST /listings/:id/submit` — Submit for admin approval (requires `VERIFIED` owner)
- `POST /listings/:id/pause` / `DELETE /listings/:id` — Pause or soft-delete eligible listing
- `GET /listings/mine` — Owner's listings with metrics
- `POST /media/upload` — Validated image/evidence upload (public vs private bucket)
- `GET /media/signed-url/:key` — RBAC-protected short-lived signed URL for private media

### Search & Discovery (`/search`, `/listings/:id`) — Phase 5
- `GET /search/listings` — DB-backed faceted search (`q`, `category`, `subcategory`, `city`, `minPrice`, `maxPrice`, `startDate`, `endDate`, `duration`, `verifiedOwner`, `minRating`, `sort`, `page`, `limit`)
- `GET /listings/:id` — Public detail view (approved listings only, approximate location only)
- `POST /users/me/saved/:listingId` / `DELETE /users/me/saved/:listingId` / `GET /users/me/saved`

### Bookings (`/bookings`) — Phase 6
- `POST /bookings` — Request rental (availability check + deposit/rental snapshot)
- `GET /bookings/mine` — List as renter or owner
- `GET /bookings/:id` — Detailed booking (exact pickup address revealed only when `CONFIRMED`+)
- `POST /bookings/:id/accept` / `POST /bookings/:id/reject` — Owner actions
- `POST /bookings/:id/cancel` — Computes policy cancellation charge on rental fee only

### Chat & Moderation (`/chat`, `/moderation`) — Phase 7
- `GET /chat/conversations` / `POST /chat/conversations`
- `GET /chat/conversations/:id/messages`
- `POST /chat/conversations/:id/messages` (runs anti-bypass pipeline)
- `POST /chat/messages/:id/report`
- `POST /users/:id/block` / `DELETE /users/:id/block`
- **Socket.IO namespace `/chat`:**
  - Client → Server: `conversation:join`, `message:send`, `message:read`
  - Server → Client: `message:new`, `message:flagged`, `message:blocked`, `message:read`

### Payments, Deposits & Payouts (`/payments`, `/webhooks`, `/finance`) — Phase 8
- `POST /payments/bookings/:bookingId/initiate` — UPI-first sandbox order creation
- `POST /payments/bookings/:bookingId/verify` — Server-side verification check
- `POST /webhooks/payments/:provider` — Signature-verified, idempotent webhook handler
- `GET /finance/owner/summary` / `GET /finance/owner/ledger` / `GET /finance/owner/payouts`
- `GET /finance/renter/payments` / `GET /finance/renter/deposits`

### Handover, Return & Disputes (`/bookings/:id/handover`, `/bookings/:id/return`, `/disputes`) — Phase 9
- `POST /bookings/:id/handover/confirm` — Condition photos, checklist, confirmation
- `POST /bookings/:id/return/confirm` — Records UTC `returned_at`, starts 12h countdown
- `POST /bookings/:id/damage-claims` — Evidence-backed claim within 12h window
- `GET /disputes/mine` / `GET /disputes/:id` / `POST /disputes/:id/evidence`
- `POST /bookings/:id/reviews` — Mutual review after `COMPLETED`

### Promotions & Ads (`/promotions`, `/ads`) — Phase 11
- `GET /promotions/packages` — Active 3/7/15-day boost packages
- `POST /promotions/purchase` — Boost approved listing (never bypasses moderation)
- `GET /promotions/mine/analytics`
- `GET /ads/slot/:slotKey` — Eligible placements only (blocked on sensitive pages)
- `POST /ads/:campaignId/event` — Record impression/click

### Admin & Support/Moderation (`/admin`) — Phase 12
- `GET /admin/analytics/overview`
- `GET /admin/users`, `PATCH /admin/users/:id/status`
- `GET /admin/verifications`, `POST /admin/verifications/:id/review`
- `POST /admin/categories`, `PATCH /admin/categories/:id`, `PATCH /admin/categories/:id/policy`
- `GET /admin/listings`, `POST /admin/listings/:id/moderate` *(still blocked from overriding ₹15,000 cap)*
- `GET /admin/bookings`, `GET /admin/payments`, `GET /admin/deposits`, `GET /admin/payouts`, `GET /admin/refunds`
- `GET /admin/moderation/messages`, `POST /admin/moderation/messages/:id/resolve`
- `GET /admin/disputes`, `POST /admin/disputes/:id/resolve`
- `GET /admin/promotions`, `PATCH /admin/promotions/packages/:id`
- `GET /admin/ads/advertisers`, `POST /admin/ads/campaigns`, `PATCH /admin/ads/campaigns/:id`
- `GET /admin/settings`, `PATCH /admin/settings/:key`
- `GET /admin/audit-logs`
