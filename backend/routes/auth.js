const express = require('express');
const passport = require('passport');
const jwt = require('jsonwebtoken');
const { protect } = require('../middleware/auth');
const { AuditLog } = require('../models/index');
const router = express.Router();

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

// ─── Google OAuth ─────────────────────────────────────────────────────────────
router.get('/google', (req, res, next) => {
  const redirect = req.query.redirect || '';
  passport.authenticate('google', {
    scope: ['profile', 'email'],
    state: redirect
  })(req, res, next);
});

router.get('/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: `${process.env.FRONTEND_URL}/login?error=auth_failed` }),
  async (req, res) => {
    try {
      const token = generateToken(req.user._id);

      await AuditLog.create({
        actorId: req.user._id,
        actorEmail: req.user.email,
        action: 'USER_LOGIN',
        entityType: 'User',
        entityId: req.user._id,
        metadata: { provider: 'google', isNewUser: req.user.isNewUser },
        ipAddress: req.ip,
        status: 'success'
      });

      // Redirect to frontend or admin with token
      const state = req.query.state || '';
      let redirectUrl;

      // Security check: Only allow redirects to local development origins or process.env.FRONTEND_URL
      const allowedOrigins = [
        'http://localhost:5173',
        'http://localhost:5174',
        process.env.FRONTEND_URL
      ];

      const isAllowed = allowedOrigins.some(origin => {
        if (!origin) return false;
        return state.startsWith(origin);
      });

      if (state && isAllowed) {
        // Append token and isNew parameters to the dynamic redirect URL
        const separator = state.includes('?') ? '&' : '?';
        redirectUrl = `${state}${separator}token=${token}&isNew=${req.user.isNewUser}`;
      } else {
        redirectUrl = `${process.env.FRONTEND_URL}/auth/callback?token=${token}&isNew=${req.user.isNewUser}`;
      }

      res.redirect(redirectUrl);
    } catch (error) {
      console.error('OAuth Callback Error:', error);
      const state = req.query.state || '';
      let errorRedirect;
      if (state && (state.startsWith('http://localhost:5173') || state.startsWith('http://localhost:5174'))) {
        try {
          const urlObj = new URL(state);
          errorRedirect = `${urlObj.origin}/login?error=server_error`;
        } catch {
          errorRedirect = `${process.env.FRONTEND_URL}/login?error=server_error`;
        }
      } else {
        errorRedirect = `${process.env.FRONTEND_URL}/login?error=server_error`;
      }
      res.redirect(errorRedirect);
    }
  }
);

// ─── Get Current User ─────────────────────────────────────────────────────────
router.get('/me', protect, async (req, res) => {
  try {
    // Generate/Correct Gravatar fallback if avatar is not set or Google avatar is expired
    if (!req.user.avatar || !req.user.avatar.trim() || req.user.avatar.startsWith('https://lh3.googleusercontent.com')) {
      const crypto = require('crypto');
      const md5Hash = crypto.createHash('md5').update(req.user.email.trim().toLowerCase()).digest('hex');
      req.user.avatar = `https://www.gravatar.com/avatar/${md5Hash}?d=identicon&s=200`;
      await req.user.save();
    }

    res.json({
      success: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        avatar: req.user.avatar,
        role: req.user.role,
        vipTier: req.user.vipTier,
        vipPoints: req.user.vipPoints,
        depositBalance: req.user.depositBalance,
        freeplayBalance: req.user.freeplayBalance,
        dailySpinsUsed: req.user.dailySpinsUsed,
        dailySpinsTotal: req.user.dailySpinsTotal,
        spinStreak: req.user.spinStreak,
        isNewUser: req.user.isNewUser,
        createdAt: req.user.createdAt
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Logout ───────────────────────────────────────────────────────────────────
router.post('/logout', protect, async (req, res) => {
  await AuditLog.create({
    actorId: req.user._id,
    actorEmail: req.user.email,
    action: 'USER_LOGOUT',
    entityType: 'User',
    entityId: req.user._id,
    status: 'success'
  });

  res.json({ success: true, message: 'Logged out successfully' });
});

module.exports = router;
