const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

let ioInstance = null;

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

      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'uptown-slots-secret');
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return next(new Error('Authentication error: User not found'));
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
    console.log(`[SOCKET CONNECTED] Socket ID: ${socket.id}, User: ${socket.user.email} (${socket.user.role})`);

    // Handle joining a support thread room
    socket.on('join_thread', (threadId) => {
      if (!threadId) return;
      socket.join(threadId.toString());
      console.log(`[SOCKET ROOM] Socket ${socket.id} joined thread room: ${threadId}`);
    });

    // Handle leaving a support thread room
    socket.on('leave_thread', (threadId) => {
      if (!threadId) return;
      socket.leave(threadId.toString());
      console.log(`[SOCKET ROOM] Socket ${socket.id} left thread room: ${threadId}`);
    });

    // Handle joining the admin dashboard global lobby
    socket.on('join_admin_lobby', () => {
      const isStaff = ['agent', 'admin', 'superadmin'].includes(socket.user.role);
      if (isStaff) {
        socket.join('admin_lobby');
        console.log(`[SOCKET ROOM] Staff ${socket.user.email} joined admin_lobby`);
      } else {
        console.warn(`[SOCKET WARN] Non-staff user ${socket.user.email} tried to join admin_lobby`);
      }
    });

    // Handle disconnecting
    socket.on('disconnect', () => {
      console.log(`[SOCKET DISCONNECTED] Socket ID: ${socket.id}`);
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
