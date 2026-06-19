const mongoose = require('mongoose');
require('dotenv').config();

const User = require('./models/User');
const GameAccount = require('./models/GameAccount');
const {
  SpinReward,
  ScoreTransaction,
  ChatThread,
  ChatMessage,
  PaymentConfirmation,
  WithdrawalRequest,
  AuditLog
} = require('./models/index');

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("Error: MONGODB_URI is not set in backend/.env");
    process.exit(1);
  }

  console.log("Connecting to MongoDB...");
  await mongoose.connect(uri);
  console.log("Connected successfully!");

  // Find all user IDs with role 'user'
  const testUsers = await User.find({ role: 'user' });
  const testUserIds = testUsers.map(u => u._id);
  console.log(`Found ${testUserIds.length} test user(s) to remove.`);

  if (testUserIds.length > 0) {
    // 1. Delete associated SpinRewards
    const spinRes = await SpinReward.deleteMany({ userId: { $in: testUserIds } });
    console.log(`Deleted ${spinRes.deletedCount} spin reward(s).`);

    // 2. Delete associated ScoreTransactions
    const txRes = await ScoreTransaction.deleteMany({ userId: { $in: testUserIds } });
    console.log(`Deleted ${txRes.deletedCount} score transaction(s).`);

    // 3. Delete associated ChatThreads and Messages
    const threads = await ChatThread.find({ userId: { $in: testUserIds } });
    const threadIds = threads.map(t => t._id);
    if (threadIds.length > 0) {
      const msgRes = await ChatMessage.deleteMany({ threadId: { $in: threadIds } });
      console.log(`Deleted ${msgRes.deletedCount} chat message(s).`);
    }
    const threadRes = await ChatThread.deleteMany({ userId: { $in: testUserIds } });
    console.log(`Deleted ${threadRes.deletedCount} chat thread(s).`);

    // 4. Delete PaymentConfirmations
    const payRes = await PaymentConfirmation.deleteMany({ userId: { $in: testUserIds } });
    console.log(`Deleted ${payRes.deletedCount} payment confirmation(s).`);

    // 5. Delete WithdrawalRequests
    const withdrawRes = await WithdrawalRequest.deleteMany({ userId: { $in: testUserIds } });
    console.log(`Deleted ${withdrawRes.deletedCount} withdrawal request(s).`);

    // 6. Delete AuditLogs where actorId is one of these users
    const auditRes = await AuditLog.deleteMany({ actorId: { $in: testUserIds } });
    console.log(`Deleted ${auditRes.deletedCount} audit log(s).`);

    // 7. Delete Game Accounts associated with these users
    const gameAccRes = await GameAccount.deleteMany({ userId: { $in: testUserIds } });
    console.log(`Deleted ${gameAccRes.deletedCount} game account(s).`);

    // 8. Finally, delete the Users themselves
    const userRes = await User.deleteMany({ _id: { $in: testUserIds } });
    console.log(`Deleted ${userRes.deletedCount} user account(s).`);
  } else {
    // In case no users with role 'user' are found, still clear orphan game accounts
    console.log("No test users found. Performing safety sweep for orphan game accounts...");
    const gameAccRes = await GameAccount.deleteMany({});
    console.log(`Deleted ${gameAccRes.deletedCount} game account(s).`);
  }

  await mongoose.disconnect();
  console.log("Connection closed. DB clean complete!");
  process.exit(0);
}

run().catch(err => {
  console.error("Cleanup failed:", err);
  process.exit(1);
});
