const { Notification } = require('../models/index');
const User = require('../models/User');
const { getIO, emitWithDiagnostics } = require('./socket');

// Pushes a fresh account snapshot (balances/vipTier/status) to a user's
// personal socket room, with no Notification record and no bell/banner/
// sound -- used when something changes their balance but shouldn't be
// announced to them (e.g. an admin silently deducting balance). Never
// throws: a failed push must never block the admin action that triggered it.
async function pushBalanceUpdate(userId) {
  try {
    const io = getIO();
    const user = await User.findById(userId).select('depositBalance bonusBalance vipTier lifetimeDepositTotal lifetimeXP walletWithdrawPrincipal status spinsAvailable').lean();
    if (user) {
      io.to(userId.toString()).emit('balance_update', {
        depositBalance: user.depositBalance,
        bonusBalance: user.bonusBalance,
        vipTier: user.vipTier,
        lifetimeDepositTotal: user.lifetimeDepositTotal,
        lifetimeXP: user.lifetimeXP,
        walletWithdrawPrincipal: user.walletWithdrawPrincipal,
        status: user.status,
        spinsAvailable: user.spinsAvailable
      });
    }
  } catch (e) {
    console.error('[NOTIFY ERROR]', e.message);
  }
}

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
    await emitWithDiagnostics(userId.toString(), 'notification', notification);
  } catch (e) {
    console.error('[NOTIFY ERROR]', e.message);
  }
  await pushBalanceUpdate(userId);

  return notification;
}

module.exports = { notifyUser, pushBalanceUpdate };
