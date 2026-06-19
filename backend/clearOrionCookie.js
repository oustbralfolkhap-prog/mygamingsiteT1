const mongoose = require('mongoose');
require('dotenv').config({ path: './.env' });
const { GameCredential } = require('./models/index');

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("Error: MONGODB_URI is not set in backend/.env");
    process.exit(1);
  }

  console.log("Connecting to MongoDB...");
  await mongoose.connect(uri);
  console.log("Connected successfully!");

  console.log("Locating Orion Stars and Milky Way credentials...");
  const creds = await GameCredential.find({ gameName: { $in: ['orion_stars', 'milkyway', 'fire_kirin', 'panda_masters'] } });
  if (creds.length === 0) {
    console.warn("No Orion Stars or Milky Way credentials found in DB.");
  } else {
    for (const cred of creds) {
      cred.token = null;
      cred.tokenExpiresAt = null;
      await cred.save();
      console.log(`✅ SUCCESS: ${cred.gameDisplayName || cred.gameName} session cookie and expiration cleared from the database!`);
    }
  }

  await mongoose.disconnect();
  console.log("Connection closed.");
  process.exit(0);
}

run().catch(err => {
  console.error("Operation failed:", err);
  process.exit(1);
});
