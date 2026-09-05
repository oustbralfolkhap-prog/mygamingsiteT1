const express = require('express');
const crypto = require('crypto');
const { protect } = require('../middleware/auth');
const { PaymentConfirmation, ReceivingAccount } = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
const router = express.Router();

// Get all active receiving accounts configured by admin for players to select
router.get('/receiving-accounts', protect, async (req, res) => {
  try {
    const accounts = await ReceivingAccount.find({ isActive: true }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: accounts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Submit a new deposit confirmation (card, crypto, or P2P Chime/PayPal with proof)
router.post('/submit', protect, async (req, res) => {
  try {
    const { amount, method, proofUrl, senderTag, receivingAccountId } = req.body;
    const ticketId = `TRX-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
    
    const uploadedProofUrl = proofUrl && proofUrl.startsWith('data:image')
      ? await uploadImage(proofUrl, 'deposits')
      : (proofUrl || '');

    const confirmation = await PaymentConfirmation.create({
      userId: req.user._id,
      ticketId,
      amount: Number(amount),
      method,
      proofUrl: uploadedProofUrl,
      senderTag: senderTag || '',
      receivingAccountId: receivingAccountId || null,
      priority: Number(amount) >= 1000 ? 'urgent' : 'standard',
      kycVerified: true
    });
    
    res.status(201).json({ success: true, data: confirmation });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get user's personal payment confirmation history
router.get('/my', protect, async (req, res) => {
  try {
    const payments = await PaymentConfirmation.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, data: payments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;