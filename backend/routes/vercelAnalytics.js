const express = require('express');
const axios = require('axios');
const { protect, requirePermission } = require('../middleware/auth');
const { resolvePeriod } = require('../config/adminPeriod');
const User = require('../models/User');
const router = express.Router();

router.use(protect, requirePermission('analytics'));

// Thin read-through cache -- Vercel's Web Analytics API docs don't publish a
// rate limit for this endpoint, so rather than find out the hard way, every
// distinct (range, grouping) combination this admin panel can request is
// cached for a few minutes. The data itself is traffic from minutes/hours
// ago at best, so a short staleness window costs nothing real.
const CACHE_TTL_MS = 3 * 60 * 1000;
const cache = new Map(); // key -> { expiresAt, value }

function getCached(key) {
  const hit = cache.get(key);
  if (!hit || hit.expiresAt < Date.now()) return null;
  return hit.value;
}
function setCached(key, value) {
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

function vercelConfigured() {
  return !!(process.env.VERCEL_API_TOKEN && process.env.VERCEL_PROJECT_ID);
}

// Shared GET against Vercel's Web Analytics API. `filter` is deliberately
// never set -- both this endpoint and Vercel's own dashboard default to
// Production-only traffic, so leaving it unset keeps the two in sync.
async function vercelGet(path, extraParams) {
  const token = process.env.VERCEL_API_TOKEN;
  const projectId = process.env.VERCEL_PROJECT_ID;
  const teamId = process.env.VERCEL_TEAM_ID;

  const params = { projectId, ...extraParams };
  if (teamId) params.teamId = teamId;

  const { data } = await axios.get(`https://api.vercel.com/v1/query/web-analytics/${path}`, {
    params,
    headers: { Authorization: `Bearer ${token}` },
    timeout: 15000
  });
  return data;
}

// Vercel's own dashboard buckets a single-day view by hour and anything
// longer by day -- matched here so "Today"/"Yesterday" don't render as a
// one-point trend line. Its exact day-boundary timezone isn't documented
// anywhere (confirmed against Vercel's own docs), so this can only promise
// the same Karachi-anchored `since`/`until` instants every other admin
// report uses, not pixel parity with whatever timezone the dashboard itself
// resolves "Today" to.
function pickGranularity(start, end) {
  const spanMs = end.getTime() - start.getTime();
  return spanMs <= 25 * 60 * 60 * 1000 ? 'hour' : 'day';
}
function stepMs(granularity) {
  return granularity === 'hour' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
}

// Karachi is a flat UTC+5 with no DST, so shifting the clock forward 5h
// before slicing turns a UTC instant into the Karachi calendar date/hour it
// actually falls on -- slicing the raw UTC ISO string directly would label
// every bucket's key one day/5 hours earlier than the Karachi moment it
// represents (same off-by-one the deleted custom analytics tracker had to
// fix). Only affects the key used to line up zero-filled buckets with
// Vercel's returned rows and the day-granularity label the frontend reads
// off `key` -- hour-granularity labels are rendered by the frontend with an
// explicit Asia/Karachi Intl formatter instead, so they don't depend on this.
const KARACHI_OFFSET_MS = 5 * 60 * 60 * 1000;
function bucketKey(date, granularity) {
  const shifted = new Date(date.getTime() + KARACHI_OFFSET_MS);
  return granularity === 'hour' ? shifted.toISOString().slice(0, 13) : shifted.toISOString().slice(0, 10);
}

// ─── Overview + trend ───────────────────────────────────────────────────────
router.get('/overview', async (req, res) => {
  try {
    if (!vercelConfigured()) {
      return res.json({ success: true, data: { configured: false } });
    }

    const { period, from, to } = req.query;
    let range;
    try {
      range = resolvePeriod(period, from, to);
    } catch (e) {
      return res.status(400).json({ success: false, message: e.message });
    }
    const { start, end } = range;
    const granularity = pickGranularity(start, end);

    const cacheKey = `overview|${start.toISOString()}|${end.toISOString()}`;
    let result = getCached(cacheKey);
    if (!result) {
      // Signups come straight from our own User collection, not Vercel --
      // same real-account filter (excludes guests) every other admin report
      // uses, so this number means the same thing as "New Players" on the
      // Reports page for the identical period. $dateTrunc with an explicit
      // timezone returns each bucket's start as the equivalent UTC instant
      // (Karachi midnight as the previous UTC day's 19:00), so running it
      // through the same bucketKey() shift-then-slice used for Vercel's rows
      // lines both sources up on the same Karachi-local key.
      const [vercelData, signupRows] = await Promise.all([
        vercelGet('visits/aggregate', { since: start.toISOString(), until: end.toISOString(), by: granularity }),
        User.aggregate([
          { $match: { role: 'user', isGuest: { $ne: true }, createdAt: { $gte: start, $lt: end } } },
          { $group: { _id: { $dateTrunc: { date: '$createdAt', unit: granularity, timezone: 'Asia/Karachi' } }, count: { $sum: 1 } } }
        ])
      ]);

      // Every bucket in range gets a zero-default entry first -- a bucket
      // with no visitors is a real data point, not a gap the chart should
      // skip over (same technique the deleted custom analytics tracker used).
      const trendMap = {};
      for (let cur = new Date(start); cur < end; cur = new Date(cur.getTime() + stepMs(granularity))) {
        const key = bucketKey(cur, granularity);
        trendMap[key] = { key, timestamp: cur.toISOString(), pageviews: 0, visitors: 0, signups: 0 };
      }
      for (const row of vercelData?.data || []) {
        const key = bucketKey(new Date(row.timestamp), granularity);
        trendMap[key] = trendMap[key] || { key, timestamp: row.timestamp, pageviews: 0, visitors: 0, signups: 0 };
        trendMap[key].pageviews = row.pageviews || 0;
        trendMap[key].visitors = row.visitors || 0;
      }
      for (const row of signupRows) {
        const key = bucketKey(new Date(row._id), granularity);
        trendMap[key] = trendMap[key] || { key, timestamp: row._id.toISOString(), pageviews: 0, visitors: 0, signups: 0 };
        trendMap[key].signups = row.count || 0;
      }

      const trend = Object.values(trendMap).sort((a, b) => a.key.localeCompare(b.key));
      const totals = trend.reduce((acc, d) => ({
        pageviews: acc.pageviews + d.pageviews,
        visitors: acc.visitors + d.visitors,
        signups: acc.signups + d.signups
      }), { pageviews: 0, visitors: 0, signups: 0 });

      result = { configured: true, range, granularity, totals, trend };
      setCached(cacheKey, result);
    }

    res.json({ success: true, data: result });
  } catch (error) {
    const vercelMessage = error.response?.data?.error?.message;
    console.error('[VercelAnalytics] Failed to fetch overview:', vercelMessage || error.message);
    res.status(502).json({
      success: false,
      message: vercelMessage || 'Could not reach the Vercel Analytics API. Please try again shortly.'
    });
  }
});

// ─── Breakdown (Pages / Routes / Referrers / UTM / Countries / Devices /
// Browsers / OS / Flags) ────────────────────────────────────────────────────
// One dimension at a time, same shape as Vercel's own dashboard tabs. `by`
// is checked against this fixed list before it ever reaches the outgoing
// request -- it's the only piece of this route driven by client input, so
// an unrecognized value is rejected instead of forwarded as an arbitrary
// OData/by value to Vercel's API.
const BREAKDOWN_DIMENSIONS = new Set([
  'requestPath', 'route', 'referrerHostname',
  'utmSource', 'utmMedium', 'utmCampaign', 'utmContent', 'utmTerm',
  'country', 'deviceType', 'browserName', 'osName', 'flags'
]);

router.get('/breakdown', async (req, res) => {
  try {
    if (!vercelConfigured()) {
      return res.json({ success: true, data: { configured: false } });
    }

    const { period, from, to, by } = req.query;
    if (!BREAKDOWN_DIMENSIONS.has(by)) {
      return res.status(400).json({ success: false, message: `Unsupported breakdown dimension "${by}".` });
    }

    let range;
    try {
      range = resolvePeriod(period, from, to);
    } catch (e) {
      return res.status(400).json({ success: false, message: e.message });
    }
    const { start, end } = range;

    const cacheKey = `breakdown|${by}|${start.toISOString()}|${end.toISOString()}`;
    let result = getCached(cacheKey);
    if (!result) {
      // 50, not Vercel's default 10 -- the admin UI paginates this list
      // itself 10-per-page, so this needs enough rows behind it to make
      // paging through actually mean something instead of always landing on
      // an empty page 2.
      const vercelData = await vercelGet('visits/aggregate', {
        since: start.toISOString(),
        until: end.toISOString(),
        by,
        limit: 50
      });

      const rows = (vercelData?.data || [])
        .map(row => ({ key: row[by] || '(none)', pageviews: row.pageviews || 0, visitors: row.visitors || 0 }))
        .sort((a, b) => b.visitors - a.visitors);

      result = { configured: true, range, by, rows };
      setCached(cacheKey, result);
    }

    res.json({ success: true, data: result });
  } catch (error) {
    const vercelMessage = error.response?.data?.error?.message;
    console.error('[VercelAnalytics] Failed to fetch breakdown:', vercelMessage || error.message);
    res.status(502).json({
      success: false,
      message: vercelMessage || 'Could not reach the Vercel Analytics API. Please try again shortly.'
    });
  }
});

module.exports = router;
