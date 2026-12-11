// Cloudflare always injects this header with the true original visitor IP,
// regardless of how many hops sit between Cloudflare and this app (Railway's
// own load balancer, etc.) -- `trust proxy` hop counting (see server.js's
// TRUST_PROXY_HOPS) has to be tuned to exactly the right number of hops or
// req.ip silently resolves to the wrong proxy in the chain, with no error to
// signal it. This header is authoritative by construction instead: a client
// can't forge it because server.js's Cloudflare-origin-enforcement check
// (the x-origin-verify secret) already rejects, before any route handler
// runs, any request that didn't genuinely come through Cloudflare -- but
// only when that enforcement is actually active (production + the secret
// configured), so this only trusts the header under that same condition,
// falling back to req.ip otherwise (local dev, or a deployment not yet
// sitting behind Cloudflare).
const CLOUDFLARE_ENFORCED = process.env.NODE_ENV === 'production' && !!process.env.CLOUDFLARE_ORIGIN_SECRET;

function resolveClientIp(req) {
  if (CLOUDFLARE_ENFORCED && req.headers['cf-connecting-ip']) {
    return req.headers['cf-connecting-ip'];
  }
  return req.ip;
}

module.exports = { resolveClientIp };
