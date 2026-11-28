const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const User = require('../models/User');
const { BonusSettings, Referral, ScoreTransaction } = require('../models/index');
const { generateUniqueReferralCode } = require('../config/referral');
const { getCached, setCached, invalidate } = require('../config/simpleCache');
const router = express.Router();

// ─── Public: current bonus rates (for marketing copy like the homepage hero
// and the deposit/referral promo banner) ───────────────────────────────────
// Unauthenticated on purpose, same reasoning as GET /spin/segments: a
// logged-out visitor should see the real, admin-configured rate as part of
// the pitch to sign up, not a hardcoded number that can drift out of sync
// with what actually gets credited.
router.get('/public-settings', async (req, res) => {
  try {
    const cached = getCached('bonus:public-settings');
    if (cached) return res.json({ success: true, data: cached });

    const settings = await BonusSettings.getSettings();
    const data = {
      depositBonusEnabled: settings.depositBonusEnabled,
      depositBonusPercent: settings.depositBonusPercent,
      referralBonusEnabled: settings.referralBonusEnabled,
      referralBonusPercent: settings.referralBonusPercent
    };
    setCached('bonus:public-settings', data, 60_000);
    res.json({ success: true, data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Player: my referral code, link, and stats ─────────────────────────────────
router.get('/my-referral', protect, async (req, res) => {
  try {
    let referralCode = req.user.referralCode;
    // Lazily backfill for any account created before this feature existed --
    // avoids a one-off migration script touching every existing user.
    if (!referralCode) {
      referralCode = await generateUniqueReferralCode();
      await User.findByIdAndUpdate(req.user._id, { referralCode });
    }

    const referrals = await Referral.find({ referrerId: req.user._id })
      .populate('referredUserId', 'name username')
      .sort({ createdAt: -1 })
      .lean();

    const totalEarned = referrals.reduce((sum, r) => sum + (r.bonusAmount || 0), 0);
    const settings = await BonusSettings.getSettings();

    res.json({
      success: true,
      data: {
        referralCode,
        referralBonusEnabled: settings.referralBonusEnabled,
        referralBonusPercent: settings.referralBonusPercent,
        totalReferred: referrals.length,
        totalCompleted: referrals.filter(r => r.status === 'completed').length,
        totalEarned,
        referrals: referrals.map(r => ({
          _id: r._id,
          name: r.referredUserId?.name || 'Unknown',
          status: r.status,
          bonusAmount: r.bonusAmount || 0,
          createdAt: r.createdAt,
          completedAt: r.completedAt
        }))
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Admin: get bonus settings ──────────────────────────────────────────────────
router.get('/settings', protect, requirePermission('bonuses'), async (req, res) => {
  try {
    const settings = await BonusSettings.getSettings();
    res.json({ success: true, data: settings });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Admin: update bonus settings ───────────────────────────────────────────────
router.patch('/settings', protect, requirePermission('bonuses'), async (req, res) => {
  try {
    const { depositBonusEnabled, depositBonusPercent, referralBonusEnabled, referralBonusPercent } = req.body;

    const update = { updatedBy: req.user._id };
    if (depositBonusEnabled !== undefined) update.depositBonusEnabled = !!depositBonusEnabled;
    if (referralBonusEnabled !== undefined) update.referralBonusEnabled = !!referralBonusEnabled;
    if (depositBonusPercent !== undefined) {
      const n = Number(depositBonusPercent);
      if (isNaN(n) || n < 0) return res.status(400).json({ success: false, message: 'Deposit bonus percent must be a non-negative number.' });
      update.depositBonusPercent = n;
    }
    if (referralBonusPercent !== undefined) {
      const n = Number(referralBonusPercent);
      if (isNaN(n) || n < 0) return res.status(400).json({ success: false, message: 'Referral bonus percent must be a non-negative number.' });
      update.referralBonusPercent = n;
    }

    await BonusSettings.getSettings(); // ensure the singleton exists before updating
    const settings = await BonusSettings.findByIdAndUpdate('singleton', update, { new: true });
    invalidate('bonus:public-settings');
    res.json({ success: true, data: settings });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Admin: list referrals (audit view) ─────────────────────────────────────────
router.get('/referrals', protect, requirePermission('bonuses'), async (req, res) => {
  try {
    const { status } = req.query;
    const query = {};
    if (status && ['pending', 'completed'].includes(status)) query.status = status;

    const referrals = await Referral.find(query)
      .sort({ createdAt: -1 })
      .limit(200)
      .populate('referrerId', 'name username email')
      .populate('referredUserId', 'name username email')
      .lean();

    res.json({ success: true, data: referrals });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Admin: summary stats ───────────────────────────────────────────────────────
router.get('/stats', protect, requirePermission('bonuses'), async (req, res) => {
  try {
    const referrals = await Referral.find().select('status bonusAmount').lean();
    const totalReferralBonusPaid = referrals.reduce((sum, r) => sum + (r.bonusAmount || 0), 0);
    const completedReferrals = referrals.filter(r => r.status === 'completed').length;

    const depositBonusUsers = await User.countDocuments({ hasReceivedDepositBonus: true });
    const depositBonusTxns = await ScoreTransaction.find({ type: 'deposit_bonus' }).select('amount').lean();
    const totalDepositBonusPaid = depositBonusTxns.reduce((sum, t) => sum + t.amount, 0);

    res.json({
      success: true,
      data: {
        totalReferrals: referrals.length,
        completedReferrals,
        totalReferralBonusPaid,
        depositBonusUsers,
        totalDepositBonusPaid
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
