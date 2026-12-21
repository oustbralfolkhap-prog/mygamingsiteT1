const crypto = require('crypto');

// Stateless -- no token is stored anywhere, it's just an HMAC of the user's
// own id, verifiable with nothing but the server's existing JWT_SECRET.
// Keeps the unsubscribe link working forever with no separate token table
// to manage/expire, and nobody can forge another player's link without the
// secret.
function generateUnsubscribeToken(userId) {
  return crypto.createHmac('sha256', process.env.JWT_SECRET).update(userId.toString()).digest('hex');
}

function verifyUnsubscribeToken(userId, token) {
  if (!userId || !token) return false;
  const expected = generateUnsubscribeToken(userId);
  // Lengths must match before timingSafeEqual will even compare -- a bad/
  // truncated token throws there otherwise instead of just failing closed.
  if (expected.length !== String(token).length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(token)));
}

module.exports = { generateUnsubscribeToken, verifyUnsubscribeToken };
