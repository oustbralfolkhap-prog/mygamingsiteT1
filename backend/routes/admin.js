const express = require('express');
const { protect, requireRole } = require('../middleware/auth');
const User = require('../models/User');
const { GameCredential, PaymentConfirmation, AuditLog, ScoreTransaction, WheelSegment, ReceivingAccount } = require('../models/index');
const router = express.Router();

// All admin routes require auth + admin role
router.use(protect, requireRole('admin', 'superadmin'));

// ─── Dashboard KPIs ───────────────────────────────────────────────────────────
router.get('/dashboard', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments({ role: 'user' });
    const activeUsers = await User.countDocuments({
      role: 'user',
      lastLogin: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
    });
    const pendingPayments = await PaymentConfirmation.countDocuments({ status: 'pending' });
    const pendingPaymentsTotal = await PaymentConfirmation.aggregate([
      { $match: { status: 'pending' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    const recentLogs = await AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('actorId', 'name email avatar');

    res.json({
      success: true,
      data: {
        kpis: {
          totalUsers,
          activeUsers,
          pendingPayments,
          pendingPaymentsTotal: pendingPaymentsTotal[0]?.total || 0
        },
        recentActivity: recentLogs
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── List All Users ───────────────────────────────────────────────────────────
router.get('/users', async (req, res) => {
  try {
    const { role, status, search, page = 1, limit = 20 } = req.query;
    const query = {};
    
    if (role) {
      query.role = role;
    } else {
      // Only list administrative/staff users in Role Management
      query.role = { $in: ['agent', 'admin', 'superadmin'] };
    }
    
    if (status) query.status = status;
    if (search) query.$or = [
      { name: new RegExp(search, 'i') },
      { email: new RegExp(search, 'i') }
    ];

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await User.countDocuments(query);
    res.json({ success: true, data: users, pagination: { page, limit, total } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Create Admin User ────────────────────────────────────────────────────────
router.post('/users', requireRole('superadmin'), async (req, res) => {
  try {
    const { name, email, role, password } = req.body;

    // Prevent creating superadmin unless caller is superadmin
    if (role === 'superadmin' && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Cannot create superadmin' });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase(),
      role,
      password,
      authProvider: 'email',
      isEmailVerified: true // Pre-verified since created by Super Admin
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'CREATE_ADMIN_USER',
      entityType: 'User',
      entityId: user._id,
      metadata: { targetRole: role, targetEmail: email },
      status: 'success'
    });

    res.status(201).json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Update User Role ─────────────────────────────────────────────────────────
router.patch('/users/:id/role', requireRole('superadmin'), async (req, res) => {
  try {
    const { role } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'UPDATE_USER_ROLE',
      entityType: 'User',
      entityId: user._id,
      metadata: { newRole: role },
      status: 'success'
    });

    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Game Credentials ─────────────────────────────────────────────────────────
router.get('/credentials', async (req, res) => {
  try {
    const credentials = await GameCredential.find().select('-loginPassword');
    res.json({ success: true, data: credentials });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/credentials', async (req, res) => {
  try {
    const { gameName, gameDisplayName, gameId, loginUsername, loginPassword, apiBaseUrl, webLink, androidLink, iosLink, token, tokenExpiresAt } = req.body;

    const updateFields = { 
      gameName, 
      gameDisplayName, 
      gameId, 
      loginUsername, 
      apiBaseUrl, 
      webLink: webLink || '', 
      androidLink: androidLink || '', 
      iosLink: iosLink || '', 
      updatedBy: req.user._id, 
      status: 'active' 
    };

    if (loginPassword && loginPassword.trim() !== '') {
      updateFields.loginPassword = loginPassword;
    }

    if (token !== undefined) {
      updateFields.token = token;
      if (token) {
        const parsedExpiry = tokenExpiresAt ? new Date(tokenExpiresAt) : null;
        if (parsedExpiry && parsedExpiry > new Date()) {
          updateFields.tokenExpiresAt = parsedExpiry;
        } else {
          updateFields.tokenExpiresAt = new Date(Date.now() + 6 * 60 * 60 * 1000);
        }
      } else {
        updateFields.tokenExpiresAt = null;
      }
    }

    const cred = await GameCredential.findOneAndUpdate(
      { gameName },
      updateFields,
      { upsert: true, new: true }
    );

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'UPDATE_GAME_CREDENTIALS',
      entityType: 'GameCredential',
      entityId: cred._id,
      metadata: { gameName },
      status: 'success'
    });

    res.json({ success: true, data: { ...cred.toObject(), loginPassword: '***' } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.delete('/credentials/:id', async (req, res) => {
  try {
    const cred = await GameCredential.findByIdAndDelete(req.params.id);
    if (!cred) return res.status(404).json({ success: false, message: 'Credential not found' });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'DELETE_GAME_CREDENTIAL',
      entityType: 'GameCredential',
      entityId: cred._id,
      metadata: { gameName: cred.gameName },
      status: 'success'
    });

    res.json({ success: true, message: 'Credential deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Receiving Accounts Configuration (Admin) ──────────────────────────────────
router.get('/receiving-accounts', async (req, res) => {
  try {
    const accounts = await ReceivingAccount.find().sort({ createdAt: -1 });
    res.json({ success: true, data: accounts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/receiving-accounts', async (req, res) => {
  try {
    const { type, name, tag, qrCodeUrl } = req.body;
    if (!type || !name || !tag) {
      return res.status(400).json({ success: false, message: 'Type, Name and Tag are required.' });
    }
    const account = await ReceivingAccount.create({ type, name, tag, qrCodeUrl });
    
    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'CREATE_RECEIVING_ACCOUNT',
      entityType: 'ReceivingAccount',
      entityId: account._id,
      metadata: { type, name, tag },
      status: 'success'
    });

    res.status(201).json({ success: true, data: account });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.delete('/receiving-accounts/:id', async (req, res) => {
  try {
    const account = await ReceivingAccount.findByIdAndDelete(req.params.id);
    if (!account) return res.status(404).json({ success: false, message: 'Account not found.' });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'DELETE_RECEIVING_ACCOUNT',
      entityType: 'ReceivingAccount',
      entityId: account._id,
      metadata: { type: account.type, name: account.name, tag: account.tag },
      status: 'success'
    });

    res.json({ success: true, message: 'Receiving account deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Payment Confirmations ────────────────────────────────────────────────────
router.get('/payments', async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const query = status ? { status } : {};

    const payments = await PaymentConfirmation.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('userId', 'name email avatar vipTier')
      .populate('receivingAccountId', 'name tag type qrCodeUrl')
      .populate('reviewedBy', 'name email');

    const total = await PaymentConfirmation.countDocuments(query);
    res.json({ success: true, data: payments, pagination: { page, limit, total } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/payments/:id', async (req, res) => {
  try {
    const { status, internalNotes, amount } = req.body;
    
    const payment = await PaymentConfirmation.findById(req.params.id);
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });

    // Allow overriding the amount received on approval
    if (amount !== undefined && !isNaN(Number(amount))) {
      payment.amount = Number(amount);
    }
    
    payment.status = status;
    payment.internalNotes = internalNotes;
    payment.reviewedBy = req.user._id;
    payment.reviewedAt = new Date();
    await payment.save();

    const populated = await payment.populate([
      { path: 'userId', select: 'name email' },
      { path: 'reviewedBy', select: 'name email' }
    ]);

    // If approved, credit user balance based on the $5 minimum threshold
    if (status === 'approved') {
      const isFreeplay = payment.amount < 5;
      if (isFreeplay) {
        await User.findByIdAndUpdate(payment.userId._id, {
          $inc: { freeplayBalance: payment.amount }
        });
      } else {
        await User.findByIdAndUpdate(payment.userId._id, {
          $inc: { depositBalance: payment.amount }
        });
      }

      await ScoreTransaction.create({
        userId: payment.userId._id,
        amount: payment.amount,
        type: isFreeplay ? 'bonus' : 'deposit',
        reference: payment.ticketId,
        status: 'completed',
        notes: isFreeplay ? 'P2P Deposit below $5 credited as Freeplay' : 'Chime/PayPal P2P Deposit',
        processedBy: req.user._id
      });
    }

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: `PAYMENT_${status.toUpperCase()}`,
      entityType: 'PaymentConfirmation',
      entityId: payment._id,
      metadata: { amount: payment.amount, userId: payment.userId._id },
      status: 'success'
    });

    res.json({ success: true, data: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get a specific user's payment confirmation history for admin auditing
router.get('/payments/user-history/:userId', async (req, res) => {
  try {
    const payments = await PaymentConfirmation.find({ userId: req.params.userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('receivingAccountId', 'name tag type')
      .populate('reviewedBy', 'name email');
    res.json({ success: true, data: payments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Audit Logs ───────────────────────────────────────────────────────────────
router.get('/logs', async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const logs = await AuditLog.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('actorId', 'name email');

    const total = await AuditLog.countDocuments();
    res.json({ success: true, data: logs, pagination: { page, limit, total } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Spin Prizes (Wheel Segments) ─────────────────────────────────────────────
router.get('/spin-prizes', async (req, res) => {
  try {
    const prizes = await WheelSegment.find().sort({ createdAt: 1 });
    res.json({ success: true, data: prizes });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/spin-prizes', async (req, res) => {
  try {
    const { label, value, type, color, probability, isActive } = req.body;
    const prize = await WheelSegment.create({
      label,
      value: Number(value),
      type,
      color,
      probability: Number(probability),
      isActive
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'CREATE_SPIN_PRIZE',
      entityType: 'WheelSegment',
      entityId: prize._id,
      metadata: { label, value },
      status: 'success'
    });

    res.status(201).json({ success: true, data: prize });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put('/spin-prizes/:id', async (req, res) => {
  try {
    const { label, value, type, color, probability, isActive } = req.body;
    const prize = await WheelSegment.findByIdAndUpdate(
      req.params.id,
      { label, value: Number(value), type, color, probability: Number(probability), isActive },
      { new: true }
    );

    if (!prize) return res.status(404).json({ success: false, message: 'Prize not found' });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'UPDATE_SPIN_PRIZE',
      entityType: 'WheelSegment',
      entityId: prize._id,
      metadata: { label, value },
      status: 'success'
    });

    res.json({ success: true, data: prize });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.delete('/spin-prizes/:id', async (req, res) => {
  try {
    const prize = await WheelSegment.findByIdAndDelete(req.params.id);
    if (!prize) return res.status(404).json({ success: false, message: 'Prize not found' });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'DELETE_SPIN_PRIZE',
      entityType: 'WheelSegment',
      entityId: prize._id,
      metadata: { label: prize.label, value: prize.value },
      status: 'success'
    });

    res.json({ success: true, message: 'Prize deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
