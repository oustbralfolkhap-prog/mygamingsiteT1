const User = require('../models/User');
const { ScoreTransaction, Referral } = require('../models/index');

// Registered, non-guest, active players who have never made a deposit --
// candidates for a "your signup bonus is still available" nudge.
async function getNoDepositSegment() {
  return User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active',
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
    depositCount: 1
  }).select('_id name username email createdAt').sort({ createdAt: -1 }).lean();
}

// Players who have deposited AND played at least once, but whose most
// recent activity (login or in-game balance transaction) is older than the
// given window -- candidates for a "come back, games are hitting" nudge.
async function getInactiveSegment(days) {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const depositedUserIds = await User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active',
    depositCount: { $gt: 0 }
  }).distinct('_id');

  if (depositedUserIds.length === 0) return [];

  const lastPlayedRows = await ScoreTransaction.aggregate([
    { $match: { userId: { $in: depositedUserIds } } },
    { $group: { _id: '$userId', lastPlayedAt: { $max: '$createdAt' } } }
  ]);

  if (lastPlayedRows.length === 0) return [];

  const lastPlayedMap = new Map(lastPlayedRows.map(r => [String(r._id), r.lastPlayedAt]));
  const users = await User.find({ _id: { $in: lastPlayedRows.map(r => r._id) } })
    .select('_id name username email lastLogin')
    .lean();

  return users
    .map(u => {
      const lastPlayedAt = lastPlayedMap.get(String(u._id));
      const lastLogin = u.lastLogin ? new Date(u.lastLogin) : null;
      const lastActivityAt = lastLogin && lastLogin > lastPlayedAt ? lastLogin : lastPlayedAt;
      return { _id: u._id, name: u.name, username: u.username, email: u.email, lastActivityAt };
    })
    .filter(u => u.lastActivityAt < cutoff)
    .sort((a, b) => a.lastActivityAt - b.lastActivityAt);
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
    _id: { $nin: referrerIds }
  }).select('_id name username email createdAt').sort({ createdAt: -1 }).lean();
}

// Every active, non-guest player -- the broadest audience option.
async function getAllActiveUsersSegment() {
  return User.find({
    role: 'user',
    isGuest: { $ne: true },
    status: 'active'
  }).select('_id name username email createdAt').sort({ createdAt: -1 }).lean();
}

async function resolveSegment(segment, days) {
  if (segment === 'no_deposit') return getNoDepositSegment();
  if (segment === 'one_time_depositor') return getOneTimeDepositorSegment();
  if (segment === 'inactive') return getInactiveSegment(days);
  if (segment === 'never_referred') return getNeverReferredSegment();
  if (segment === 'all') return getAllActiveUsersSegment();
  return null;
}

// Metadata for the admin "Send an Email" audience picker -- kept server-side
// so labels/descriptions aren't duplicated in the frontend.
const SEGMENT_DEFS = [
  { key: 'no_deposit', label: 'No Deposit Yet', description: "Signed up but never made a deposit -- their signup bonus is still unclaimed." },
  { key: 'one_time_depositor', label: 'Deposited Once, Never Again', description: 'Made exactly one deposit and never a second.' },
  { key: 'inactive', label: 'Inactive After Playing', description: 'Deposited and played before, but gone quiet for a while.', requiresDays: true },
  { key: 'never_referred', label: 'Never Referred Anyone', description: "Hasn't referred a single signup yet." },
  { key: 'all', label: 'All Active Players', description: 'Every active player account.' }
];

module.exports = {
  getNoDepositSegment,
  getOneTimeDepositorSegment,
  getInactiveSegment,
  getNeverReferredSegment,
  getAllActiveUsersSegment,
  resolveSegment,
  SEGMENT_DEFS
};
