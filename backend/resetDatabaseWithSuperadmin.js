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

  // 2. Delete ALL existing users
  console.log("Deleting all users/admins in database...");
  const deleteUsersResult = await User.deleteMany({});
  console.log(`Successfully deleted ${deleteUsersResult.deletedCount} user(s).`);

  // 3. Create a fresh Superadmin
  console.log("Creating new Superadmin account...");
  const superadmin = new User({
    name: 'Superadmin',
    username: 'superadmin',
    email: 'superadmin@uptownslots.com',
    password: 'zxcv321', // will be hashed by mongoose pre-save hook
    role: 'superadmin',
    isEmailVerified: true,
    authProvider: 'email'
  });

  await superadmin.save();
  console.log(`✅ Success! Created new Superadmin:\nName: Superadmin\nEmail: superadmin@uptownslots.com\nRole: superadmin`);

  await mongoose.disconnect();
  console.log("Connection closed.");
  process.exit(0);
}

run().catch(err => {
  console.error("Database reset operation failed:", err);
  process.exit(1);
});
