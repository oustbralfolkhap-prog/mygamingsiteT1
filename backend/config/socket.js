const { Server } = require('socket.io');
const { createClient } = require('redis');
const { createAdapter } = require('@socket.io/redis-adapter');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ChatThread } = require('../models/index');

let ioInstance = null;

// One room per admin-notification category, each gated by the matching
// permission key -- see the auto-join logic in the connection handler below.
const ADMIN_NOTIFICATION_ROOMS = ['room:payments', 'room:withdrawals', 'room:kyc', 'room:chat', 'room:suggestions'];
const ADMIN_ROOM_PERMISSION = {
  'room:payments': 'payments',
  'room:withdrawals': 'withdrawals',
  'room:kyc': 'kyc',
  'room:chat': 'chat',
  'room:suggestions': 'suggestions'
};

// Without this, io.emit()/io.to(room).emit() only reaches sockets connected
// to the same Node process -- fine at 1 Railway replica, but the moment
// replicas are scaled up, balance/notification/chat/admin-alert events would
// only reach whichever subset of users happen to be connected to the
// instance that fired them. The Redis adapter has every instance publish
// through Redis so all instances fan the event out to their own connected
// sockets. Connects in the background so a slow/unavailable Redis can't
// delay server startup; falls back to in-memory (safe at 1 replica, broken
// across more than 1) if REDIS_URL isn't set or the connection fails.
async function attachRedisAdapter(io) {
  if (!process.env.REDIS_URL) {
    console.warn('⚠️  REDIS_URL not set -- Socket.io is running in-memory only. Fine with exactly 1 replica; real-time events will NOT reach users on other replicas if you scale beyond that.');
    return;
  }
  try {
    const pubClient = createClient({ url: process.env.REDIS_URL });
    const subClient = pubClient.duplicate();
    pubClient.on('error', (err) => console.error('[REDIS PUB ERROR]', err.message));
    subClient.on('error', (err) => console.error('[REDIS SUB ERROR]', err.message));
    await Promise.all([pubClient.connect(), subClient.connect()]);
    io.adapter(createAdapter(pubClient, subClient));
    console.log('✅ Socket.io Redis adapter connected -- real-time events now fan out across all replicas.');
  } catch (err) {
    console.error('❌ Socket.io Redis adapter failed to connect, staying in-memory (events will NOT sync across replicas):', err.message);
  }
}

// Routine per-connection/room logs are noisy at real traffic volume and, since
// console.log is a synchronous, blocking call when stdout is redirected (e.g.
// piped to a log file in production), firing on every connect/join/leave adds
// up. Gate them behind an explicit debug flag; keep error/security logs always on.
const socketDebug = process.env.SOCKET_DEBUG === 'true';
const debugLog = (...args) => { if (socketDebug) console.log(...args); };

/**
 * Initialize Socket.io server
 * @param {import('http').Server} server 
 */
function initSocket(server) {
  const allowedOrigins = process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',').map(o => o.trim())
    : [];

  const corsOrigins = [
    ...allowedOrigins,
    'http://localhost:5173',
    'http://localhost:5174'
  ];

  ioInstance = new Server(server, {
    cors: {
      origin: corsOrigins,
      credentials: true,
      methods: ['GET', 'POST']
    },
    // Tighter than the library defaults (60000/25000) -- the default pair
    // means a dead connection (phone loses signal, OS kills the socket
    // without a clean close, etc.) can look "connected" server-side for up
    // to ~85s, during which any emit() to it just vanishes silently. Every
    // notification path (admin payments/withdrawals/KYC/chat, player chat/
    // balance/notification pushes) now also has a reconnect + visibility +
    // polling resync layered on top of this, but shrinking the raw
    // detection window still matters -- it's what makes THOSE layers kick
    // in sooner instead of relying on the ~30-45s polling backstop alone.
    pingTimeout: 10000,
    pingInterval: 15000
  });

  attachRedisAdapter(ioInstance);

  // JWT Handshake Auth Middleware
  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || 
                    socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication error: Token is missing'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      // Reject sockets authenticating with a token issued before the
      // account's last logout/password change (see middleware/auth.js).
      if ((decoded.tokenVersion || 0) !== (user.tokenVersion || 0)) {
        return next(new Error('Authentication error: Session expired, please log in again'));
      }

      socket.user = user;
      next();
    } catch (err) {
      console.error('[SOCKET AUTH ERROR]', err.message);
      return next(new Error('Authentication error: Invalid or expired token'));
    }
  });

  // Socket Connection Handlers
  ioInstance.on('connection', (socket) => {
    debugLog(`[SOCKET CONNECTED] Socket ID: ${socket.id}, User: ${socket.user.email} (${socket.user.role})`);

    // Every authenticated connection auto-joins a room named after its own
    // user id -- lets the server push account-level events (deposit/
    // withdrawal notifications, live balance updates) straight to this user
    // via io.to(userId).emit(...) without needing to track socket ids, and
    // without the client having to explicitly subscribe to anything.
    socket.join(socket.user._id.toString());

    // Auto-join one room per admin-notification category the user actually
    // holds the matching permission for -- superadmin gets all four,
    // unconditionally. Server-authoritative (no client request needed) so
    // rooms are joined before any admin page's own code runs, and so a
    // client can't ask to join a category it doesn't hold. Each category is
    // its own room (not one shared "admin_lobby") specifically so a staff
    // member who only holds e.g. `chat` never receives payment/withdrawal/
    // KYC payloads just by being connected -- broadcasting everything into
    // one shared room would leak those categories to anyone in it.
    if (socket.user.role === 'superadmin') {
      ADMIN_NOTIFICATION_ROOMS.forEach(room => socket.join(room));
    } else if (socket.user.role === 'staff') {
      const perms = socket.user.permissions || [];
      ADMIN_NOTIFICATION_ROOMS.forEach(room => {
        if (perms.includes(ADMIN_ROOM_PERMISSION[room])) socket.join(room);
      });
    }

    // Handle joining a support thread room — verify the socket's user actually
    // owns this thread (or is staff) before letting them listen in, otherwise
    // any logged-in user could eavesdrop on any other user's private chat by
    // guessing/enumerating a thread id.
    socket.on('join_thread', async (threadId) => {
      if (!threadId) return;
      try {
        const thread = await ChatThread.findById(threadId).select('userId').lean();
        if (!thread) return;
        const isOwner = thread.userId.toString() === socket.user._id.toString();
        const isStaff = socket.user.role === 'superadmin' || (socket.user.role === 'staff' && (socket.user.permissions || []).includes('chat'));
        if (!isOwner && !isStaff) {
          console.warn(`[SOCKET WARN] User ${socket.user.email} tried to join thread ${threadId} they don't own`);
          return;
        }
        socket.join(threadId.toString());
        debugLog(`[SOCKET ROOM] Socket ${socket.id} joined thread room: ${threadId}`);
      } catch (e) {
        console.error('[SOCKET ERROR] join_thread failed:', e.message);
      }
    });

    // Handle leaving a support thread room
    socket.on('leave_thread', (threadId) => {
      if (!threadId) return;
      socket.leave(threadId.toString());
      debugLog(`[SOCKET ROOM] Socket ${socket.id} left thread room: ${threadId}`);
    });

    // Handle disconnecting -- NOT gated behind SOCKET_DEBUG (unlike the
    // routine connect/join logs above): a disconnect reason is exactly the
    // evidence needed to tell a dropped-notification report apart from a
    // genuine delivery bug, so this needs to survive in production logs
    // without anyone having to redeploy with debug logging first.
    socket.on('disconnect', (reason) => {
      console.log(`[SOCKET DISCONNECTED] ${socket.user.email} (${socket.user.role}), socket ${socket.id}, reason: ${reason}`);
    });
  });

  return ioInstance;
}

/**
 * Get active Socket.io server instance
 * @returns {Server}
 */
function getIO() {
  if (!ioInstance) {
    throw new Error('Socket.io has not been initialized yet!');
  }
  return ioInstance;
}

// Temporary diagnostic wrapper around io.to(room).emit(...), added to track
// down intermittent reports of a payment approval/rejection or submission
// notification silently never arriving with no obvious cause (not
// backgrounding, Redis adapter confirmed connected). Logs how many sockets
// were actually in the target room at the exact moment of the emit -- 0
// means the recipient's connection wasn't there to receive it (a real
// delivery gap: dropped/reconnecting socket, wrong room, etc), while a
// nonzero count that still never reached the client would instead point at
// the transport itself (Cloudflare/Railway) rather than application code.
// Safe to remove once the root cause is found; never throws, so a logging
// failure can't block the real notification.
async function emitWithDiagnostics(room, event, payload) {
  try {
    const sockets = await ioInstance.in(room).fetchSockets();
    debugLog(`[SOCKET EMIT] room=${room} event=${event} connectedSockets=${sockets.length}`);
  } catch (e) {
    console.error('[SOCKET EMIT DIAGNOSTIC ERROR]', e.message);
  }
  ioInstance.to(room).emit(event, payload);
}

module.exports = {
  initSocket,
  getIO,
  emitWithDiagnostics
};
