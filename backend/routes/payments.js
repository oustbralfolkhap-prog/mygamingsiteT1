const express = require('express');
const { protect } = require('../middleware/auth');
const { PaymentConfirmation } = require('../models/index');
const router = express.Router();

router.post('/submit', protect, async (req, res) => {
  try {
    const { amount, method, proofUrl } = req.body;
    const ticketId = `TRX-${Date.now().toString().slice(-6)}`;
    const confirmation = await PaymentConfirmation.create({
      userId: req.user._id,
      ticketId,
      amount: Number(amount),
      method,
      proofUrl: proofUrl || '',
      priority: Number(amount) >= 10000 ? 'urgent' : 'standard',
      kycVerified: true
    });
    res.status(201).json({ success: true, data: confirmation });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/my', protect, async (req, res) => {
  try {
    const payments = await PaymentConfirmation.find({ userId: req.user._id })
      .sort({ createdAt: -1 });
    res.json({ success: true, data: payments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;