/**
 * One-off migration: copies ONLY the `gamecredentials` collection (external
 * game-vendor login configs + catalog metadata) from the old Mongo cluster to
 * the new one. Everything else (users, payments, KYC, chat, audit logs, etc.)
 * is deliberately left behind for a clean launch.
 *
 * Required env vars (backend/.env, gitignored):
 *   OLD_MONGODB_URI
 *   MONGODB_URI   - the new cluster (same one the app uses)
 *
 * Usage:
 *   node scripts/migrateGameCredentials.js --dry-run
 *   node scripts/migrateGameCredentials.js
 */

require('dotenv').config();
const { MongoClient } = require('mongodb');

const DRY_RUN = process.argv.includes('--dry-run');
const COLLECTION = 'gamecredentials';

async function run() {
  if (!process.env.OLD_MONGODB_URI || !process.env.MONGODB_URI) {
    console.error('Missing OLD_MONGODB_URI or MONGODB_URI in backend/.env');
    process.exit(1);
  }

  const oldClient = new MongoClient(process.env.OLD_MONGODB_URI);
  const newClient = new MongoClient(process.env.MONGODB_URI);

  await oldClient.connect();
  await newClient.connect();

  const oldDb = oldClient.db(); // defaults to "test", matching the app's own connection
  const newDb = newClient.db();

  const docs = await oldDb.collection(COLLECTION).find({}).toArray();
  console.log(`Found ${docs.length} document(s) in old ${COLLECTION}.`);

  const existingCount = await newDb.collection(COLLECTION).countDocuments();
  if (existingCount > 0) {
    console.error(`Refusing to proceed: new ${COLLECTION} already has ${existingCount} document(s). Clear it first if you want to re-run this.`);
    await oldClient.close();
    await newClient.close();
    process.exit(1);
  }

  if (DRY_RUN) {
    console.log('Dry run -- sample of what would be inserted:');
    console.log(docs.slice(0, 3).map(d => ({ gameName: d.gameName, gameDisplayName: d.gameDisplayName, status: d.status })));
    console.log(`(dry run -- nothing written; re-run without --dry-run to migrate all ${docs.length})`);
  } else if (docs.length > 0) {
    const result = await newDb.collection(COLLECTION).insertMany(docs);
    console.log(`Inserted ${result.insertedCount} document(s) into new ${COLLECTION}.`);
  } else {
    console.log('Nothing to migrate.');
  }

  await oldClient.close();
  await newClient.close();
}

run().catch((err) => {
  console.error('Migration script crashed:', err);
  process.exit(1);
});
