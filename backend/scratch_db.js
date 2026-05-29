const mongoose = require('mongoose');
require('dotenv').config();
const { GameCredential } = require('./models/index');

async function check() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("Connected to MongoDB!");
  
  const credentials = await GameCredential.find();
  console.log("Game Credentials configured:", JSON.stringify(credentials, null, 2));
  
  process.exit(0);
}

check().catch(err => {
  console.error(err);
  process.exit(1);
});
