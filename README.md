# 👑 Uptown Slots — Elite Nightlife Gaming Platform

A premium, full-stack gaming platform built with Vue 3 (Vite), Node.js (Express), and MongoDB Atlas. Uptown Slots manages user wallets, VIP rewards, daily spins, internal chat support, and integrates directly with external gaming systems (such as Orion Stars, Game Vault, Juwa, Egame, and more).

---

## 🗺️ System Architecture & Data Flow

Uptown Slots acts as a central player account management (PAM) platform, orchestrating balances, credentials, and customer support, while connecting to region-restricted external game engines.

```mermaid
graph TD
    %% Clients
    subgraph Clients ["Client Layer"]
        UserApp["Vue 3 User App<br/>(Port 5173)"]
        AdminApp["Vue 3 Admin Panel<br/>(Port 5174)"]
    end

    %% API Gateway & Backend
    subgraph Backend ["Express API Server (Port 3000)"]
        API["Express Router & Middleware<br/>(Auth, Rate Limiters, Production Guards)"]
        Orchestrator["GameOrchestrator.js<br/>(APIs & Automation Adapters)"]
        GeminiClient["Gemini API Client<br/>(Captcha Breaking)"]
        ProxyAgent["HTTPS Proxy Agent<br/>(US Proxy Routing)"]
    end

    %% Persistence
    subgraph Data ["Storage Layer"]
        MongoDB[("MongoDB Atlas Database")]
    end

    %% Third Party
    subgraph External ["External Services & Engines"]
        Cloudinary["Cloudinary CDN<br/>(Deposit & Payout Proofs)"]
        Resend["Resend SMTP<br/>(OTP Emails)"]
        GameAPIs["External Game Engines<br/>(Orion Stars, Game Vault, Juwa, etc.)"]
    end

    %% Connections
    UserApp -->|REST / JWT| API
    AdminApp -->|REST / JWT / Admin Guards| API
    API --> MongoDB
    
    API --> Orchestrator
    Orchestrator -->|US Proxy Routing| ProxyAgent
    ProxyAgent -->|Region-Locked REST/ASP.NET| GameAPIs
    
    Orchestrator -->|Captcha OCR Images| GeminiClient
    GeminiClient -->|Solved Text Response| Orchestrator
    
    API -->|Upload Proofs| Cloudinary
    API -->|Send Verify Code| Resend
```

---

## 📂 Project Structure

```
uptown-slots/
├── backend/                        # Express API & Orchestrator Services
│   ├── config/
│   │   ├── cloudinary.js           # Cloudinary image upload config
│   │   ├── gameOrchestrator.js     # External game automation & session engine
│   │   ├── mail.js                 # Resend SMTP email integration
│   │   └── passport.js             # Google OAuth strategy
│   ├── middleware/
│   │   └── auth.js                 # JWT verification and user role guards
│   ├── models/                     # Mongoose schemas & indexing rules
│   │   ├── User.js                 # VIP status, daily spins, wallets
│   │   ├── GameAccount.js          # Player credentials on external game engines
│   │   └── index.js                # Support chat threads, transactions, payments
│   ├── routes/                     # REST API endpoints
│   ├── server.js                   # Application bootstrap and CORS settings
│   └── .env.example                # Sample configurations
│
├── frontend/                       # Vue 3 SPA for player wallets & gaming
│   ├── src/
│   │   ├── store/                  # Pinia stores (auth, support)
│   │   ├── composables/            # Axios API clients
│   │   ├── router/                 # Navigation guards
│   │   ├── views/                  # Dashboard, Spin Wheel, Wallets, Support
│   │   └── main.js
│   └── tailwind.config.js          # Uptown UI design tokens
│
└── admin/                          # Vue 3 SPA for administrative operations
    ├── src/
    │   ├── store/                  # Pinia stores (auth, admin, support)
    │   ├── views/                  # Admin KPIs, Payment approval, Tickets
    │   └── main.js
    └── tailwind.config.js          # Uptown Admin UI design tokens
```

---

## ⚡ Quick Start

### 1. Installation

Install dependencies in the backend, player frontend, and admin frontend:

```bash
# Install backend packages
cd backend
npm install

# Install user frontend packages
cd ../frontend
npm install

# Install admin frontend packages
cd ../admin
npm install
```

### 2. Configure Environment Variables

Create a `.env` file inside the `backend/` directory and populate it based on [backend/.env.example](file:///Users/hammadmaqsood/Documents/uptown-slots/backend/.env.example):

```env
PORT=3000
NODE_ENV=development

# Database connection
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/uptownslots

# Google OAuth Setup
GOOGLE_CLIENT_ID=your_client_id
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_CALLBACK_URL=http://localhost:3000/api/auth/google/callback

# JWT & Session Secrets
JWT_SECRET=super_secret_jwt_key
SESSION_SECRET=super_secret_session_key

# Frontend URL mapping (for CORS and callbacks)
FRONTEND_URL=http://localhost:5173

# Resend SMTP Config (for Login/Registration OTPs)
SMTP_HOST=smtp.resend.com
SMTP_PORT=587
SMTP_USER=resend
SMTP_PASS=your_resend_smtp_key
SMTP_FROM="Uptown Slots VIP Lounge" <no-reply@uptownslots.com>

# Cloudinary Config
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Google Gemini API Key (Solved Captchas internally via gemini-3.5-flash)
CAPTCHA_API_KEY=your_gemini_api_key

# Conditional U.S. Proxy Routing (yes/true or no/false)
USE_US_PROXY=yes
US_PROXY_URL=http://username:password@proxy_ip:port/
```

### 3. Run Development Servers

Start the database, API, and client interfaces concurrently:

```bash
# Terminal 1: Backend Server (runs on Port 3000)
cd backend
npm run dev

# Terminal 2: User Web App (runs on Port 5173)
cd frontend
npm run dev

# Terminal 3: Admin Dashboard App (runs on Port 5174)
cd admin
npm run dev
```

---

## 🛠️ Database Setup & Utility Scripts

To assist in local development, the backend contains utility scripts to reset, seed, or configure roles in your MongoDB database:

### Reset Database & Seed Superadmin
Wipes all users, transaction history, chat threads, game accounts, and audit logs. It then provisions a fresh `superadmin` profile:
```bash
cd backend
node resetDatabaseWithSuperadmin.js
```
*   **Default Superadmin Credentials:**
    *   **Email:** `superadmin@uptownslots.com`
    *   **Password:** `zxcv321`

### Seed Game Credentials
Seeds external API connection parameters (like API endpoints and admin login tokens) for external systems like *Game Vault*:
```bash
node seedCredentials.js
```

### Promoting Users to Admins/Agents
To assign administration roles to a registered email account:
```bash
node setAdmin.js --email=user@example.com --role=admin
# Roles available: user, agent, admin, superadmin
```

### Run Integration Tests
Simulates a test user, registers a test *Game Vault* account, checks connection capabilities, and exercises the transaction wallet safety locks:
```bash
node verifyIntegration.js
```

---

## 📈 Core Business Rules & Flows

To maintain platform stability and protect game revenues, Uptown Slots enforces strict financial controls:

### 1. Wallets Architecture
Every user maintains two separate balances on the platform:
*   **Deposit Balance (Cash):** Loaded via real payment deposits. It can be loaded into any external game account and converted back to cash at a **1:1 ratio** upon withdrawal.
*   **Freeplay Balance (Promotional):** Earned via Daily Spin Wheels, streaks, or promotional bonuses. It can be loaded into external game accounts, but plays by promotional rules.

### 2. Credit Transfer Lock (Safety Rule)
To prevent balance mixing and exploit loops:
*   **Transfer Eligibility:** A player **cannot** load credits (either cash or freeplay) into an external game account if the game account's current balance is **$\ge$ $1.00**.
*   The game balance must be played down below **$1.00** before additional credits from the platform wallet can be loaded.

### 3. Payout Conversion Rules
Redemption behaves differently depending on the wallet source:
*   **Deposit-Sourced Play:** If a game account was loaded using the *Deposit Balance*, withdrawals are credited back to the user's platform cash balance at a **1:1 ratio**.
*   **Freeplay-Sourced Play:** If the game account was loaded using *Freeplay Balance*:
    1.  The player must accumulate a balance of **$\ge$ $10.00** in the game account to request a cashout.
    2.  Redemption converts at a **10% conversion rate** (e.g., a $10.00 promotional game score converts to $1.00 of real cash in the platform wallet).

### 4. Deposit Approvals (Payment Queue)
*   Users upload screenshots of Chime or PayPal transactions, generating a `PaymentConfirmation` ticket.
*   Screenshots are uploaded to Cloudinary, and the ticket is queued with a `pending` status.
*   Admins review the proof in their panel, marking it `approved` (credits the user's Deposit Balance) or `rejected` (with review notes).

---

## 🤖 Game Orchestration & Captcha Solving

The `GameOrchestrator.js` engine acts as a unified facade mapping general commands (`fetchExternalUserDetails`, `rechargeExternalScore`, `redeemExternalScore`) to multiple external engine endpoints:

1.  **Game Vault Family:** (`game_vault`, `vegas_sweep`, `juwa`, `juwa_2`)
2.  **Egame Family:** (`egame`, `ultra_panda`, `vblink`, `golden_treasure`)
3.  **Orion Stars Family:** (`orion_stars`, `milkyway`, `fire_kirin`, `panda_masters`)
4.  **Game Room Family:** (`game_room`, `cash_machine`)

### Conditional U.S. Proxy Routing
To support seamless regional bypass for strict geographic locks enforced by game servers:
* **Conditional Activation:** If the environment variable `USE_US_PROXY` is set to `yes` or `true`, a global Axios request interceptor attaches the proxy configured in `US_PROXY_URL` using `https-proxy-agent`.
* **Direct Routing:** If `USE_US_PROXY` is disabled or absent, all traffic connects directly from your host server's network without using a proxy.
* This architecture allows toggling proxy modes dynamically without any hardcoded modifications to endpoint logic.

### Captcha-Solving Integration
For ASP.NET-based systems (like Orion Stars), the orchestrator automatically detects session timeouts and handles captcha verification challenges:
*   Fetches the captcha challenge image from the target engine.
*   Submits the image payload to the Google Gemini Vision model (`gemini-3.5-flash`).
*   Submits the solved captcha text to perform a headless login, updates the database cache with the new session cookie, and recovers the session seamlessly.

---

## 🔒 Security Protocols

*   **Production Lockdowns:** In production (`NODE_ENV=production`), the backend checks incoming header origins and referers. It will reject request traffic originating from domains not whitelisted in the `FRONTEND_URL` environment variables.
*   **Rate Limiting:** Authentication routes are restricted to **20 attempts per 15 minutes**; general API routes are capped at **100 requests per minute** per client.

---

## 💻 Developer Contribution Guidelines

*   **API Composables:** In both frontends, network requests should be centralized inside the `src/composables/` directories. Do not make direct, ad-hoc Axios calls inside UI components.
*   **Global State:** Manage user authentication credentials, loading overlays, and support tickets via Pinia stores located in `src/store/`.
*   **Routing & Access Checks:** Always register new routes in `src/router/index.js` and assign appropriate meta fields (`requiresAuth: true` or `role: 'admin'`) to protect views from unauthorized access.
