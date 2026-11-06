const express = require('express');
const { GameCredential, WithdrawalRequest } = require('../models/index');
const router = express.Router();

// ─── Public: real figures for homepage marketing copy ──────────────────────────
// Unauthenticated -- these back the hero section's "platforms live" and "paid
// out this month" stats, which need to be true numbers (not hardcoded
// marketing copy) since they're specific, checkable claims rather than
// cosmetic social proof.
router.get('/public-home', async (req, res) => {
  try {
    const gameCount = await GameCredential.countDocuments({ status: 'active' });

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const paidOutAgg = await WithdrawalRequest.aggregate([
      { $match: { status: 'approved', processedAt: { $gte: startOfMonth } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const paidOutThisMonth = paidOutAgg[0]?.total || 0;

    res.json({ success: true, data: { gameCount, paidOutThisMonth } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
