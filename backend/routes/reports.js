const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const User = require('../models/User');
const {
  PaymentConfirmation, WithdrawalRequest, ScoreTransaction, GameCredential,
  KycSubmission, ChatThread, ChatMessage, SpinReward
} = require('../models/index');
const { resolvePeriod } = require('../config/adminPeriod');
const router = express.Router();

router.use(protect);

function sumAndCountByStatus(rows) {
  // rows: [{ _id: status, count, total }] -> { [status]: { count, amount } }
  const byStatus = {};
  for (const r of rows) {
    byStatus[r._id] = { count: r.count, amount: r.total };
  }
  return byStatus;
}

// ─── Business Reports ──────────────────────────────────────────────────────────
// One comprehensive snapshot for a given period (today/this week/this month/
// custom range, etc. -- see config/adminPeriod.js), all bucketed to the fixed
// admin timezone (Asia/Karachi) so "today"/"this week" mean the same thing
// regardless of which admin/device is viewing it. Every independent
// aggregation below runs concurrently, same pattern as routes/admin.js's
// /dashboard route.
router.get('/', requirePermission('reports'), async (req, res) => {
  try {
    const { period, from, to } = req.query;
    let range;
    try {
      range = resolvePeriod(period, from, to);
    } catch (e) {
      return res.status(400).json({ success: false, message: e.message });
    }
    const { start, end } = range;
    const dateMatch = { createdAt: { $gte: start, $lt: end } };

    const [
      newPlayers,
      activePlayers,
      depositsByStatus,
      withdrawalsByStatus,
      approvedWithdrawalPayout,
      depositsByMethod,
      withdrawalsByMethod,
      depositsDailyTrend,
      withdrawalsDailyTrend,
      playersDailyTrend,
      gameTxTotals,
      topDepositors,
      bonusTotals,
      spinsGranted,
      kycByStatus,
      newChatThreads,
      chatMessages,
      vipDistribution,
      gameCredentials
    ] = await Promise.all([
      User.countDocuments({ role: 'user', isGuest: { $ne: true }, ...dateMatch }),
      User.countDocuments({ role: 'user', isGuest: { $ne: true }, lastLogin: { $gte: start, $lt: end } }),
      PaymentConfirmation.aggregate([
        { $match: dateMatch },
        { $group: { _id: '$status', count: { $sum: 1 }, total: { $sum: '$amount' } } }
      ]),
      WithdrawalRequest.aggregate([
        { $match: dateMatch },
        { $group: { _id: '$status', count: { $sum: 1 }, total: { $sum: '$amount' } } }
      ]),
      WithdrawalRequest.aggregate([
        { $match: { ...dateMatch, status: 'approved' } },
        { $group: { _id: null, payoutAmount: { $sum: '$payoutAmount' }, feeAmount: { $sum: '$feeAmount' } } }
      ]),
      PaymentConfirmation.aggregate([
        { $match: { ...dateMatch, status: 'approved' } },
        { $group: { _id: '$method', count: { $sum: 1 }, total: { $sum: '$amount' } } },
        { $sort: { total: -1 } }
      ]),
      WithdrawalRequest.aggregate([
        { $match: { ...dateMatch, status: 'approved' } },
        { $group: { _id: '$method', count: { $sum: 1 }, total: { $sum: '$amount' }, feeTotal: { $sum: '$feeAmount' } } },
        { $sort: { total: -1 } }
      ]),
      PaymentConfirmation.aggregate([
        { $match: { ...dateMatch, status: 'approved' } },
        { $group: { _id: { $dateTrunc: { date: '$createdAt', unit: 'day', timezone: 'Asia/Karachi' } }, total: { $sum: '$amount' } } }
      ]),
      WithdrawalRequest.aggregate([
        { $match: { ...dateMatch, status: 'approved' } },
        { $group: { _id: { $dateTrunc: { date: '$createdAt', unit: 'day', timezone: 'Asia/Karachi' } }, total: { $sum: '$payoutAmount' } } }
      ]),
      User.aggregate([
        { $match: { role: 'user', isGuest: { $ne: true }, ...dateMatch } },
        { $group: { _id: { $dateTrunc: { date: '$createdAt', unit: 'day', timezone: 'Asia/Karachi' } }, count: { $sum: 1 } } }
      ]),
      ScoreTransaction.aggregate([
        { $match: { ...dateMatch, type: { $in: ['deposit', 'withdrawal'] } } },
        { $group: { _id: { gameName: '$gameName', type: '$type' }, total: { $sum: '$amount' }, count: { $sum: 1 } } }
      ]),
      PaymentConfirmation.aggregate([
        { $match: { ...dateMatch, status: 'approved' } },
        { $group: { _id: '$userId', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
        { $limit: 10 },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
        { $unwind: '$user' },
        { $project: { _id: 1, total: 1, count: 1, name: '$user.name', email: '$user.email' } }
      ]),
      ScoreTransaction.aggregate([
        { $match: { ...dateMatch, type: { $in: ['deposit_bonus', 'referral_bonus', 'spin_reward'] } } },
        { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }
      ]),
      SpinReward.countDocuments(dateMatch),
      KycSubmission.aggregate([
        { $match: dateMatch },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]),
      ChatThread.countDocuments(dateMatch),
      ChatMessage.countDocuments(dateMatch),
      User.aggregate([
        { $match: { role: 'user', isGuest: { $ne: true } } },
        { $group: { _id: '$vipTier', count: { $sum: 1 } } }
      ]),
      GameCredential.find().select('gameName gameDisplayName').lean()
    ]);

    const gameNameToDisplay = Object.fromEntries(gameCredentials.map(g => [g.gameName, g.gameDisplayName]));

    const depositsStatusMap = sumAndCountByStatus(depositsByStatus);
    const withdrawalsStatusMap = sumAndCountByStatus(withdrawalsByStatus);
    const approvedDepositsAmount = depositsStatusMap.approved?.amount || 0;
    const approvedWithdrawalsPayout = approvedWithdrawalPayout[0]?.payoutAmount || 0;
    const approvedWithdrawalsFees = approvedWithdrawalPayout[0]?.feeAmount || 0;

    // Merge the three daily trends (deposits/withdrawals/new players) into
    // one array keyed by date so the frontend can plot them on one chart.
    const trendMap = {};
    const toDateKey = (d) => new Date(d).toISOString().slice(0, 10);
    for (const row of depositsDailyTrend) {
      const key = toDateKey(row._id);
      trendMap[key] = trendMap[key] || { date: key, deposits: 0, withdrawals: 0, newPlayers: 0 };
      trendMap[key].deposits = row.total;
    }
    for (const row of withdrawalsDailyTrend) {
      const key = toDateKey(row._id);
      trendMap[key] = trendMap[key] || { date: key, deposits: 0, withdrawals: 0, newPlayers: 0 };
      trendMap[key].withdrawals = row.total;
    }
    for (const row of playersDailyTrend) {
      const key = toDateKey(row._id);
      trendMap[key] = trendMap[key] || { date: key, deposits: 0, withdrawals: 0, newPlayers: 0 };
      trendMap[key].newPlayers = row.count;
    }
    const dailyTrend = Object.values(trendMap).sort((a, b) => a.date.localeCompare(b.date));

    // Reshape the {gameName,type} grouped totals into one row per game.
    const gameRows = {};
    for (const row of gameTxTotals) {
      const { gameName, type } = row._id;
      gameRows[gameName] = gameRows[gameName] || { gameName, gameDisplayName: gameNameToDisplay[gameName] || gameName, loaded: 0, redeemed: 0, loadedCount: 0, redeemedCount: 0 };
      if (type === 'deposit') {
        gameRows[gameName].loaded = row.total;
        gameRows[gameName].loadedCount = row.count;
      } else {
        gameRows[gameName].redeemed = row.total;
        gameRows[gameName].redeemedCount = row.count;
      }
    }
    const topGames = Object.values(gameRows).sort((a, b) => (b.loaded + b.redeemed) - (a.loaded + a.redeemed));

    const bonusMap = Object.fromEntries(bonusTotals.map(b => [b._id, { total: b.total, count: b.count }]));
    const kycMap = Object.fromEntries(kycByStatus.map(k => [k._id, k.count]));

    res.json({
      success: true,
      data: {
        range,
        overview: {
          newPlayers,
          activePlayers,
          deposits: depositsStatusMap,
          withdrawals: withdrawalsStatusMap,
          approvedWithdrawalsPayout,
          approvedWithdrawalsFees,
          netRevenue: approvedDepositsAmount - approvedWithdrawalsPayout
        },
        depositsByMethod: depositsByMethod.map(m => ({ method: m._id, count: m.count, amount: m.total })),
        withdrawalsByMethod: withdrawalsByMethod.map(m => ({ method: m._id, count: m.count, amount: m.total, feeAmount: m.feeTotal })),
        dailyTrend,
        topGames,
        topDepositors: topDepositors.map(d => ({ userId: d._id, name: d.name, email: d.email, amount: d.total, count: d.count })),
        bonuses: {
          depositBonus: bonusMap.deposit_bonus || { total: 0, count: 0 },
          referralBonus: bonusMap.referral_bonus || { total: 0, count: 0 },
          spinRewards: bonusMap.spin_reward || { total: 0, count: 0 },
          spinsGranted
        },
        kyc: {
          approved: kycMap.approved || 0,
          rejected: kycMap.rejected || 0,
          pending: kycMap.pending || 0
        },
        chat: { newThreads: newChatThreads, messages: chatMessages },
        vipDistribution: vipDistribution.map(v => ({ tier: v._id, count: v.count }))
      }
    });
  } catch (error) {
    console.error('[Reports] Failed to generate report:', error.message);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
