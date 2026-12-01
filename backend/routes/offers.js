const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const User = require('../models/User');
const { ScoreTransaction, AuditLog } = require('../models/index');
const { sendSignupBonusReminderEmail, sendReengagementEmail } = require('../config/mail');
const router = express.Router();

router.use(protect);
router.use(requirePermission('offers'));

const DEFAULT_INACTIVITY_DAYS = 2;

// Registered, non-guest, active players who have never made a deposit --
// candidates for a "your signup bonus is still available" nudge.
async function getNoDepositSegment() {
  return User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active',
    depositCount: { $lte: 0 }
  }).select('_id name email createdAt').sort({ createdAt: -1 }).lean();
}

// Players who have deposited AND played at least once, but whose most
// recent activity (login or in-game balance transaction) is older than the
// given window -- candidates for a "come back, games are hitting" nudge.
async function getInactiveSegment(days) {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const depositedUserIds = await User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active',
    depositCount: { $gt: 0 }
  }).distinct('_id');

  if (depositedUserIds.length === 0) return [];

  const lastPlayedRows = await ScoreTransaction.aggregate([
    { $match: { userId: { $in: depositedUserIds } } },
    { $group: { _id: '$userId', lastPlayedAt: { $max: '$createdAt' } } }
  ]);

  if (lastPlayedRows.length === 0) return [];

  const lastPlayedMap = new Map(lastPlayedRows.map(r => [String(r._id), r.lastPlayedAt]));
  const users = await User.find({ _id: { $in: lastPlayedRows.map(r => r._id) } })
    .select('_id name email lastLogin')
    .lean();

  return users
    .map(u => {
      const lastPlayedAt = lastPlayedMap.get(String(u._id));
      const lastLogin = u.lastLogin ? new Date(u.lastLogin) : null;
      const lastActivityAt = lastLogin && lastLogin > lastPlayedAt ? lastLogin : lastPlayedAt;
      return { _id: u._id, name: u.name, email: u.email, lastActivityAt };
    })
    .filter(u => u.lastActivityAt < cutoff)
    .sort((a, b) => a.lastActivityAt - b.lastActivityAt);
}

async function resolveSegment(segment, days) {
  if (segment === 'no_deposit') return getNoDepositSegment();
  if (segment === 'inactive') return getInactiveSegment(days);
  return null;
}

// ─── Preview a segment ────────────────────────────────────────────────────────
router.get('/segments/:segment', async (req, res) => {
  try {
    const { segment } = req.params;
    const days = parseInt(req.query.days, 10) || DEFAULT_INACTIVITY_DAYS;

    const users = await resolveSegment(segment, days);
    if (users === null) {
      return res.status(400).json({ success: false, message: 'Unknown segment.' });
    }

    res.json({ success: true, data: { segment, days, count: users.length, users: users.slice(0, 200) } });
  } catch (error) {
    console.error('[Offers] Failed to load segment:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Send an offer email to everyone currently in a segment ──────────────────
router.post('/send', async (req, res) => {
  try {
    const { segment, days } = req.body;
    const effectiveDays = parseInt(days, 10) || DEFAULT_INACTIVITY_DAYS;

    const users = await resolveSegment(segment, effectiveDays);
    if (users === null) {
      return res.status(400).json({ success: false, message: 'Unknown segment.' });
    }
    if (users.length === 0) {
      return res.json({ success: true, data: { sentCount: 0, failedCount: 0 } });
    }

    const sendFn = segment === 'no_deposit' ? sendSignupBonusReminderEmail : sendReengagementEmail;

    let sentCount = 0;
    let failedCount = 0;
    for (const u of users) {
      try {
        await sendFn(u.email, u.name);
        sentCount++;
      } catch (e) {
        failedCount++;
        console.error(`[Offers] Failed to send to ${u.email}:`, e.message);
      }
    }

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'SEND_OFFER_EMAIL',
      entityType: 'Offer',
      metadata: { segment, days: segment === 'inactive' ? effectiveDays : undefined, recipientCount: users.length, sentCount, failedCount },
      status: 'success'
    });

    res.json({ success: true, data: { sentCount, failedCount } });
  } catch (error) {
    console.error('[Offers] Failed to send offer:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
