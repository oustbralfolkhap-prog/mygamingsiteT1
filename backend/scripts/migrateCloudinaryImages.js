/**
 * One-off migration: copies every image referenced in Mongo from the old
 * Cloudinary account to the new one, re-signs the "authenticated" (private)
 * ones under the new account, and rewrites each document's URL field.
 *
 * Required env vars (put these in a local, gitignored backend/.env --
 * never commit real credentials):
 *   MONGODB_URI                 - the NEW Atlas cluster (same one the app uses)
 *   OLD_CLOUDINARY_CLOUD_NAME
 *   OLD_CLOUDINARY_API_KEY
 *   OLD_CLOUDINARY_API_SECRET
 *   CLOUDINARY_CLOUD_NAME       - the NEW account (same as the app's .env)
 *   CLOUDINARY_API_KEY
 *   CLOUDINARY_API_SECRET
 *
 * Usage:
 *   node scripts/migrateCloudinaryImages.js --dry-run   # report only, no writes
 *   node scripts/migrateCloudinaryImages.js              # actually migrate
 */

require('dotenv').config();
const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const { URL } = require('url');

const DRY_RUN = process.argv.includes('--dry-run');

const OLD = {
  cloud_name: process.env.OLD_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.OLD_CLOUDINARY_API_KEY,
  api_secret: process.env.OLD_CLOUDINARY_API_SECRET
};
const NEW = {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
};

for (const [label, cfg] of [['OLD', OLD], ['NEW', NEW]]) {
  for (const key of ['cloud_name', 'api_key', 'api_secret']) {
    if (!cfg[key]) {
      console.error(`Missing env var for ${label} Cloudinary config: ${key}`);
      process.exit(1);
    }
  }
}

const User = require('../models/User');
const {
  ChatMessage,
  PaymentConfirmation,
  ReceivingAccount,
  WithdrawalRequest,
  KycSubmission
} = require('../models');

// One field migration per entry. `sensitive: true` means the old URL is an
// authenticated/signed Admin API download link (private_download_url), not a
// plain CDN URL -- handled differently below.
const TARGETS = [
  { Model: User, field: 'avatar', folder: 'avatars', sensitive: false, isArray: false },
  { Model: ReceivingAccount, field: 'qrCodeUrl', folder: 'receiving_accounts', sensitive: false, isArray: false },
  { Model: KycSubmission, field: 'idFrontUrl', folder: 'kyc', sensitive: true, isArray: false },
  { Model: KycSubmission, field: 'idBackUrl', folder: 'kyc', sensitive: true, isArray: false },
  { Model: WithdrawalRequest, field: 'receiverQrUrl', folder: 'withdrawals', sensitive: true, isArray: false },
  { Model: WithdrawalRequest, field: 'proofUrl', folder: 'receipts', sensitive: true, isArray: false },
  { Model: PaymentConfirmation, field: 'proofUrl', folder: 'deposits', sensitive: true, isArray: false },
  { Model: ChatMessage, field: 'attachments', folder: 'support', sensitive: true, isArray: true }
];

function belongsToOldAccount(url) {
  return typeof url === 'string' && url.includes(`/${OLD.cloud_name}/`) || (typeof url === 'string' && url.includes(`cloud_name=${OLD.cloud_name}`));
}

// Re-derive public_id/format/resource_type from a stale private_download_url
// so we can mint a fresh one under the OLD account (old signed links expire
// 1 year after original upload -- some KYC/payment records may predate that).
function parsePrivateDownloadUrl(url) {
  const u = new URL(url);
  return {
    publicId: u.searchParams.get('public_id'),
    format: u.searchParams.get('format') || undefined,
    resourceType: u.searchParams.get('resource_type') || 'image'
  };
}

async function freshOldSignedUrl(url) {
  const { publicId, format, resourceType } = parsePrivateDownloadUrl(url);
  cloudinary.config(OLD);
  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: resourceType,
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60 // only needs to live long enough to fetch it now
  });
}

async function fetchableSourceUrl(oldUrl, sensitive) {
  if (!sensitive) return oldUrl; // plain CDN URL, never expires on its own
  try {
    // Cheap liveness check before trusting the stored URL.
    const resp = await fetch(oldUrl, { method: 'HEAD' });
    if (resp.ok) return oldUrl;
  } catch (_) { /* fall through to regenerate */ }
  return freshOldSignedUrl(oldUrl);
}

async function migrateOneUrl(oldUrl, folder, sensitive) {
  const sourceUrl = await fetchableSourceUrl(oldUrl, sensitive);

  cloudinary.config(NEW);
  const uploadResult = await cloudinary.uploader.upload(sourceUrl, {
    folder,
    resource_type: 'auto',
    ...(sensitive ? { type: 'authenticated' } : {})
  });

  if (!sensitive) return uploadResult.secure_url;

  return cloudinary.utils.private_download_url(uploadResult.public_id, uploadResult.format, {
    resource_type: uploadResult.resource_type,
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60
  });
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`Connected to Mongo. Dry run: ${DRY_RUN}`);

  let totalFound = 0;
  let totalMigrated = 0;
  let totalFailed = 0;

  for (const target of TARGETS) {
    const { Model, field, folder, sensitive, isArray } = target;
    const modelName = Model.modelName;

    const query = isArray
      ? { [field]: { $exists: true, $not: { $size: 0 } } }
      : { [field]: { $exists: true, $ne: null, $ne: '' } };

    const docs = await Model.find(query);

    for (const doc of docs) {
      if (isArray) {
        const urls = doc[field] || [];
        const toMigrate = urls
          .map((u, i) => ({ u, i }))
          .filter(({ u }) => belongsToOldAccount(u));
        if (toMigrate.length === 0) continue;

        totalFound += toMigrate.length;
        console.log(`[${modelName}:${doc._id}] ${field}[] -> ${toMigrate.length} image(s) to migrate`);
        if (DRY_RUN) continue;

        const newUrls = [...urls];
        for (const { u, i } of toMigrate) {
          try {
            newUrls[i] = await migrateOneUrl(u, folder, sensitive);
            totalMigrated++;
          } catch (err) {
            totalFailed++;
            console.error(`  FAILED ${modelName}:${doc._id} index ${i}:`, err.message);
          }
        }
        doc[field] = newUrls;
        await doc.save();
      } else {
        const url = doc[field];
        if (!belongsToOldAccount(url)) continue;

        totalFound++;
        console.log(`[${modelName}:${doc._id}] ${field} -> migrating`);
        if (DRY_RUN) continue;

        try {
          doc[field] = await migrateOneUrl(url, folder, sensitive);
          await doc.save();
          totalMigrated++;
        } catch (err) {
          totalFailed++;
          console.error(`  FAILED ${modelName}:${doc._id}:`, err.message);
        }
      }
    }
  }

  console.log('\n--- Summary ---');
  console.log(`Found on old account: ${totalFound}`);
  if (!DRY_RUN) {
    console.log(`Migrated: ${totalMigrated}`);
    console.log(`Failed: ${totalFailed}`);
  } else {
    console.log('(dry run -- nothing written; re-run without --dry-run to migrate)');
  }

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Migration script crashed:', err);
  process.exit(1);
});
