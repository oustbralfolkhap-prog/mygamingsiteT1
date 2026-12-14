const express = require('express');
const crypto = require('crypto');
const { protect, requirePermission } = require('../middleware/auth');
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
const financialLimiter = require('../middleware/financialLimiter');
const { notifyUser } = require('../config/notifications');
const { getIO } = require('../config/socket');
const { getTierConfig } = require('../config/tiers');
const router = express.Router();

// ─── Player Withdrawal Operations ───

// Get active payout methods available to players
router.get('/payout-methods', protect, async (req, res) => {
  try {
    const methods = await PayoutMethod.find({ isActive: true }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: methods });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Submit a new withdrawal request (Instantly locks user depositBalance)
router.post('/request', protect, financialLimiter, async (req, res) => {
  try {
    const { amount, method, receiverTag, receiverName, receiverQrUrl } = req.body;
    const requestedAmount = Number(amount);

    if (isNaN(requestedAmount) || requestedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid withdrawal amount.' });
    }

    // Chime is the only withdrawal method offered platform-wide for now --
    // enforced here too (not just hidden from the method list) so a direct
    // API call can't request a payout via a method the player was never
    // shown.
    if (method !== 'chime') {
      return res.status(400).json({ success: false, message: 'Only Chime withdrawals are currently available.' });
    }

    if (!req.user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Deposits are never gated by KYC; withdrawals require it, since this is
    // the point funds actually leave the platform.
    if (req.user.kycStatus !== 'approved') {
      return res.status(403).json({
        success: false,
        kycRequired: true,
        message: 'Please complete identity verification before requesting a withdrawal.'
      });
    }

    // No cap and no fee on a wallet cash-out request -- tierConfig.withdrawLimit
    // and withdrawalFeePercent only govern the separate in-game score redeem
    // (routes/games.js), where the fee is already taken once. Charging it
    // again here would be double-dipping on the same withdrawn dollars.

    // Mirrors the in-game deposit-sourced redeem gate, at the wallet level:
    // depositBalance must reach tierConfig.minRedeemMultiplier x
    // walletWithdrawPrincipal (the cumulative not-yet-played-through raw
    // deposit amount -- bonus money is credited to the separate bonusBalance
    // and never touches either of these fields) before ANY withdrawal is
    // allowed. This is what stops "deposit $10, instantly withdraw $10" --
    // the only way depositBalance grows past what was actually deposited is
    // by playing through a deposit-sourced game account and redeeming score
    // back to the wallet.
    const tierConfig = getTierConfig(req.user.vipTier);
    const principal = req.user.walletWithdrawPrincipal || 0;
    const unlockTarget = Number((principal * tierConfig.minRedeemMultiplier).toFixed(2));
    if ((req.user.depositBalance || 0) < unlockTarget) {
      return res.status(400).json({
        success: false,
        message: `Withdrawal locked. Your wallet balance must reach $${unlockTarget.toFixed(2)} (${tierConfig.minRedeemMultiplier}x of your $${principal.toFixed(2)} unplayed deposit) at your ${tierConfig.label} tier before you can withdraw. Your current balance is $${(req.user.depositBalance || 0).toFixed(2)}.`
      });
    }

    // Atomically check-and-deduct in a single conditional update so two
    // concurrent requests can't both read the same starting balance and both
    // pass the check — findOneAndUpdate only matches (and decrements) if the
    // balance is still sufficient at the moment MongoDB applies the write.
    // Becoming eligible clears the principal entirely (mirroring the game's
    // own full reset after a redeem) -- the next deposit starts a fresh cycle.
    const user = await User.findOneAndUpdate(
      { _id: req.user._id, depositBalance: { $gte: requestedAmount } },
      { $inc: { depositBalance: -requestedAmount }, $set: { walletWithdrawPrincipal: 0 } },
      { new: true }
    );

    if (!user) {
      const current = req.user.depositBalance || 0;
      return res.status(400).json({
        success: false,
        message: `Insufficient deposit balance. You requested $${requestedAmount.toFixed(2)} but only have $${current.toFixed(2)}.`
      });
    }

    const ticketId = `WD-${Date.now().toString(36).slice(-5).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const uploadedQrUrl = receiverQrUrl && receiverQrUrl.startsWith('data:image')
      ? await uploadImage(receiverQrUrl, 'withdrawals', true)
      : (receiverQrUrl || '');

    const request = await WithdrawalRequest.create({
      userId: req.user._id,
      ticketId,
      amount: requestedAmount,
      method,
      receiverTag,
      receiverName,
      receiverQrUrl: uploadedQrUrl,
      vipTierAtRequest: user.vipTier,
      withdrawalFeePercent: 0,
      feeAmount: 0,
      payoutAmount: requestedAmount,
      status: 'pending'
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'WITHDRAWAL_REQUESTED',
      entityType: 'WithdrawalRequest',
      entityId: request._id,
      metadata: { amount: requestedAmount, method, ticketId },
      status: 'success'
    });

    // Live push to any admin currently on the Withdrawals queue -- see
    // WithdrawalQueue.vue's socket listener.
    try {
      getIO().to('room:withdrawals').emit('withdrawal_submitted', {
        ...request.toObject(),
        userId: { _id: req.user._id, name: req.user.name, username: req.user.username, vipTier: req.user.vipTier }
      });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    res.status(201).json({ success: true, data: request, currentBalance: user.depositBalance });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Get player's personal withdrawal request logs
router.get('/my', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const query = { userId: req.user._id };
    const [requests, total] = await Promise.all([
      WithdrawalRequest.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      WithdrawalRequest.countDocuments(query)
    ]);
    res.json({ success: true, data: requests, pagination: { page: Number(page), limit: Number(limit), total } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Admin Payout Configurations & Queue ───

// Require the 'withdrawals' permission for all routes below
router.use(protect, requirePermission('withdrawals'));

// List all active configured payout channels
router.get('/admin/payout-methods', async (req, res) => {
  try {
    const methods = await PayoutMethod.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: methods });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Add a new payout method
router.post('/admin/payout-methods', async (req, res) => {
  try {
    const { type, name } = req.body;
    const method = await PayoutMethod.create({ type, name, isActive: true });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'PAYOUT_METHOD_CREATED',
      entityType: 'PayoutMethod',
      entityId: method._id,
      metadata: { type, name },
      status: 'success'
    });

    res.status(201).json({ success: true, data: method });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Delete/Toggle a payout method
router.delete('/admin/payout-methods/:id', async (req, res) => {
  try {
    const method = await PayoutMethod.findByIdAndDelete(req.params.id);

    if (method) {
      await AuditLog.create({
        actorId: req.user._id,
        actorEmail: req.user.email,
        action: 'PAYOUT_METHOD_DELETED',
        entityType: 'PayoutMethod',
        entityId: method._id,
        metadata: { type: method.type, name: method.name },
        status: 'success'
      });
    }

    res.json({ success: true, message: 'Payout method removed successfully.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// List all players' withdrawal request queue
router.get('/admin/requests', async (req, res) => {
  try {
    const { status, page = 1, limit = 200 } = req.query;
    const validStatuses = ['pending', 'approved', 'rejected'];
    const query = (status && validStatuses.includes(status)) ? { status } : {};

    // receiverQrUrl/proofUrl are base64 image data (no Cloudinary configured)
    // -- excluded here to keep the list payload small; fetched on-demand via
    // GET /admin/requests/:id below when staff opens a specific row.
    const requests = await WithdrawalRequest.find(query)
      .select('-receiverQrUrl -proofUrl')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('userId', 'name username vipTier')
      .populate('processedBy', 'name email')
      .lean();

    const total = await WithdrawalRequest.countDocuments(query);
    res.json({ success: true, data: requests, pagination: { page, limit, total } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Single withdrawal request detail (includes receiverQrUrl + proofUrl)
router.get('/admin/requests/:id', async (req, res) => {
  try {
    const request = await WithdrawalRequest.findById(req.params.id)
      .populate('userId', 'name username vipTier')
      .populate('processedBy', 'name email')
      .lean();
    if (!request) return res.status(404).json({ success: false, message: 'Withdrawal request not found' });
    res.json({ success: true, data: request });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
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
          bonusBalance: user.bonusBalance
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
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Approve or Reject a withdrawal request (Approve completes; Reject refunds locked balance)
router.patch('/admin/requests/:id', async (req, res) => {
  try {
    const { status, adminNotes, proofUrl } = req.body;

    const existing = await WithdrawalRequest.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Withdrawal request not found.' });
    }
    if (existing.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Request has already been processed.' });
    }

    if (status === 'approved' && !proofUrl) {
      return res.status(400).json({ success: false, message: 'Payment screenshot receipt is required to approve payouts.' });
    }

    if (status === 'rejected' && (!adminNotes || !adminNotes.trim())) {
      return res.status(400).json({ success: false, message: 'Internal notes explaining the rejection are required.' });
    }

    // Atomically claim the pending->status transition so a duplicate/replayed
    // or concurrent approval/rejection can't double-process the same request
    // (which would double-refund the locked balance on a double rejection).
    const request = await WithdrawalRequest.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      {
        status,
        adminNotes: adminNotes || '',
        processedBy: req.user._id,
        processedAt: new Date()
      },
      { new: true }
    );
    if (!request) {
      return res.status(400).json({ success: false, message: 'Request has already been processed.' });
    }

    // Live push so the pending-count nav badge (SideNav.vue) decrements
    // instantly instead of only on next refresh.
    try {
      getIO().to('room:withdrawals').emit('withdrawal_resolved', { _id: request._id, status });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    if (status === 'approved') {
      const uploadedProofUrl = proofUrl && proofUrl.startsWith('data:image')
        ? await uploadImage(proofUrl, 'receipts', true)
        : proofUrl;
      request.proofUrl = uploadedProofUrl;
      await request.save();

      // Wallet withdrawals no longer carry a fee (it's already taken once at
      // in-game redeem time) -- feeAmount is only ever nonzero on a request
      // created before that change, which this message still honors correctly.
      const hasFeeBreakdown = request.feeAmount > 0;
      await notifyUser(request.userId, {
        type: 'withdrawal_approved',
        tone: 'success',
        title: 'Withdrawal Approved',
        message: hasFeeBreakdown
          ? `Your withdrawal request of $${request.amount.toFixed(2)} has been approved. $${request.payoutAmount.toFixed(2)} (after a ${request.withdrawalFeePercent}% tier fee) has been sent.`
          : `Your withdrawal of $${request.amount.toFixed(2)} has been approved and sent.`,
        amount: hasFeeBreakdown ? request.payoutAmount : request.amount
      });
    } else if (status === 'rejected') {
      // Refund the locked amount back to the player's cash balance atomically
      await User.findByIdAndUpdate(request.userId, { $inc: { depositBalance: request.amount } });

      await notifyUser(request.userId, {
        type: 'withdrawal_rejected',
        tone: 'error',
        title: 'Withdrawal Rejected',
        message: `Your withdrawal of $${request.amount.toFixed(2)} was rejected and refunded to your balance.${adminNotes ? ' Reason: ' + adminNotes : ''}`,
        amount: request.amount
      });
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
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
