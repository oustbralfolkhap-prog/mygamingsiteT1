const crypto = require('crypto');
const User = require('../models/User');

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

module.exports = { generateUniqueReferralCode };
