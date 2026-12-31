const User = require('../models/User');
const { Referral, ScoreTransaction } = require('../models/index');

// Registered, non-guest, active players who have never made a deposit --
// candidates for a "your signup bonus is still available" nudge.
async function getNoDepositSegment() {
  return User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active',
    emailMarketingOptOut: { $ne: true },
    depositCount: { $lte: 0 }
  }).select('_id name username email createdAt').sort({ createdAt: -1 }).lean();
}

// depositCount only ever increments, once per approved deposit
// (config/depositBonus.js), so depositCount === 1 means exactly one deposit
// ever and no repeat since.
async function getOneTimeDepositorSegment() {
  return User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active',
    emailMarketingOptOut: { $ne: true },
    depositCount: 1
  }).select('_id name username email createdAt').sort({ createdAt: -1 }).lean();
}

// Signed up at least `days` ago and still has never made a deposit --
// candidates for an increasingly urgent "claim your signup bonus" nudge.
async function getNotDepositedForDaysSegment(days) {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active',
    emailMarketingOptOut: { $ne: true },
    depositCount: { $lte: 0 },
    createdAt: { $lte: cutoff }
  }).select('_id name username email createdAt').sort({ createdAt: -1 }).lean();
}

// Anyone who has ever generated at least one referral signup (pending or
// completed -- a pending one still means their link worked) is excluded;
// everyone else has "never referred anyone".
async function getNeverReferredSegment() {
  const referrerIds = await Referral.distinct('referrerId');
  return User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active',
    emailMarketingOptOut: { $ne: true },
    _id: { $nin: referrerIds }
  }).select('_id name username email createdAt').sort({ createdAt: -1 }).lean();
}

// Has never once loaded score into any game from their deposit (cash)
// wallet -- routes/games.js's "Add Score" records a ScoreTransaction with
// type 'deposit' and walletSource 'deposit' every time a player does this,
// regardless of which wallet funded it, so walletSource is what actually
// distinguishes deposit- from bonus-funded loads here.
async function getNeverLoadedDepositScoreSegment() {
  const loadedIds = await ScoreTransaction.distinct('userId', { type: 'deposit', walletSource: 'deposit' });
  return User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active',
    emailMarketingOptOut: { $ne: true },
    _id: { $nin: loadedIds }
  }).select('_id name username email createdAt').sort({ createdAt: -1 }).lean();
}

// Same as above, but for the bonus wallet -- players who have bonus balance
// (free spin wins, deposit-match bonus, referral bonus, etc.) sitting
// unused because they've never loaded any of it into an actual game.
async function getNeverLoadedBonusScoreSegment() {
  const loadedIds = await ScoreTransaction.distinct('userId', { type: 'deposit', walletSource: 'bonus' });
  return User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active',
    emailMarketingOptOut: { $ne: true },
    _id: { $nin: loadedIds }
  }).select('_id name username email createdAt').sort({ createdAt: -1 }).lean();
}

// Every active, non-guest player -- the broadest audience option.
async function getAllActiveUsersSegment() {
  return User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active',
    emailMarketingOptOut: { $ne: true }
  }).select('_id name username email createdAt').sort({ createdAt: -1 }).lean();
}

async function resolveSegment(segment) {
  if (segment === 'no_deposit') return getNoDepositSegment();
  if (segment === 'one_time_depositor') return getOneTimeDepositorSegment();
  if (segment === 'no_deposit_3d') return getNotDepositedForDaysSegment(3);
  if (segment === 'no_deposit_7d') return getNotDepositedForDaysSegment(7);
  if (segment === 'no_deposit_15d') return getNotDepositedForDaysSegment(15);
  if (segment === 'never_referred') return getNeverReferredSegment();
  if (segment === 'never_loaded_deposit_score') return getNeverLoadedDepositScoreSegment();
  if (segment === 'never_loaded_bonus_score') return getNeverLoadedBonusScoreSegment();
  if (segment === 'all') return getAllActiveUsersSegment();
  return null;
}

// Metadata for the admin "Send an Email" audience picker -- kept server-side
// so labels/descriptions aren't duplicated in the frontend.
const SEGMENT_DEFS = [
  { key: 'no_deposit', label: 'No Deposit Yet', description: "Signed up but never made a deposit -- their signup bonus is still unclaimed." },
  { key: 'one_time_depositor', label: 'Deposited Once, Never Again', description: 'Made exactly one deposit and never a second.' },
  { key: 'no_deposit_3d', label: 'Not Deposited for 3+ Days', description: 'Signed up more than 3 days ago and still has not made a deposit.' },
  { key: 'no_deposit_7d', label: 'Not Deposited for 7+ Days', description: 'Signed up more than 7 days ago and still has not made a deposit.' },
  { key: 'no_deposit_15d', label: 'Not Deposited for 15+ Days', description: 'Signed up more than 15 days ago and still has not made a deposit.' },
  { key: 'never_referred', label: 'Never Referred Anyone', description: "Hasn't referred a single signup yet." },
  { key: 'never_loaded_deposit_score', label: 'Never Loaded Deposit Score', description: 'Has never loaded score into any game from their deposit (cash) wallet.' },
  { key: 'never_loaded_bonus_score', label: 'Never Loaded Bonus Score', description: 'Has never loaded score into any game from their bonus wallet.' },
  { key: 'all', label: 'All Active Players', description: 'Every active player account.' }
];

module.exports = {
  getNoDepositSegment,
  getOneTimeDepositorSegment,
  getNotDepositedForDaysSegment,
  getNeverReferredSegment,
  getNeverLoadedDepositScoreSegment,
  getNeverLoadedBonusScoreSegment,
  getAllActiveUsersSegment,
  resolveSegment,
  SEGMENT_DEFS
};
