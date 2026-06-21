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
    const { name, avatar, password, firstName, lastName, age, gender, username } = req.body;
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
    
    if (firstName !== undefined) user.firstName = firstName;
    if (lastName !== undefined) user.lastName = lastName;
    
    if (age !== undefined && age !== null && age !== '') {
      const parsedAge = parseInt(age);
      if (isNaN(parsedAge) || parsedAge < 18 || parsedAge >= 100) {
        return res.status(400).json({ success: false, message: 'Age must be 18 years or older and less than 100.' });
      }
      user.age = parsedAge;
    }

    if (gender !== undefined && gender !== '') {
      const validGenders = ['Male', 'Female', 'Prefer Not To Say'];
      if (!validGenders.includes(gender)) {
        return res.status(400).json({ success: false, message: 'Please select a valid gender.' });
      }
      user.gender = gender;
    }

    if (username !== undefined && username.trim()) {
      const trimmedUsername = username.trim().toLowerCase();
      // If the user already has a username set, reject any attempt to change it
      if (user.username && user.username !== trimmedUsername) {
        return res.status(400).json({ success: false, message: 'You cannot change your username.' });
      }
      if (trimmedUsername.length < 3) {
        return res.status(400).json({ success: false, message: 'Username must be at least 3 characters long.' });
      }
      const existingUser = await User.findOne({ 
        username: trimmedUsername, 
        _id: { $ne: req.user._id } 
      });
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'Username is already taken.' });
      }
      user.username = trimmedUsername;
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
