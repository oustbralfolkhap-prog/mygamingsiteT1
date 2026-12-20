const crypto = require('crypto');
const User = require('../models/User');
const { Referral } = require('../models/index');

// Excludes visually ambiguous characters (0/O, 1/I/L) so a code read off a
// screen or typed from memory doesn't get mistyped.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function randomCode(length = 8) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[crypto.randomInt(ALPHABET.length)];
  }
  return code;
}

// Generates a referral code guaranteed unique against the User collection.
// There's no atomic-sequence generator for this (unlike the chat Counter
// pattern) since the code needs to be short and human-shareable rather than
// a strictly incrementing number -- so this retries on the rare collision.
async function generateUniqueReferralCode() {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomCode();
    const existing = await User.findOne({ referralCode: code }).select('_id').lean();
    if (!existing) return code;
  }
  throw new Error('Failed to generate a unique referral code after 10 attempts');
}

// Resolves a raw referral code to its owner and records the relationship --
// shared by both signup paths (POST /auth/register and the Google OAuth
// strategy's new-user branch) so the lookup/validation/Referral-creation
// logic lives in exactly one place. Silently no-ops (returns null) for a
// missing/invalid/unmatched code rather than throwing, since an expired or
// mistyped referral code should never block someone from signing up.
async function linkReferral(newUserId, rawReferralCode) {
  if (!rawReferralCode || typeof rawReferralCode !== 'string' || !rawReferralCode.trim()) return null;
  const code = rawReferralCode.trim().toUpperCase();
  const referrer = await User.findOne({ referralCode: code }).select('_id').lean();
  if (!referrer || referrer._id.toString() === newUserId.toString()) return null;

  await User.findByIdAndUpdate(newUserId, { referredBy: referrer._id });
  return Referral.create({
    referrerId: referrer._id,
    referredUserId: newUserId,
    referralCode: code,
    status: 'pending'
  });
}

// Google OAuth's `state` param round-trips opaquely through Google and back
// to us, so it doubles as a small context channel for that flow: where to
// redirect the browser afterward, and (for a brand new signup) which
// referral code to credit. Shared between routes/auth.js (which builds and
// reads it around the redirect) and this file's own GoogleStrategy verify
// callback in config/passport.js (which only needs `ref`) so both sides
// agree on one encoding instead of maintaining their own copies that could
// silently drift apart.
function encodeOAuthState({ redirect = '', ref = '', deviceId = '' } = {}) {
  return JSON.stringify({ redirect, ref, deviceId });
}

function parseOAuthState(raw) {
  if (!raw) return { redirect: '', ref: '', deviceId: '' };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return { redirect: parsed.redirect || '', ref: parsed.ref || '', deviceId: parsed.deviceId || '' };
    }
  } catch (e) { /* not our JSON format -- an OAuth flow already in flight
    from before this encoding existed; treat the whole thing as a bare
    redirect URL, matching the old behavior */ }
  return { redirect: raw, ref: '', deviceId: '' };
}

module.exports = { generateUniqueReferralCode, linkReferral, encodeOAuthState, parseOAuthState };
