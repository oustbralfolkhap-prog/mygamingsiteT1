const fs = require('fs')
const path = require('path')

const DIST_DIR = path.resolve(__dirname, '../dist')
const INDEX_PATH = path.join(DIST_DIR, 'index.html')
const SHELL_PATH = path.join(DIST_DIR, 'app-shell.html')

// dist/index.html is vite-ssg's prerendered HOME page -- real Home content
// (hero, trending games, FAQ) is baked straight into <div id="app">. Vercel
// (see vercel.json) falls back to a single file for every route that has no
// prerendered page of its own (dashboard, wallet, tiers, profile, spin,
// support, kyc) -- serving index.html there means a hard reload/direct link
// to e.g. /wallet painted actual Home content under that URL for a moment,
// then had to be torn down and rebuilt once Vue mounted and realized the
// real route was Wallet, showing up as a blank flash before that page's own
// loader could even start. This writes a bare CSR shell instead -- same
// hashed <script>/<link> tags as the real build (so hydration/mounting
// still works normally), but an empty #app, matching how every route
// rendered before prerendering existed.
function main() {
  if (!fs.existsSync(INDEX_PATH)) {
    console.warn(`[generate-shell] dist/index.html not found at ${INDEX_PATH} -- skipping shell generation.`)
    return
  }
  let html = fs.readFileSync(INDEX_PATH, 'utf-8')

  // index.html's <head> also carries Home-specific title/description/
  // canonical (router/index.js's afterEach wrote these for the "/" route
  // during the prerender pass) and Home's FAQPage JSON-LD -- all wrong for
  // whatever route this shell actually ends up serving. Reset to the same
  // generic defaults router/index.js itself falls back to pre-hydration,
  // hardcode robots to noindex (every route this shell can serve is either
  // auth-gated or genuinely not found -- never something to index), drop
  // the now-inapplicable canonical rather than point it at the wrong page,
  // and strip all JSON-LD (Organization/WebSite is harmless to lose here
  // too -- this shell is noindex, so it buys nothing).
  html = html.replace(/<title>[^<]*<\/title>/, '<title>Fortune Palace — Gaming Platform</title>')
  html = html.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="Welcome to the Fortune Palace digital gaming lounge. Play premium slots, skill fish tables, and enjoy instant payouts.">')
  html = html.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">')
  html = html.replace(/<link rel="canonical"[^>]*>/, '')
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')

  const appOpenMarker = '<div id="app" data-server-rendered="true">'
  const bodyCloseMarker = '</body>'
  const appOpenIdx = html.indexOf(appOpenMarker)
  const bodyCloseIdx = html.indexOf(bodyCloseMarker)

  if (appOpenIdx === -1 || bodyCloseIdx === -1 || bodyCloseIdx < appOpenIdx) {
    console.warn('[generate-shell] Could not locate the #app content to strip -- skipping shell generation.')
    return
  }

  html = html.slice(0, appOpenIdx) + '<div id="app"></div>\n  ' + html.slice(bodyCloseIdx)

  fs.writeFileSync(SHELL_PATH, html)
  console.log('[generate-shell] Wrote dist/app-shell.html (empty CSR fallback for non-prerendered routes).')
}

main()
