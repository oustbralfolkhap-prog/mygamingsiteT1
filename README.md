# 👑 Uptown Slots — Elite Nightlife Gaming Platform

A full-stack web application built with Vue 3, Node.js/Express, and MongoDB Atlas.

---

## Tech Stack

| Layer    | Technology                                    |
|----------|-----------------------------------------------|
| Frontend | Vue 3, Vite, Pinia, Vue Router, Tailwind CSS  |
| Backend  | Node.js, Express.js                           |
| Database | MongoDB Atlas (Mongoose ODM)                  |
| Auth     | Google OAuth 2.0 (Passport.js) + JWT          |

---

## Project Structure

```
uptown-slots/
├── backend/                  # Express API
│   ├── config/passport.js    # Google OAuth strategy
│   ├── middleware/auth.js    # JWT protect + requireRole
│   ├── models/               # Mongoose schemas
│   │   ├── User.js
│   │   ├── GameAccount.js
│   │   └── index.js          # SpinReward, ScoreTransaction, ChatThread, etc.
│   ├── routes/               # REST API endpoints
│   │   ├── auth.js           # /api/auth/google + /api/auth/me
│   │   ├── spin.js           # /api/spin/eligibility + /api/spin/spin
│   │   ├── games.js          # /api/games + /api/games/accounts
│   │   ├── admin.js          # /api/admin/* (requires admin role)
│   │   ├── support.js        # /api/support/threads
│   │   ├── payments.js       # /api/payments/submit
│   │   └── users.js          # /api/users/profile
│   ├── server.js             # Main entry point
│   └── .env.example          # ← Copy to .env and fill in values
│
└── frontend/                 # Vue 3 SPA
    ├── src/
    │   ├── store/auth.js     # Pinia auth store
    │   ├── composables/      # Axios API client
    │   ├── router/index.js   # All routes + guards
    │   ├── components/       # Layout + UI components
    │   │   ├── layout/       # TopNav, SideNav, AppLayout, AppFooter
    │   │   └── ui/           # ChatWidget
    │   └── views/
    │       ├── public/       # Home, Login, Games, GameDetail, AuthCallback
    │       ├── user/         # Dashboard, Spin, Account, Support, Wallet
    │       └── admin/        # AdminDashboard, RoleManagement, Credentials, PaymentQueue, AdminSupport
    ├── tailwind.config.js    # Full Uptown Slots design system
    └── vite.config.js        # Dev server + API proxy
```

---

## Quick Start

### 1. Clone and Install

```bash
# Backend
cd backend
cp .env.example .env        # Fill in your values
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure Environment Variables

Edit `backend/.env`:

```env
MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/uptownslots
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
JWT_SECRET=change_this_to_a_long_random_string
SESSION_SECRET=another_long_random_string
FRONTEND_URL=http://localhost:5173
```

### 3. Set Up Google OAuth

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project → APIs & Services → Credentials
3. Create OAuth 2.0 Client ID (Web application)
4. Add Authorized Redirect URI: `http://localhost:5000/api/auth/google/callback`
5. Copy Client ID and Secret into `.env`

### 4. Set Up MongoDB Atlas

1. Go to [mongodb.com/atlas](https://mongodb.com/atlas) → Create free cluster
2. Create database user and whitelist your IP
3. Get connection string → paste into `MONGODB_URI`

### 5. Run Development Servers

```bash
# Terminal 1 — Backend (port 5000)
cd backend
npm run dev

# Terminal 2 — Frontend (port 5173)
cd frontend
npm run dev
```

Open: **http://localhost:5173**

---

## User Roles

| Role        | Permissions                                           |
|-------------|-------------------------------------------------------|
| user        | Browse games, spin wheel, manage game accounts        |
| agent       | All user perms + access support chat admin panel      |
| admin       | All above + payment review, game credentials          |
| superadmin  | Full access including role management                 |

---

## Key Features

- **Google OAuth** → JWT token → Vue frontend auth
- **Spin Wheel** — 12 segments, daily spins, streak tracking, win overlay
- **Game Accounts** — Create, view credentials, add/withdraw score, reset password
- **Admin Dashboard** — KPIs, support queue, payout approval, activity log
- **Live Support Chat** — Thread-based, agent claim, typing indicator
- **Payment Queue** — Deposit proof review, approve/reject/review flow
- **VIP System** — Bronze → Diamond → Black Diamond tiers

---

## Design System

| Token        | Value                    |
|-------------|--------------------------|
| Background   | `#16130b`                |
| Primary Gold | `#f2ca50`                |
| Secondary    | `#d3bbff` / `#5d03ca`    |
| Glass panels | `rgba(42,32,61,0.6)` + `backdrop-filter: blur(20px)` |
| Fonts        | Montserrat (display) + Inter (body) |

---

## API Reference

```
GET  /api/auth/google              → Redirect to Google OAuth
GET  /api/auth/google/callback     → Returns JWT via redirect
GET  /api/auth/me                  → Current user (requires Bearer token)

GET  /api/spin/eligibility         → Spins left today
POST /api/spin/spin                → Perform a spin
GET  /api/spin/history             → Spin history

GET  /api/games                    → Game catalog
GET  /api/games/:id                → Single game
GET  /api/games/accounts/my        → My game accounts
POST /api/games/accounts           → Create game account
POST /api/games/accounts/:id/add-score
POST /api/games/accounts/:id/withdraw
POST /api/games/accounts/:id/reset-password

POST /api/payments/submit          → Submit deposit proof
GET  /api/payments/my              → My payment history

POST /api/support/threads          → Create support ticket
GET  /api/support/threads          → My threads
POST /api/support/threads/:id/messages → Send message

GET  /api/admin/dashboard          → KPIs (admin only)
GET  /api/admin/users              → All users
PATCH /api/admin/users/:id/role    → Update role (superadmin)
GET  /api/admin/credentials        → Game credentials
PATCH /api/admin/payments/:id      → Approve/reject payment
```
