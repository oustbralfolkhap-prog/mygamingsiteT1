// One-off maintenance script: wipes every non-staff player account and all
// of their associated data for a clean pre-launch slate, while leaving
// staff/superadmin accounts and all global/admin config (GameCredential,
// ReceivingAccount, PayoutMethod, SavedReply, BonusSettings, CloverSettings,
// EmailTemplate, Counter) untouched. Run with `node scripts/freshStart.js`.
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const GameAccount = require('../models/GameAccount');
const {
  SpinReward, ScoreTransaction, ChatThread, ChatMessage, PaymentConfirmation,
  WithdrawalRequest, KycSubmission, Notification, Referral, AuditLog
} = require('../models/index');

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to', mongoose.connection.host);

  const users = await User.find({ role: 'user' }).select('_id').lean();
  const userIds = users.map(u => u._id);
  console.log(`Found ${userIds.length} non-staff users to delete.`);

  if (userIds.length === 0) {
    console.log('Nothing to do.');
    await mongoose.disconnect();
    return;
  }

  const threads = await ChatThread.find({ userId: { $in: userIds } }).select('_id').lean();
  const threadIds = threads.map(t => t._id);

  const results = {};
  results.chatMessages = (await ChatMessage.deleteMany({ threadId: { $in: threadIds } })).deletedCount;
  results.chatThreads = (await ChatThread.deleteMany({ userId: { $in: userIds } })).deletedCount;
  results.gameAccounts = (await GameAccount.deleteMany({ userId: { $in: userIds } })).deletedCount;
  results.spinRewards = (await SpinReward.deleteMany({ userId: { $in: userIds } })).deletedCount;
  results.scoreTransactions = (await ScoreTransaction.deleteMany({ userId: { $in: userIds } })).deletedCount;
  results.paymentConfirmations = (await PaymentConfirmation.deleteMany({ userId: { $in: userIds } })).deletedCount;
  results.withdrawalRequests = (await WithdrawalRequest.deleteMany({ userId: { $in: userIds } })).deletedCount;
  results.kycSubmissions = (await KycSubmission.deleteMany({ userId: { $in: userIds } })).deletedCount;
  results.notifications = (await Notification.deleteMany({ userId: { $in: userIds } })).deletedCount;
  results.referrals = (await Referral.deleteMany({ $or: [{ referrerId: { $in: userIds } }, { referredUserId: { $in: userIds } }] })).deletedCount;
  results.auditLogs = (await AuditLog.deleteMany({})).deletedCount;
  results.users = (await User.deleteMany({ role: 'user' })).deletedCount;

  console.log('Deleted:', JSON.stringify(results, null, 2));
  await mongoose.disconnect();
}

run().catch(e => { console.error(e); process.exit(1); });
