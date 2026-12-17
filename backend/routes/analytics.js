const express = require('express');
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = rateLimit;
const { protect, requirePermission, optionalAuth } = require('../middleware/auth');
const User = require('../models/User');
const { AnalyticsVisitor, AnalyticsPageView, PaymentConfirmation, KycSubmission } = require('../models/index');
const { resolvePeriod } = require('../config/adminPeriod');
const MongoRateLimitStore = require('../config/mongoRateLimitStore');
const router = express.Router();

// A real visitor's SPA fires one /track call per route change, so even fast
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
  store: new MongoRateLimitStore('analyticsTrack')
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

// ─── Track (public) ─────────────────────────────────────────────────────────
// Fired by the frontend on every route change (see frontend/src/composables/
// useAnalytics.js). Never lets a tracking failure surface to the visitor --
// this is purely internal telemetry, not a feature anyone is waiting on.
router.post('/track', trackBrowserUaGuard, trackLimiter, trackClientKeyGuard, optionalAuth, async (req, res) => {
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
    console.error('[Analytics] Failed to record track event:', error.message);
    res.status(204).end();
  }
});

router.use('/admin', protect, requirePermission('analytics'));

function parseRange(req) {
  const { period, from, to } = req.query;
  return resolvePeriod(period, from, to);
}

// ─── Overview ───────────────────────────────────────────────────────────────
router.get('/admin/overview', async (req, res) => {
  try {
    const range = parseRange(req);
    const { start, end } = range;
    const dateMatch = { createdAt: { $gte: start, $lt: end } };

    const [
      newVisitors,
      activeVisitorRows,
      pageViews,
      signups,
      kycApproved,
      depositAgg
    ] = await Promise.all([
      AnalyticsVisitor.countDocuments({ firstSeenAt: { $gte: start, $lt: end } }),
      AnalyticsPageView.aggregate([
        { $match: dateMatch },
        { $group: { _id: '$visitorId' } },
        { $count: 'count' }
      ]),
      AnalyticsPageView.countDocuments(dateMatch),
      User.countDocuments({ role: 'user', isGuest: { $ne: true }, ...dateMatch }),
      KycSubmission.countDocuments({ status: 'approved', ...dateMatch }),
      PaymentConfirmation.aggregate([
        { $match: { status: 'approved', ...dateMatch } },
        { $group: { _id: '$userId', total: { $sum: '$amount' } } },
        { $group: { _id: null, depositingUsers: { $sum: 1 }, depositAmount: { $sum: '$total' } } }
      ])
    ]);

    const activeVisitors = activeVisitorRows[0]?.count || 0;
    const depositingUsers = depositAgg[0]?.depositingUsers || 0;
    const depositAmount = depositAgg[0]?.depositAmount || 0;

    res.json({
      success: true,
      data: {
        range,
        newVisitors,
        activeVisitors,
        pageViews,
        signups,
        kycApproved,
        depositingUsers,
        depositAmount,
        signupRate: newVisitors > 0 ? signups / newVisitors : 0,
        depositRate: signups > 0 ? depositingUsers / signups : 0
      }
    });
  } catch (error) {
    console.error('[Analytics] Failed to generate overview:', error.message);
    res.status(400).json({ success: false, message: error.message || 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Trend (visitors vs signups, per day) ──────────────────────────────────
router.get('/admin/trend', async (req, res) => {
  try {
    const range = parseRange(req);
    const { start, end } = range;

    const [visitorRows, signupRows] = await Promise.all([
      AnalyticsVisitor.aggregate([
        { $match: { firstSeenAt: { $gte: start, $lt: end } } },
        { $group: { _id: { $dateTrunc: { date: '$firstSeenAt', unit: 'day', timezone: 'Asia/Karachi' } }, count: { $sum: 1 } } }
      ]),
      User.aggregate([
        { $match: { role: 'user', isGuest: { $ne: true }, createdAt: { $gte: start, $lt: end } } },
        { $group: { _id: { $dateTrunc: { date: '$createdAt', unit: 'day', timezone: 'Asia/Karachi' } }, count: { $sum: 1 } } }
      ])
    ]);

    // $dateTrunc with a timezone returns the bucket's start instant as a UTC
    // timestamp (Karachi midnight expressed as the previous UTC day's
    // 19:00) -- shifting it back onto the Karachi calendar day it actually
    // represents before reading the date out of it; slicing the raw UTC ISO
    // string directly (as naively written originally) mislabels every
    // bucket as the day before the one it's actually for.
    const KARACHI_OFFSET_MS = 5 * 60 * 60 * 1000;
    const toDateKey = (d) => new Date(new Date(d).getTime() + KARACHI_OFFSET_MS).toISOString().slice(0, 10);

    const trendMap = {};
    // Every day in the range gets an entry up front, defaulted to 0 -- a day
    // with no visitors/signups is a real zero data point, not an absent
    // one, so the chart plots a continuous line across the whole period
    // instead of silently skipping straight from one active day to the next
    // (confirmed start is always exactly a Karachi day boundary, and Karachi
    // has no DST, so stepping by a flat 24h always lands on the next one).
    for (let cur = new Date(start); cur < end; cur = new Date(cur.getTime() + 24 * 60 * 60 * 1000)) {
      const key = toDateKey(cur);
      trendMap[key] = { date: key, visitors: 0, signups: 0 };
    }
    for (const row of visitorRows) {
      const key = toDateKey(row._id);
      trendMap[key] = trendMap[key] || { date: key, visitors: 0, signups: 0 };
      trendMap[key].visitors = row.count;
    }
    for (const row of signupRows) {
      const key = toDateKey(row._id);
      trendMap[key] = trendMap[key] || { date: key, visitors: 0, signups: 0 };
      trendMap[key].signups = row.count;
    }

    res.json({ success: true, data: { range, dailyTrend: Object.values(trendMap).sort((a, b) => a.date.localeCompare(b.date)) } });
  } catch (error) {
    console.error('[Analytics] Failed to generate trend:', error.message);
    res.status(400).json({ success: false, message: error.message || 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Campaigns (ad attribution breakdown) ──────────────────────────────────
// The one table that actually answers "which ad is worth the money": for
// each UTM source/medium/campaign that brought visitors in this period, how
// many signed up and how much have those specific accounts deposited
// (lifetime, not just within the period -- a visitor acquired this week who
// deposits next month is still this campaign's result).
router.get('/admin/campaigns', async (req, res) => {
  try {
    const range = parseRange(req);
    const { start, end } = range;

    const groups = await AnalyticsVisitor.aggregate([
      { $match: { firstSeenAt: { $gte: start, $lt: end } } },
      {
        $group: {
          _id: { source: '$utmSource', medium: '$utmMedium', campaign: '$utmCampaign' },
          visitors: { $sum: 1 },
          userIds: { $push: '$userId' }
        }
      },
      { $sort: { visitors: -1 } }
    ]);

    const allUserIds = groups.flatMap(g => g.userIds.filter(Boolean));
    // A linked userId only counts as a genuine signup if it still resolves to
    // a real, non-guest account -- otherwise a guest-chat session (every
    // visitor gets one automatically just by loading the site, see /track's
    // opportunistic fallback link below) or a since-deleted account would
    // inflate this table far past the real registered-player count.
    const realUsers = allUserIds.length
      ? await User.find({ _id: { $in: allUserIds }, isGuest: { $ne: true } }).select('_id').lean()
      : [];
    const realUserIdSet = new Set(realUsers.map(u => String(u._id)));

    const depositTotals = allUserIds.length
      ? await PaymentConfirmation.aggregate([
          { $match: { status: 'approved', userId: { $in: allUserIds } } },
          { $group: { _id: '$userId', total: { $sum: '$amount' } } }
        ])
      : [];
    const depositByUser = new Map(depositTotals.map(d => [String(d._id), d.total]));

    const rows = groups.map(g => {
      const userIds = g.userIds.filter(Boolean).filter(id => realUserIdSet.has(String(id)));
      const depositAmount = userIds.reduce((sum, id) => sum + (depositByUser.get(String(id)) || 0), 0);
      const depositingUsers = userIds.filter(id => depositByUser.has(String(id))).length;
      return {
        source: g._id.source || '(none)',
        medium: g._id.medium || '(none)',
        campaign: g._id.campaign || '(none)',
        visitors: g.visitors,
        signups: userIds.length,
        depositingUsers,
        depositAmount
      };
    });

    res.json({ success: true, data: { range, rows } });
  } catch (error) {
    console.error('[Analytics] Failed to generate campaign breakdown:', error.message);
    res.status(400).json({ success: false, message: error.message || 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Top Pages ──────────────────────────────────────────────────────────────
router.get('/admin/pages', async (req, res) => {
  try {
    const range = parseRange(req);
    const { start, end } = range;

    const rows = await AnalyticsPageView.aggregate([
      { $match: { createdAt: { $gte: start, $lt: end } } },
      { $group: { _id: '$path', views: { $sum: 1 } } },
      { $sort: { views: -1 } },
      { $limit: 15 }
    ]);

    res.json({ success: true, data: { range, rows: rows.map(r => ({ path: r._id, views: r.views })) } });
  } catch (error) {
    console.error('[Analytics] Failed to generate top pages:', error.message);
    res.status(400).json({ success: false, message: error.message || 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Device Split ───────────────────────────────────────────────────────────
router.get('/admin/devices', async (req, res) => {
  try {
    const range = parseRange(req);
    const { start, end } = range;

    const rows = await AnalyticsVisitor.aggregate([
      { $match: { firstSeenAt: { $gte: start, $lt: end } } },
      { $group: { _id: '$deviceType', count: { $sum: 1 } } }
    ]);

    const byType = Object.fromEntries(rows.map(r => [r._id, r.count]));
    res.json({
      success: true,
      data: {
        range,
        mobile: byType.mobile || 0,
        tablet: byType.tablet || 0,
        desktop: byType.desktop || 0
      }
    });
  } catch (error) {
    console.error('[Analytics] Failed to generate device split:', error.message);
    res.status(400).json({ success: false, message: error.message || 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Locations ──────────────────────────────────────────────────────────────
router.get('/admin/locations', async (req, res) => {
  try {
    const range = parseRange(req);
    const { start, end } = range;

    const rows = await AnalyticsVisitor.aggregate([
      { $match: { firstSeenAt: { $gte: start, $lt: end } } },
      // $ifNull coalesces both a missing field (visitors tracked before the
      // geo columns existed) and an explicit '' (no geo match) into the same
      // group key -- otherwise they silently split into two identical-looking
      // "(unknown)" rows.
      { $group: { _id: { country: { $ifNull: ['$country', ''] }, region: { $ifNull: ['$region', ''] }, city: { $ifNull: ['$city', ''] } }, visitors: { $sum: 1 } } },
      { $sort: { visitors: -1 } },
      { $limit: 20 }
    ]);

    res.json({
      success: true,
      data: {
        range,
        geoAvailable: !!geoip,
        rows: rows.map(r => ({
          country: r._id.country || '(unknown)',
          region: r._id.region || '',
          city: r._id.city || '',
          visitors: r.visitors
        }))
      }
    });
  } catch (error) {
    console.error('[Analytics] Failed to generate location breakdown:', error.message);
    res.status(400).json({ success: false, message: error.message || 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
