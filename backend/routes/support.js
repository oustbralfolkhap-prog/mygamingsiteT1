const express = require('express');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { protect, requirePermission } = require('../middleware/auth');
const User = require('../models/User');
const { ChatThread, ChatMessage, Counter, SavedReply } = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
const { getIO } = require('../config/socket');
const router = express.Router();

const WELCOME_MESSAGE = "👋 Welcome to Fortune Palace! Our support team is online and available right now — ask us anything, we're happy to help.";

// Short preview text for the admin inbox's thread list -- mirrors
// AdminSupport.vue's own toast-preview fallback for an attachment-only
// message, kept in sync so both read the same way.
function previewFor(message, attachments) {
  const text = (message || '').trim();
  if (text) return text;
  if (attachments && attachments.length) return '📷 Photo';
  return '';
}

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

// ─── Guest Session (public — lets a logged-out visitor use chat) ─────────────
// Mints a minimal, anonymous User account + JWT so a visitor who hasn't
// signed up yet can still open the support chat. From this point on they're
// just an ordinary 'user' as far as every other route/socket auth check is
// concerned -- no parallel guest system, same single users collection.
router.post('/guest', async (req, res) => {
  try {
    const placeholderEmail = `guest-${crypto.randomBytes(8).toString('hex')}@guest.fortunepalace.local`;
    const guest = await User.create({
      name: 'Guest',
      email: placeholderEmail,
      role: 'user',
      authProvider: 'email',
      isGuest: true
    });

    const token = jwt.sign({ id: guest._id, tokenVersion: guest.tokenVersion }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    });

    res.status(201).json({ success: true, data: { token, user: { id: guest._id, name: guest.name, isGuest: true } } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Create Thread ────────────────────────────────────────────────────────────
router.post('/threads', protect, async (req, res) => {
  try {
    const { subject, priority } = req.body;
    const thread = await ChatThread.create({
      userId: req.user._id,
      subject: subject || 'Support Request',
      priority: priority || 'standard',
      caseNumber: await generateCaseNumber(),
      lastMessage: WELCOME_MESSAGE,
      lastMessageSenderRole: 'system'
    });

    await ChatMessage.create({
      threadId: thread._id,
      senderId: req.user._id,
      senderRole: 'system',
      message: WELCOME_MESSAGE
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
      .populate('userId', 'name username vipTier isGuest')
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
      .populate('userId', 'name username vipTier isGuest')
      .populate('assignedAgentId', 'name email avatar')
      .lean();

    let isNew = false;
    if (!thread) {
      // If none exists, automatically create a new one!
      isNew = true;
      thread = await ChatThread.create({
        userId: req.user._id,
        subject: 'Support Chat',
        priority: 'standard',
        caseNumber: await generateCaseNumber(),
        lastMessage: WELCOME_MESSAGE,
        lastMessageSenderRole: 'system'
      });

      await ChatMessage.create({
        threadId: thread._id,
        senderId: req.user._id,
        senderRole: 'system',
        message: WELCOME_MESSAGE
      });

      // Fetch again to populate
      thread = await ChatThread.findById(thread._id)
        .populate('userId', 'name username vipTier isGuest')
        .lean();
    }

    // isNew tells the widget "the welcome message was just created, flag it
    // unread" -- that message is written directly via REST above, not over
    // the socket's new_message event, so it would otherwise never trigger
    // the usual unread-badge path a live reply does.
    res.json({ success: true, data: { ...thread, isNew } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Get Thread Messages ──────────────────────────────────────────────────────
router.get('/threads/:id/messages', protect, async (req, res) => {
  try {
    const thread = await ChatThread.findById(req.params.id)
      .populate('userId', 'name username isGuest')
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
    // Deliberately NOT clearing the player's own userUnreadCount here --
    // ChatWidget prefetches this same endpoint on every page's mount
    // regardless of whether its floating panel is actually open, so clearing
    // on fetch would mark a reply "read" before the player ever saw it. See
    // POST /threads/:id/read, called only when the chat UI is genuinely opened.

    res.json({ success: true, data: { thread, messages } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Mark Thread Read (player) ─────────────────────────────────────────────────
// Separate from GET /threads/:id/messages on purpose -- see the comment on
// that route. Call this only when the chat UI is actually opened/visible to
// the player, not from a background prefetch.
router.post('/threads/:id/read', protect, async (req, res) => {
  try {
    const thread = await ChatThread.findById(req.params.id).select('userId userUnreadCount');
    if (!thread) return res.status(404).json({ success: false, message: 'Thread not found' });
    if (thread.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (thread.userUnreadCount > 0) {
      thread.userUnreadCount = 0;
      await thread.save();
    }
    res.json({ success: true });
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
    } else {
      thread.userUnreadCount = (thread.userUnreadCount || 0) + 1;
    }
    thread.lastMessage = previewFor(message, uploadedAttachments);
    thread.lastMessageSenderRole = msg.senderRole;
    thread.lastMessageAt = new Date();
    await thread.save();

    const populated = await msg.populate('senderId', 'name avatar role');

    // Live Socket dispatch
    try {
      const io = getIO();
      io.to(thread._id.toString()).emit('new_message', populated);
      io.to('room:chat').emit('thread_activity', {
        threadId: thread._id,
        message: populated,
        unreadCount: thread.unreadCount,
        status: thread.status,
        lastMessage: thread.lastMessage,
        lastMessageSenderRole: thread.lastMessageSenderRole,
        lastMessageAt: thread.lastMessageAt
      });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    // Deliberately NOT logged into the unified notification bell -- a long
    // chat session would otherwise fill it with one entry per message,
    // burying the account-level notifications (deposits, withdrawals, KYC)
    // that actually need attention. The chat widget/page already shows new
    // messages live with their own badge/chime, which covers discoverability
    // without needing a second copy in the bell.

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
    ).populate('userId', 'name username isGuest');

    // Live push so the pending-count nav badge (SideNav.vue) and any open
    // support queue list stay in sync instead of only on next refresh.
    try {
      getIO().to('room:chat').emit('thread_activity', { threadId: thread._id, status: thread.status });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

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

    try {
      getIO().to('room:chat').emit('thread_activity', { threadId: thread._id, status: thread.status });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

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

    try {
      getIO().to('room:chat').emit('thread_activity', { threadId: thread._id, status: thread.status });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    res.json({ success: true, data: thread });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Saved Replies (canned chat responses) ────────────────────────────────────
// Shared team-wide across every agent -- see AdminSupport.vue's /shortcut
// dropdown in the message composer.
router.get('/saved-replies', protect, requirePermission('chat'), async (req, res) => {
  try {
    const replies = await SavedReply.find().sort({ shortcut: 1 }).lean();
    res.json({ success: true, data: replies });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.post('/saved-replies', protect, requirePermission('chat'), async (req, res) => {
  try {
    const shortcut = (req.body.shortcut || '').trim().toLowerCase().replace(/^\/+/, '');
    const message = (req.body.message || '').trim();
    if (!shortcut || !message) {
      return res.status(400).json({ success: false, message: 'Both a shortcut and a message are required.' });
    }

    const existing = await SavedReply.findOne({ shortcut }, '_id').lean();
    if (existing) {
      return res.status(400).json({ success: false, message: `A saved reply for "/${shortcut}" already exists.` });
    }

    const reply = await SavedReply.create({ shortcut, message, createdBy: req.user._id });
    res.status(201).json({ success: true, data: reply });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.patch('/saved-replies/:id', protect, requirePermission('chat'), async (req, res) => {
  try {
    const updateFields = {};
    if (req.body.shortcut !== undefined) updateFields.shortcut = req.body.shortcut.trim().toLowerCase().replace(/^\/+/, '');
    if (req.body.message !== undefined) updateFields.message = req.body.message.trim();

    const reply = await SavedReply.findByIdAndUpdate(req.params.id, updateFields, { new: true, runValidators: true });
    if (!reply) return res.status(404).json({ success: false, message: 'Saved reply not found.' });

    res.json({ success: true, data: reply });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'That shortcut is already in use.' });
    }
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.delete('/saved-replies/:id', protect, requirePermission('chat'), async (req, res) => {
  try {
    const reply = await SavedReply.findByIdAndDelete(req.params.id);
    if (!reply) return res.status(404).json({ success: false, message: 'Saved reply not found.' });
    res.json({ success: true, message: 'Saved reply deleted.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.seedCaseNumberCounter = seedCaseNumberCounter;
module.exports = router;
