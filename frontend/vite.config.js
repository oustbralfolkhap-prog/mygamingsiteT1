import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

// Every public static page, plus one /games/:id per live game in the admin-
// managed catalog -- fetched fresh at build time so a newly added/removed
// game is reflected the next time the site builds, with no manual list to
// keep in sync. Deliberately excludes /auth/callback and every requiresAuth
// route (dashboard/tiers/spin/profile/support/wallet/kyc) -- a crawler can
// never see anything behind those but a redirect to /login, so prerendering
// them would be pure build-time cost for zero SEO value.
const STATIC_INCLUDED_ROUTES = ['/', '/login', '/register', '/games', '/privacy-policy', '/terms']

export default defineConfig(({ mode, isSsrBuild }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    build: {
      target: 'es2020',
      rollupOptions: {
        output: {
          // vite-ssg's server build externalizes vue/vue-router/pinia (they
          // run in Node, not bundled) -- manualChunks on an external module
          // is a hard Rollup error there, so this grouping only makes sense
          // for the client build.
          manualChunks: isSsrBuild ? undefined : {
            'vue-vendor': ['vue', 'vue-router', 'pinia'],
            'axios': ['axios'],
            'socket': ['socket.io-client']
          }
        }
      }
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true
        }
      }
    },
    // vite-ssg's own client entry unconditionally imports BOTH
    // @unhead/vue/client and @unhead/vue/server (the server half is dead
    // code in the browser, stripped by Rollup in a real build, but dev mode
    // never tree-shakes). Without this hint, Vite only discovers that whole
    // chain -- including unhead/server's parse5 HTML-parser dependency,
    // ~800KB, used only for Node-side rendering -- the first time a page
    // actually requests it, mid-navigation, which is what shows up as a
    // blank page that stalls (sometimes reloading once) before the app
    // mounts. Pre-bundling it here moves that one-time cost to dev-server
    // startup instead.
    optimizeDeps: {
      include: ['vite-ssg', '@unhead/vue', 'unhead']
    },
    ssgOptions: {
      formatting: 'minify',
      includedRoutes: async () => {
        const apiUrl = env.VITE_API_URL || 'http://localhost:3000/api'
        try {
          const res = await fetch(`${apiUrl}/games`)
          if (!res.ok) throw new Error(`GET /games returned ${res.status}`)
          const { data: games } = await res.json()
          const gameRoutes = (games || []).map((g) => `/games/${g.id}`)
          return [...STATIC_INCLUDED_ROUTES, ...gameRoutes]
        } catch (err) {
          console.warn(`[vite-ssg] Could not fetch live games catalog for prerendering (${err.message}) -- falling back to static routes only.`)
          return STATIC_INCLUDED_ROUTES
        }
      }
    }
  }
})
