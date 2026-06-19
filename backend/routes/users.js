const express = require('express');
const { protect } = require('../middleware/auth');
const User = require('../models/User');
const { ScoreTransaction } = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
const router = express.Router();

router.get('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/profile', protect, async (req, res) => {
  try {
    const { name, avatar, password } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (name !== undefined) user.name = name;
    if (avatar !== undefined) {
      if (avatar.startsWith('data:image')) {
        user.avatar = await uploadImage(avatar, 'avatars');
      } else {
        user.avatar = avatar;
      }
    }
    
    if (password !== undefined && password.trim()) {
      if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
      }
      user.password = password;
    }

    await user.save();

    const userObj = user.toObject();
    delete userObj.password;

    res.json({ success: true, data: userObj });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/transactions', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const transactions = await ScoreTransaction.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));
    const total = await ScoreTransaction.countDocuments({ userId: req.user._id });
    res.json({ success: true, data: transactions, pagination: { page, limit, total } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
