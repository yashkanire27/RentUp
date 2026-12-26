# RentUp — Peer-to-Peer Rental Marketplace (MERN Stack)

RentUp is a peer-to-peer rental marketplace for India (Mumbai, Pune & Bengaluru) rebuilt completely on the **MERN stack**:

- **Frontend (`client/`):** React.js + Vite + React Router DOM + Tailwind CSS + Axios + Context API + Lucide Icons + Socket.IO Client
- **Backend (`server/`):** Node.js + Express.js + Mongoose (MongoDB) + JWT + bcryptjs + Socket.IO + Redis (with in-memory dev fallback) + Cloudinary (with local dev fallback) + Nodemailer (with dev console fallback)

> **Simplified Verification:** No Aadhaar, PAN, or government ID uploads! Users sign up with **Name, Email, Mobile, and optional Password**, then verify **Phone OTP** and **Email OTP** before publishing listings. Badges displayed: **`Phone Verified`** and **`Email Verified`**.

---

## Project Structure

```text
rentup/
├── client/                  # React + Vite + React Router + Tailwind CSS
│   ├── public/images/       # Product imagery
│   └── src/
│       ├── components/      # Reusable UI primitives, ListingCard, VerificationBadges
│       ├── context/         # AuthContext, ToastContext
│       ├── layouts/         # MainLayout (Header, Footer, Mobile Nav)
│       ├── pages/           # Home, Explore, Categories, ListingDetail, ListItem,
│       │                    # Login, Register, Verify, Dashboards, Messages, RentalDetail, Admin
│       ├── services/        # Axios API client & formatters
│       └── styles/          # Tailwind CSS
├── server/                  # Node.js + Express + Mongoose REST API + Socket.IO
│   ├── config/              # env, MongoDB, Redis, Cloudinary
│   ├── middleware/          # JWT auth, RBAC, upload, rate limiting, error handler
│   ├── models/              # User, Category, Listing, RentalRequest, Conversation,
│   │                        # Message, Notification, Review, Report, Promotion, AdminLog, RefreshToken
│   ├── routes/              # /api/auth, /users, /categories, /listings, /rentals,
│   │                        # /messages, /notifications, /reviews, /reports, /promotions, /admin
│   ├── services/            # OTP (Redis/fallback), Email (Nodemailer), Storage (Cloudinary/local), Notifications
│   ├── utils/               # Constants, crypto, anti-bypass moderation, ₹15k & cancellation rules
│   ├── tests/               # Node native unit test suite
│   ├── seed.js              # Seeds 8 categories, 3 dev accounts & 6 listings
│   └── server.js
├── docker-compose.yml       # MongoDB + Redis + Server + Client
├── .env.example
├── MIGRATION_PLAN.md
└── package.json
```

---

## Local Development Setup

### Option A — Docker Compose (Recommended)
```bash
docker compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/health`

### Option B — Local Node.js + MongoDB
```bash
# 1. Copy environment variables
cp .env.example .env

# 2. Install dependencies
npm install

# 3. Seed MongoDB (requires running MongoDB at MONGODB_URI)
npm run seed

# 4. Run unit tests
npm test

# 5. Start backend & frontend
npm run dev:server
npm run dev:client
```

---

## Dev Seed Accounts (after `npm run seed`)
- **Admin:** `admin@rentup.example` / `RentUp@123` (or phone `9000000001`, dev OTP `123456`)
- **Verified Owner:** `rohan@rentup.example` / `RentUp@123` (phone `9000000002`, dev OTP `123456`)
- **Renter:** `aarav@rentup.example` / `RentUp@123` (phone `9000000003`, dev OTP `123456`)

---

## Key Marketplace Rules Enforced on Backend
- Maximum replacement value: **₹15,000** (no admin override)
- Mandatory non-zero refundable security deposit (`> 0` and `<= replacementValue`)
- Zero separate renter platform fee
- Restricted electronics blocked (phones, laptops, tablets, consoles, drones, DSLRs)
- Both **Phone Verified** and **Email Verified** required to publish listings
- Anti-bypass chat moderation (blocks phone numbers, emails, UPI IDs, external payment links)
- Exact pickup address hidden until booking confirmation
- 12-hour post-return inspection countdown with automatic full deposit refund sweep
