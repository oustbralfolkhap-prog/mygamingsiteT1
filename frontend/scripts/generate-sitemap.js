const fs = require('fs')
const path = require('path')

// Mirrors Vite's own .env loading for this one script -- a plain Node
// process (unlike the vite-ssg build step that runs just before this as
// part of the same `build` command) doesn't pick up VITE_* vars from .env
// files automatically, only from real process.env entries (e.g. Railway's
// dashboard-configured build env). Local/dev builds fall back to this file.
function loadDotEnv() {
  const envPath = path.resolve(__dirname, '../.env')
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, 'utf-8').split('\n')) {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*?)\s*$/)
    if (!match) continue
    const key = match[1]
    let value = match[2] || ''
    if (/^(['"])(.*)\1$/.test(value)) value = value.slice(1, -1)
    if (!(key in process.env)) process.env[key] = value
  }
}

loadDotEnv()

const SITE_URL = (process.env.VITE_SITE_URL || 'https://fortunepalace.us').replace(/\/$/, '')
const API_URL = process.env.VITE_API_URL || 'http://localhost:3000/api'
const DIST_DIR = path.resolve(__dirname, '../dist')

// Mirrors STATIC_INCLUDED_ROUTES in vite.config.js -- the same public pages
// that get prerendered also belong in the sitemap.
const STATIC_PAGES = [
  { path: '/', priority: '1.0' },
  { path: '/games', priority: '0.9' },
  { path: '/login', priority: '0.5' },
  { path: '/register', priority: '0.5' },
  { path: '/privacy-policy', priority: '0.3' },
  { path: '/terms', priority: '0.3' }
]

async function fetchGames() {
  try {
    const res = await fetch(`${API_URL}/games`)
    if (!res.ok) throw new Error(`GET /games returned ${res.status}`)
    const { data } = await res.json()
    return data || []
  } catch (err) {
    console.warn(`[generate-sitemap] Could not fetch live games catalog (${err.message}) -- sitemap will omit /games/:id entries.`)
    return []
  }
}

async function main() {
  const games = await fetchGames()
  const lastmod = new Date().toISOString().slice(0, 10)

  const urls = [
    ...STATIC_PAGES.map((p) => ({ loc: `${SITE_URL}${p.path}`, priority: p.priority })),
    ...games.map((g) => ({ loc: `${SITE_URL}/games/${g.id}`, priority: '0.7' }))
  ]

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${lastmod}</lastmod><priority>${u.priority}</priority></url>`),
    '</urlset>',
    ''
  ].join('\n')

  if (!fs.existsSync(DIST_DIR)) {
    console.warn(`[generate-sitemap] dist/ not found at ${DIST_DIR} -- skipping sitemap write.`)
    return
  }
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), xml)
  console.log(`[generate-sitemap] Wrote dist/sitemap.xml with ${urls.length} URLs.`)
}

main()
