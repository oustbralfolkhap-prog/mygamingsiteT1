const express = require('express');
const jwt = require('jsonwebtoken');
const { protect } = require('../middleware/auth');
const financialLimiter = require('../middleware/financialLimiter');
const User = require('../models/User');
const { ScoreTransaction, AuditLog, Notification } = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
const { TIERS } = require('../config/tiers');
const { validatePassword } = require('../config/passwordPolicy');
const { validateUsername } = require('../config/usernamePolicy');
const router = express.Router();

// Backs the player-facing /tiers page -- the matrix itself is static
// (config/tiers.js), bundled here with the current user's live progress so
// the page needs exactly one request. auth.user.vipTier/lifetimeDepositTotal
// (from GET /auth/me and the live balance_update socket snapshot) are the
// reactive source of truth after this initial load, not this response.
router.get('/tiers', protect, async (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        tiers: TIERS,
        currentTier: req.user.vipTier,
        lifetimeDepositTotal: req.user.lifetimeDepositTotal
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Freeplay -> Deposit conversion rule: a $10 minimum freeplay stake converts
// at a flat 10% rate (so $10 freeplay becomes $1 real/withdrawable deposit
// balance). Kept as named constants (rather than inline magic numbers) so the
// rule reads clearly at both call sites below and is easy to tune later.
const FREEPLAY_CONVERSION_MIN = 10;
const FREEPLAY_CONVERSION_RATE = 0.10;

router.get('/profile', protect, async (req, res) => {
  try {
    const user = req.user;
    res.json({ success: true, data: user });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.patch('/profile', protect, async (req, res) => {
  try {
    const { name, avatar, password, confirmPassword, currentPassword, firstName, lastName, age, gender, username } = req.body;
    const user = req.user;
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (name !== undefined) user.name = name;
    
    if (avatar !== undefined) {
      if (avatar.startsWith('data:image')) {
        user.avatar = await uploadImage(avatar, 'avatars');
      } else {
        user.avatar = avatar;
      }
    }
    
    if (firstName !== undefined) user.firstName = firstName;
    if (lastName !== undefined) user.lastName = lastName;
    
    if (age !== undefined && age !== null && age !== '') {
      const parsedAge = parseInt(age);
      if (isNaN(parsedAge) || parsedAge < 18 || parsedAge >= 100) {
        return res.status(400).json({ success: false, message: 'Age must be 18 years or older and less than 100.' });
      }
      user.age = parsedAge;
    }

    if (gender !== undefined && gender !== '') {
      const validGenders = ['Male', 'Female', 'Prefer Not To Say'];
      if (!validGenders.includes(gender)) {
        return res.status(400).json({ success: false, message: 'Please select a valid gender.' });
      }
      user.gender = gender;
    }

    if (username !== undefined && username.trim()) {
      const trimmedUsername = username.trim().toLowerCase();
      // If the user already has a username set, reject any attempt to change it
      if (user.username && user.username !== trimmedUsername) {
        return res.status(400).json({ success: false, message: 'You cannot change your username.' });
      }
      const usernameError = validateUsername(trimmedUsername);
      if (usernameError) {
        return res.status(400).json({ success: false, message: usernameError });
      }
      const existingUser = await User.findOne({
        username: trimmedUsername,
        _id: { $ne: req.user._id }
      }, '_id').lean();
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'Username is already taken.' });
      }
      user.username = trimmedUsername;
    }
    
    let passwordChanged = false;
    if (password !== undefined && password.trim()) {
      const passwordError = validatePassword(password);
      if (passwordError) {
        return res.status(400).json({ success: false, message: passwordError });
      }
      if (password !== confirmPassword) {
        return res.status(400).json({ success: false, message: 'Password and Confirm Password must match.' });
      }

      // req.user is loaded via a restricted .select() that excludes the
      // password hash (see middleware/auth.js), so a separate lookup is
      // needed to check whether one is already set and, if so, verify it.
      const userWithPassword = await User.findById(user._id).select('password');
      if (userWithPassword.password) {
        if (!currentPassword) {
          return res.status(400).json({ success: false, message: 'Current password is required to set a new one.' });
        }
        const matches = await userWithPassword.matchPassword(currentPassword);
        if (!matches) {
          return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
        }
      }

      user.password = password;
      passwordChanged = true;
      // Invalidate any other previously-issued tokens (e.g. a stolen one) now
      // that the password has changed. A fresh token for THIS session is
      // issued below so the user isn't logged out by their own change.
      user.invalidateTokens();
    }

    await user.save();

    if (passwordChanged) {
      await AuditLog.create({
        actorId: user._id,
        actorEmail: user.email,
        action: 'USER_PASSWORD_CHANGE',
        entityType: 'User',
        entityId: user._id,
        status: 'success'
      });
    }

    const userObj = user.toObject();
    delete userObj.password;

    const responseBody = { success: true, data: userObj };
    if (passwordChanged) {
      responseBody.token = jwt.sign({ id: user._id, tokenVersion: user.tokenVersion }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d'
      });
    }

    res.json(responseBody);

  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Converts a chunk of the caller's freeplay balance into real, withdrawable
// deposit balance. Requires at least $10 freeplay to convert and pays out at
// a flat 10% rate (e.g. converting $10 freeplay credits $1 deposit).
router.post('/convert-freeplay', protect, financialLimiter, async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount < FREEPLAY_CONVERSION_MIN) {
      return res.status(400).json({
        success: false,
        message: `You need at least $${FREEPLAY_CONVERSION_MIN.toFixed(2)} freeplay balance to convert.`
      });
    }

    const creditAmount = Number((amount * FREEPLAY_CONVERSION_RATE).toFixed(2));

    // Atomically check-and-deduct so two concurrent conversion requests can't
    // both pass a balance check read earlier and double-spend the same funds.
    const debited = await User.findOneAndUpdate(
      { _id: req.user._id, freeplayBalance: { $gte: amount } },
      { $inc: { freeplayBalance: -amount, depositBalance: creditAmount } },
      { new: true }
    );
    if (!debited) {
      return res.status(400).json({ success: false, message: 'Insufficient freeplay balance for that amount.' });
    }

    await ScoreTransaction.create({
      userId: req.user._id,
      amount: creditAmount,
      type: 'bonus',
      notes: `Converted $${amount.toFixed(2)} freeplay to $${creditAmount.toFixed(2)} deposit balance (10% rate).`,
      status: 'completed'
    });

    res.json({
      success: true,
      data: {
        convertedAmount: amount,
        creditedAmount: creditAmount,
        depositBalance: debited.depositBalance,
        freeplayBalance: debited.freeplayBalance
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.get('/transactions', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    // A manual admin debit is deliberately silent to the player (no
    // notification is sent for one either -- see config/notifications.js's
    // callers in the balance-adjustment route) so it must not leak out via
    // their activity history either, or the silence is pointless.
    const query = { userId: req.user._id, type: { $ne: 'admin_debit' } };
    const transactions = await ScoreTransaction.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();
    const total = await ScoreTransaction.countDocuments(query);
    res.json({ success: true, data: transactions, pagination: { page, limit, total } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Notifications (deposit/withdrawal approved/rejected, etc.) ───────────────
// Live delivery happens over the socket (see config/notifications.js); this is
// what backs the notification bell's dropdown and lets the unread count
// survive a page reload or a period the user wasn't connected.
router.get('/notifications', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const [notifications, unreadCount, total] = await Promise.all([
      Notification.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      Notification.countDocuments({ userId: req.user._id, isRead: false }),
      // Total (read + unread) -- separate from unreadCount above (which
      // drives the bell badge) and needed so the dropdown knows whether
      // there's another page left to load on scroll.
      Notification.countDocuments({ userId: req.user._id })
    ]);
    res.json({ success: true, data: notifications, unreadCount, pagination: { page: Number(page), limit: Number(limit), total } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.post('/notifications/read-all', protect, async (req, res) => {
  try {
    await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
