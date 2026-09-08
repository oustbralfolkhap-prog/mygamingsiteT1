const express = require('express');
const { protect } = require('../middleware/auth');
const User = require('../models/User');
const { SpinReward, AuditLog, WheelSegment } = require('../models/index');
const router = express.Router();

// Helper to fetch active segments, seeds defaults if empty
async function getActiveSegments() {
  let segments = await WheelSegment.find({ isActive: true }).sort({ createdAt: 1 }).lean();
  
  if (segments.length === 0) {
    const defaults = [
      { label: '$1 Free Play', value: 1, type: 'freeplay', color: '#2A203D', probability: 20 },
      { label: '$0 Try Again', value: 0, type: 'no_prize', color: '#38342b', probability: 20 },
      { label: '$3 Free Play', value: 3, type: 'freeplay', color: '#D4AF37', probability: 15 },
      { label: '$0 Try Again', value: 0, type: 'no_prize', color: '#38342b', probability: 15 },
      { label: '$5 Free Play', value: 5, type: 'freeplay', color: '#5D03CA', probability: 10 },
      { label: '$0 Try Again', value: 0, type: 'no_prize', color: '#38342b', probability: 10 },
      { label: '$10 Mega Win', value: 10, type: 'freeplay', color: '#B8860B', probability: 5 },
      { label: '$0 Try Again', value: 0, type: 'no_prize', color: '#38342b', probability: 5 }
    ];
    segments = await WheelSegment.create(defaults);
  }
  
  return segments;
}

// ─── Get Active Wheel Segments (public) ────────────────────────────────────────
// Unauthenticated on purpose: a visitor should see the site's real,
// admin-configured prizes on the wheel before logging in, not a hardcoded
// placeholder that doesn't match what they'd actually win.
router.get('/segments', async (req, res) => {
  try {
    const segments = await getActiveSegments();
    res.json({ success: true, data: segments });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Get Spin Eligibility & Catalog ──────────────────────────────────────────
router.get('/eligibility', protect, async (req, res) => {
  try {
    const user = req.user;
    if (user.checkAndResetSpins()) {
      await user.save();
    }

    const spinsLeft = user.getSpinsLeft();
    const todayRewards = await SpinReward.find({
      userId: user._id,
      spinDate: { $gte: new Date().setHours(0, 0, 0, 0) }
    }).lean();

    const todayEarnings = todayRewards.reduce((sum, r) => sum + r.rewardValue, 0);
    const bestSpin = await SpinReward.findOne({ userId: user._id }).sort({ rewardValue: -1 }).lean();

    const activeSegments = await getActiveSegments();

    const nextResetAt = user.lastSpinDate
      ? new Date(new Date(user.lastSpinDate).getTime() + 24 * 60 * 60 * 1000).toISOString()
      : new Date().toISOString();

    res.json({
      success: true,
      data: {
        spinsLeft,
        spinsTotal: 1,
        spinsUsed: spinsLeft === 1 ? 0 : 1,
        spinStreak: user.spinStreak,
        todayEarnings,
        bestSpin: bestSpin?.rewardValue || 0,
        nextResetAt,
        segments: activeSegments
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
    const user = req.user;
    user.checkAndResetSpins();

    if (user.getSpinsLeft() <= 0) {
      const nextResetAt = user.lastSpinDate
        ? new Date(new Date(user.lastSpinDate).getTime() + 24 * 60 * 60 * 1000).toISOString()
        : new Date().toISOString();
      return res.status(400).json({
        success: false,
        message: 'You can only spin the wheel once every 24 hours.',
        nextResetAt
      });
    }

    const activeSegments = await getActiveSegments();
    if (activeSegments.length === 0) {
      return res.status(400).json({ success: false, message: 'No spin prizes are currently configured.' });
    }

    // Weighted random selection algorithm
    const totalWeight = activeSegments.reduce((sum, s) => sum + (s.probability || 1), 0);
    let rand = Math.random() * totalWeight;
    let selectedSegment = activeSegments[0];
    let segmentIndex = 0;

    for (let i = 0; i < activeSegments.length; i++) {
      rand -= (activeSegments[i].probability || 1);
      if (rand <= 0) {
        selectedSegment = activeSegments[i];
        segmentIndex = i;
        break;
      }
    }

    // Increment spins used
    user.dailySpinsUsed += 1;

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
    if (selectedSegment.type === 'freeplay') {
      user.freeplayBalance += selectedSegment.value;
      user.vipPoints += Math.floor(selectedSegment.value * 10); // 10 VIP points per $1 free play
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
        spinsLeft: user.getSpinsLeft(),
        newFreeplayBalance: user.freeplayBalance,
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
