import api from './useApi'

const VISITOR_ID_KEY = 'us_vid'
const UTM_KEY = 'us_utm_session'

// Persists for this browser/device indefinitely (not per-tab) -- the same
// id needs to survive across visits so a visitor who first lands via an ad,
// leaves, and comes back later to actually sign up still gets attributed to
// that ad (see backend routes/analytics.js's first-touch $setOnInsert).
function getVisitorId() {
  let id = localStorage.getItem(VISITOR_ID_KEY)
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`)
    localStorage.setItem(VISITOR_ID_KEY, id)
  }
  return id
}

// UTM params only ever appear on the URL that was actually clicked (the ad
// link itself) -- they don't persist across this SPA's client-side
// navigations, so capture them once per tab into sessionStorage and keep
// resending that same snapshot with every tracked page view for the rest of
// this tab's life. The backend only actually uses them on a visitor's very
// first-ever tracked event (first-touch attribution), so resending is
// harmless.
function captureUtm() {
  const params = new URLSearchParams(window.location.search)
  const utm = {
    source: params.get('utm_source') || '',
    medium: params.get('utm_medium') || '',
    campaign: params.get('utm_campaign') || '',
    content: params.get('utm_content') || '',
    term: params.get('utm_term') || ''
  }
  if (Object.values(utm).some(Boolean)) {
    sessionStorage.setItem(UTM_KEY, JSON.stringify(utm))
    return utm
  }
  try {
    return JSON.parse(sessionStorage.getItem(UTM_KEY) || 'null') || utm
  } catch {
    return utm
  }
}

let storedReferrer = null

export function trackPageView(path) {
  // document.referrer only reflects reality on the very first page of the
  // tab's session (every later value would just be this same app's own
  // previous URL) -- capture it once and keep sending that.
  if (storedReferrer === null) storedReferrer = document.referrer || ''

  // Deliberately /visit, not /analytics/track -- that URL was getting
  // silently eaten by ad blockers and browser privacy filters (uBlock
  // Origin, AdGuard, Brave Shields, etc.), which ship default rules
  // blocking any request whose URL contains "analytics" or "track". See
  // backend/routes/visit.js.
  api.post('/visit', {
    visitorId: getVisitorId(),
    path,
    referrer: storedReferrer,
    utm: captureUtm()
  }, {
    // Paired with backend/routes/analytics.js's trackClientKeyGuard -- not a
    // real secret (it ships in this public bundle), just a cheap filter
    // against generic spam scripts that blast a guessed/reused schema at
    // this endpoint without bothering to replicate its exact headers. Only
    // sent once the env var is actually configured on both ends.
    headers: import.meta.env.VITE_ANALYTICS_CLIENT_KEY
      ? { 'X-Client-Key': import.meta.env.VITE_ANALYTICS_CLIENT_KEY }
      : {}
  }).catch(() => {})
}

export function getAnalyticsVisitorId() {
  return getVisitorId()
}
