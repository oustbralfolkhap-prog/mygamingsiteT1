// Guest accounts (see routes/support.js's POST /guest) are throwaway
// placeholders minted so an anonymous visitor can use chat -- one who
// actually registers or logs into a real account has their guest account
// merged/deleted immediately (see routes/auth.js's
// mergeGuestChatHistoryOnRegister/discardGuestChatHistoryOnLogin), so any
// guest account still sitting around is, by definition, one that was never
// converted. This sweeps those up 24h after creation so they don't
// accumulate forever -- every anonymous visitor mints one just by opening
// chat.
const User = require('../models/User');
const GameAccount = require('../models/GameAccount');
const {
  SpinReward, ScoreTransaction, ChatThread, ChatMessage,
  PaymentConfirmation, WithdrawalRequest, KycSubmission, Notification,
  Referral, AnalyticsVisitor
} = require('../models/index');

const GUEST_MAX_AGE_MS = 24 * 60 * 60 * 1000;

async function cleanupStaleGuests() {
  const cutoff = new Date(Date.now() - GUEST_MAX_AGE_MS);
  const staleGuests = await User.find({ isGuest: true, createdAt: { $lt: cutoff } }).select('_id').lean();
  if (staleGuests.length === 0) return { checked: 0, deleted: 0, skipped: 0 };

  const ids = staleGuests.map(g => g._id);

  // A guest should never have real financial/game activity (nothing in the
  // UI lets one deposit, withdraw, submit KYC, or open a game account), but
  // this is a real-money platform -- if one somehow does, treat it as not
  // actually abandoned and leave it alone rather than silently deleting
  // financial records.
  const [withGameAccount, withPayment, withWithdrawal, withKyc, withScoreTx, withReferral] = await Promise.all([
    GameAccount.distinct('userId', { userId: { $in: ids } }),
    PaymentConfirmation.distinct('userId', { userId: { $in: ids } }),
    WithdrawalRequest.distinct('userId', { userId: { $in: ids } }),
    KycSubmission.distinct('userId', { userId: { $in: ids } }),
    ScoreTransaction.distinct('userId', { userId: { $in: ids } }),
    Referral.distinct('referrerId', { referrerId: { $in: ids } })
  ]);
  const hasRealActivity = new Set([
    ...withGameAccount, ...withPayment, ...withWithdrawal,
    ...withKyc, ...withScoreTx, ...withReferral
  ].map(String));

  const safeToDelete = ids.filter(id => !hasRealActivity.has(String(id)));
  const skipped = ids.length - safeToDelete.length;
  if (skipped > 0) {
    console.warn(`[GuestCleanup] Skipped ${skipped} guest account(s) with unexpected financial/game activity -- left for manual review.`);
  }
  if (safeToDelete.length === 0) return { checked: ids.length, deleted: 0, skipped };

  const threads = await ChatThread.find({ userId: { $in: safeToDelete } }).select('_id').lean();
  const threadIds = threads.map(t => t._id);

  await ChatMessage.deleteMany({ threadId: { $in: threadIds } });
  await ChatThread.deleteMany({ userId: { $in: safeToDelete } });
  await Notification.deleteMany({ userId: { $in: safeToDelete } });
  // Not a conversion (see routes/analytics.js's /track, which excludes
  // guests from this link in the first place) -- but unset defensively in
  // case one was linked before that fix shipped.
  await AnalyticsVisitor.updateMany(
    { userId: { $in: safeToDelete } },
    { $unset: { userId: '', convertedAt: '' } }
  );
  const result = await User.deleteMany({ _id: { $in: safeToDelete } });

  console.log(`[GuestCleanup] Deleted ${result.deletedCount} stale guest account(s) (older than 24h, never converted).`);
  return { checked: ids.length, deleted: result.deletedCount, skipped };
}

module.exports = { cleanupStaleGuests };
