const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { ChatThread, ChatMessage, Counter } = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
const { getIO } = require('../config/socket');
const router = express.Router();

const CASE_NUMBER_COUNTER_ID = 'chatThreadCaseNumber';

// These routes are shared between customers (viewing/sending in their own
// thread) and staff (viewing/replying across every thread), so they can't be
// gated with requirePermission('chat') at the route level -- that would lock
// customers out of their own support chat. This checks the real 'chat'
// permission (not just role) so a staff account without chat access is
// treated as an ordinary caller here, same as any other permission boundary.
function hasChatAccess(user) {
  return user.role === 'superadmin' || (user.role === 'staff' && (user.permissions || []).includes('chat'));
}

// Must run once at server startup (before requests are accepted) so the counter
// is seeded from the current thread count before any concurrent request can race
// on first use — see seedCaseNumberCounter() below, called from server.js.
const generateCaseNumber = async () => {
  const counter = await Counter.findByIdAndUpdate(
    CASE_NUMBER_COUNTER_ID,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `#${4800 + counter.seq}`;
};

// Seeds the case-number counter from the current thread count, so numbering
// continues where the old count-based scheme (`4800 + count + 1`) left off
// instead of restarting from #4801 and colliding with already-issued numbers.
// Safe to call on every startup — only acts if the counter doesn't exist yet.
async function seedCaseNumberCounter() {
  const existing = await Counter.findById(CASE_NUMBER_COUNTER_ID);
  if (existing) return;
  const existingCount = await ChatThread.countDocuments();
  await Counter.findOneAndUpdate(
    { _id: CASE_NUMBER_COUNTER_ID },
    { $setOnInsert: { seq: existingCount } },
    { upsert: true }
  );
}

// ─── Create Thread ────────────────────────────────────────────────────────────
router.post('/threads', protect, async (req, res) => {
  try {
    const { subject, priority } = req.body;
    const thread = await ChatThread.create({
      userId: req.user._id,
      subject: subject || 'Support Request',
      priority: priority || 'standard',
      caseNumber: await generateCaseNumber()
    });

    await ChatMessage.create({
      threadId: thread._id,
      senderId: req.user._id,
      senderRole: 'system',
      message: `Support case ${thread.caseNumber} has been opened. An agent will assist you shortly.`
    });

    res.status(201).json({ success: true, data: thread });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Get My Threads ───────────────────────────────────────────────────────────
router.get('/threads', protect, async (req, res) => {
  try {
    const isAgent = hasChatAccess(req.user);
    const query = isAgent ? { userHasMessaged: true } : { userId: req.user._id };

    const threads = await ChatThread.find(query)
      .sort({ lastMessageAt: -1 })
      .limit(100)
      .populate('userId', 'name username vipTier')
      .populate('assignedAgentId', 'name email avatar')
      .lean();

    res.json({ success: true, data: threads });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Get or Create Active Thread ─────────────────────────────────────────────
router.get('/active', protect, async (req, res) => {
  try {
    // Find the most recent thread for the current user
    let thread = await ChatThread.findOne({
      userId: req.user._id
    }).sort({ createdAt: -1 })
      .populate('userId', 'name username vipTier')
      .populate('assignedAgentId', 'name email avatar')
      .lean();

    if (!thread) {
      // If none exists, automatically create a new one!
      thread = await ChatThread.create({
        userId: req.user._id,
        subject: 'VIP Support Chat',
        priority: 'standard',
        caseNumber: await generateCaseNumber()
      });

      await ChatMessage.create({
        threadId: thread._id,
        senderId: req.user._id,
        senderRole: 'system',
        message: `Welcome to Uptown Slots VIP Support. An agent will be with you shortly.`
      });

      // Fetch again to populate
      thread = await ChatThread.findById(thread._id)
        .populate('userId', 'name username vipTier')
        .lean();
    }

    res.json({ success: true, data: thread });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Get Thread Messages ──────────────────────────────────────────────────────
router.get('/threads/:id/messages', protect, async (req, res) => {
  try {
    const thread = await ChatThread.findById(req.params.id)
      .populate('userId', 'name username')
      .populate('assignedAgentId', 'name email avatar');

    if (!thread) return res.status(404).json({ success: false, message: 'Thread not found' });

    const isOwner = thread.userId._id.toString() === req.user._id.toString();
    const isStaff = hasChatAccess(req.user);
    if (!isOwner && !isStaff) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const messages = await ChatMessage.find({ threadId: thread._id })
      .sort({ createdAt: 1 })
      .populate('senderId', 'name avatar role')
      .lean();

    // Clear unread count when thread messages are loaded by staff (excluding owner)
    const isStaffReader = isStaff && thread.userId?._id?.toString() !== req.user._id.toString();
    if (isStaffReader && thread.unreadCount > 0) {
      thread.unreadCount = 0;
      await thread.save();
    }

    res.json({ success: true, data: { thread, messages } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Send Message ─────────────────────────────────────────────────────────────
router.post('/threads/:id/messages', protect, async (req, res) => {
  try {
    const { message, attachments } = req.body;
    const thread = await ChatThread.findById(req.params.id);
    if (!thread) return res.status(404).json({ success: false, message: 'Thread not found' });

    const isOwner = thread.userId.toString() === req.user._id.toString();
    const isStaff = hasChatAccess(req.user);
    if (!isOwner && !isStaff) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const uploadedAttachments = [];
    if (attachments && Array.isArray(attachments)) {
      for (const attachment of attachments) {
        if (attachment.startsWith('data:image')) {
          const uploadedUrl = await uploadImage(attachment, 'support', true);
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

    const isStaffSender = hasChatAccess(req.user) &&
                          thread.userId.toString() !== req.user._id.toString();
    if (!isStaffSender) {
      thread.userHasMessaged = true;
      if (thread.status !== 'open') {
        thread.status = 'open';
      }
      thread.unreadCount = (thread.unreadCount || 0) + 1;
    }
    thread.lastMessageAt = new Date();
    await thread.save();

    const populated = await msg.populate('senderId', 'name avatar role');

    // Live Socket dispatch
    try {
      const io = getIO();
      io.to(thread._id.toString()).emit('new_message', populated);
      io.to('admin_lobby').emit('thread_activity', {
        threadId: thread._id,
        message: populated,
        unreadCount: thread.unreadCount,
        status: thread.status,
        lastMessageAt: thread.lastMessageAt
      });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Assign Agent ─────────────────────────────────────────────────────────────
router.patch('/threads/:id/assign', protect, requirePermission('chat'), async (req, res) => {
  try {
    const thread = await ChatThread.findByIdAndUpdate(
      req.params.id,
      { assignedAgentId: req.user._id, status: 'assigned' },
      { new: true }
    ).populate('userId', 'name username');

    res.json({ success: true, data: thread });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Close Thread ─────────────────────────────────────────────────────────────
router.patch('/threads/:id/close', protect, requirePermission('chat'), async (req, res) => {
  try {
    const thread = await ChatThread.findByIdAndUpdate(
      req.params.id,
      { status: 'resolved' },
      { new: true }
    );

    res.json({ success: true, data: thread });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Open Thread ──────────────────────────────────────────────────────────────
router.patch('/threads/:id/open', protect, requirePermission('chat'), async (req, res) => {
  try {
    const thread = await ChatThread.findByIdAndUpdate(
      req.params.id,
      { status: 'open' },
      { new: true }
    );

    res.json({ success: true, data: thread });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.seedCaseNumberCounter = seedCaseNumberCounter;
module.exports = router;
