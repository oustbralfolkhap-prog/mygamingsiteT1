const express = require('express');
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = rateLimit;
const { optionalAuth } = require('../middleware/auth');
const { AnalyticsVisitor, AnalyticsPageView } = require('../models/index');
const MongoRateLimitStore = require('../config/mongoRateLimitStore');
const router = express.Router();

// Deliberately NOT mounted under /api/analytics and deliberately not named
// "track" -- ad blockers and browser privacy filters (uBlock Origin,
// AdGuard, Brave Shields, and some phones' built-in tracker blocking) ship
// default filter lists that silently drop any request whose URL contains
// "analytics" or "track", regardless of what the endpoint actually does.
// That was eating real visitor data outright: real signups/deposits going
// through fine while their own page views (and therefore their entire
// visitor record) never got recorded at all. See frontend/src/composables/
// useAnalytics.js, the one caller of this endpoint.
//
// A real visitor's SPA fires one call per route change, so even fast
// clicking stays well under this -- it exists to cap how much damage a
// single source can do, not to police normal use. Scripted spam that
// targets this endpoint directly tends to come from a large, geo-diverse
// proxy/botnet rather than one hot IP (confirmed against this app's own
// traffic -- a burst of 400+/min spread across a dozen US cities and
// several countries, each IP only contributing a handful), so this alone
// won't stop that class of abuse -- see trackClientKeyGuard below for the
// layer that actually targets it.
const trackLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  keyGenerator: (req) => ipKeyGenerator(req.ip),
  handler: (req, res) => res.status(204).end(),
  store: new MongoRateLimitStore('visitTrack')
});

// Defense-in-depth against scripted analytics spam that already clears the
// Origin/Referer domain lockdown (server.js) by simply setting a matching
// header -- a non-browser client can set any header it wants, so that check
// alone doesn't stop a bot that specifically targets this endpoint. This
// shared value lives in the frontend's own bundle (VITE_ANALYTICS_CLIENT_KEY
// in useAnalytics.js), so it's not a real secret against an attacker willing
// to read the bundle -- it's aimed at the cheaper, far more common case of a
// generic spam script blasting a schema it guessed/reused across many sites
// without bothering to replicate this app's exact request headers. Fails
// OPEN (skipped, not blocking) until ANALYTICS_CLIENT_KEY is actually set in
// both the backend and frontend environments, so deploying this before that
// config lands doesn't break real tracking.
function trackClientKeyGuard(req, res, next) {
  const expected = process.env.ANALYTICS_CLIENT_KEY;
  if (!expected) return next();
  if (req.headers['x-client-key'] !== expected) {
    return res.status(204).end();
  }
  next();
}

// Only ever affects whether a hit gets WRITTEN to analytics -- it has no
// bearing on whether the request can use the actual site, since none of the
// real site/game/payment routes run through this check. Any genuine browser
// (including Meta/Facebook's and Instagram's in-app WebView, which still
// carries normal Mozilla/AppleWebKit/Safari tokens alongside its FBAN/FBAV
// ones) passes the allowlist below; the reject-list specifically targets
// known non-browser HTTP clients and link-preview/crawler bots (the spam
// traffic we saw never bothered spoofing a browser UA at all). A bot that
// does copy a real Chrome/Safari string isn't caught by this -- it's a cheap
// filter, not a hard guarantee.
const BOT_UA_PATTERN = /curl|wget|python-requests|python-urllib|axios\/|node-fetch|go-http-client|okhttp|libwww-perl|postmanruntime|insomnia|scrapy|headlesschrome|phantomjs|puppeteer|playwright|bot|crawler|spider|slurp|facebookexternalhit|bingpreview|ahrefsbot|semrushbot|mj12bot|dotbot|^\s*$/i;
const BROWSER_UA_PATTERN = /mozilla|applewebkit|gecko|chrome|safari|firefox|edge\/|edg\/|opr\//i;

function looksLikeBrowser(userAgent) {
  const ua = userAgent || '';
  if (!ua || BOT_UA_PATTERN.test(ua)) return false;
  return BROWSER_UA_PATTERN.test(ua);
}

function trackBrowserUaGuard(req, res, next) {
  if (!looksLikeBrowser(req.headers['user-agent'])) {
    return res.status(204).end();
  }
  next();
}

// Self-hosted IP->country/region/city lookup (embedded offline database,
// zero network calls per visitor) instead of a third-party geolocation API
// -- avoids adding request latency and an external runtime dependency to a
// path hit on every single page view. Loaded defensively: `npm install
// geoip-lite` needs separate approval, so until that lands this just skips
// geo fields entirely rather than crashing the whole route module.
let geoip = null;
try { geoip = require('geoip-lite'); } catch (e) { /* not installed yet */ }

function detectDeviceType(userAgent) {
  const ua = userAgent || '';
  if (/ipad|tablet/i.test(ua)) return 'tablet';
  if (/mobile|android|iphone|ipod/i.test(ua)) return 'mobile';
  return 'desktop';
}

// req.ip already resolves correctly behind the configured proxy hops (see
// server.js's trust-proxy setup) -- geoip-lite can't resolve a private/
// loopback address (always the case in local dev), so this returns nulls
// there rather than throwing.
function lookupGeo(ip) {
  if (!geoip || !ip) return { country: '', region: '', city: '' };
  const result = geoip.lookup(ip.replace(/^::ffff:/, ''));
  if (!result) return { country: '', region: '', city: '' };
  return { country: result.country || '', region: result.region || '', city: result.city || '' };
}

// ─── Track a page view (public) ───────────────────────────────────────────
// Fired by the frontend on every route change (see frontend/src/composables/
// useAnalytics.js). Never lets a tracking failure surface to the visitor --
// this is purely internal telemetry, not a feature anyone is waiting on.
router.post('/', trackBrowserUaGuard, trackLimiter, trackClientKeyGuard, optionalAuth, async (req, res) => {
  try {
    const { visitorId, path, referrer, utm } = req.body || {};
    if (!visitorId || typeof visitorId !== 'string' || !path || typeof path !== 'string') {
      return res.status(204).end();
    }

    const geo = lookupGeo(req.ip);

    const setOnInsert = {
      firstSeenAt: new Date(),
      utmSource: String(utm?.source || '').slice(0, 100),
      utmMedium: String(utm?.medium || '').slice(0, 100),
      utmCampaign: String(utm?.campaign || '').slice(0, 100),
      utmContent: String(utm?.content || '').slice(0, 100),
      utmTerm: String(utm?.term || '').slice(0, 100),
      referrer: String(referrer || '').slice(0, 500),
      landingPage: path.slice(0, 300),
      deviceType: detectDeviceType(req.headers['user-agent']),
      country: geo.country,
      region: geo.region,
      city: geo.city
    };

    const visitor = await AnalyticsVisitor.findOneAndUpdate(
      { visitorId },
      { $set: { lastSeenAt: new Date() }, $inc: { pageViewCount: 1 }, $setOnInsert: setOnInsert },
      { upsert: true, new: true }
    );

    // Opportunistic fallback link for signup paths that don't go through
    // POST /auth/register (e.g. Google OAuth) -- the primary, precisely-timed
    // link happens in routes/auth.js's register handler instead. Never
    // overwritten once set, so a different account later logging in on the
    // same device/browser doesn't reassign an already-converted visitor.
    // Excludes guest-chat accounts specifically: every visitor is minted one
    // automatically just by loading the site (see routes/support.js's
    // POST /guest), authenticated on every subsequent request including this
    // one -- without this check, nearly every tracked visitor would get
    // wrongly marked as a "signup" the moment they load any page.
    if (req.user && !req.user.isGuest && !visitor.userId) {
      visitor.userId = req.user._id;
      visitor.convertedAt = new Date();
      await visitor.save();
    }

    await AnalyticsPageView.create({ visitorId, path: path.slice(0, 300) });
    res.status(204).end();
  } catch (error) {
    console.error('[Visit] Failed to record track event:', error.message);
    res.status(204).end();
  }
});

module.exports = router;
