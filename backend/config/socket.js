const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ChatThread } = require('../models/index');

let ioInstance = null;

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
    pingTimeout: 60000,
    pingInterval: 25000
  });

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

    // Handle joining the admin dashboard global lobby
    socket.on('join_admin_lobby', () => {
      const isStaff = socket.user.role === 'superadmin' || (socket.user.role === 'staff' && (socket.user.permissions || []).includes('chat'));
      if (isStaff) {
        socket.join('admin_lobby');
        debugLog(`[SOCKET ROOM] Staff ${socket.user.email} joined admin_lobby`);
      } else {
        console.warn(`[SOCKET WARN] Non-staff user ${socket.user.email} tried to join admin_lobby`);
      }
    });

    // Handle disconnecting
    socket.on('disconnect', () => {
      debugLog(`[SOCKET DISCONNECTED] Socket ID: ${socket.id}`);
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

module.exports = {
  initSocket,
  getIO
};
