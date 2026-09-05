const express = require('express');
const crypto = require('crypto');
const { protect, requireRole } = require('../middleware/auth');
const User = require('../models/User');
const { 
  PayoutMethod, 
  WithdrawalRequest, 
  PaymentConfirmation, 
  ScoreTransaction, 
  AuditLog,
  SpinReward
} = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
const router = express.Router();

// ─── Player Withdrawal Operations ───

// Get active payout methods available to players
router.get('/payout-methods', protect, async (req, res) => {
  try {
    const methods = await PayoutMethod.find({ isActive: true }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: methods });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Submit a new withdrawal request (Instantly locks user depositBalance)
router.post('/request', protect, async (req, res) => {
  try {
    const { amount, method, receiverTag, receiverName, receiverQrUrl } = req.body;
    const requestedAmount = Number(amount);

    if (isNaN(requestedAmount) || requestedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid withdrawal amount.' });
    }

    const user = req.user;
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Check balance
    if (user.depositBalance < requestedAmount) {
      return res.status(400).json({ 
        success: false, 
        message: `Insufficient deposit balance. You requested $${requestedAmount.toFixed(2)} but only have $${user.depositBalance.toFixed(2)}.`
      });
    }

    // Deduct/Lock balance immediately to prevent double spending
    user.depositBalance -= requestedAmount;
    await user.save();

    const ticketId = `WD-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;

    const uploadedQrUrl = receiverQrUrl && receiverQrUrl.startsWith('data:image')
      ? await uploadImage(receiverQrUrl, 'withdrawals')
      : (receiverQrUrl || '');

    const request = await WithdrawalRequest.create({
      userId: req.user._id,
      ticketId,
      amount: requestedAmount,
      method,
      receiverTag,
      receiverName,
      receiverQrUrl: uploadedQrUrl,
      status: 'pending'
    });

    res.status(201).json({ success: true, data: request, currentBalance: user.depositBalance });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get player's personal withdrawal request logs
router.get('/my', protect, async (req, res) => {
  try {
    const requests = await WithdrawalRequest.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, data: requests });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Admin Payout Configurations & Queue ───

// Require admin role for all routes below
router.use(protect, requireRole('admin', 'superadmin'));

// List all active configured payout channels
router.get('/admin/payout-methods', async (req, res) => {
  try {
    const methods = await PayoutMethod.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: methods });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Add a new payout method
router.post('/admin/payout-methods', async (req, res) => {
  try {
    const { type, name } = req.body;
    const method = await PayoutMethod.create({ type, name, isActive: true });
    res.status(201).json({ success: true, data: method });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete/Toggle a payout method
router.delete('/admin/payout-methods/:id', async (req, res) => {
  try {
    await PayoutMethod.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Payout method removed successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// List all players' withdrawal request queue
router.get('/admin/requests', async (req, res) => {
  try {
    const { status } = req.query;
    const query = status ? { status } : {};
    
    const requests = await WithdrawalRequest.find(query)
      .sort({ createdAt: -1 })
      .limit(200)
      .populate('userId', 'name username vipTier')
      .populate('processedBy', 'name email')
      .lean();

    res.json({ success: true, data: requests });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get specific player's dossier audit report
router.get('/admin/user-report/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Run all aggregation and fetch queries in parallel
    const [depositAggregate, withdrawalAggregate, gameStats, spinAggregates, recentSpins, recentDeposits, recentWithdrawals] = await Promise.all([
      // Calculate total deposits (completed P2P confirmations)
      PaymentConfirmation.aggregate([
        { $match: { userId: user._id, status: 'approved' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      // Calculate total withdrawals (completed P2P requests)
      WithdrawalRequest.aggregate([
        { $match: { userId: user._id, status: 'approved' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      // Aggregate Game platform Net Profit/Loss from ScoreTransactions
      ScoreTransaction.aggregate([
        { $match: { userId: user._id, gameName: { $exists: true, $ne: null } } },
        {
          $group: {
            _id: '$gameName',
            totalLoaded: { $sum: { $cond: [{ $eq: ['$type', 'deposit'] }, '$amount', 0] } },
            totalRedeemed: { $sum: { $cond: [{ $eq: ['$type', 'withdrawal'] }, '$amount', 0] } },
            count: { $sum: 1 }
          }
        }
      ]),
      // Calculate Spin Rewards aggregates
      SpinReward.aggregate([
        { $match: { userId: user._id } },
        {
          $group: {
            _id: '$rewardType',
            totalValue: { $sum: '$rewardValue' },
            count: { $sum: 1 }
          }
        }
      ]),
      // Fetch user's recent spin rewards
      SpinReward.find({ userId: user._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      // Fetch user's recent P2P deposits
      PaymentConfirmation.find({ userId: user._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('reviewedBy', 'name email')
        .lean(),
      // Fetch user's recent P2P withdrawals
      WithdrawalRequest.find({ userId: user._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('processedBy', 'name email')
        .lean()
    ]);

    const totalDeposits = depositAggregate[0]?.total || 0;
    const totalWithdrawals = withdrawalAggregate[0]?.total || 0;

    const gameRecords = gameStats.map(stat => ({
      gameName: stat._id,
      totalLoaded: stat.totalLoaded,
      totalRedeemed: stat.totalRedeemed,
      netProfit: stat.totalRedeemed - stat.totalLoaded,
      count: stat.count
    }));

    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          vipTier: user.vipTier,
          depositBalance: user.depositBalance,
          freeplayBalance: user.freeplayBalance
        },
        financials: {
          totalDeposits,
          totalWithdrawals,
          netCashFlow: totalDeposits - totalWithdrawals
        },
        gameRecords,
        spins: {
          aggregates: spinAggregates,
          recent: recentSpins
        },
        recentDeposits,
        recentWithdrawals
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Approve or Reject a withdrawal request (Approve completes; Reject refunds locked balance)
router.patch('/admin/requests/:id', async (req, res) => {
  try {
    const { status, adminNotes, proofUrl } = req.body;
    const request = await WithdrawalRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({ success: false, message: 'Withdrawal request not found.' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Request has already been processed.' });
    }

    if (status === 'approved' && !proofUrl) {
      return res.status(400).json({ success: false, message: 'Payment screenshot receipt is required to approve payouts.' });
    }

    if (status === 'rejected' && (!adminNotes || !adminNotes.trim())) {
      return res.status(400).json({ success: false, message: 'Internal notes explaining the rejection are required.' });
    }

    request.status = status;
    request.adminNotes = adminNotes || '';
    request.processedBy = req.user._id;
    request.processedAt = new Date();

    if (status === 'approved') {
      const uploadedProofUrl = proofUrl && proofUrl.startsWith('data:image')
        ? await uploadImage(proofUrl, 'receipts')
        : proofUrl;
      request.proofUrl = uploadedProofUrl;
      await request.save();
    } else if (status === 'rejected') {
      // Refund the locked amount back to the player's cash balance!
      const user = await User.findById(request.userId);
      if (user) {
        user.depositBalance += request.amount;
        await user.save();
      }
      await request.save();
    }

    // Save Audit log
    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: `WITHDRAWAL_${status.toUpperCase()}`,
      entityType: 'WithdrawalRequest',
      entityId: request._id,
      metadata: { amount: request.amount, userId: request.userId },
      status: 'success'
    });

    const populated = await request.populate([
      { path: 'userId', select: 'name email' },
      { path: 'processedBy', select: 'name email' }
    ]);

    res.json({ success: true, data: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
