/**
 * One-off backfill: ChatThread.lastMessage/lastMessageSenderRole were added
 * after a lot of real support threads already existed, so every thread
 * created before this migration has those fields blank -- the admin inbox
 * would show "New conversation" for real, already-active tickets until their
 * next message, instead of fixing the "Awaiting agent support" bug on what's
 * already there. This recomputes both fields from each thread's actual most
 * recent ChatMessage.
 *
 * Usage:
 *   node scripts/backfillChatThreadPreviews.js --dry-run
 *   node scripts/backfillChatThreadPreviews.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const { ChatThread, ChatMessage } = require('../models/index');

const DRY_RUN = process.argv.includes('--dry-run');

function previewFor(message, attachments) {
  const text = (message || '').trim();
  if (text) return text;
  if (attachments && attachments.length) return '📷 Photo';
  return '';
}

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error('Missing MONGODB_URI in backend/.env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);

  const threads = await ChatThread.find({}).select('_id lastMessage lastMessageSenderRole').lean();
  console.log(`Found ${threads.length} thread(s).`);

  let updated = 0;
  let skippedNoMessages = 0;

  for (const thread of threads) {
    const latest = await ChatMessage.findOne({ threadId: thread._id }).sort({ createdAt: -1 }).lean();
    if (!latest) {
      skippedNoMessages++;
      continue;
    }

    const lastMessage = previewFor(latest.message, latest.attachments);
    const lastMessageSenderRole = latest.senderRole;

    if (DRY_RUN) {
      console.log(`[dry-run] ${thread._id}: "${lastMessage}" (${lastMessageSenderRole})`);
    } else {
      await ChatThread.updateOne({ _id: thread._id }, { $set: { lastMessage, lastMessageSenderRole } });
    }
    updated++;
  }

  console.log(DRY_RUN
    ? `Dry run -- would update ${updated} thread(s), ${skippedNoMessages} skipped (no messages).`
    : `Updated ${updated} thread(s), ${skippedNoMessages} skipped (no messages).`);

  await mongoose.connection.close();
}

run().catch((err) => {
  console.error('Backfill script crashed:', err);
  process.exit(1);
});
