const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { resolveClientIp } = require('../config/resolveClientIp');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized, no token' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // password is intentionally excluded here -- routes that need it (e.g.
    // verifying the current password before a change) do their own targeted
    // lookup rather than carrying the hash on every single protected request.
    req.user = await User.findById(decoded.id).select('_id name email role permissions status avatar isEmailVerified vipTier vipPoints lifetimeDepositTotal lifetimeXP totalWagered username firstName lastName age gender authProvider depositBalance bonusBalance spinsAvailable spinStreak lastSpinDate isNewUser createdAt tokenVersion kycStatus hasReceivedDepositBonus referralCode referredBy lastCappedWithdrawalAt walletWithdrawPrincipal lastSeenAt');

    if (!req.user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    // A still-valid JWT issued before an admin banned/suspended this account
    // must stop working immediately, not just on its next natural
    // login/expiry -- otherwise the ban/suspend admin action does nothing
    // for up to the token's full life.
    if (req.user.status === 'banned') {
      return res.status(403).json({ success: false, message: 'This account has been banned.' });
    }
    if (req.user.status === 'suspended') {
      return res.status(403).json({ success: false, message: 'This account has been suspended. Contact support for assistance.' });
    }

    // Reject tokens issued before the account's last logout/password change —
    // otherwise a stolen token keeps working for its full 7-day life
    // regardless of what the real user does to try to secure their account.
    if ((decoded.tokenVersion || 0) !== (req.user.tokenVersion || 0)) {
      return res.status(401).json({ success: false, message: 'Session expired, please log in again' });
    }

    // Refreshes the admin IP Security tab's "online now" signal on real
    // traffic, not just at login -- throttled to once per 2 minutes per user
    // so this doesn't turn into a DB write on every single API call. Never
    // awaited: a write here must not add latency to every protected request,
    // and losing one update to a crash/race is harmless (the next request
    // within 2 minutes just writes it again).
    const isStale = !req.user.lastSeenAt || (Date.now() - req.user.lastSeenAt.getTime()) > 2 * 60 * 1000;
    if (isStale) {
      User.updateOne({ _id: req.user._id }, { lastIp: resolveClientIp(req), lastSeenAt: new Date() }).catch(() => {});
    }

    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Not authorized, token invalid' });
  }
};

const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Role '${req.user.role}' is not authorized for this route`
      });
    }
    next();
  };
};

// Granular access check: superadmin always passes (implicit full access,
// never gated by the permissions array); a 'staff' account passes only if
// they hold at least one of the listed permission keys. See
// config/permissions.js for the full catalog.
const requirePermission = (...permissionKeys) => {
  return (req, res, next) => {
    if (req.user.role === 'superadmin') return next();
    const held = req.user.permissions || [];
    if (req.user.role === 'staff' && permissionKeys.some(p => held.includes(p))) {
      return next();
    }
    return res.status(403).json({
      success: false,
      message: `You don't have permission to access this. Required: ${permissionKeys.join(' or ')}.`
    });
  };
};

const optionalAuth = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      req.user = (user && (decoded.tokenVersion || 0) === (user.tokenVersion || 0)) ? user : null;
    } catch (e) {
      req.user = null;
    }
  }

  next();
};

module.exports = { protect, requireRole, requirePermission, optionalAuth };
