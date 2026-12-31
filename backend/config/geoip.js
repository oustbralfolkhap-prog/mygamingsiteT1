const axios = require('axios');

// Free, keyless IP geolocation for the Signup Protection admin page's
// "Details" drill-down -- purely informational (helps an admin eyeball
// whether a cluster of blocked signups looks like one person retrying vs.
// a wider farm), never used for any access-control decision. ip-api.com's
// free tier is capped at 45 req/min, which is fine here since this only
// fires when an admin opens a details panel, not on every signup attempt.
async function lookupIpLocation(ip) {
  if (!ip) return null;
  try {
    const { data } = await axios.get(`http://ip-api.com/json/${encodeURIComponent(ip)}`, {
      params: { fields: 'status,message,country,regionName,city,isp,org,lat,lon,query' },
      timeout: 4000
    });
    if (data.status !== 'success') return { ip, error: data.message || 'Unable to locate this IP (likely private/local).' };
    return {
      ip: data.query,
      country: data.country || null,
      region: data.regionName || null,
      city: data.city || null,
      isp: data.isp || null,
      org: data.org || null,
      lat: data.lat ?? null,
      lon: data.lon ?? null
    };
  } catch (e) {
    console.error('[GeoIP] Lookup failed:', e.message);
    return { ip, error: 'Lookup failed.' };
  }
}

module.exports = { lookupIpLocation };
