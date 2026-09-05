const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const passport = require('passport');
require('dotenv').config();

// Import routes
const authRoutes = require('./routes/auth');
const spinRoutes = require('./routes/spin');
const gameRoutes = require('./routes/games');
const userRoutes = require('./routes/users');
const adminRoutes = require('./routes/admin');
const supportRoutes = require('./routes/support');
const paymentRoutes = require('./routes/payments');
const withdrawalRoutes = require('./routes/withdrawals');

// Import passport config
require('./config/passport');

const app = express();
// Production runs behind a single reverse proxy/load balancer that sets
// X-Forwarded-For, so Express needs to trust exactly that one hop to
// resolve the real client IP — required for express-rate-limit and for
// req.secure to be accurate behind TLS-terminating proxies.
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}
const http = require('http');
const server = http.createServer(app);
const { initSocket } = require('./config/socket');
initSocket(server);

// ─── Rate Limiters ────────────────────────────────────────────────────────────
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { error: 'Too many attempts, please try again later' } });
const generalLimiter = rateLimit({ windowMs: 1 * 60 * 1000, max: 100, message: { error: 'Too many requests, please slow down' } });

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ limit: '2mb', extended: true }));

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

// Session middleware scoped to Google OAuth routes only
const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET || 'uptown-slots-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  }
});

app.use(passport.initialize());

// Enforce production domain/referer restrictions
app.use((req, res, next) => {
  // Allow health checks, diagnostic endpoints, and Google OAuth flow redirection
  const exemptPaths = [
    '/api/health',
    '/api/auth/test-smtp',
    '/api/auth/google',
    '/api/auth/google/callback'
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
    
    // Auto-seed default game API base URLs
    try {
      const { seedDefaultGameUrls } = require('./config/seeder');
      await seedDefaultGameUrls();
    } catch (e) {
      console.error('❌ Failed to run game URL auto-seeder:', e);
    }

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
  })
  .catch(err => console.error('❌ MongoDB connection error:', err));

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth', authLimiter, sessionMiddleware, passport.session(), authRoutes);
app.use('/api/spin', spinRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/withdrawals', withdrawalRoutes);

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Uptown Slots API is running',
    timestamp: new Date().toISOString()
  });
});

// ─── Error Handler ────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error'
  });
});

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Uptown Slots API running on http://localhost:${PORT}`);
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
