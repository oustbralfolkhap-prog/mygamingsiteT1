const express = require('express');
const jwt = require('jsonwebtoken');
const { protect } = require('../middleware/auth');
const User = require('../models/User');
const { ScoreTransaction, AuditLog } = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
const router = express.Router();

router.get('/profile', protect, async (req, res) => {
  try {
    const user = req.user;
    res.json({ success: true, data: user });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.patch('/profile', protect, async (req, res) => {
  try {
    const { name, avatar, password, firstName, lastName, age, gender, username } = req.body;
    const user = req.user;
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
      }, '_id').lean();
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'Username is already taken.' });
      }
      user.username = trimmedUsername;
    }
    
    let passwordChanged = false;
    if (password !== undefined && password.trim()) {
      if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
      }
      user.password = password;
      passwordChanged = true;
      // Invalidate any other previously-issued tokens (e.g. a stolen one) now
      // that the password has changed. A fresh token for THIS session is
      // issued below so the user isn't logged out by their own change.
      user.invalidateTokens();
    }

    await user.save();

    if (passwordChanged) {
      await AuditLog.create({
        actorId: user._id,
        actorEmail: user.email,
        action: 'USER_PASSWORD_CHANGE',
        entityType: 'User',
        entityId: user._id,
        status: 'success'
      });
    }

    const userObj = user.toObject();
    delete userObj.password;

    const responseBody = { success: true, data: userObj };
    if (passwordChanged) {
      responseBody.token = jwt.sign({ id: user._id, tokenVersion: user.tokenVersion }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d'
      });
    }

    res.json(responseBody);

  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.get('/transactions', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const transactions = await ScoreTransaction.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();
    const total = await ScoreTransaction.countDocuments({ userId: req.user._id });
    res.json({ success: true, data: transactions, pagination: { page, limit, total } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
