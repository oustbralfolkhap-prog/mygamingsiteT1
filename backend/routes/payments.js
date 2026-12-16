const express = require('express');
const crypto = require('crypto');
const { protect } = require('../middleware/auth');
const { PaymentConfirmation, ReceivingAccount, AuditLog } = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
const financialLimiter = require('../middleware/financialLimiter');
const { emitWithDiagnostics } = require('../config/socket');
const router = express.Router();

// Get all active receiving accounts configured by admin for players to select
router.get('/receiving-accounts', protect, async (req, res) => {
  try {
    const accounts = await ReceivingAccount.find({ isActive: true }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: accounts });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Submit a new deposit confirmation (card, crypto, or P2P Chime/PayPal with proof)
router.post('/submit', protect, financialLimiter, async (req, res) => {
  try {
    const { amount, method, proofUrl, senderTag, receivingAccountId, referenceNote } = req.body;

    if (!Number.isFinite(Number(amount)) || Number(amount) < 5) {
      return res.status(400).json({ success: false, message: 'Minimum deposit amount is $5.' });
    }

    const ticketId = `TRX-${Date.now().toString(36).slice(-5).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const uploadedProofUrl = proofUrl && proofUrl.startsWith('data:image')
      ? await uploadImage(proofUrl, 'deposits', true)
      : (proofUrl || '');

    const confirmation = await PaymentConfirmation.create({
      userId: req.user._id,
      ticketId,
      amount: Number(amount),
      method,
      proofUrl: uploadedProofUrl,
      senderTag: senderTag || '',
      referenceNote: referenceNote || '',
      receivingAccountId: receivingAccountId || null,
      priority: Number(amount) >= 1000 ? 'urgent' : 'standard',
      // Snapshot of the player's real KYC status at the moment of this
      // specific deposit (not a live join to their current status) -- an
      // admin reviewing an old payment should see whether this player was
      // verified when THIS deposit was made, not whatever their status
      // happens to be today.
      kycVerified: req.user.kycStatus === 'approved'
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'PAYMENT_SUBMITTED',
      entityType: 'PaymentConfirmation',
      entityId: confirmation._id,
      metadata: { amount: confirmation.amount, method, ticketId },
      status: 'success'
    });

    // Live push to any admin currently on the Payments queue -- see
    // PaymentQueue.vue's socket listener. req.user already carries the
    // name/username/vipTier fields the queue UI needs, so no extra populate
    // round trip is needed just to shape this payload.
    try {
      await emitWithDiagnostics('room:payments', 'payment_submitted', {
        ...confirmation.toObject(),
        userId: { _id: req.user._id, name: req.user.name, username: req.user.username, vipTier: req.user.vipTier }
      });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    res.status(201).json({ success: true, data: confirmation });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Get user's personal payment confirmation history
router.get('/my', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const query = { userId: req.user._id };
    const [payments, total] = await Promise.all([
      PaymentConfirmation.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      PaymentConfirmation.countDocuments(query)
    ]);
    res.json({ success: true, data: payments, pagination: { page: Number(page), limit: Number(limit), total } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;