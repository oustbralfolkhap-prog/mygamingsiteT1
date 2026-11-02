const { Notification } = require('../models/index');
const User = require('../models/User');
const { getIO } = require('./socket');

// Writes a persisted Notification (so it's still there if the player wasn't
// connected when it happened) and, if they currently are connected, pushes it
// live over their personal socket room (see config/socket.js) along with a
// fresh account snapshot -- this is what lets the frontend update the
// wallet/nav balances (and vipTier/status, for the notification types that
// touch those) and show the bell's unread badge without a refresh.
// Never throws: a failed push (e.g. socket.io not initialized yet, or a
// transient emit error) must never block the admin action that triggered it.
async function notifyUser(userId, { type, tone = 'info', title, message, amount }) {
  const notification = await Notification.create({ userId, type, tone, title, message, amount });

  try {
    const io = getIO();
    io.to(userId.toString()).emit('notification', notification);

    const user = await User.findById(userId).select('depositBalance freeplayBalance vipTier status').lean();
    if (user) {
      io.to(userId.toString()).emit('balance_update', {
        depositBalance: user.depositBalance,
        freeplayBalance: user.freeplayBalance,
        vipTier: user.vipTier,
        status: user.status
      });
    }
  } catch (e) {
    console.error('[NOTIFY ERROR]', e.message);
  }

  return notification;
}

module.exports = { notifyUser };
