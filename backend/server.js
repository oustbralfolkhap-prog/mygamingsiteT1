const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const passport = require('passport');
require('dotenv').config();

// Fail closed instead of silently falling back to a hardcoded, publicly-known
// secret if these are ever missing (new environment, container misconfig,
// .env not loaded) — a missing JWT_SECRET/SESSION_SECRET must stop the server,
// not let it start signing/verifying tokens with a guessable default.
if (!process.env.JWT_SECRET || !process.env.SESSION_SECRET) {
  console.error('❌ FATAL: JWT_SECRET and SESSION_SECRET must be set in the environment. Refusing to start.');
  process.exit(1);
}
if (!process.env.GAME_ACCOUNT_ENCRYPTION_KEY || process.env.GAME_ACCOUNT_ENCRYPTION_KEY.length !== 64) {
  console.error('❌ FATAL: GAME_ACCOUNT_ENCRYPTION_KEY must be set to a 64-character hex string in the environment. Refusing to start.');
  process.exit(1);
}

// Import routes
const authRoutes = require('./routes/auth');
const spinRoutes = require('./routes/spin');
const gameRoutes = require('./routes/games');
const userRoutes = require('./routes/users');
const adminRoutes = require('./routes/admin');
const supportRoutes = require('./routes/support');
const paymentRoutes = require('./routes/payments');
const cloverRoutes = require('./routes/clover');
const withdrawalRoutes = require('./routes/withdrawals');
const kycRoutes = require('./routes/kyc');
const bonusRoutes = require('./routes/bonuses');
const statsRoutes = require('./routes/stats');
const emailTemplatesRoutes = require('./routes/emailTemplates');
const reportsRoutes = require('./routes/reports');
const vercelAnalyticsRoutes = require('./routes/vercelAnalytics');
const unsubscribeRoutes = require('./routes/unsubscribe');
const suggestionRoutes = require('./routes/suggestions');

// Import passport config
require('./config/passport');

const app = express();
// Production runs behind one or more reverse proxies/load balancers that set
// X-Forwarded-For, so Express needs to trust exactly that many hops to
// resolve the real client IP — required for express-rate-limit and for
// req.secure to be accurate behind TLS-terminating proxies. Configurable
// since different deployments sit behind a different number of hops (e.g.
// a deployment behind Cloudflare in front of the platform's own load
// balancer needs 2, not 1) — trusting the wrong count either breaks IP
// detection or, worse, lets a client spoof its own IP via a forged header.
if (process.env.NODE_ENV === 'production') {
  const trustProxyHops = parseInt(process.env.TRUST_PROXY_HOPS, 10) || 1;
  app.set('trust proxy', trustProxyHops);
}
const http = require('http');
const server = http.createServer(app);
const { initSocket } = require('./config/socket');
initSocket(server);

// ─── Cloudflare-only origin enforcement ────────────────────────────────────────
// Railway's own `*.up.railway.app` fallback URL is still reachable directly,
// bypassing Cloudflare (and its WAF/US-only geo-block/edge rate limiting)
// entirely. True "Authenticated Origin Pulls" (mTLS) isn't available to us --
// Railway manages the TLS-terminating layer, so there's no way to plug
// origin-side client-cert validation into it. This is the practical
// equivalent: a Cloudflare Transform Rule injects this header into every
// request it proxies, so anything missing/mismatching it never came through
// Cloudflare. Gated on CLOUDFLARE_ORIGIN_SECRET being set so this fails OPEN
// (skipped, not blocking everything) until that Transform Rule + env var are
// actually configured -- otherwise deploying this code before finishing the
// Cloudflare side would take the whole site down. /api/health is exempt --
// Railway's own container health check hits the service directly, never
// through the public domain.
if (process.env.NODE_ENV === 'production' && process.env.CLOUDFLARE_ORIGIN_SECRET) {
  app.use((req, res, next) => {
    if (req.path === '/api/health') return next();
    if (req.headers['x-origin-verify'] !== process.env.CLOUDFLARE_ORIGIN_SECRET) {
      return res.status(403).json({ success: false, message: 'Direct access to this API is not permitted.' });
    }
    next();
  });
}

// ─── Rate Limiters ────────────────────────────────────────────────────────────
// authLimiter now lives in middleware/authAttemptLimiter.js and is applied
// per-route (register/verify-otp/resend-otp) inside routes/auth.js, not to
// the whole router -- see that file for why.
//
// Backed by MongoRateLimitStore (config/mongoRateLimitStore.js), not the
// default in-memory store -- production runs multiple instances behind one
// load balancer, and an in-memory counter is per-process, so a single IP
// could get `limit * instanceCount` requests through before ever being
// throttled. Confirmed directly in a load test.
const MongoRateLimitStore = require('./config/mongoRateLimitStore');
const generalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please slow down' },
  store: new MongoRateLimitStore('general')
});

// ─── Middleware ───────────────────────────────────────────────────────────────
// `verify` stashes the exact raw bytes on req.rawBody alongside the normal
// parsed req.body -- needed by the Clover webhook route (routes/clover.js) to
// recompute its HMAC signature, since re-serializing the parsed JSON back to
// a string isn't guaranteed to byte-for-byte match what Clover originally
// sent (key order/whitespace), which would make the signature never match.
// 30mb headroom -- images (payment proof, withdrawal QR, chat/support
// attachments, avatars, KYC ID photos, admin upload tools) are sent as
// base64 data URLs in the JSON body rather than multipart, which inflates a
// file's raw size by ~37%. The frontend caps a single image at 10MB
// (10MB * 1.37 ≈ 13.7MB), but KYC submits front AND back ID photos together
// in one request (routes/kyc.js), so the worst case is two of those in a
// single body (~27.4MB) plus the rest of the form's text fields.
app.use(express.json({ limit: '30mb', verify: (req, res, buf) => { req.rawBody = buf; } }));
app.use(express.urlencoded({ limit: '30mb', extended: true }));

const envOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map(o => o.trim())
  : [];

const allowedOrigins = [
  ...envOrigins,
  'http://localhost:5173',
  'http://localhost:5174'
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) === -1) {
      const msg = `The CORS policy for this site does not allow access from the specified Origin: ${origin}`;
      return callback(new Error(msg), false);
    }
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(helmet());
app.use(compression());
app.use(generalLimiter);

// Session middleware scoped to Google OAuth routes only. Backed by MongoDB
// (not the default in-memory store) since MemoryStore leaks over time and
// can't be shared across multiple server instances — a user could otherwise
// lose their in-progress OAuth handshake if Railway routes them to a
// different instance mid-flow.
const sessionMiddleware = session({
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    collectionName: 'sessions',
    ttl: 60 * 60 // 1 hour — sessions here only need to survive the brief Google OAuth redirect round-trip
  }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 1000 // 1 hour
  }
});

app.use(passport.initialize());

// Enforce production domain/referer restrictions.
// NOTE: Origin/Referer are attacker-controlled on any non-browser HTTP client
// (curl, scripts, etc.) — this only stops naive/careless bots and mismatched
// browser-originated cross-origin calls (the real enforcement for the latter
// is the cors() middleware above). It is defense-in-depth, not a real
// perimeter control — don't rely on it in place of auth or per-endpoint rate
// limiting for anything that actually needs protecting.
app.use((req, res, next) => {
  // Allow health checks, diagnostic endpoints, Google OAuth flow redirection,
  // the Clover webhook, and the unsubscribe link. The Clover webhook is a
  // legitimate server-to-server call from Clover's own servers, which never
  // carries an Origin/Referer matching our frontend domain (no browser is
  // involved at all), so it would otherwise always get blocked here. Its real
  // authentication is the HMAC signature check in routes/clover.js, which
  // this Origin/Referer check was never a substitute for anyway (see comment
  // above). The unsubscribe link is clicked straight out of an email client
  // as a top-level navigation -- that never carries an Origin header and
  // either carries no Referer or the mail provider's own domain as Referer,
  // so it needs the same exemption. Its real authentication is the HMAC
  // token verified in routes/unsubscribe.js.
  const exemptPaths = [
    '/api/health',
    '/api/auth/test-smtp',
    '/api/auth/google',
    '/api/auth/google/callback',
    '/api/payments/clover/webhook',
    '/api/unsubscribe'
  ];

  if (exemptPaths.some(p => req.path === p || req.path.startsWith(p))) {
    return next();
  }

  // Only enforce this domain lockdown in production environment
  if (process.env.NODE_ENV === 'production') {
    const origin = req.headers.origin;
    const referer = req.headers.referer;

    const isAllowed = (urlStr) => {
      if (!urlStr) return false;
      return envOrigins.some(allowedOrigin => {
        try {
          const allowedHost = new URL(allowedOrigin).host;
          const currentHost = new URL(urlStr).host;
          return currentHost === allowedHost;
        } catch (e) {
          return urlStr.includes(allowedOrigin);
        }
      });
    };

    const hasValidOrigin = origin && isAllowed(origin);
    const hasValidReferer = referer && isAllowed(referer);

    if (!hasValidOrigin && !hasValidReferer) {
      console.warn(`[SECURITY] Blocked request to ${req.path} from Origin: ${origin}, Referer: ${referer}`);
      return res.status(403).json({
        success: false,
        message: 'Access Denied: This API only responds to requests originating from the official platform domain.'
      });
    }
  }

  next();
});


// ─── Database ─────────────────────────────────────────────────────────────────
mongoose.connect(process.env.MONGODB_URI, {
  maxPoolSize: 20,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
})
  .then(async () => {
    console.log('✅ MongoDB Atlas connected');

    try {
      const { ChatThread, ChatMessage } = require('./models/index');
      const threadsWithMsgs = await ChatMessage.distinct('threadId', { senderRole: { $ne: 'system' } });
      const result = await ChatThread.updateMany(
        { _id: { $in: threadsWithMsgs } },
        { $set: { userHasMessaged: true } }
      );
      if (result.modifiedCount > 0) {
        console.log(`🧹 Migrated ${result.modifiedCount} chat threads to userHasMessaged = true`);
      }
    } catch (e) {
      console.error('❌ Failed to run chat thread migration:', e);
    }

    // One-time migration: encrypt any GameAccount.password values saved
    // before GAME_ACCOUNT_ENCRYPTION_KEY was introduced. Safe to run on every
    // startup — decrypt()/isEncrypted() already treat legacy plaintext safely,
    // this just converges everything to encrypted-at-rest.
    try {
      const GameAccount = require('./models/GameAccount');
      const { isEncrypted } = require('./config/encryption');
      const accounts = await GameAccount.find({});
      let migrated = 0;
      for (const account of accounts) {
        if (!isEncrypted(account.password)) {
          account.password = account.password; // re-triggers the encrypting setter
          account.markModified('password');
          await account.save();
          migrated++;
        }
      }
      if (migrated > 0) {
        console.log(`🔒 Encrypted ${migrated} legacy plaintext GameAccount password(s) at rest.`);
      }
    } catch (e) {
      console.error('❌ Failed to run GameAccount password encryption migration:', e);
    }

    // One-time migration: the old 4-tier role system (user/agent/admin/
    // superadmin) is replaced by a 3-tier one (user/staff/superadmin) plus a
    // granular `permissions` array on staff accounts — see
    // config/permissions.js. Existing 'agent'/'admin' accounts are converted
    // to 'staff' with a reasonable default permission set matching their old
    // access; a superadmin can adjust exactly who gets what from the new
    // Staff Management screen afterward. staffManagement itself is
    // deliberately left off both defaults (safer default; only a superadmin
    // grants that going forward). Safe to run on every startup — it only
    // touches documents still on the old role values.
    try {
      const User = require('./models/User');
      const agentResult = await User.updateMany(
        { role: 'agent' },
        { $set: { role: 'staff', permissions: ['dashboard', 'players', 'chat'] } }
      );
      const adminResult = await User.updateMany(
        { role: 'admin' },
        { $set: { role: 'staff', permissions: ['dashboard', 'players', 'deleteUsers', 'chat', 'payments', 'withdrawals', 'gameCredentials', 'auditLogs'] } }
      );
      const migratedCount = (agentResult.modifiedCount || 0) + (adminResult.modifiedCount || 0);
      if (migratedCount > 0) {
        console.log(`👥 Migrated ${migratedCount} staff account(s) from the old role system to the new permission system.`);
      }
    } catch (e) {
      console.error('❌ Failed to run staff role/permission migration:', e);
    }

    // One-time migration: the "freeplay" wallet is renamed "bonus" everywhere.
    // $rename is a no-op on docs that don't have the source field, so safe on
    // every startup.
    try {
      const User = require('./models/User');
      const result = await User.updateMany(
        { freeplayBalance: { $exists: true } },
        { $rename: { freeplayBalance: 'bonusBalance' } }
      );
      if (result.modifiedCount > 0) {
        console.log(`💰 Migrated ${result.modifiedCount} user(s) from freeplayBalance to bonusBalance.`);
      }
    } catch (e) {
      console.error('❌ Failed to run freeplayBalance -> bonusBalance migration:', e);
    }

    // One-time migration: GameAccount.activeWalletSource 'freeplay' -> 'bonus'
    // (the enum still accepts 'freeplay' as a tolerated legacy value -- see
    // models/GameAccount.js -- this just converges existing docs forward).
    try {
      const GameAccount = require('./models/GameAccount');
      const result = await GameAccount.updateMany(
        { activeWalletSource: 'freeplay' },
        { $set: { activeWalletSource: 'bonus' } }
      );
      if (result.modifiedCount > 0) {
        console.log(`🎮 Migrated ${result.modifiedCount} GameAccount(s) from activeWalletSource 'freeplay' to 'bonus'.`);
      }
    } catch (e) {
      console.error('❌ Failed to run GameAccount activeWalletSource migration:', e);
    }

    try {
      await supportRoutes.seedCaseNumberCounter();
    } catch (e) {
      console.error('❌ Failed to seed chat case number counter:', e);
    }

    // Proactively refresh all game API tokens on startup, then every 4 hours,
    // so live requests almost always hit the cached-token fast path.
    const GameOrchestrator = require('./config/gameOrchestrator');
    GameOrchestrator.refreshAllTokens().catch(e => console.error('❌ Initial game token refresh failed:', e));
    setInterval(() => {
      GameOrchestrator.refreshAllTokens().catch(e => console.error('❌ Scheduled game token refresh failed:', e));
    }, 4 * 60 * 60 * 1000);

    // Sweep guest chat accounts (see routes/support.js's POST /guest) that
    // are more than 24h old and were never converted to a real account --
    // every anonymous visitor who opens chat gets one, so without this
    // they'd accumulate forever.
    const { cleanupStaleGuests } = require('./config/guestCleanup');
    cleanupStaleGuests().catch(e => console.error('❌ Initial guest cleanup failed:', e));
    setInterval(() => {
      cleanupStaleGuests().catch(e => console.error('❌ Scheduled guest cleanup failed:', e));
    }, 60 * 60 * 1000);
  })
  .catch(err => console.error('❌ MongoDB connection error:', err));

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth', sessionMiddleware, passport.session(), authRoutes);
app.use('/api/spin', spinRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/payments/clover', cloverRoutes);
app.use('/api/withdrawals', withdrawalRoutes);
app.use('/api/kyc', kycRoutes);
app.use('/api/bonuses', bonusRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/admin/email-templates', emailTemplatesRoutes);
app.use('/api/admin/reports', reportsRoutes);
app.use('/api/admin/analytics', vercelAnalyticsRoutes);
app.use('/api/unsubscribe', unsubscribeRoutes);
app.use('/api/suggestions', suggestionRoutes);

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Fortune Palace API is running',
    timestamp: new Date().toISOString()
  });
});

// ─── Error Handler ────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  // body-parser's own error for a request body over the express.json() limit
  // above -- was previously falling through to the generic 500 message
  // below, which told someone uploading an oversized photo nothing useful.
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'That image is too large. Please upload a file under 10MB.'
    });
  }
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: 'An error occurred. Please try again or contact support.'
  });
});

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Fortune Palace API running on http://localhost:${PORT}`);
});

process.on('SIGTERM', async () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});
process.on('SIGINT', async () => {
  console.log('SIGINT received. Shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});
