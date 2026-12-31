const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { PERMISSION_KEYS } = require('../config/permissions');
const User = require('../models/User');
const { GameCredential, PaymentConfirmation, AuditLog, ScoreTransaction, ReceivingAccount, ChatThread, ChatMessage, WithdrawalRequest, BonusSettings, Referral, CloverSettings, SpinReward, KycSubmission, SignupLimitSettings, Notification, Suggestion } = require('../models/index');
const { encrypt } = require('../config/encryption');
const GameAccount = require('../models/GameAccount');
const { uploadImage } = require('../config/cloudinary');
const { decrypt } = require('../config/encryption');
const { notifyUser, pushBalanceUpdate } = require('../config/notifications');
const { processTierDepositBonus } = require('../config/depositBonus');
const { TIER_ORDER, getTierConfig, getTierForTotal } = require('../config/tiers');
const { lookupIpLocation } = require('../config/geoip');
const { BONUS_MIN_REDEEM_MULTIPLIER } = require('../config/bonusWallet');
const GameOrchestrator = require('../config/gameOrchestrator');
const RECHARGEABLE_GAMES = ['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'];
const { validatePassword } = require('../config/passwordPolicy');
const { invalidate } = require('../config/simpleCache');
const { getIO, emitWithDiagnostics } = require('../config/socket');
const router = express.Router();

// Every admin route requires auth; which specific routes a given staff
// account can reach is decided per-route below via requirePermission(),
// not by a single blanket role gate — see config/permissions.js.
router.use(protect);

// ─── Dashboard KPIs ───────────────────────────────────────────────────────────
router.get('/dashboard', requirePermission('dashboard'), async (req, res) => {
  try {
    // Calculate Today's Deposits and Withdrawals (since Karachi midnight --
    // fixed +5h conversion, independent of whatever timezone the server
    // process itself happens to be running in. Same technique as
    // routes/reports.js and /spin-stats below.)
    const KARACHI_OFFSET_MS = 5 * 60 * 60 * 1000;
    const todayKarachi = new Date(Date.now() + KARACHI_OFFSET_MS).toISOString().slice(0, 10);
    const [ky, km, kd] = todayKarachi.split('-').map(Number);
    const startOfToday = new Date(Date.UTC(ky, km - 1, kd) - KARACHI_OFFSET_MS);
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // All 9 KPI queries are independent of each other — run them concurrently.
    const [
      totalUsers,
      activeUsers,
      pendingPayments,
      pendingPaymentsTotal,
      approvedPaymentsTotal,
      chatVolume,
      depositsTodayAgg,
      withdrawalsTodayAgg,
      recentLogs
    ] = await Promise.all([
      User.countDocuments({ role: 'user', isGuest: { $ne: true } }),
      User.countDocuments({ role: 'user', isGuest: { $ne: true }, lastLogin: { $gte: last24h } }),
      PaymentConfirmation.countDocuments({ status: 'pending' }),
      PaymentConfirmation.aggregate([
        { $match: { status: 'pending' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      // Calculate Gross Revenue (approved deposits sum)
      PaymentConfirmation.aggregate([
        { $match: { status: 'approved' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      // Calculate Chat Volume (messages in the last 24 hours)
      ChatMessage.countDocuments({ createdAt: { $gte: last24h } }),
      PaymentConfirmation.aggregate([
        { $match: { status: 'approved', createdAt: { $gte: startOfToday } } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      WithdrawalRequest.aggregate([
        { $match: { status: 'approved', createdAt: { $gte: startOfToday } } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      AuditLog.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('actorId', 'name email avatar')
        .lean()
    ]);

    const grossRevenue = approvedPaymentsTotal[0]?.total || 0;
    const totalDepositsToday = depositsTodayAgg[0]?.total || 0;
    const totalWithdrawalsToday = withdrawalsTodayAgg[0]?.total || 0;

    res.json({
      success: true,
      data: {
        kpis: {
          totalUsers,
          activeUsers,
          pendingPayments,
          pendingPaymentsTotal: pendingPaymentsTotal[0]?.total || 0,
          grossRevenue,
          chatVolume,
          totalDepositsToday,
          totalWithdrawalsToday
        },
        recentActivity: recentLogs
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Pending-action nav badge counts ──────────────────────────────────────────
// Snapshot for SideNav.vue's per-item badges. Sockets only deliver events
// going forward from connection time, so this REST endpoint is what seeds
// (and, on any live event, refreshes) the initial counts. Every key is
// permission-gated individually -- no router-level requirePermission -- so
// a staff member only holding e.g. `kyc` gets `{ kyc: n }` back, not the
// other 3 categories' counts just because they're authenticated.
router.get('/notifications/counts', async (req, res) => {
  try {
    const isSuperadmin = req.user.role === 'superadmin';
    const held = req.user.permissions || [];
    const has = (key) => isSuperadmin || held.includes(key);

    const data = {};
    const jobs = [];
    // Excludes card/Google Pay/Apple Pay/Clover methods -- those are a
    // pending count for the separate Link Payments queue (see
    // LINK_PAYMENT_METHODS below), not this manual-review Payments queue.
    if (has('payments')) jobs.push(PaymentConfirmation.countDocuments({ status: 'pending', method: { $nin: LINK_PAYMENT_METHODS } }).then(n => { data.payments = n; }));
    if (has('withdrawals')) jobs.push(WithdrawalRequest.countDocuments({ status: 'pending' }).then(n => { data.withdrawals = n; }));
    if (has('kyc')) jobs.push(KycSubmission.countDocuments({ status: 'pending' }).then(n => { data.kyc = n; }));
    // userHasMessaged matches the same filter AdminSupport.vue's queue uses
    // (GET /support/threads) -- without it, this would count every thread
    // GET /support/active auto-creates the first time any user ever opens
    // the chat widget (even if they never send a real message), which
    // stays status 'open' forever unless staff explicitly closes it.
    if (has('chat')) jobs.push(ChatThread.countDocuments({ status: { $in: ['open', 'assigned'] }, userHasMessaged: true }).then(n => { data.chat = n; }));
    if (has('suggestions')) jobs.push(Suggestion.countDocuments({ status: 'pending' }).then(n => { data.suggestions = n; }));

    await Promise.all(jobs);
    res.json({ success: true, data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// A payment/withdrawal/KYC submission or chat message that arrived while an
// admin's socket was mid-reconnect (zombie connection, ping-timeout, tab
// backgrounded, etc.) never reaches AppLayout.vue's live socket handlers --
// unlike /notifications/counts above (which that reconnect path already
// re-fetches), that admin never got the actual toast/sound/bell-list alert
// for it, only a pending count that quietly ticked up. This returns enough
// of each category's most recent items for the frontend to diff against
// what it's already shown and backfill (push + toast + sound) anything
// genuinely missed -- same shape/intent as the player side's own
// /users/notifications-backed resyncMissed().
router.get('/notifications/recent', async (req, res) => {
  try {
    const isSuperadmin = req.user.role === 'superadmin';
    const held = req.user.permissions || [];
    const has = (key) => isSuperadmin || held.includes(key);

    const data = { payments: [], withdrawals: [], kyc: [], chat: [], suggestions: [] };
    const jobs = [];

    if (has('payments')) {
      jobs.push(PaymentConfirmation.find({ status: 'pending', method: { $nin: LINK_PAYMENT_METHODS } })
        .sort({ createdAt: -1 }).limit(10).populate('userId', 'name username').lean()
        .then(rows => {
          data.payments = rows.map(p => ({
            id: p._id.toString(),
            message: `New payment — $${Number(p.amount || 0).toFixed(2)} from ${p.userId?.name || p.userId?.username || 'a player'}`,
            ts: p.createdAt
          }));
        }));
    }
    if (has('withdrawals')) {
      jobs.push(WithdrawalRequest.find({ status: 'pending' })
        .sort({ createdAt: -1 }).limit(10).populate('userId', 'name username').lean()
        .then(rows => {
          data.withdrawals = rows.map(w => ({
            id: w._id.toString(),
            message: `New withdrawal — $${Number(w.amount || 0).toFixed(2)} from ${w.userId?.name || w.userId?.username || 'a player'}`,
            ts: w.createdAt
          }));
        }));
    }
    if (has('kyc')) {
      jobs.push(KycSubmission.find({ status: 'pending' })
        .sort({ createdAt: -1 }).limit(10).populate('userId', 'name username').lean()
        .then(rows => {
          data.kyc = rows.map(k => ({
            id: k._id.toString(),
            message: `New KYC submission from ${k.userId?.name || k.userId?.username || 'a player'}`,
            ts: k.createdAt
          }));
        }));
    }
    if (has('chat')) {
      jobs.push(ChatThread.find({ status: { $in: ['open', 'assigned'] }, userHasMessaged: true, lastMessageSenderRole: 'user' })
        .sort({ lastMessageAt: -1 }).limit(10).lean()
        .then(rows => {
          data.chat = rows.map(t => ({
            id: `${t._id.toString()}-${new Date(t.lastMessageAt).getTime()}`,
            message: t.lastMessage || 'New support message',
            ts: t.lastMessageAt
          }));
        }));
    }
    if (has('suggestions')) {
      jobs.push(Suggestion.find({ status: 'pending' })
        .sort({ createdAt: -1 }).limit(10).populate('userId', 'name username').lean()
        .then(rows => {
          data.suggestions = rows.map(s => ({
            id: s._id.toString(),
            message: `New ${s.type === 'suggestion' ? 'suggestion' : 'complaint/bug report'} from ${s.userId?.name || s.userId?.username || 'a player'}`,
            ts: s.createdAt
          }));
        }));
    }

    await Promise.all(jobs);
    res.json({ success: true, data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Spin Wheel Daily Stats ───────────────────────────────────────────────────
// Scoped to a single calendar day (defaults to today, Asia/Karachi -- see
// KARACHI_OFFSET_MS below) rather than an all-time view -- this is meant
// for a daily pulse check on the wheel (volume, payout, any one player
// spinning/winning unusually much), not a historical report.
router.get('/spin-stats', requirePermission('spinWheel'), async (req, res) => {
  try {
    const { date, page = 1, limit = 20, search } = req.query;

    // Fixed +5h conversion to/from Asia/Karachi, independent of whatever
    // timezone the server process itself happens to be running in (Railway
    // may or may not have TZ set to match) -- otherwise "today" here could
    // silently mean a different calendar day than the business's actual
    // Karachi-local "today", making a spin made moments ago look like it
    // landed on the wrong day. Same technique as routes/reports.js.
    const KARACHI_OFFSET_MS = 5 * 60 * 60 * 1000;
    const dateMatch = typeof date === 'string' && date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const dateStr = dateMatch ? date : new Date(Date.now() + KARACHI_OFFSET_MS).toISOString().slice(0, 10);
    const [y, m, d] = dateStr.split('-').map(Number);
    const startOfDay = new Date(Date.UTC(y, m - 1, d) - KARACHI_OFFSET_MS);
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
    const dateFilter = { spinDate: { $gte: startOfDay, $lt: endOfDay } };

    const listQuery = { ...dateFilter };
    if (search) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchRegex = new RegExp(escaped, 'i');
      const matchingUsers = await User.find({ $or: [{ name: searchRegex }, { username: searchRegex }] }).select('_id').lean();
      listQuery.userId = { $in: matchingUsers.map(u => u._id) };
    }

    // Summary aggregate, the biggest-win detail lookup, and the (possibly
    // search-narrowed) paginated list are all independent reads.
    const [summaryAgg, biggestWinRecord, spins, listTotal] = await Promise.all([
      SpinReward.aggregate([
        { $match: dateFilter },
        { $group: {
          _id: null,
          totalSpins: { $sum: 1 },
          totalWon: { $sum: '$rewardValue' },
          uniquePlayers: { $addToSet: '$userId' }
        } }
      ]),
      SpinReward.findOne(dateFilter).sort({ rewardValue: -1 }).populate('userId', 'name username').lean(),
      SpinReward.find(listQuery)
        .sort({ spinDate: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .populate('userId', 'name username')
        .lean(),
      SpinReward.countDocuments(listQuery)
    ]);

    const summary = summaryAgg[0] || { totalSpins: 0, totalWon: 0, uniquePlayers: [] };

    res.json({
      success: true,
      data: {
        date: dateStr,
        summary: {
          totalSpins: summary.totalSpins,
          totalWon: summary.totalWon,
          uniquePlayers: summary.uniquePlayers.length,
          averageWin: summary.totalSpins > 0 ? summary.totalWon / summary.totalSpins : 0,
          biggestWin: biggestWinRecord ? {
            amount: biggestWinRecord.rewardValue,
            label: biggestWinRecord.segmentLabel,
            playerName: biggestWinRecord.userId?.name || 'Deleted Player',
            playerUsername: biggestWinRecord.userId?.username || ''
          } : null
        },
        spins: spins.map(s => ({
          _id: s._id,
          playerId: s.userId?._id || null,
          playerName: s.userId?.name || 'Deleted Player',
          playerUsername: s.userId?.username || '',
          label: s.segmentLabel,
          amount: s.rewardValue,
          type: s.rewardType,
          spinDate: s.spinDate
        })),
        pagination: { page: Number(page), limit: Number(limit), total: listTotal }
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Signup Protection: get/update the per-device & per-IP signup caps ────────
// Whole purpose is stopping the same person farming the one-time signup
// free spin with throwaway emails -- see config/deviceLimit.js.
router.get('/signup-limit/settings', requirePermission('signupLimit'), async (req, res) => {
  try {
    const settings = await SignupLimitSettings.getSettings();
    res.json({ success: true, data: settings });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.patch('/signup-limit/settings', requirePermission('signupLimit'), async (req, res) => {
  try {
    const { maxSignupsPerDevice, maxSignupsPerIp, deviceLimitEnabled, ipLimitEnabled } = req.body;
    const update = { updatedBy: req.user._id };

    if (maxSignupsPerDevice !== undefined) {
      const n = Number(maxSignupsPerDevice);
      if (!Number.isInteger(n) || n < 1) return res.status(400).json({ success: false, message: 'Max signups per device must be a whole number of at least 1.' });
      update.maxSignupsPerDevice = n;
    }
    if (maxSignupsPerIp !== undefined) {
      const n = Number(maxSignupsPerIp);
      if (!Number.isInteger(n) || n < 1) return res.status(400).json({ success: false, message: 'Max signups per IP must be a whole number of at least 1.' });
      update.maxSignupsPerIp = n;
    }
    if (deviceLimitEnabled !== undefined) update.deviceLimitEnabled = !!deviceLimitEnabled;
    if (ipLimitEnabled !== undefined) update.ipLimitEnabled = !!ipLimitEnabled;

    await SignupLimitSettings.getSettings(); // ensure the singleton exists before updating
    const settings = await SignupLimitSettings.findByIdAndUpdate('singleton', update, { new: true });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'UPDATE_SIGNUP_LIMIT_SETTINGS',
      entityType: 'SignupLimitSettings',
      metadata: {
        maxSignupsPerDevice: settings.maxSignupsPerDevice,
        maxSignupsPerIp: settings.maxSignupsPerIp,
        deviceLimitEnabled: settings.deviceLimitEnabled,
        ipLimitEnabled: settings.ipLimitEnabled
      },
      status: 'success'
    });

    res.json({ success: true, data: settings });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Signup Protection: list signups blocked by the device/IP cap ─────────────
router.get('/signup-limit/blocked', requirePermission('signupLimit'), async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 20);
    const query = { action: 'SIGNUP_BLOCKED' };

    const [logs, total] = await Promise.all([
      AuditLog.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AuditLog.countDocuments(query)
    ]);

    const blocked = logs.map(log => ({
      _id: log._id,
      blockedAt: log.createdAt,
      authProvider: log.metadata?.authProvider || 'email',
      attemptedUsername: log.metadata?.attemptedUsername || null,
      attemptedEmail: log.metadata?.attemptedEmail || null,
      attemptedName: log.metadata?.attemptedName || null,
      deviceId: log.metadata?.deviceId || null,
      ip: log.metadata?.ip || log.ipAddress || null,
      reason: log.metadata?.reason || 'device',
      deviceCount: log.metadata?.deviceCount ?? 0,
      ipCount: log.metadata?.ipCount ?? 0
    }));

    res.json({ success: true, data: { blocked }, pagination: { page, limit, total } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Signup Protection: full picture behind one blocked attempt's device/IP ──
// Everything tied to this device id and/or this IP: every real account that
// already exists on either one (what actually triggered the cap), every
// other signup attempt blocked from either one (the full pattern, not just
// this one row), and roughly where the IP is. All purely informational for
// an admin eyeballing whether this looks like one person retrying with
// throwaway emails vs. a wider farm -- never used in any access-control
// decision (see config/deviceLimit.js for the real enforcement).
router.get('/signup-limit/details', requirePermission('signupLimit'), async (req, res) => {
  try {
    const deviceId = req.query.deviceId || null;
    const ip = req.query.ip || null;
    if (!deviceId && !ip) {
      return res.status(400).json({ success: false, message: 'deviceId or ip is required.' });
    }

    const identityOr = [];
    if (deviceId) identityOr.push({ deviceId });
    if (ip) identityOr.push({ signupIp: ip });

    const auditOr = [];
    if (deviceId) auditOr.push({ 'metadata.deviceId': deviceId });
    if (ip) auditOr.push({ 'metadata.ip': ip });

    const [accounts, blockedLogs, location] = await Promise.all([
      User.find({ role: 'user', isGuest: { $ne: true }, $or: identityOr })
        .select('_id email username name status createdAt deviceId signupIp')
        .sort({ createdAt: -1 })
        .lean(),
      AuditLog.find({ action: 'SIGNUP_BLOCKED', $or: auditOr })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      lookupIpLocation(ip)
    ]);

    const blockedAttempts = blockedLogs.map(log => ({
      _id: log._id,
      blockedAt: log.createdAt,
      authProvider: log.metadata?.authProvider || 'email',
      attemptedUsername: log.metadata?.attemptedUsername || null,
      attemptedEmail: log.metadata?.attemptedEmail || null,
      attemptedName: log.metadata?.attemptedName || null,
      deviceId: log.metadata?.deviceId || null,
      ip: log.metadata?.ip || log.ipAddress || null,
      reason: log.metadata?.reason || 'device'
    }));

    res.json({ success: true, data: { accounts, blockedAttempts, location } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── List All Staff/Superadmin Users ───────────────────────────────────────────
router.get('/users', requirePermission('staffManagement'), async (req, res) => {
  try {
    const { role, status, search, page = 1, limit = 20 } = req.query;
    const query = {};

    if (role && ['staff', 'superadmin'].includes(role)) {
      query.role = role;
    } else {
      // Only list administrative/staff users here — regular players are managed
      // through the separate Players screen, not Staff Management.
      query.role = { $in: ['staff', 'superadmin'] };
    }

    if (status && ['active', 'suspended', 'banned'].includes(status)) query.status = status;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: new RegExp(escaped, 'i') },
        { email: new RegExp(escaped, 'i') }
      ];
    }

    const users = await User.find(query)
      .select('-password -plainPassword')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();

    const total = await User.countDocuments(query);
    res.json({ success: true, data: users, pagination: { page, limit, total } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Filters a requested permissions array down to real keys, and blocks
// granting 'staffManagement' itself unless the requester is a superadmin --
// otherwise any staff member with staffManagement could hand themselves (or
// anyone) that same power, collapsing the whole permission boundary.
function sanitizePermissions(requestedPermissions, requesterRole) {
  const next = Array.isArray(requestedPermissions)
    ? requestedPermissions.filter(p => PERMISSION_KEYS.includes(p))
    : [];
  if (next.includes('staffManagement') && requesterRole !== 'superadmin') {
    throw Object.assign(new Error('Only a superadmin can grant Staff Management permission.'), { status: 403 });
  }
  return next;
}

// ─── Create Staff User ─────────────────────────────────────────────────────────
router.post('/users', requirePermission('staffManagement'), async (req, res) => {
  try {
    const { name, email, role, password, permissions } = req.body;

    // Only a superadmin can create another superadmin; everyone else creating
    // a staff account gets role 'staff' regardless of what was requested.
    const targetRole = (role === 'superadmin') ? 'superadmin' : 'staff';
    if (targetRole === 'superadmin' && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Only a superadmin can create another superadmin.' });
    }

    let targetPermissions = [];
    if (targetRole === 'staff') {
      try {
        targetPermissions = sanitizePermissions(permissions, req.user.role);
      } catch (e) {
        return res.status(e.status || 400).json({ success: false, message: e.message });
      }
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }

    const existing = await User.findOne({ email: email.toLowerCase() }, '_id').lean();
    if (existing) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase(),
      role: targetRole,
      permissions: targetPermissions,
      password,
      authProvider: 'email',
      isEmailVerified: true // Pre-verified since created by staff management
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'CREATE_STAFF_USER',
      entityType: 'User',
      entityId: user._id,
      metadata: { targetRole, targetEmail: email, permissions: targetPermissions },
      status: 'success'
    });

    const responseUser = user.toObject();
    delete responseUser.password;
    res.status(201).json({ success: true, data: responseUser });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Update Staff User (details, role, permissions) ────────────────────────────
router.patch('/users/:id', requirePermission('staffManagement'), async (req, res) => {
  try {
    const { name, email, role, password, permissions } = req.body;

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    // Editing your own account here would let a staff member (e.g.) drop
    // their own restrictions or quietly promote themselves — use the normal
    // profile/password-change flow for your own account instead.
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot edit your own account from Staff Management.' });
    }
    if (user.role === 'superadmin' && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Only a superadmin can edit another superadmin.' });
    }

    if (role !== undefined) {
      if (role === 'superadmin' && req.user.role !== 'superadmin') {
        return res.status(403).json({ success: false, message: 'Only a superadmin can promote someone to superadmin.' });
      }
      user.role = (role === 'superadmin') ? 'superadmin' : 'staff';
    }

    if (permissions !== undefined && user.role === 'staff') {
      try {
        user.permissions = sanitizePermissions(permissions, req.user.role);
      } catch (e) {
        return res.status(e.status || 400).json({ success: false, message: e.message });
      }
    }

    if (name) user.name = name.trim();
    if (email) user.email = email.toLowerCase().trim();
    if (password) {
      const passwordError = validatePassword(password);
      if (passwordError) {
        return res.status(400).json({ success: false, message: passwordError });
      }
      user.password = password;
      // A staff account permanently locked by registerFailedLogin() (see
      // models/User.js) only unlocks here -- an admin setting a fresh
      // password through this route -- never via the account's own
      // self-service forgot-password flow, by design.
      user.accountLocked = false;
      user.failedLoginAttempts = 0;
      user.lockUntil = undefined;
    }

    await user.save();

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'UPDATE_STAFF_USER',
      entityType: 'User',
      entityId: user._id,
      metadata: { targetEmail: user.email, role: user.role, permissions: user.permissions },
      status: 'success'
    });

    const responseUser = user.toObject();
    delete responseUser.password;
    res.json({ success: true, data: responseUser });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Delete Staff User ──────────────────────────────────────────────────────────
router.delete('/users/:id', requirePermission('staffManagement'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
    }
    if (user.role === 'superadmin' && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Only a superadmin can delete a superadmin.' });
    }

    await User.findByIdAndDelete(req.params.id);

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'DELETE_STAFF_USER',
      entityType: 'User',
      entityId: user._id,
      metadata: { deletedEmail: user.email },
      status: 'success'
    });

    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Admins paste this straight from a browser address bar, which routinely
// carries junk that silently breaks every request built from it later:
// a hash fragment (SPA client-side routes, e.g. "https://host/#/login" --
// everything from "#" on is never actually sent over HTTP) and/or a
// trailing slash (produces a double "//" when a path gets appended, which
// some vendor servers 404 on). Both have already broken a real game's
// integration in production before this existed -- strip them once here
// rather than relying on every call site downstream to defend against it.
function sanitizeApiBaseUrl(url) {
  if (!url) return url;
  return url.trim().replace(/#.*$/, '').replace(/\/+$/, '');
}

// A link saved here without a scheme (e.g. "gamevault999.app") is a RELATIVE
// url to the browser, not an external one -- clicking it on the player
// frontend resolves against our own origin and the SPA's catch-all route
// just lands back on our own site instead of visibly erroring. Force a
// scheme at save time so this can't be entered wrong.
function normalizeExternalUrl(url) {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  return /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/+/, '')}`;
}

// ─── Game Credentials ─────────────────────────────────────────────────────────
router.get('/credentials', requirePermission('gameCredentials'), async (req, res) => {
  try {
    const credentials = await GameCredential.find().select('-loginPassword -token -tokenExpiresAt -cookie').lean();
    res.json({ success: true, data: credentials });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.post('/credentials', requirePermission('gameCredentials'), async (req, res) => {
  try {
    const { gameName, gameDisplayName, gameId, loginUsername, loginPassword, apiBaseUrl, webLink, androidLink, iosLink } = req.body;

    const updateFields = {
      gameName,
      gameDisplayName,
      gameId,
      loginUsername,
      apiBaseUrl: sanitizeApiBaseUrl(apiBaseUrl),
      webLink: normalizeExternalUrl(webLink),
      androidLink: normalizeExternalUrl(androidLink),
      iosLink: normalizeExternalUrl(iosLink),
      updatedBy: req.user._id,
      status: 'active'
    };

    // category/isHot/isNewGame/isUnderUpdate are owned by the Panels screen (see
    // /panels routes below), not this one -- deliberately not read from
    // req.body here so a Credentials save can never clobber them.

    if (loginPassword && loginPassword.trim() !== '') {
      updateFields.loginPassword = loginPassword;
    }

    // Invalidate existing token if username, password, or base URL changes
    const existing = await GameCredential.findOne({ gameName }).lean();
    if (existing) {
      const isUsernameChanged = loginUsername && loginUsername !== existing.loginUsername;
      const isPasswordChanged = loginPassword && loginPassword.trim() !== '' && loginPassword !== existing.loginPassword;
      const isBaseUrlChanged = updateFields.apiBaseUrl && updateFields.apiBaseUrl !== existing.apiBaseUrl;

      if (isUsernameChanged || isPasswordChanged || isBaseUrlChanged) {
        console.log(`[Admin API] Credentials changed for ${gameName}. Invalidating cached session token.`);
        updateFields.token = null;
        updateFields.tokenExpiresAt = null;
        updateFields.cookie = null;
      }
    }

    const cred = await GameCredential.findOneAndUpdate(
      { gameName },
      updateFields,
      { upsert: true, new: true }
    );
    invalidate('games:');
    invalidate(`game:${gameName}`);
    invalidate('stats:public-home');

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'UPDATE_GAME_CREDENTIALS',
      entityType: 'GameCredential',
      entityId: cred._id,
      metadata: { gameName },
      status: 'success'
    });

    const responseData = cred.toObject();
    delete responseData.loginPassword;
    delete responseData.token;
    delete responseData.tokenExpiresAt;
    delete responseData.cookie;

    res.json({ success: true, data: responseData });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.delete('/credentials/:id', requirePermission('gameCredentials'), async (req, res) => {
  try {
    const cred = await GameCredential.findByIdAndDelete(req.params.id);
    if (!cred) return res.status(404).json({ success: false, message: 'Credential not found' });
    invalidate('games:');
    invalidate(`game:${cred.gameName}`);
    invalidate('stats:public-home');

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
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Panels (Hot/New badges + vendor-update maintenance toggle) ───────────────
// Separate permission from gameCredentials -- a staff member who manages
// which games are Hot/New/under maintenance doesn't need access to the
// login credentials screen (apiBaseUrl, gameId, usernames) to do that job.
router.get('/panels', requirePermission('panels'), async (req, res) => {
  try {
    const panels = await GameCredential
      .find()
      .select('gameName gameDisplayName category isHot isNewGame isUnderUpdate updatedAt')
      .lean();
    res.json({ success: true, data: panels });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.patch('/panels/:id', requirePermission('panels'), async (req, res) => {
  try {
    const { isHot, isNewGame, isUnderUpdate, category } = req.body;
    const updateFields = { updatedBy: req.user._id };
    if (isHot !== undefined) updateFields.isHot = !!isHot;
    if (isNewGame !== undefined) updateFields.isNewGame = !!isNewGame;
    if (isUnderUpdate !== undefined) updateFields.isUnderUpdate = !!isUnderUpdate;
    if (['fish', 'slots'].includes(category)) updateFields.category = category;

    const cred = await GameCredential.findByIdAndUpdate(req.params.id, updateFields, { new: true })
      .select('gameName gameDisplayName category isHot isNewGame isUnderUpdate updatedAt');
    if (!cred) return res.status(404).json({ success: false, message: 'Game not found' });
    invalidate('games:');
    invalidate(`game:${cred.gameName}`);

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'UPDATE_GAME_PANEL_FLAGS',
      entityType: 'GameCredential',
      entityId: cred._id,
      metadata: { gameName: cred.gameName, isHot, isNewGame, isUnderUpdate, category },
      status: 'success'
    });

    res.json({ success: true, data: cred });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Live agent balance lookup -- GameVault-family games only for now
// (game_vault, vegas_sweep, juwa, juwa_2). Hits the vendor's own API on
// every call rather than caching, since the whole point is "how much is
// in there right now" -- a stale number here defeats the purpose.
router.get('/panels/:id/balance', requirePermission('panels'), async (req, res) => {
  try {
    const cred = await GameCredential.findById(req.params.id).select('gameName').lean();
    if (!cred) return res.status(404).json({ success: false, message: 'Game not found' });

    const GameOrchestrator = require('../config/gameOrchestrator');
    if (!GameOrchestrator.isAgentBalanceSupported(cred.gameName)) {
      return res.status(400).json({ success: false, message: `Agent balance lookup is not yet supported for ${cred.gameName}.` });
    }

    const balance = await GameOrchestrator.getAgentBalance(cred.gameName);
    res.json({ success: true, data: { balance } });
  } catch (error) {
    console.error(`[Admin API] Agent balance lookup failed:`, error.message);
    res.status(400).json({ success: false, message: error.message || 'Failed to fetch agent balance.' });
  }
});

// ─── Clover (Card Payments) Credentials ────────────────────────────────────────
// Same admin screen, same permission as game credentials -- but a single
// settings document rather than a per-game list. privateToken/webhookSecret
// are never included in the response once saved, only whether each is set;
// see models/index.js's CloverSettings for why (encrypted at rest, and this
// codebase's existing write-only convention for secrets shown on this page).
router.get('/clover-settings', requirePermission('gameCredentials'), async (req, res) => {
  try {
    const settings = await CloverSettings.getSettings();
    res.json({
      success: true,
      data: {
        merchantId: settings.merchantId || '',
        apiBaseUrl: settings.apiBaseUrl || '',
        privateTokenConfigured: !!settings.privateToken,
        webhookSecretConfigured: !!settings.webhookSecret,
        updatedAt: settings.updatedAt
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.put('/clover-settings', requirePermission('gameCredentials'), async (req, res) => {
  try {
    const { merchantId, privateToken, webhookSecret, apiBaseUrl } = req.body;

    const updateFields = {
      merchantId: merchantId || '',
      apiBaseUrl: apiBaseUrl || '',
      updatedBy: req.user._id
    };
    // Blank means "leave the existing secret alone" -- same re-enter-to-
    // update convention as loginPassword elsewhere on this screen -- only a
    // non-empty value actually overwrites what's stored.
    if (privateToken && privateToken.trim() !== '') {
      updateFields.privateToken = encrypt(privateToken.trim());
    }
    if (webhookSecret && webhookSecret.trim() !== '') {
      updateFields.webhookSecret = encrypt(webhookSecret.trim());
    }

    await CloverSettings.findByIdAndUpdate('singleton', updateFields, { upsert: true, new: true });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'UPDATE_CLOVER_SETTINGS',
      entityType: 'CloverSettings',
      metadata: { merchantId: updateFields.merchantId },
      status: 'success'
    });

    res.json({ success: true, message: 'Clover settings saved.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Receiving Accounts Configuration (Admin) ──────────────────────────────────
router.get('/receiving-accounts', requirePermission('payments'), async (req, res) => {
  try {
    const accounts = await ReceivingAccount.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: accounts });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.post('/receiving-accounts', requirePermission('payments'), async (req, res) => {
  try {
    const { type, name, tag, qrCodeUrl } = req.body;
    if (!type || !name || !tag) {
      return res.status(400).json({ success: false, message: 'Type, Name and Tag are required.' });
    }

    const uploadedQrUrl = qrCodeUrl && qrCodeUrl.startsWith('data:image')
      ? await uploadImage(qrCodeUrl, 'receiving_accounts')
      : (qrCodeUrl || '');

    const account = await ReceivingAccount.create({ type, name, tag, qrCodeUrl: uploadedQrUrl });
    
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
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.delete('/receiving-accounts/:id', requirePermission('payments'), async (req, res) => {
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
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Clover-routed deposit methods -- these are auto-processed by the webhook
// (routes/clover.js), never need manual approve/reject, and are listed on
// their own "Link Payments" screen (GET /link-payments below) instead of
// here, so they don't clutter the manual Chime/PayPal/crypto review queue
// with rows that never have an action to take.
const LINK_PAYMENT_METHODS = ['clover', 'card', 'google_pay', 'apple_pay'];

// ─── Payment Confirmations ────────────────────────────────────────────────────
router.get('/payments', requirePermission('payments'), async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const validStatuses = ['pending', 'approved', 'rejected', 'under_review'];
    const query = { method: { $nin: LINK_PAYMENT_METHODS } };
    if (status && validStatuses.includes(status)) query.status = status;

    // proofUrl/qrCodeUrl are base64 image data (no Cloudinary configured) --
    // excluded here since a full page of rows would otherwise mean tens of
    // MB of inline image data on every list load. Fetched on-demand via the
    // GET /payments/:id detail route below when staff actually opens a row.
    const payments = await PaymentConfirmation.find(query)
      .select('-proofUrl')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('userId', 'name username vipTier')
      .populate('receivingAccountId', 'name tag type')
      .populate('reviewedBy', 'name email')
      .lean();

    const total = await PaymentConfirmation.countDocuments(query);
    res.json({ success: true, data: payments, pagination: { page, limit, total } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Single payment detail (includes proofUrl + receiving account QR) ─────────
router.get('/payments/:id', requirePermission('payments'), async (req, res) => {
  try {
    const payment = await PaymentConfirmation.findById(req.params.id)
      .populate('userId', 'name username vipTier')
      .populate('receivingAccountId', 'name tag type qrCodeUrl')
      .populate('reviewedBy', 'name email')
      .lean();
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });
    res.json({ success: true, data: payment });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Read-only list of Clover/card/Google Pay/Apple Pay deposits -- no
// approve/reject here, those are auto-resolved by the webhook. Lets staff
// see what's pending (still waiting on the customer), approved, rejected,
// or effectively abandoned, without it mixing into the manual queue above.
router.get('/link-payments', requirePermission('payments'), async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const validStatuses = ['pending', 'approved', 'rejected', 'under_review'];
    const query = { method: { $in: LINK_PAYMENT_METHODS } };
    if (status && validStatuses.includes(status)) query.status = status;

    const payments = await PaymentConfirmation.find(query)
      .select('-proofUrl')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('userId', 'name username vipTier email')
      .lean();

    const total = await PaymentConfirmation.countDocuments(query);
    res.json({ success: true, data: payments, pagination: { page, limit, total } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.patch('/payments/:id', requirePermission('payments'), async (req, res) => {
  try {
    const { status, internalNotes, amount } = req.body;

    // findOneAndUpdate below doesn't run schema validators, so an unchecked
    // status here could write a value outside PaymentConfirmation's enum --
    // not a money-theft path (only 'approved' triggers crediting, checked by
    // exact string match below), but it'd orphan the record outside the
    // normal pending/approved/rejected/under_review flow.
    if (!['approved', 'rejected', 'under_review'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    const updateFields = {
      status,
      internalNotes,
      reviewedBy: req.user._id,
      reviewedAt: new Date()
    };
    // Allow overriding the amount received on approval
    if (amount !== undefined && !isNaN(Number(amount))) {
      updateFields.amount = Number(amount);
    }

    // Atomically claim the pending->status transition so a duplicate/replayed
    // or concurrent approval request can't both pass and both credit the
    // user's balance twice for the same payment.
    const payment = await PaymentConfirmation.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      updateFields,
      { new: true }
    );
    if (!payment) {
      const existing = await PaymentConfirmation.findById(req.params.id).select('status').lean();
      if (!existing) return res.status(404).json({ success: false, message: 'Payment not found' });
      return res.status(400).json({ success: false, message: 'This payment has already been processed.' });
    }

    // Live push so the pending-count nav badge (SideNav.vue) decrements
    // instantly instead of only on next refresh.
    try {
      await emitWithDiagnostics('room:payments', 'payment_resolved', { _id: payment._id, status });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    const populated = await payment.populate([
      { path: 'userId', select: 'name email' },
      { path: 'reviewedBy', select: 'name email' }
    ]);

    // If approved, credit user balance based on the $5 minimum threshold
    if (status === 'approved') {
      const isBonusDeposit = payment.amount < 5;
      if (isBonusDeposit) {
        await User.findByIdAndUpdate(payment.userId._id, {
          $inc: { bonusBalance: payment.amount }
        });
      } else {
        await User.findByIdAndUpdate(payment.userId._id, {
          $inc: { depositBalance: payment.amount, walletWithdrawPrincipal: payment.amount }
        });
      }

      await ScoreTransaction.create({
        userId: payment.userId._id,
        amount: payment.amount,
        type: isBonusDeposit ? 'bonus' : 'deposit',
        reference: payment.ticketId,
        status: 'completed',
        notes: isBonusDeposit ? 'P2P Deposit below $5 credited as Bonus' : 'Chime/PayPal P2P Deposit',
        processedBy: req.user._id
      });

      await notifyUser(payment.userId._id, {
        type: 'deposit_approved',
        tone: 'success',
        title: 'Deposit Approved',
        message: `Your deposit of $${payment.amount.toFixed(2)} has been approved and added to your ${isBonusDeposit ? 'bonus' : 'deposit'} balance.`,
        amount: payment.amount
      });

      // ─── First-time deposit bonus + referral bonus ─────────────────────────
      // Both are keyed off this being the depositor's very first approved
      // deposit -- read before either flag below is touched by this same
      // request, so the check can't be skewed by what we're about to do.
      const depositorBefore = await User.findById(payment.userId._id).select('hasReceivedDepositBonus referredBy vipTier').lean();

      // Tier-system bonus + auto-upgrade runs on EVERY approved deposit
      // (unlike the first-deposit-only block below) -- see config/depositBonus.js
      // for why this is a shared helper rather than inline logic here.
      await processTierDepositBonus({
        userId: payment.userId._id,
        paymentAmount: payment.amount,
        method: payment.method,
        ticketId: payment.ticketId,
        previousVipTier: depositorBefore.vipTier,
        isFirstDeposit: !depositorBefore.hasReceivedDepositBonus,
        processedBy: req.user._id
      });

      if (!depositorBefore.hasReceivedDepositBonus) {
        const bonusSettings = await BonusSettings.getSettings();
        const roundMoney = (n) => Math.round(n * 100) / 100;

        if (bonusSettings.depositBonusEnabled && bonusSettings.depositBonusPercent > 0) {
          const depositBonusAmount = roundMoney(payment.amount * bonusSettings.depositBonusPercent / 100);
          await User.findByIdAndUpdate(payment.userId._id, { $inc: { bonusBalance: depositBonusAmount } });
          await ScoreTransaction.create({
            userId: payment.userId._id,
            amount: depositBonusAmount,
            type: 'deposit_bonus',
            reference: payment.ticketId,
            status: 'completed',
            notes: `First-time deposit bonus (${bonusSettings.depositBonusPercent}% of $${payment.amount.toFixed(2)})`,
            processedBy: req.user._id
          });
          await notifyUser(payment.userId._id, {
            type: 'deposit_bonus',
            tone: 'success',
            title: 'Deposit Bonus Credited!',
            message: `You earned a $${depositBonusAmount.toFixed(2)} first-deposit bonus (${bonusSettings.depositBonusPercent}% match)!`,
            amount: depositBonusAmount
          });
        }

        // Marks eligibility as consumed regardless of whether a bonus was
        // actually enabled/paid just now, so turning the bonus on later
        // never retroactively pays out against a deposit that already
        // happened.
        await User.findByIdAndUpdate(payment.userId._id, { hasReceivedDepositBonus: true });

        if (depositorBefore.referredBy) {
          // Atomically claim this referral's pending->completed transition,
          // same guard pattern as the payment approval itself above, so a
          // retried/duplicate request can't pay the referrer twice.
          const referral = await Referral.findOneAndUpdate(
            { referredUserId: payment.userId._id, status: 'pending' },
            { status: 'completed', completedAt: new Date() },
            { new: true }
          );
          if (referral && bonusSettings.referralBonusEnabled && bonusSettings.referralBonusPercent > 0) {
            const referralBonusAmount = roundMoney(payment.amount * bonusSettings.referralBonusPercent / 100);
            await User.findByIdAndUpdate(referral.referrerId, { $inc: { bonusBalance: referralBonusAmount } });
            referral.bonusAmount = referralBonusAmount;
            await referral.save();
            await ScoreTransaction.create({
              userId: referral.referrerId,
              amount: referralBonusAmount,
              type: 'referral_bonus',
              reference: payment.ticketId,
              status: 'completed',
              notes: `Referral bonus (${bonusSettings.referralBonusPercent}%) for ${payment.userId.name}'s first deposit`,
              processedBy: req.user._id
            });
            await notifyUser(referral.referrerId, {
              type: 'referral_bonus',
              tone: 'success',
              title: 'Referral Bonus Earned!',
              message: `Your referral ${payment.userId.name} just made their first deposit -- you earned $${referralBonusAmount.toFixed(2)}!`,
              amount: referralBonusAmount
            });
          }
        }
      }
    } else if (status === 'rejected') {
      await notifyUser(payment.userId._id, {
        type: 'deposit_rejected',
        tone: 'error',
        title: 'Deposit Rejected',
        message: `Your deposit of $${payment.amount.toFixed(2)} was rejected.${internalNotes ? ' Reason: ' + internalNotes : ''}`,
        amount: payment.amount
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
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Get a specific user's payment confirmation history for admin auditing
router.get('/payments/user-history/:userId', requirePermission('payments'), async (req, res) => {
  try {
    const payments = await PaymentConfirmation.find({ userId: req.params.userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('receivingAccountId', 'name tag type')
      .populate('reviewedBy', 'name email')
      .lean();
    res.json({ success: true, data: payments });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Audit Logs ───────────────────────────────────────────────────────────────
router.get('/logs', requirePermission('auditLogs'), async (req, res) => {
  try {
    const { search, status, action, from, to } = req.query;
    // req.query values are always strings -- coerce page/limit to numbers here
    // so the response's pagination object carries numbers too. Sending them
    // back as strings made the frontend's `pagination.page === 1` checks
    // (strict equality) always false, so the PREVIOUS button never disabled
    // on page 1 and clicking it sent page=0, which made .skip() go negative.
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 50);
    const query = {};

    if (search) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchRegex = new RegExp(escaped, 'i');
      // actorEmail/action/entityType are all plain strings on this doc (not
      // refs), so a direct $or regex match covers "who" and "what" in one
      // search box without needing a separate lookup.
      query.$or = [
        { actorEmail: searchRegex },
        { action: searchRegex },
        { entityType: searchRegex }
      ];
    }
    if (status) query.status = status;
    if (action) query.action = action;
    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = new Date(from);
      if (to) query.createdAt.$lte = new Date(to);
    }

    const logs = await AuditLog.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('actorId', 'name email')
      .lean();

    const total = await AuditLog.countDocuments(query);

    // Powers the action-type filter dropdown -- a small, fixed-size list
    // (distinct action strings only, not full documents), cheap enough to
    // compute on every request rather than needing its own cached endpoint.
    const actions = await AuditLog.distinct('action');

    res.json({ success: true, data: logs, pagination: { page, limit, total }, actions: actions.sort() });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Orion Stars Interactive Login ───────────────────────────────────────────────
router.get('/credentials/orion-captcha', requirePermission('gameCredentials'), async (req, res) => {
  try {
    const axios = require('axios');
    const GameOrchestrator = require('../config/gameOrchestrator');
    
    const baseUrl = 'https://orionstars.vip:8781';
    
    const headers = {
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Language': 'en-GB,en-US;q=0.9,en;q=0.8',
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36'
    };
    
    console.log('[Orion Captcha Route] Fetching default.aspx to initialize session...');
    const getRes = await axios.get(`${baseUrl}/default.aspx`, { headers, timeout: 15000 });
    
    const setCookieHeaders = getRes.headers['set-cookie'] || [];
    let sessionId = '';
    for (const cookieStr of setCookieHeaders) {
      if (cookieStr.startsWith('ASP.NET_SessionId=')) {
        sessionId = cookieStr.split(';')[0];
        break;
      }
    }
    
    if (!sessionId) {
      throw new Error("Failed to retrieve ASP.NET_SessionId cookie from login page.");
    }
    
    const vsData = GameOrchestrator.extractOrionViewState(getRes.data);
    
    console.log('[Orion Captcha Route] Fetching captcha image...');
    const captchaRes = await axios.get(`${baseUrl}/Tools/VerifyImagePage.aspx?${Math.random()}`, {
      headers: {
        ...headers,
        'Cookie': sessionId
      },
      responseType: 'arraybuffer',
      timeout: 15000
    });
    
    const base64Captcha = Buffer.from(captchaRes.data, 'binary').toString('base64');
    
    res.json({
      success: true,
      captcha: base64Captcha,
      sessionId,
      viewstate: vsData
    });
  } catch (error) {
    console.error('[Orion Captcha Route] Error:', error.message);
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.post('/credentials/orion-login', requirePermission('gameCredentials'), async (req, res) => {
  try {
    const axios = require('axios');
    const querystring = require('querystring');
    const GameOrchestrator = require('../config/gameOrchestrator');
    
    const { username, password, captchaCode, sessionId, viewstate } = req.body;
    
    let finalUsername = username;
    let finalPassword = password;
    
    if (!finalUsername || !finalPassword) {
      const existingCred = await GameCredential.findOne({ gameName: 'orion_stars' }).lean();
      if (existingCred) {
        if (!finalUsername) finalUsername = existingCred.loginUsername;
        if (!finalPassword) finalPassword = existingCred.loginPassword;
      }
    }
    
    if (!finalUsername || !finalPassword || !captchaCode || !sessionId || !viewstate) {
      return res.status(400).json({ success: false, message: 'All login parameters (username, password, captcha, session, viewstate) are required.' });
    }
    
    const baseUrl = 'https://orionstars.vip:8781';
    
    const payload = {
      __EVENTTARGET: '',
      __EVENTARGUMENT: '',
      __LASTFOCUS: '',
      __VIEWSTATE: viewstate.viewstate,
      __VIEWSTATEGENERATOR: viewstate.generator,
      __EVENTVALIDATION: viewstate.validation,
      txtLoginName: finalUsername,
      txtLoginPass: finalPassword,
      txtVerifyCode: captchaCode,
      btnLogin: 'Login in'
    };
    
    console.log('[Orion Login Route] Submitting login postback for user:', finalUsername);
    const postRes = await axios.post(`${baseUrl}/default.aspx`, querystring.stringify(payload), {
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'en-GB,en-US;q=0.9,en;q=0.8',
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': sessionId,
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36'
      },
      timeout: 15000
    });
    
    const showMsgMatch = postRes.data.match(/showMsg\(\s*"([^"]+)"\s*\)/) || postRes.data.match(/showMsg\(\s*'([^']+)'\s*\)/);
    if (showMsgMatch) {
      const msgId = showMsgMatch[1];
      const errorMessages = {
        errorUserName: "The user account you entered is incorrect.",
        emptyUserName: "Please fill in your user account number.",
        emptyPassword: "Please fill in the login password.",
        emptyVerifyCode: "Please fill in the verification code.",
        errorPassowrdTooLong: "Logon password cannot exceed 100 characters.",
        errorNamePassowrd: "The account or password you filled in is incorrect.",
        errorVerifyCode: "The validation code you filled in is incorrect.",
        errorUserRole: "Your user account does not have administrator status.",
        errorLogonTimeout: "Your user account logon timeout.",
        frequent: "You logged in too frequently.",
        errorBlockIPErr: "Your IP has been temporarily blocked.",
        errorBindIP: "Your administrative account has been bound to a specified IP address.",
        errorNullity: "Your account has been banned.",
        errorAuthParam: "Unexpected permission parameter.",
        overtime: "Session timeout.",
        errUser: "You are logged out because another account has logged in."
      };
      
      const errMsg = errorMessages[msgId] || `Login failed with error code: ${msgId}`;
      return res.status(400).json({ success: false, message: errMsg });
    }
    
    if (postRes.data.includes('default.aspx?errtype=')) {
      return res.status(400).json({ success: false, message: 'Session timeout or error during login postback.' });
    }
    
    console.log('[Orion Login Route] Login successful! Storing cookie in database...');
    
    const setCookieHeaders = postRes.headers['set-cookie'] || [];
    let authenticatedSessionId = sessionId;
    for (const cookieStr of setCookieHeaders) {
      if (cookieStr.startsWith('ASP.NET_SessionId=')) {
        authenticatedSessionId = cookieStr.split(';')[0];
        break;
      }
    }
    
    const credential = await GameCredential.findOneAndUpdate(
      { gameName: 'orion_stars' },
      {
        gameName: 'orion_stars',
        gameDisplayName: 'Orion Stars',
        gameId: 'orion_stars',
        loginUsername: username,
        loginPassword: password,
        token: authenticatedSessionId,
        tokenExpiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000), // 4 hours
        status: 'active'
      },
      { upsert: true, new: true }
    );
    
    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'UPDATE_GAME_CREDENTIALS',
      entityType: 'GameCredential',
      entityId: credential._id,
      metadata: { gameName: 'orion_stars', method: 'captcha_login' },
      status: 'success'
    });
    
    const responseData = credential.toObject();
    delete responseData.loginPassword;
    delete responseData.token;
    delete responseData.tokenExpiresAt;
    delete responseData.cookie;

    res.json({
      success: true,
      message: 'Successfully authenticated and session cookie stored!',
      data: responseData
    });
  } catch (error) {
    console.error('[Orion Login Route] Error:', error.message);
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Registered Players Management (Admin/Superadmin) ──────────────────────────

// 1. List all players (role: 'user') with search & pagination (NO email, NO avatar)
// Excludes guest accounts (see POST /support/guest) -- those are temporary,
// chat-only identities, never real registered players, so they have no
// business showing up in the Players screen.
router.get('/players', requirePermission('players'), async (req, res) => {
  try {
    const { search } = req.query;
    // req.query.page/limit are always strings -- sending them straight back
    // in the pagination object made the frontend's changePage(page + 1) do
    // string concatenation ("1" + 1 = "11") instead of addition the moment
    // a page param had round-tripped through a query string once.
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const query = { role: 'user', isGuest: { $ne: true } };

    if (search) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchRegex = new RegExp(escaped, 'i');
      query.$or = [
        { username: searchRegex },
        { name: searchRegex },
        { firstName: searchRegex },
        { lastName: searchRegex }
      ];
    }

    // Explicit allowlist — the players table only renders these fields
    const players = await User.find(query)
      .select('name username email vipTier depositBalance bonusBalance status createdAt isEmailVerified')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      data: players,
      pagination: { page, limit, total }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// 2. Get single player complete dossier (NO avatar)
router.get('/players/:id', requirePermission('players'), async (req, res) => {
  try {
    const player = await User.findOne({ _id: req.params.id, role: 'user', isGuest: { $ne: true } })
      .select('-password -avatar -plainPassword')
      .lean();

    if (!player) {
      return res.status(404).json({ success: false, message: 'Player not found.' });
    }

    // Fetch associated game accounts, transactions, deposits, withdrawals,
    // and the player's most recent KYC submission (for the Profile tab's
    // verification-details panel) in parallel
    const [gameAccounts, transactions, deposits, withdrawals, kycSubmission] = await Promise.all([
      GameAccount.find({ userId: player._id }).sort({ createdAt: -1 }).lean(),
      ScoreTransaction.find({ userId: player._id }).sort({ createdAt: -1 }).limit(100).lean(),
      PaymentConfirmation.find({ userId: player._id })
        .sort({ createdAt: -1 })
        .limit(100)
        .populate('reviewedBy', 'name')
        .lean(),
      WithdrawalRequest.find({ userId: player._id })
        .sort({ createdAt: -1 })
        .limit(100)
        .populate('processedBy', 'name')
        .lean(),
      KycSubmission.findOne({ userId: player._id }).sort({ createdAt: -1 }).lean()
    ]);

    res.json({
      success: true,
      data: {
        player,
        // Admin/superadmin support panel — the one legitimate place other
        // than the owning player themselves that sees the real password.
        gameAccounts: gameAccounts.map(acc => ({ ...acc, password: decrypt(acc.password) })),
        transactions,
        deposits,
        withdrawals,
        kycSubmission
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// 3. Update player details & wallet balances (NO email, NO avatar editing)
router.patch('/players/:id', requirePermission('players'), async (req, res) => {
  try {
    const { name, firstName, lastName, age, gender, vipTier, vipPoints, lifetimeDepositTotal, lifetimeXP, depositBalance, bonusBalance, status, password } = req.body;
    const player = await User.findOne({ _id: req.params.id, role: 'user', isGuest: { $ne: true } });

    if (!player) {
      return res.status(404).json({ success: false, message: 'Player not found.' });
    }

    const previousVipTier = player.vipTier;
    const previousStatus = player.status;

    if (name !== undefined) player.name = name;
    if (firstName !== undefined) player.firstName = firstName;
    if (lastName !== undefined) player.lastName = lastName;

    if (age !== undefined && age !== null && age !== '') {
      const parsedAge = parseInt(age);
      if (isNaN(parsedAge) || parsedAge < 18 || parsedAge >= 100) {
        return res.status(400).json({ success: false, message: 'Age must be 18 years or older and less than 100.' });
      }
      player.age = parsedAge;
    }

    // An empty string means "no selection" on the admin form's blank default
    // option -- the schema's enum only accepts the three real values, so
    // assigning '' here would fail validation on save() for any player who's
    // never set a gender (breaking every other field update too, not just
    // this one).
    if (gender !== undefined && gender !== '') player.gender = gender;
    if (vipTier !== undefined) player.vipTier = vipTier;
    if (vipPoints !== undefined) player.vipPoints = Number(vipPoints);
    // Historical/reporting stat only -- no longer drives vipTier.
    if (lifetimeDepositTotal !== undefined) player.lifetimeDepositTotal = Number(lifetimeDepositTotal);
    // Lets admin make a manual tier downgrade durable -- otherwise the
    // player's next capped/voided game redeem would auto-recompute vipTier
    // from lifetimeXP and could silently re-raise it right back up.
    if (lifetimeXP !== undefined) player.lifetimeXP = Number(lifetimeXP);
    if (depositBalance !== undefined) player.depositBalance = Number(depositBalance);
    if (bonusBalance !== undefined) player.bonusBalance = Number(bonusBalance);
    if (status !== undefined) player.status = status;

    if (password && password.trim() !== '') {
      const passwordError = validatePassword(password);
      if (passwordError) {
        return res.status(400).json({ success: false, message: passwordError });
      }
      player.password = password; // mongoose hook hashes this automatically
    }

    await player.save();

    // VIP tier change notification -- direction (upgrade/downgrade) decided
    // by position in the tier ladder, not just "it changed".
    if (vipTier !== undefined && vipTier !== previousVipTier) {
      const isUpgrade = TIER_ORDER.indexOf(vipTier) > TIER_ORDER.indexOf(previousVipTier);
      const tierLabel = vipTier.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase());
      await notifyUser(player._id, {
        type: isUpgrade ? 'vip_tier_upgraded' : 'vip_tier_downgraded',
        tone: isUpgrade ? 'success' : 'error',
        title: isUpgrade ? 'Tier Upgraded!' : 'Tier Changed',
        message: isUpgrade
          ? `Congratulations! You've been upgraded to ${tierLabel} tier.`
          : `Your tier has been changed to ${tierLabel}.`
      });
    }

    // Account status change notification (suspended/banned/reactivated).
    if (status !== undefined && status !== previousStatus) {
      if (status === 'suspended') {
        await notifyUser(player._id, {
          type: 'account_suspended', tone: 'error',
          title: 'Account Suspended',
          message: 'Your account has been suspended. Contact support if you believe this is a mistake.'
        });
      } else if (status === 'banned') {
        await notifyUser(player._id, {
          type: 'account_banned', tone: 'error',
          title: 'Account Banned',
          message: 'Your account has been banned. Contact support for more information.'
        });
      } else if (status === 'active' && (previousStatus === 'suspended' || previousStatus === 'banned')) {
        await notifyUser(player._id, {
          type: 'account_reactivated', tone: 'success',
          title: 'Account Reactivated',
          message: 'Your account has been reactivated. Welcome back!'
        });
      }
    }

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'ADMIN_UPDATE_PLAYER_PROFILE',
      entityType: 'User',
      entityId: player._id,
      metadata: { username: player.username },
      status: 'success'
    });

    const responseObj = player.toObject();
    delete responseObj.password;
    delete responseObj.avatar;

    res.json({ success: true, data: responseObj });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// 3b. Add or subtract a specific amount from a player's deposit or bonus
// balance (as opposed to PATCH /players/:id above, which overwrites the
// whole balance with a new absolute number). Adding notifies the player
// live; subtracting updates their balance live too but deliberately stays
// silent -- no notification, by design.
router.post('/players/:id/balance-adjustment', requirePermission('players'), async (req, res) => {
  try {
    let { walletType, direction, amount, reason } = req.body;

    if (!['deposit', 'freeplay', 'bonus'].includes(walletType)) {
      return res.status(400).json({ success: false, message: 'Invalid wallet type.' });
    }
    if (walletType === 'freeplay') walletType = 'bonus';
    if (!['add', 'subtract'].includes(direction)) {
      return res.status(400).json({ success: false, message: 'Invalid direction.' });
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid positive amount.' });
    }

    const balanceField = walletType === 'deposit' ? 'depositBalance' : 'bonusBalance';
    const delta = direction === 'add' ? amt : -amt;

    let player;
    if (direction === 'subtract') {
      // Atomically ensure sufficient balance so a concurrent request can't
      // push this negative.
      player = await User.findOneAndUpdate(
        { _id: req.params.id, role: 'user', isGuest: { $ne: true }, [balanceField]: { $gte: amt } },
        { $inc: { [balanceField]: delta } },
        { new: true }
      );
      if (!player) {
        const existing = await User.findOne({ _id: req.params.id, role: 'user', isGuest: { $ne: true } }, balanceField).lean();
        if (!existing) return res.status(404).json({ success: false, message: 'Player not found.' });
        return res.status(400).json({
          success: false,
          message: `Insufficient ${walletType} balance -- player only has $${(existing[balanceField] || 0).toFixed(2)}.`
        });
      }
    } else {
      player = await User.findOneAndUpdate(
        { _id: req.params.id, role: 'user', isGuest: { $ne: true } },
        { $inc: { [balanceField]: delta } },
        { new: true }
      );
      if (!player) return res.status(404).json({ success: false, message: 'Player not found.' });
    }

    await ScoreTransaction.create({
      userId: player._id,
      amount: amt,
      type: direction === 'add' ? 'admin_credit' : 'admin_debit',
      notes: reason?.trim() || `Manual ${direction === 'add' ? 'credit' : 'debit'} by ${req.user.name}`,
      status: 'completed',
      processedBy: req.user._id
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: direction === 'add' ? 'ADMIN_CREDIT_BALANCE' : 'ADMIN_DEBIT_BALANCE',
      entityType: 'User',
      entityId: player._id,
      metadata: { walletType, amount: amt, reason: reason || '' },
      status: 'success'
    });

    if (direction === 'add') {
      await notifyUser(player._id, {
        type: 'balance_credited',
        tone: 'success',
        title: 'Balance Credited',
        message: `You've received a $${amt.toFixed(2)} ${walletType === 'deposit' ? 'deposit' : 'bonus'} balance credit${reason ? ': ' + reason.trim() : ' from support'}.`,
        amount: amt
      });
    } else {
      await pushBalanceUpdate(player._id);
    }

    res.json({ success: true, data: { depositBalance: player.depositBalance, bonusBalance: player.bonusBalance } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// 3b. Manually grant a player free spins on the Daily Spin Wheel -- spins are
// otherwise only earned via the signup bonus or every 3rd approved deposit
// (see config/depositBonus.js); this is the support-driven exception to that.
router.post('/players/:id/grant-spins', requirePermission('players'), async (req, res) => {
  try {
    const { amount, reason } = req.body;
    const amt = Number(amount);
    if (!Number.isInteger(amt) || amt <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid positive whole number of spins.' });
    }

    const player = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'user', isGuest: { $ne: true } },
      { $inc: { spinsAvailable: amt } },
      { new: true }
    );
    if (!player) return res.status(404).json({ success: false, message: 'Player not found.' });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'ADMIN_GRANT_SPINS',
      entityType: 'User',
      entityId: player._id,
      metadata: { amount: amt, reason: reason || '' },
      status: 'success'
    });

    await notifyUser(player._id, {
      type: 'free_spin_earned',
      tone: 'success',
      title: 'Free Spin Granted!',
      message: `You've been granted ${amt} free spin${amt === 1 ? '' : 's'} on the Daily Spin Wheel${reason ? ': ' + reason.trim() : ' by support'}.`
    });

    res.json({ success: true, data: { spinsAvailable: player.spinsAvailable } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// 4. Delete player user and their game accounts
router.delete('/players/:id', requirePermission('deleteUsers'), async (req, res) => {
  try {
    const player = await User.findOneAndDelete({ _id: req.params.id, role: 'user', isGuest: { $ne: true } });
    if (!player) {
      return res.status(404).json({ success: false, message: 'Player not found.' });
    }

    // Full purge -- every collection that references this player by id, not
    // just GameAccount. Chat messages have no direct userId of their own, so
    // they're cascaded via the thread ids just deleted above. Referral rows
    // are removed on either side (this player as referrer OR as the referred
    // account), since both represent this player's own activity.
    const ownedThreads = await ChatThread.find({ userId: player._id }).select('_id').lean();
    const threadIds = ownedThreads.map(t => t._id);

    await Promise.all([
      GameAccount.deleteMany({ userId: player._id }),
      SpinReward.deleteMany({ userId: player._id }),
      ScoreTransaction.deleteMany({ userId: player._id }),
      PaymentConfirmation.deleteMany({ userId: player._id }),
      WithdrawalRequest.deleteMany({ userId: player._id }),
      Notification.deleteMany({ userId: player._id }),
      KycSubmission.deleteMany({ userId: player._id }),
      Referral.deleteMany({ $or: [{ referrerId: player._id }, { referredUserId: player._id }] }),
      ChatThread.deleteMany({ _id: { $in: threadIds } }),
      ChatMessage.deleteMany({ threadId: { $in: threadIds } })
    ]);

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'ADMIN_DELETE_PLAYER',
      entityType: 'User',
      entityId: req.params.id,
      metadata: { username: player.username, email: player.email },
      status: 'success'
    });

    res.json({ success: true, message: 'Player and all associated data deleted successfully.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// 4b. Fetch a player's LIVE game balance on demand -- the dossier's own
// gameAccounts list is a plain .lean() read (no sync) so admins don't pay
// for 20+ external API calls just to open a player's profile; this lets the
// panel fetch the real number only when an admin actually asks for it (the
// eye-reveal button, and before opening the edit-balance modal).
router.get('/players/:id/game-accounts/:accountId/sync', requirePermission('players'), async (req, res) => {
  try {
    const account = await GameAccount.findOne({ _id: req.params.accountId, userId: req.params.id });
    if (!account) return res.status(404).json({ success: false, message: 'Game account not found.' });

    if (RECHARGEABLE_GAMES.includes(account.gameName)) {
      try {
        const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
        account.externalId = liveDetails.user_id;
        account.balance = liveDetails.balance;
        await account.save();
      } catch (e) {
        return res.status(400).json({ success: false, message: `Failed to sync live balance: ${e.message || e}` });
      }
    }

    res.json({ success: true, data: { ...account.toObject(), password: decrypt(account.password) } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// 4c. Lightweight read used to auto-refresh the headline wallet/spin numbers
// on a player's dossier while an admin has it open, without re-fetching the
// whole dossier (game accounts, 300 transactions/deposits/withdrawals) just
// to pick up a balance another part of the app changed in the meantime.
router.get('/players/:id/live-balances', requirePermission('players'), async (req, res) => {
  try {
    const player = await User.findOne({ _id: req.params.id, role: 'user', isGuest: { $ne: true } })
      .select('depositBalance bonusBalance spinsAvailable')
      .lean();
    if (!player) return res.status(404).json({ success: false, message: 'Player not found.' });
    res.json({ success: true, data: player });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// 4d. Admin-assisted "Add Score": credit a player's game account with score
// pulled from their own deposit or bonus wallet -- the same flow a player
// triggers themselves (routes/games.js POST /accounts/:id/add-score), but
// available to support staff for when a player asks for this over chat
// instead of doing it themselves in-app.
router.post('/players/:id/game-accounts/:accountId/add-score', requirePermission('players'), async (req, res) => {
  try {
    const player = await User.findOne({ _id: req.params.id, role: 'user', isGuest: { $ne: true } });
    if (!player) return res.status(404).json({ success: false, message: 'Player not found.' });
    if (!player.isEmailVerified) {
      return res.status(403).json({ success: false, message: 'This player has not verified their email yet.' });
    }

    let { amount, walletType } = req.body;
    amount = Number(amount);

    if (!walletType || !['deposit', 'freeplay', 'bonus'].includes(walletType)) {
      return res.status(400).json({ success: false, message: 'Please select a valid wallet type (deposit or bonus).' });
    }
    if (walletType === 'freeplay') walletType = 'bonus';

    if (walletType === 'deposit') {
      if (isNaN(amount) || amount < 5) {
        return res.status(400).json({ success: false, message: 'Minimum deposit transfer amount is $5.' });
      }
    } else if (isNaN(amount) || amount < 1) {
      return res.status(400).json({ success: false, message: 'Minimum bonus transfer amount is $1.' });
    }

    const account = await GameAccount.findOne({ _id: req.params.accountId, userId: player._id });
    if (!account) return res.status(404).json({ success: false, message: 'Game account not found.' });

    const game = await GameCredential.findOne({ gameName: account.gameName }).select('gameDisplayName isUnderUpdate').lean();
    if (game?.isUnderUpdate) {
      return res.status(400).json({ success: false, message: `${game.gameDisplayName} is currently under update. Please try another game.` });
    }

    if (RECHARGEABLE_GAMES.includes(account.gameName)) {
      try {
        const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
        account.externalId = liveDetails.user_id;
        account.balance = liveDetails.balance;
        await account.save();
      } catch (e) {
        return res.status(400).json({ success: false, message: `Failed to synchronize game balance before adding score: ${e.message || e}` });
      }
    }

    if (account.balance >= 1) {
      return res.status(400).json({ success: false, message: `This player's game account score must be less than $1 before adding new score. Current balance: $${account.balance.toFixed(2)}.` });
    }
    if (player.depositBalance < 5 && player.bonusBalance < 1) {
      return res.status(400).json({ success: false, message: 'This player must have at least $5 in Deposit or $1 in Bonus wallet to add score.' });
    }

    const balanceField = walletType === 'deposit' ? 'depositBalance' : 'bonusBalance';

    let updatedPlayer = await User.findOneAndUpdate(
      { _id: player._id, [balanceField]: { $gte: amount } },
      { $inc: { [balanceField]: -amount } },
      { new: true }
    );
    if (!updatedPlayer) {
      return res.status(400).json({ success: false, message: `Insufficient ${walletType === 'deposit' ? 'Deposit' : 'Bonus'} wallet balance.` });
    }

    try {
      if (RECHARGEABLE_GAMES.includes(account.gameName)) {
        if (!account.externalId) {
          const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
          account.externalId = liveDetails.user_id;
        }
        const success = await GameOrchestrator.rechargeExternalScore(account.gameName, account.externalId, account.username, account.balance, amount);
        if (!success) throw new Error(`${account.gameDisplayName} server recharge transaction failed.`);
      }
    } catch (rechargeError) {
      updatedPlayer = await User.findByIdAndUpdate(player._id, { $inc: { [balanceField]: amount } }, { new: true });
      return res.status(500).json({ success: false, message: rechargeError.message });
    }

    account.balance += amount;
    account.activeWalletSource = walletType;
    account.lastChargedAmount = amount;
    await account.save();

    try {
      getIO().to(player._id.toString()).emit('game_account_updated', {
        _id: account._id,
        balance: account.balance,
        activeWalletSource: account.activeWalletSource,
        lastChargedAmount: account.lastChargedAmount
      });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    const transaction = await ScoreTransaction.create({
      userId: player._id,
      gameAccountId: account._id,
      gameName: account.gameName,
      amount,
      type: 'deposit',
      walletSource: walletType,
      notes: `Admin credited $${amount} from ${walletType} wallet to ${account.gameDisplayName}`,
      processedBy: req.user._id,
      status: 'completed'
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'ADMIN_ADD_GAME_SCORE',
      entityType: 'GameAccount',
      entityId: account._id,
      metadata: { gameName: account.gameName, amount, walletType },
      status: 'success'
    });

    await notifyUser(player._id, {
      type: 'game_score_added',
      tone: 'success',
      title: 'Score Added',
      message: `$${amount} was added to your ${account.gameDisplayName} account from your ${walletType === 'deposit' ? 'Deposit' : 'Bonus'} wallet.`
    });

    res.json({
      success: true,
      data: {
        account: { ...account.toObject(), password: decrypt(account.password) },
        transaction,
        userBalances: { depositBalance: updatedPlayer.depositBalance, bonusBalance: updatedPlayer.bonusBalance }
      }
    });
  } catch (error) {
    console.error('[Admin] Add game score failed:', error.message);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// 4e. Admin-assisted "Withdraw Score": redeem a player's game account score
// back to their platform wallet, mirroring routes/games.js POST
// /accounts/:id/withdraw (same tier caps, fees, and 24h capped-redeem lock)
// so admin-triggered redeems stay subject to the same real accounting rules
// as a player redeeming it themselves.
router.post('/players/:id/game-accounts/:accountId/withdraw-score', requirePermission('players'), async (req, res) => {
  try {
    const player = await User.findOne({ _id: req.params.id, role: 'user', isGuest: { $ne: true } });
    if (!player) return res.status(404).json({ success: false, message: 'Player not found.' });

    let { amount } = req.body;
    amount = Number(amount);

    const account = await GameAccount.findOne({ _id: req.params.accountId, userId: player._id });
    if (!account) return res.status(404).json({ success: false, message: 'Game account not found.' });

    if (player.lastCappedWithdrawalAt) {
      const unlocksAt = new Date(player.lastCappedWithdrawalAt).getTime() + 24 * 60 * 60 * 1000;
      const msRemaining = unlocksAt - Date.now();
      if (msRemaining > 0) {
        const hoursRemaining = Math.ceil(msRemaining / (60 * 60 * 1000));
        return res.status(400).json({
          success: false,
          message: `This player's last redemption hit the tier limit, so their withdrawals are locked for 24 hours. Please try again in about ${hoursRemaining} hour${hoursRemaining === 1 ? '' : 's'}.`
        });
      }
    }

    if (RECHARGEABLE_GAMES.includes(account.gameName)) {
      try {
        const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
        account.externalId = liveDetails.user_id;
        account.balance = liveDetails.balance;
        await account.save();
      } catch (e) {
        return res.status(400).json({ success: false, message: `Failed to synchronize game balance before withdrawal: ${e.message || e}` });
      }
    }

    const tierConfig = getTierConfig(player.vipTier);
    const walletSource = account.activeWalletSource;
    const isBonusSourced = walletSource === 'bonus' || walletSource === 'freeplay';
    // Anything not explicitly bonus-sourced (including null/unset) is
    // treated as deposit-sourced -- see the matching comment in
    // routes/games.js's /accounts/:id/withdraw for why: activeWalletSource
    // can end up null with a positive balance via the PATCH
    // /players/:id/game-accounts/:accountId balance-correction route above,
    // and matching only the literal 'deposit' string let that state redeem
    // 100%, fee-free, uncapped.
    const isDepositSourced = !isBonusSourced;

    if (isDepositSourced) {
      amount = account.balance;
    }

    amount = Math.floor(amount);
    if (isNaN(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Game score must be at least $1 to redeem.' });
    }
    if (account.balance < amount) {
      return res.status(400).json({ success: false, message: `Insufficient game balance. Current score is $${account.balance.toFixed(2)}.` });
    }

    let minRequired = 0;
    if (isDepositSourced) {
      minRequired = tierConfig.minRedeemMultiplier * account.lastChargedAmount;
      if (account.balance < minRequired) {
        return res.status(400).json({
          success: false,
          message: `Withdrawal locked. For deposits, the game score must be at least ${tierConfig.minRedeemMultiplier}x the charged amount ($${minRequired.toFixed(2)}) at the player's ${tierConfig.label} tier. Current score is $${account.balance.toFixed(2)}.`
        });
      }
    } else if (isBonusSourced) {
      minRequired = BONUS_MIN_REDEEM_MULTIPLIER * account.lastChargedAmount;
      if (account.balance < minRequired) {
        return res.status(400).json({
          success: false,
          message: `Withdrawal locked. For bonus-sourced accounts, the game score must be at least ${BONUS_MIN_REDEEM_MULTIPLIER}x the charged amount ($${minRequired.toFixed(2)}). Current score is $${account.balance.toFixed(2)}.`
        });
      }
    }

    let cappedAmount = amount;
    let voidedAmount = 0;
    if (isDepositSourced) {
      const effectiveCap = Math.max(minRequired, tierConfig.withdrawLimit);
      cappedAmount = Math.min(amount, effectiveCap);
      voidedAmount = Number((amount - cappedAmount).toFixed(2));
    }

    const preWithdrawBalance = account.balance;

    const lockedAccount = await GameAccount.findOneAndUpdate(
      { _id: account._id, balance: { $gte: amount } },
      { $inc: { balance: -amount } },
      { new: true }
    );
    if (!lockedAccount) {
      return res.status(400).json({ success: false, message: `Insufficient game balance. Current score is $${account.balance.toFixed(2)}.` });
    }
    account.balance = lockedAccount.balance;

    let feeAmount = 0;
    let creditAmount = cappedAmount;
    if (isBonusSourced) {
      creditAmount = Math.min(cappedAmount, tierConfig.maxRedeemCap);
      voidedAmount = Number((cappedAmount - creditAmount).toFixed(2));
    } else if (isDepositSourced) {
      feeAmount = Number((cappedAmount * tierConfig.withdrawalFeePercent / 100).toFixed(2));
      creditAmount = Number((cappedAmount - feeAmount).toFixed(2));
    }

    try {
      if (RECHARGEABLE_GAMES.includes(account.gameName)) {
        if (!account.externalId) {
          const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
          account.externalId = liveDetails.user_id;
        }
        const success = await GameOrchestrator.redeemExternalScore(account.gameName, account.externalId, account.username, preWithdrawBalance, amount);
        if (!success) throw new Error(`${account.gameDisplayName} server redeem transaction failed.`);
      }
    } catch (redeemError) {
      await GameAccount.findByIdAndUpdate(account._id, { $inc: { balance: amount } });
      return res.status(500).json({ success: false, message: redeemError.message });
    }

    account.activeWalletSource = null;
    account.lastChargedAmount = 0;
    await account.save();

    try {
      getIO().to(player._id.toString()).emit('game_account_updated', {
        _id: account._id,
        balance: account.balance,
        activeWalletSource: account.activeWalletSource,
        lastChargedAmount: account.lastChargedAmount
      });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    const userUpdate = { $inc: { depositBalance: creditAmount } };
    if (voidedAmount > 0) {
      userUpdate.$inc.lifetimeXP = voidedAmount;
      userUpdate.$set = { lastCappedWithdrawalAt: new Date() };
    }
    const updatedPlayer = await User.findByIdAndUpdate(player._id, userUpdate, { new: true });

    if (voidedAmount > 0) {
      const newTier = getTierForTotal(updatedPlayer.lifetimeXP);
      if (newTier.key !== player.vipTier) {
        await User.findByIdAndUpdate(player._id, { vipTier: newTier.key });
        await notifyUser(player._id, {
          type: 'vip_tier_upgraded',
          tone: 'success',
          title: 'Tier Upgraded!',
          message: `Congratulations! Your tier XP has unlocked ${newTier.label} tier.`
        });
      }
    }

    const transaction = await ScoreTransaction.create({
      userId: player._id,
      gameAccountId: account._id,
      gameName: account.gameName,
      amount,
      type: 'withdrawal',
      walletSource: isBonusSourced ? 'bonus' : 'deposit',
      notes: voidedAmount > 0
        ? `Admin redeemed $${amount} from ${account.gameDisplayName}. Tier-capped at $${cappedAmount}, fee $${feeAmount}, received $${creditAmount} cash. $${voidedAmount} of score converted to ${voidedAmount} tier XP.`
        : `Admin redeemed $${amount} from ${account.gameDisplayName} to platform wallet${feeAmount > 0 ? ` (fee $${feeAmount})` : ''} (received $${creditAmount} cash).`,
      processedBy: req.user._id,
      status: 'completed'
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'ADMIN_WITHDRAW_GAME_SCORE',
      entityType: 'GameAccount',
      entityId: account._id,
      metadata: { gameName: account.gameName, amount, creditAmount, feeAmount, voidedAmount },
      status: 'success'
    });

    await notifyUser(player._id, {
      type: 'game_score_withdrawn',
      tone: 'success',
      title: 'Score Redeemed',
      message: `$${amount} was redeemed from your ${account.gameDisplayName} account. $${creditAmount} was credited to your Deposit wallet.`
    });

    res.json({
      success: true,
      data: {
        account: { ...account.toObject(), password: decrypt(account.password) },
        transaction,
        userBalances: { depositBalance: updatedPlayer.depositBalance, bonusBalance: updatedPlayer.bonusBalance },
        creditAmount,
        feeAmount,
        voidedAmount
      }
    });
  } catch (error) {
    console.error('[Admin] Withdraw game score failed:', error.message);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// 5. Update a player's game account credentials (username, password, balance, status, notes)
router.patch('/players/:id/game-accounts/:accountId', requirePermission('players'), async (req, res) => {
  try {
    const { username, password, balance, status, notes } = req.body;
    const account = await GameAccount.findOne({ _id: req.params.accountId, userId: req.params.id });

    if (!account) {
      return res.status(404).json({ success: false, message: 'Game account not found.' });
    }

    if (password !== undefined) {
      // Alphanumeric only, no special characters -- several vendors (Orion
      // Stars family, the whole Game Room family) reject them outright on
      // their own account-creation/update API. Matches routes/games.js's
      // manual-entry validation.
      const hasLetter = /[a-zA-Z]/.test(password);
      const hasNumber = /[0-9]/.test(password);
      const isAlphanumeric = /^[A-Za-z0-9]+$/.test(password);
      if (password.length < 7 || !hasLetter || !hasNumber || !isAlphanumeric) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 7 characters and contain only letters and numbers.'
        });
      }
    }

    const credentialsChanged = username !== undefined || password !== undefined;

    if (username !== undefined) account.username = username;
    if (password !== undefined) account.password = password;
    if (balance !== undefined) {
      account.balance = Number(balance);
      // A manual balance correction (e.g. fixing a vendor-sync mismatch) can
      // land on an account whose activeWalletSource is null -- normal after
      // a full redeem, or on a never-funded account -- leaving a positive
      // balance with no wallet source on record. The withdraw routes now
      // treat null as deposit-sourced defensively either way, but set it
      // explicitly here too so the account's data accurately reflects that
      // this money is being gated at the strictest (fee + tier cap) path.
      if (account.balance > 0 && !account.activeWalletSource) {
        account.activeWalletSource = 'deposit';
      }
    }
    if (status !== undefined) account.status = status;
    if (notes !== undefined) account.notes = notes;

    await account.save();

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'ADMIN_UPDATE_PLAYER_GAME_ACCOUNT',
      entityType: 'GameAccount',
      entityId: account._id,
      metadata: { gameName: account.gameName, username: account.username },
      status: 'success'
    });

    // Only worth a notification when the actual login details changed -- a
    // balance sync or an internal note edit isn't something the player needs
    // to be pinged about.
    if (credentialsChanged) {
      await notifyUser(account.userId, {
        type: 'game_account_updated',
        tone: 'info',
        title: 'Game Account Updated',
        message: `Your login details for ${account.gameDisplayName} have been updated.`
      });
    }

    res.json({ success: true, data: { ...account.toObject(), password: decrypt(account.password) } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Vendors report a duplicate username with inconsistent wording per game
// family -- mirrors routes/games.js's own copy, which this endpoint can't
// import from without creating a routes-importing-routes dependency.
function isDuplicateUsernameError(message) {
  const signals = ['login name have used', 'code: 20', 'code: 8', 'already exists', 'unKnownErrorCode', 'already taken', '已被使用'];
  return signals.some(signal => (message || '').includes(signal));
}

// 5b. Register a new game account for player
// autoGenerate mirrors the player-facing POST /games/accounts route --
// same random username/password generation and vendor-API retry-on-
// collision loop, just targeting the admin-specified player instead of
// req.user, so the admin doesn't have to go create the account on the
// vendor's own panel by hand and paste the credentials in here first.
router.post('/players/:id/game-accounts', requirePermission('players'), async (req, res) => {
  try {
    const { gameName, gameDisplayName, username, password, autoGenerate } = req.body;

    const player = await User.findOne({ _id: req.params.id, role: 'user', isGuest: { $ne: true } }, '_id name isEmailVerified').lean();

    if (!player) {
      return res.status(404).json({ success: false, message: 'Player not found.' });
    }
    if (!player.isEmailVerified) {
      return res.status(403).json({ success: false, message: 'This player has not verified their email yet. Game accounts cannot be created for them until they do.' });
    }

    const existing = await GameAccount.findOne({ userId: player._id, gameName }, '_id').lean();
    if (existing) {
      return res.status(400).json({ success: false, message: 'Player already has a credential for this game system.' });
    }

    let finalUsername = username;
    let finalPassword = password;
    let finalExternalId = null;

    if (autoGenerate) {
      // Same format as routes/games.js's autoGenerate path -- verified live
      // against every integrated vendor (see that file's own comment for
      // why: several reject special characters or require a leading
      // uppercase letter).
      const randomDigits = `${Math.floor(Math.random() * 10)}${Math.floor(Math.random() * 10)}${Math.floor(Math.random() * 10)}`;
      finalPassword = `Zxcv${randomDigits}`;

      let success = false;
      let attempts = 0;
      const maxAttempts = 15;

      while (!success && attempts < maxAttempts) {
        attempts++;

        const rawName = player.name || 'player';
        const cleanedName = rawName.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
        const nameBase = cleanedName.slice(0, 5) || 'play';
        const randNum = Math.floor(100 + Math.random() * 900);
        const suffixes = {
          vegas_sweep: 'vs', game_vault: 'gv', juwa: 'jw', juwa_2: 'jw2', egame: 'eg',
          ultra_panda: 'up', vblink: 'vb', golden_treasure: 'gt', milkyway: 'mw',
          orion_stars: 'os', fire_kirin: 'fk', panda_masters: 'pm', game_room: 'gr',
          cash_machine: 'cm', dragon_fury: 'df', ultra_thunder: 'ut', royal_treasure: 'rt',
          noble_777: 'n7', mr_all_in_one: 'ma', mafia_panda: 'mp', lucky_stars: 'ls',
          yolo_777: 'yo', blue_dragon: 'bd'
        };
        const suffix = suffixes[gameName] || 'acc';
        finalUsername = `${nameBase}${randNum}${suffix}`;

        if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'].includes(gameName)) {
          try {
            const externalAcc = await GameOrchestrator.createExternalAccount(gameName, player, finalUsername, finalPassword);
            finalUsername = externalAcc.username;
            finalPassword = externalAcc.password;
            finalExternalId = externalAcc.externalId || null;
            success = true;
          } catch (err) {
            if (isDuplicateUsernameError(err.message)) {
              console.log(`[Admin GameAccount] Username conflict for ${finalUsername}, retrying... (Attempt ${attempts}/${maxAttempts})`);
              continue;
            } else {
              console.error(`[Admin GameAccount] Account creation failed for ${gameName}:`, err.message);
              return res.status(400).json({ success: false, message: 'An error occurred while registering with the game vendor. Please try again.' });
            }
          }
        } else {
          const dbExists = await GameAccount.findOne({ gameName, username: finalUsername }, '_id').lean();
          if (dbExists) continue;
          success = true;
        }
      }

      if (!success) {
        return res.status(400).json({
          success: false,
          message: 'Failed to generate a unique auto-provisioned username after multiple attempts. Please try again.'
        });
      }
    } else {
      // Alphanumeric only, no special characters -- several vendors (Orion
      // Stars family, the whole Game Room family) reject them outright on
      // their own account-creation API. Matches routes/games.js's manual-
      // entry validation.
      const hasLetter = /[a-zA-Z]/.test(password || '');
      const hasNumber = /[0-9]/.test(password || '');
      const isAlphanumeric = /^[A-Za-z0-9]+$/.test(password || '');
      if (!password || password.length < 7 || !hasLetter || !hasNumber || !isAlphanumeric) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 7 characters and contain only letters and numbers.'
        });
      }
    }

    const account = await GameAccount.create({
      userId: player._id,
      gameName,
      gameDisplayName: gameDisplayName || gameName,
      username: finalUsername,
      password: finalPassword,
      externalId: finalExternalId,
      status: 'active'
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'ADMIN_CREATE_PLAYER_GAME_ACCOUNT',
      entityType: 'GameAccount',
      entityId: account._id,
      metadata: { gameName, username: finalUsername, autoGenerated: !!autoGenerate },
      status: 'success'
    });

    await notifyUser(player._id, {
      type: 'game_account_created',
      tone: 'success',
      title: 'New Game Account Ready',
      message: `Your ${account.gameDisplayName} account is ready to play.`
    });

    res.status(201).json({ success: true, data: { ...account.toObject(), password: decrypt(account.password) } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// 6. Delete a player's game account
router.delete('/players/:id/game-accounts/:accountId', requirePermission('players'), async (req, res) => {
  try {
    const account = await GameAccount.findOneAndDelete({ _id: req.params.accountId, userId: req.params.id });
    if (!account) {
      return res.status(404).json({ success: false, message: 'Game account not found.' });
    }

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'ADMIN_DELETE_PLAYER_GAME_ACCOUNT',
      entityType: 'GameAccount',
      entityId: req.params.accountId,
      metadata: { gameName: account.gameName, username: account.username },
      status: 'success'
    });

    res.json({ success: true, message: 'Game account removed successfully.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
