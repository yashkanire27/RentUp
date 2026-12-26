# RentUp — MERN Migration Plan & Audit

## Phase 1 & 2 Audit (Previous Stack → MERN)

### Removed Completely
- `apps/web/` — Next.js 15 App Router, Server Components, Next middleware/config
- `apps/api/` — NestJS 10 modular monolith, Prisma ORM, PostgreSQL migrations
- `packages/shared/` — Old TypeScript workspace package
- **Removed Auth Complexity:** All Aadhaar, PAN, Passport, Driving Licence, Voter ID, DigiLocker KYC workflows, private ID document storage, and payout-account gates before publishing.

### Preserved Business Logic & Visual Identity
- **Visual System:** Warm alabaster canvas (`#FAF9F6`), deep forest emerald primary (`#0F5C4D`), terracotta accent (`#D96236`), `Plus Jakarta Sans` + `Inter` fonts, rounded cards, subtle shadows, accessible contrast, and all 6 generated local product images (`client/public/images/`).
- **Marketplace Rules:**
  - Maximum replacement value: **₹15,000** (enforced on create, edit, admin, and Mongoose schema — no admin override).
  - Mandatory non-zero refundable security deposit (`> 0` and `<= replacementValue`).
  - Zero separate renter platform fee.
  - Restricted electronics guard (blocks smartphones, laptops, tablets, consoles, drones, DSLR/mirrorless cameras).
  - Dynamic MongoDB-backed categories (8 initial categories).
  - Launch cities: Mumbai, Pune, Bengaluru.
  - Anti-circumvention chat protection (blocks/flags phone numbers, emails, UPI IDs, WhatsApp/Telegram links, direct-payment phrases).
  - 12-hour post-return inspection countdown & dispute/report workflows.
  - Listing boosts, featured placements & admin management.

### New Simplified Authentication
- Register with: **Full name, Email address, Mobile number, Password** (or passwordless OTP login).
- Verify **Mobile OTP** (5-min expiry, resend cooldown, rate limit, SHA-256 hashed) + **Email OTP / verification link** (both required before publishing a listing).
- Badges displayed everywhere: **`Phone Verified`** and **`Email Verified`** only.
- JWT access token (`15m`) + HttpOnly cookie refresh token (`30d`, rotated & revocable) + bcryptjs password hashing.

### New MERN Architecture Mapping
| Previous Page / Feature | New React Route (`client/`) | New Express API (`server/`) |
| --- | --- | --- |
| Home | `/` | `GET /api/listings?featured=true`, `GET /api/categories` |
| Explore / Search / Filters | `/explore` | `GET /api/listings` |
| Listing Detail & Booking/Chat | `/listings/:id` | `GET /api/listings/:id`, `POST /api/rentals`, `POST /api/messages/conversations` |
| Categories | `/categories` | `GET /api/categories` |
| How It Works & Policies | `/how-it-works` | Static + policy constants |
| Login / Register / Verify | `/login`, `/register`, `/verify` | `/api/auth/*` |
| Create / Edit Listing | `/list-item`, `/listings/:id/edit` | `POST /api/listings`, `PATCH /api/listings/:id`, `DELETE /api/listings/:id` |
| Renter Dashboard | `/dashboard/renter` | `/api/rentals/mine`, `/api/users/me/saved`, `/api/notifications` |
| Owner Dashboard & Boosts | `/dashboard/owner` | `/api/listings/mine`, `/api/rentals/mine`, `/api/promotions/*` |
| In-App Real-Time Chat | `/messages` | `/api/messages/*` + Socket.IO `/chat` |
| Rental Detail & Timeline | `/rentals/:id` | `/api/rentals/:id/*`, `/api/reviews` |
| Profile & Verification | `/profile` | `/api/users/me`, `/api/auth/verify-*` |
| Admin Dashboard | `/admin` | `/api/admin/*`, `/api/categories`, `/api/reports`, `/api/promotions` |

### MongoDB Models (`server/models/`)
`User`, `Category`, `Listing`, `RentalRequest`, `Conversation`, `Message`, `Notification`, `Review`, `Report`, `Promotion`, `AdminLog` (+ `OtpToken` & `RefreshToken` helpers).
