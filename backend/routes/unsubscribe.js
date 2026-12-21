const express = require('express');
const User = require('../models/User');
const { verifyUnsubscribeToken } = require('../config/unsubscribeToken');
const router = express.Router();

// Deliberately NOT behind protect/requirePermission -- this is a link clicked
// straight out of an email, often by someone not logged in on this device at
// all. The HMAC token (not a login session) is what proves it's genuinely
// that player's own link. Self-contained HTML response (no CSS/font/image
// fetched from anywhere) since this has no corresponding frontend route.
function renderPage({ title, message, isError }) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title} - Fortune Palace</title>
</head>
<body style="margin:0;background-color:#0f0a1a;color:#e2dff5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;">
  <div style="max-width:420px;width:100%;text-align:center;">
    <h1 style="color:${isError ? '#ff6b6b' : '#ffd700'};font-size:22px;margin:0 0 12px;">${title}</h1>
    <p style="font-size:14px;line-height:1.6;color:#c9c5db;margin:0;">${message}</p>
  </div>
</body>
</html>`;
}

router.get('/', async (req, res) => {
  const { uid, token } = req.query;

  if (!uid || !verifyUnsubscribeToken(uid, token)) {
    return res.status(400).send(renderPage({
      title: 'Invalid link',
      message: "This unsubscribe link is invalid. If you'd like to stop receiving marketing emails, please contact support.",
      isError: true
    }));
  }

  try {
    const user = await User.findByIdAndUpdate(uid, { emailMarketingOptOut: true });
    if (!user) {
      return res.status(404).send(renderPage({
        title: 'Account not found',
        message: "We couldn't find an account matching this link.",
        isError: true
      }));
    }

    res.send(renderPage({
      title: "You're unsubscribed",
      message: "You won't receive marketing emails from Fortune Palace anymore. You'll still get essential account emails, like sign-in codes and password resets."
    }));
  } catch (error) {
    console.error('[Unsubscribe] Failed:', error.message);
    res.status(500).send(renderPage({
      title: 'Something went wrong',
      message: 'Please try again later or contact support.',
      isError: true
    }));
  }
});

module.exports = router;
