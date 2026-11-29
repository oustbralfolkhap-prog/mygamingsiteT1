const mongoose = require('mongoose');
require('dotenv').config();
const User = require('./models/User');

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error("Error: MONGODB_URI is not defined in your backend .env file.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);

  const email = process.argv[2];
  if (!email) {
    console.log("\n===========================================");
    console.log("👑 Fortune Palace — Role Elevation Console");
    console.log("===========================================");
    console.log("Usage: node setAdmin.js <user-email>\n");
    console.log("Registered Users in Database:");
    
    const users = await User.find({}, 'name email role');
    if (users.length === 0) {
      console.log("No users found in database yet.");
    } else {
      console.log(JSON.stringify(users, null, 2));
    }
    process.exit(0);
  }

  const targetEmail = email.toLowerCase().trim();
  const user = await User.findOneAndUpdate(
    { email: targetEmail },
    { role: 'superadmin' },
    { new: true }
  );

  if (!user) {
    console.error(`\n❌ Error: User with email '${targetEmail}' not found.`);
  } else {
    console.log(`\n✅ Success! Elevated ${user.name} (${user.email}) to 'superadmin'.`);
  }
  process.exit(0);
}

run().catch(err => {
  console.error("❌ Execution failed:", err);
  process.exit(1);
});
