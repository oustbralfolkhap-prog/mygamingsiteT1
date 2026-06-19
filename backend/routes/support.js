const express = require('express');
const { protect, requireRole } = require('../middleware/auth');
const { ChatThread, ChatMessage } = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
const router = express.Router();

let caseCounter = 4800;
const generateCaseNumber = () => `#${++caseCounter}`;

// ─── Create Thread ────────────────────────────────────────────────────────────
router.post('/threads', protect, async (req, res) => {
  try {
    const { subject, priority } = req.body;
    const thread = await ChatThread.create({
      userId: req.user._id,
      subject: subject || 'Support Request',
      priority: priority || 'standard',
      caseNumber: generateCaseNumber()
    });

    await ChatMessage.create({
      threadId: thread._id,
      senderId: req.user._id,
      senderRole: 'system',
      message: `Support case ${thread.caseNumber} has been opened. An agent will assist you shortly.`
    });

    res.status(201).json({ success: true, data: thread });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Get My Threads ───────────────────────────────────────────────────────────
router.get('/threads', protect, async (req, res) => {
  try {
    const isAgent = ['agent', 'admin', 'superadmin'].includes(req.user.role);
    const query = isAgent ? {} : { userId: req.user._id };

    const threads = await ChatThread.find(query)
      .sort({ lastMessageAt: -1 })
      .populate('userId', 'name email avatar vipTier')
      .populate('assignedAgentId', 'name email avatar');

    res.json({ success: true, data: threads });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Get or Create Active Thread ─────────────────────────────────────────────
router.get('/active', protect, async (req, res) => {
  try {
    // Find an existing thread for the current user that is NOT resolved/closed
    let thread = await ChatThread.findOne({
      userId: req.user._id,
      status: { $in: ['open', 'assigned'] }
    }).populate('userId', 'name email avatar vipTier')
      .populate('assignedAgentId', 'name email avatar');

    if (!thread) {
      // If none exists, automatically create a new one!
      thread = await ChatThread.create({
        userId: req.user._id,
        subject: 'VIP Support Chat',
        priority: 'standard',
        caseNumber: generateCaseNumber()
      });

      await ChatMessage.create({
        threadId: thread._id,
        senderId: req.user._id,
        senderRole: 'system',
        message: `Welcome to Uptown Slots VIP Support. An agent will be with you shortly.`
      });

      // Fetch again to populate
      thread = await ChatThread.findById(thread._id)
        .populate('userId', 'name email avatar vipTier');
    }

    res.json({ success: true, data: thread });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Get Thread Messages ──────────────────────────────────────────────────────
router.get('/threads/:id/messages', protect, async (req, res) => {
  try {
    const thread = await ChatThread.findById(req.params.id)
      .populate('userId', 'name email avatar')
      .populate('assignedAgentId', 'name email avatar');

    if (!thread) return res.status(404).json({ success: false, message: 'Thread not found' });

    const isOwner = thread.userId._id.toString() === req.user._id.toString();
    const isStaff = ['agent', 'admin', 'superadmin'].includes(req.user.role);
    if (!isOwner && !isStaff) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const messages = await ChatMessage.find({ threadId: thread._id })
      .sort({ createdAt: 1 })
      .populate('senderId', 'name email avatar role');

    // Clear unread count when thread messages are loaded
    if (thread.unreadCount > 0) {
      thread.unreadCount = 0;
      await thread.save();
    }

    res.json({ success: true, data: { thread, messages } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Send Message ─────────────────────────────────────────────────────────────
router.post('/threads/:id/messages', protect, async (req, res) => {
  try {
    const { message, attachments } = req.body;
    const thread = await ChatThread.findById(req.params.id);
    if (!thread) return res.status(404).json({ success: false, message: 'Thread not found' });

    const uploadedAttachments = [];
    if (attachments && Array.isArray(attachments)) {
      for (const attachment of attachments) {
        if (attachment.startsWith('data:image')) {
          const uploadedUrl = await uploadImage(attachment, 'support');
          uploadedAttachments.push(uploadedUrl);
        } else {
          uploadedAttachments.push(attachment);
        }
      }
    }

    const msg = await ChatMessage.create({
      threadId: thread._id,
      senderId: req.user._id,
      senderRole: req.user.role,
      message: message || '',
      attachments: uploadedAttachments
    });

    thread.lastMessageAt = new Date();
    thread.unreadCount += 1;
    await thread.save();

    const populated = await msg.populate('senderId', 'name email avatar role');
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Assign Agent ─────────────────────────────────────────────────────────────
router.patch('/threads/:id/assign', protect, requireRole('agent', 'admin', 'superadmin'), async (req, res) => {
  try {
    const thread = await ChatThread.findByIdAndUpdate(
      req.params.id,
      { assignedAgentId: req.user._id, status: 'assigned' },
      { new: true }
    ).populate('userId', 'name email');

    res.json({ success: true, data: thread });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Close Thread ─────────────────────────────────────────────────────────────
router.patch('/threads/:id/close', protect, async (req, res) => {
  try {
    const thread = await ChatThread.findByIdAndUpdate(
      req.params.id,
      { status: 'resolved' },
      { new: true }
    );

    res.json({ success: true, data: thread });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
