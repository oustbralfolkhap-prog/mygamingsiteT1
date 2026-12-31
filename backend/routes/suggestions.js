const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const User = require('../models/User');
const { Suggestion, AuditLog } = require('../models/index');
const { notifyUser } = require('../config/notifications');
const { getIO } = require('../config/socket');
const { uploadImage } = require('../config/cloudinary');
const router = express.Router();

router.use(protect);

// ─── Player: my most recent submission (or null) ───────────────────────────
// Drives SuggestionBoxView.vue's "pending review" state vs. showing the
// submission form.
router.get('/mine', async (req, res) => {
  try {
    const submission = await Suggestion.findOne({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: { submission } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Player: submit a suggestion or complaint/bug report ───────────────────
router.post('/', async (req, res) => {
  try {
    const { type, title, message, imageUrl } = req.body;
    if (!['suggestion', 'complaint_bug'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Invalid submission type.' });
    }
    const trimmedTitle = (title || '').trim();
    if (!trimmedTitle) {
      return res.status(400).json({ success: false, message: 'Please enter a title.' });
    }
    if (trimmedTitle.length > 150) {
      return res.status(400).json({ success: false, message: 'Title is too long (150 characters max).' });
    }
    const trimmed = (message || '').trim();
    if (!trimmed) {
      return res.status(400).json({ success: false, message: 'Please enter a description.' });
    }
    if (trimmed.length > 2000) {
      return res.status(400).json({ success: false, message: 'Description is too long (2000 characters max).' });
    }

    // Caps one in-flight submission per player at a time -- stops the free
    // spin reward from being farmed with a flood of low-effort "suggestions".
    const hasPending = await Suggestion.exists({ userId: req.user._id, status: 'pending' });
    if (hasPending) {
      return res.status(400).json({ success: false, message: 'You already have a submission pending review.' });
    }

    // Optional screenshot -- not sensitive (no payment/personal docs involved),
    // so no signed/expiring URL needed here unlike KYC's uploadImage(..., true).
    const uploadedImageUrl = imageUrl ? await uploadImage(imageUrl, 'suggestions') : undefined;

    const submission = await Suggestion.create({
      userId: req.user._id,
      type,
      title: trimmedTitle,
      message: trimmed,
      imageUrl: uploadedImageUrl
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'SUGGESTION_SUBMITTED',
      entityType: 'Suggestion',
      entityId: submission._id,
      metadata: { type },
      status: 'success'
    });

    try {
      getIO().to('room:suggestions').emit('suggestion_submitted', {
        ...submission.toObject(),
        userId: { _id: req.user._id, name: req.user.name, username: req.user.username }
      });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    res.status(201).json({ success: true, message: 'Submitted! We\'ll review it shortly.', data: { submission } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Admin: list submissions ────────────────────────────────────────────────
router.get('/admin', requirePermission('suggestions'), async (req, res) => {
  try {
    const { status, type } = req.query;
    const query = {};
    if (status && ['pending', 'approved', 'rejected'].includes(status)) query.status = status;
    if (type && ['suggestion', 'complaint_bug'].includes(type)) query.type = type;

    const submissions = await Suggestion.find(query)
      .sort({ createdAt: -1 })
      .limit(200)
      .populate('userId', 'name username email')
      .populate('reviewedBy', 'name')
      .lean();

    res.json({ success: true, data: submissions });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Admin: approve/reject ──────────────────────────────────────────────────
router.patch('/admin/:id', requirePermission('suggestions'), async (req, res) => {
  try {
    const { status, rejectionReason } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    // Atomic claim -- same pattern as routes/kyc.js's approve/reject, so a
    // duplicate/concurrent review can't both pass and both grant/notify twice.
    const submission = await Suggestion.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      {
        status,
        rejectionReason: status === 'rejected' ? (rejectionReason || '').trim() || undefined : undefined,
        reviewedBy: req.user._id,
        reviewedAt: new Date()
      },
      { new: true }
    );
    if (!submission) {
      const existing = await Suggestion.findById(req.params.id).select('status').lean();
      if (!existing) return res.status(404).json({ success: false, message: 'Submission not found.' });
      return res.status(400).json({ success: false, message: 'This submission has already been reviewed.' });
    }

    // A free spin is only ever granted for an approved 'suggestion' -- a
    // complaint/bug report being "resolved" is acknowledgment, not a reward.
    if (status === 'approved' && submission.type === 'suggestion') {
      await User.findByIdAndUpdate(submission.userId, { $inc: { spinsAvailable: 1 } });
      submission.rewardGranted = true;
      await submission.save();
    }

    try {
      getIO().to('room:suggestions').emit('suggestion_resolved', { _id: submission._id, status });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'RESOLVE_SUGGESTION',
      entityType: 'Suggestion',
      entityId: submission._id,
      metadata: { userId: submission.userId, type: submission.type, status, rejectionReason: rejectionReason || '' },
      status: 'success'
    });

    // notifyUser() already pushes a fresh balance snapshot (including
    // spinsAvailable) alongside the notification, so the Spin page's CTA/
    // count updates live with no extra call needed here.
    if (submission.type === 'suggestion') {
      if (status === 'approved') {
        await notifyUser(submission.userId, {
          type: 'free_spin_earned',
          tone: 'success',
          title: 'You Earned a Free Spin!',
          message: 'Your suggestion was approved -- a free spin has been added to your account.'
        });
      } else {
        await notifyUser(submission.userId, {
          type: 'suggestion_rejected',
          tone: 'info',
          title: 'Suggestion Reviewed',
          message: 'Your suggestion wasn\'t approved this time. Feel free to submit another idea.'
        });
      }
    } else {
      if (status === 'approved') {
        await notifyUser(submission.userId, {
          type: 'suggestion_resolved',
          tone: 'success',
          title: 'Report Resolved',
          message: 'Thanks for the report -- we\'ve logged it.'
        });
      } else {
        await notifyUser(submission.userId, {
          type: 'suggestion_rejected',
          tone: 'info',
          title: 'Report Reviewed',
          message: 'Your report was reviewed and dismissed.'
        });
      }
    }

    await submission.populate([
      { path: 'userId', select: 'name username email' },
      { path: 'reviewedBy', select: 'name' }
    ]);
    res.json({ success: true, data: submission });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
