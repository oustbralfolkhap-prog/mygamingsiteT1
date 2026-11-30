const axios = require('axios');

// Verifies a Cloudflare Turnstile token server-side. Only ever called for
// staff/superadmin logins (see routes/auth.js) -- the player-facing login
// never renders the widget or sends a token, by product decision (not
// worth the friction for regular signups/logins).
async function verifyTurnstileToken(token, remoteIp) {
  if (!token) return false;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    // Fail closed if the secret isn't configured -- an admin login
    // shouldn't silently skip the check just because an env var is missing.
    console.error('[TURNSTILE] TURNSTILE_SECRET_KEY is not set in the environment.');
    return false;
  }

  try {
    const params = new URLSearchParams();
    params.append('secret', secret);
    params.append('response', token);
    if (remoteIp) params.append('remoteip', remoteIp);

    const { data } = await axios.post(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      params,
      { timeout: 10000 }
    );
    return data?.success === true;
  } catch (error) {
    console.error('[TURNSTILE] Verification request failed:', error.message);
    return false;
  }
}

module.exports = { verifyTurnstileToken };
