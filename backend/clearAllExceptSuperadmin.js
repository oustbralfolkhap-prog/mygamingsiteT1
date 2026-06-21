const mongoose = require('/Users/hammadmaqsood/Documents/uptown-slots/backend/node_modules/mongoose');
const dotenv = require('/Users/hammadmaqsood/Documents/uptown-slots/backend/node_modules/dotenv');
dotenv.config({ path: '/Users/hammadmaqsood/Documents/uptown-slots/backend/.env' });

const User = require('/Users/hammadmaqsood/Documents/uptown-slots/backend/models/User');
const GameAccount = require('/Users/hammadmaqsood/Documents/uptown-slots/backend/models/GameAccount');
const {
  SpinReward,
  ScoreTransaction,
  ChatThread,
  ChatMessage,
  PaymentConfirmation,
  WithdrawalRequest,
  AuditLog
} = require('/Users/hammadmaqsood/Documents/uptown-slots/backend/models/index');

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("Error: MONGODB_URI is not set in backend/.env");
    process.exit(1);
  }

  console.log("Connecting to MongoDB...");
  await mongoose.connect(uri);
  console.log("Connected successfully!");

  // 1. Delete all transactional collections
  console.log("Cleaning up all associated database tables...");
  await Promise.all([
    SpinReward.deleteMany({}),
    ScoreTransaction.deleteMany({}),
    ChatThread.deleteMany({}),
    ChatMessage.deleteMany({}),
    PaymentConfirmation.deleteMany({}),
    WithdrawalRequest.deleteMany({}),
    AuditLog.deleteMany({}),
    GameAccount.deleteMany({})
  ]);
  console.log("Cleanup of related records completed.");

  // 2. Delete all users except superadmin
  console.log("Deleting all users/admins in database except superadmin...");
  const deleteUsersResult = await User.deleteMany({ role: { $ne: 'superadmin' } });
  console.log(`Successfully deleted ${deleteUsersResult.deletedCount} user/staff account(s).`);

  // Verify superadmin count and assign username if missing
  const superadmins = await User.find({ role: 'superadmin' });
  console.log(`Currently there are ${superadmins.length} Superadmin account(s) preserved in the database.`);
  for (let sa of superadmins) {
    if (!sa.username) {
      sa.username = 'superadmin';
      await sa.save();
      console.log(`- Assigned default username 'superadmin' to ${sa.email}`);
    }
    console.log(`- Superadmin Email: ${sa.email}, Username: ${sa.username}`);
  }

  await mongoose.disconnect();
  console.log("Connection closed.");
  process.exit(0);
}

run().catch(err => {
  console.error("Database clear operation failed:", err);
  process.exit(1);
});
