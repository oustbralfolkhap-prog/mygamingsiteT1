const mongoose = require('mongoose');
require('dotenv').config();
const { GameCredential } = require('./models/index');

async function seed() {
  if (!process.env.MONGODB_URI) {
    console.error("Error: MONGODB_URI is not defined in your backend .env file.");
    process.exit(1);
  }

  console.log("Connecting to MongoDB Atlas...");
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✅ Connected successfully!");

  // Seed / update GameVault credentials in database
  const credential = await GameCredential.findOneAndUpdate(
    { gameName: 'game_vault' },
    {
      gameName: 'game_vault',
      gameDisplayName: 'Game Vault',
      gameId: 'game_vault',
      loginUsername: 'gv_teamraven',
      loginPassword: 'YOUR_GAMEVAULT_LOGIN_PASSWORD', // Replace with actual login password
      token: '277b4425c493a3aa4d42b28b1c97c9c8eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJhcGkuZ2FtZXZhdWx0OTk5LmNvbSIsImF1ZCI6ImFwaS5nYW1ldmF1bHQ5OTkuY29tIiwiaWF0IjoxNzgwMDE0NTY1LCJuYmYiOjE3ODAwMTQ1NjUsImV4cCI6MTc4MDAzNjE2NSwianRpIjp7ImFnZW50X2lkIjoiMTM2NjczIiwidHlwZSI6ImFnZW50Iiwicm9sZV9sZXZlbCI6IjYiLCJhZ2VudF9uYW1lIjoiZ3ZfdGVhbXJhdmVuIiwibG9naW5fdG9rZW4iOiI3OTUyOTFkNDhhYzk5OTM5YjVmZTMxNWM2ZWU4NjU3OCIsInNlc3Npb25fdG9rZW4iOiIyNzdiNDQyNWM0OTNhM2FhNGQ0MmIyOGIxYzk3YzljOCJ9fQ.wnlMY3PF3uc4fhHRLlwYQLPZii_mNWmBLskwCvwc7IY', // Your active token
      tokenExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // Expiration offset (24h)
      status: 'active',
      apiBaseUrl: 'https://agent.gamevault999.com'
    },
    { upsert: true, new: true }
  );

  console.log("\n🚀 GameVault credentials seeded successfully!");
  console.log("==========================================");
  console.log(`- Game Name: ${credential.gameName}`);
  console.log(`- Base URL:  ${credential.apiBaseUrl}`);
  console.log(`- Username:  ${credential.loginUsername}`);
  console.log(`- Token status: Cached (Expires in 24 hours)`);
  console.log("==========================================\n");
  
  process.exit(0);
}

seed().catch(err => {
  console.error("❌ Seeding failed:", err);
  process.exit(1);
});
