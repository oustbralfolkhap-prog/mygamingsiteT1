const express = require('express');
const { GameCredential, WithdrawalRequest } = require('../models/index');
const { getCached, setCached } = require('../config/simpleCache');
const router = express.Router();

// ─── Public: real figures for homepage marketing copy ──────────────────────────
// Unauthenticated -- these back the hero section's "platforms live" and "paid
// out this month" stats, which need to be true numbers (not hardcoded
// marketing copy) since they're specific, checkable claims rather than
// cosmetic social proof.
router.get('/public-home', async (req, res) => {
  try {
    // Short TTL and no explicit invalidation hook (unlike games/bonus-settings)
    // -- paidOutThisMonth changes continuously as withdrawals get approved
    // throughout the day, so there's no single admin write to invalidate on.
    // A vanity marketing stat being up to 30s stale is fine.
    const cached = getCached('stats:public-home');
    if (cached) return res.json({ success: true, data: cached });

    const gameCount = await GameCredential.countDocuments({ status: 'active' });

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const paidOutAgg = await WithdrawalRequest.aggregate([
      { $match: { status: 'approved', processedAt: { $gte: startOfMonth } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const paidOutThisMonth = paidOutAgg[0]?.total || 0;

    const data = { gameCount, paidOutThisMonth };
    setCached('stats:public-home', data, 30_000);
    res.json({ success: true, data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
