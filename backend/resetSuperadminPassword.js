const mongoose = require('mongoose');
require('dotenv').config();
const User = require('./models/User');

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("Error: MONGODB_URI is not set in backend/.env");
    process.exit(1);
  }

  console.log("Connecting to MongoDB...");
  await mongoose.connect(uri);
  console.log("Connected successfully!");

  let superadmin = await User.findOne({ email: 'superadmin@uptownslots.com' });

  if (!superadmin) {
    console.log("Superadmin user not found, creating fresh account...");
    superadmin = new User({
      name: 'Superadmin',
      username: 'superadmin',
      email: 'superadmin@uptownslots.com',
      role: 'superadmin',
      isEmailVerified: true,
      authProvider: 'email'
    });
  }

  console.log("Setting Superadmin password to 'zxcv321'...");
  superadmin.password = 'zxcv321'; // Will be hashed automatically by user schema pre-save hook
  await superadmin.save();

  console.log("\n=======================================================");
  console.log("✅ SUCCESS! Superadmin password has been reset.");
  console.log("Use the following credentials to log into the Admin panel:");
  console.log(`- URL: https://admin.uptownslots.com (or localhost:5174 in dev)`);
  console.log(`- Email: superadmin@uptownslots.com`);
  console.log(`- Password: zxcv321`);
  console.log("=======================================================\n");

  await mongoose.disconnect();
  process.exit(0);
}

run().catch(err => {
  console.error("Failed to reset password:", err);
  process.exit(1);
});
