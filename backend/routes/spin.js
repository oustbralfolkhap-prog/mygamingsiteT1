const express = require('express');
const { protect } = require('../middleware/auth');
const User = require('../models/User');
const { SpinReward, AuditLog, ScoreTransaction } = require('../models/index');
const { SPIN_SEGMENTS } = require('../config/spinSegments');
const router = express.Router();

// ─── Get Spin Eligibility ─────────────────────────────────────────────────────
router.get('/eligibility', protect, async (req, res) => {
  try {
    const user = req.user;

    // Independent reads (today's rewards vs. all-time best), run concurrently
    // instead of one after another -- halves this route's DB wait time.
    const [todayRewards, bestSpin] = await Promise.all([
      SpinReward.find({
        userId: user._id,
        spinDate: { $gte: new Date().setHours(0, 0, 0, 0) }
      }).lean(),
      SpinReward.findOne({ userId: user._id }).sort({ rewardValue: -1 }).lean()
    ]);

    const todayEarnings = todayRewards.reduce((sum, r) => sum + r.rewardValue, 0);

    res.json({
      success: true,
      data: {
        spinsAvailable: user.spinsAvailable || 0,
        spinStreak: user.spinStreak,
        todayEarnings,
        bestSpin: bestSpin?.rewardValue || 0
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Perform Spin ─────────────────────────────────────────────────────────────
router.post('/spin', protect, async (req, res) => {
  try {
    // Atomically claim one spin credit -- spins are now a banked resource
    // (signup bonus, 1 per approved deposit, or an admin grant) rather than
    // a once-a-day boolean, so this needs the same race-proof conditional
    // update used elsewhere in this codebase for anything spend-once.
    const user = await User.findOneAndUpdate(
      { _id: req.user._id, spinsAvailable: { $gte: 1 } },
      { $inc: { spinsAvailable: -1 } },
      { new: true }
    );
    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'You have no free spins available. Make a deposit to earn one.'
      });
    }

    // Weighted random selection over the hardcoded catalog -- stays
    // server-side (never trust a client-supplied segment/index) since this
    // is what decides a real-money bonus credit.
    const totalWeight = SPIN_SEGMENTS.reduce((sum, s) => sum + (s.probability || 1), 0);
    let rand = Math.random() * totalWeight;
    let selectedSegment = SPIN_SEGMENTS[0];
    let segmentIndex = 0;

    for (let i = 0; i < SPIN_SEGMENTS.length; i++) {
      rand -= (SPIN_SEGMENTS[i].probability || 1);
      if (rand <= 0) {
        selectedSegment = SPIN_SEGMENTS[i];
        segmentIndex = i;
        break;
      }
    }

    // Update streak
    const today = new Date().toDateString();
    const lastSpin = user.lastSpinDate ? new Date(user.lastSpinDate).toDateString() : null;
    const yesterday = new Date(Date.now() - 86400000).toDateString();

    if (lastSpin === yesterday) {
      user.spinStreak += 1;
    } else if (lastSpin !== today) {
      user.spinStreak = 1;
    }
    user.lastSpinDate = new Date();

    // Credit reward
    if (selectedSegment.type === 'bonus') {
      user.bonusBalance += selectedSegment.value;
      user.vipPoints += Math.floor(selectedSegment.value * 10); // 10 VIP points per $1 bonus
    } else if (selectedSegment.type === 'points') {
      user.vipPoints += selectedSegment.value;
    }

    await user.save();

    // Save spin record
    const spinRecord = await SpinReward.create({
      userId: user._id,
      rewardType: selectedSegment.type,
      rewardValue: selectedSegment.value,
      segmentLabel: selectedSegment.label,
      status: 'credited'
    });

    // ScoreTransaction's 'spin_reward' type already existed (and reports.js's
    // bonus breakdown already aggregates it) but nothing ever created one --
    // the admin player page's game-log list reads this collection, so wins
    // were invisible to staff even though SpinReward tracked them fine.
    if (selectedSegment.type === 'bonus') {
      await ScoreTransaction.create({
        userId: user._id,
        amount: selectedSegment.value,
        type: 'spin_reward',
        reference: String(spinRecord._id),
        status: 'completed',
        notes: `Daily Spin win: ${selectedSegment.label}`
      });
    }

    await AuditLog.create({
      actorId: user._id,
      actorEmail: user.email,
      action: 'SPIN_WHEEL',
      entityType: 'SpinReward',
      entityId: spinRecord._id,
      metadata: { 
        segment: {
          label: selectedSegment.label,
          value: selectedSegment.value,
          type: selectedSegment.type
        }, 
        segmentIndex 
      },
      status: 'success'
    });

    res.json({
      success: true,
      data: {
        segmentIndex,
        segment: {
          label: selectedSegment.label,
          value: selectedSegment.value,
          type: selectedSegment.type,
          color: selectedSegment.color
        },
        spinsAvailable: user.spinsAvailable,
        newBonusBalance: user.bonusBalance,
        spinId: spinRecord._id
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Spin History ─────────────────────────────────────────────────────────────
router.get('/history', protect, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const history = await SpinReward.find({ userId: req.user._id })
      .sort({ spinDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await SpinReward.countDocuments({ userId: req.user._id });

    res.json({
      success: true,
      data: history,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
