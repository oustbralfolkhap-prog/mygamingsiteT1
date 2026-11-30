const axios = require('axios');
const crypto = require('crypto');
const { decrypt } = require('./encryption');

// Deliberately generic, not "Fortune Palace Deposit" -- a line item that names
// a gambling-adjacent business on the Clover checkout page (and the
// customer's card statement) raises issuer decline/chargeback risk versus a
// neutral description.
const LINE_ITEM_NAME = 'Online Purchase';

// Credentials live in the CloverSettings DB document (admin-managed from the
// Credentials screen), not .env -- required so they can be rotated without a
// server redeploy. Required here (not at module top-level) to dodge a
// require cycle with models/index.js.
async function getCloverCredentials() {
  const { CloverSettings } = require('../models/index');
  const settings = await CloverSettings.getSettings();
  return {
    merchantId: settings.merchantId || '',
    privateToken: decrypt(settings.privateToken) || '',
    webhookSecret: decrypt(settings.webhookSecret) || '',
    apiBaseUrl: settings.apiBaseUrl || process.env.CLOVER_API_BASE_URL || 'https://api.clover.com'
  };
}

// Creates a Hosted Checkout session for a single one-off payment. Returns
// Clover's raw response: { href, checkoutSessionId, createdTime, expirationTime }.
// Throws on any non-2xx, and also if merchant id/private token aren't set up
// yet -- callers are expected to catch and surface a generic "couldn't start
// payment" error to the player rather than leaking Clover's raw error shape.
async function createCheckoutSession({ amountCents, customer, redirectUrls }) {
  const { merchantId, privateToken, apiBaseUrl } = await getCloverCredentials();
  if (!merchantId || !privateToken) {
    throw new Error('Clover is not configured yet -- set the merchant ID and private token in the admin Credentials screen.');
  }

  const { data } = await axios.post(
    `${apiBaseUrl}/invoicingcheckoutservice/v1/checkouts`,
    {
      customer,
      shoppingCart: {
        lineItems: [{ name: LINE_ITEM_NAME, price: amountCents, unitQty: 1 }]
      },
      ...(redirectUrls ? { redirectUrls } : {})
    },
    {
      headers: {
        'Authorization': `Bearer ${privateToken}`,
        'X-Clover-Merchant-Id': merchantId,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'FortunePalace/1.0'
      },
      timeout: 15000
    }
  );
  return data;
}

// A valid signature alone doesn't stop a captured request+signature pair
// from being replayed later -- the hash itself never expires. Rejecting
// anything whose `t` is more than this many seconds old/in the future closes
// that gap (same tolerance Stripe defaults to for the same reason).
const WEBHOOK_TOLERANCE_SECONDS = 5 * 60;

// Verifies Clover's `Clover-Signature: t=<unix_ts>,v1=<hex_hmac>` webhook
// header: HMAC-SHA256(secret, `${t}.${rawBody}`), timing-safe compared
// against v1, plus a freshness check on `t` to reject replays of an old
// captured request. Never throws -- any malformed/missing input just fails
// closed (returns false) so a bad signature is always treated as "reject",
// never as a crash that could be misread as "skip verification".
function verifyWebhookSignature(rawBody, signatureHeader, secret) {
  try {
    if (!signatureHeader || !secret) return false;
    const parts = Object.fromEntries(
      signatureHeader.split(',').map(p => {
        const [k, v] = p.split('=');
        return [(k || '').trim(), (v || '').trim()];
      })
    );
    const { t, v1 } = parts;
    if (!t || !v1) return false;

    const timestamp = Number(t);
    if (!Number.isFinite(timestamp)) return false;
    const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - timestamp);
    if (ageSeconds > WEBHOOK_TOLERANCE_SECONDS) return false;

    const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
    const expectedHex = crypto.createHmac('sha256', secret).update(`${t}.${bodyStr}`).digest('hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const givenBuf = Buffer.from(v1, 'hex');
    if (expectedBuf.length !== givenBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, givenBuf);
  } catch {
    return false;
  }
}

module.exports = { createCheckoutSession, verifyWebhookSignature, getCloverCredentials };
