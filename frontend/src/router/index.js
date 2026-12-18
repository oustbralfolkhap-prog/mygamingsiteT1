import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { trackPageView } from '@/composables/useAnalytics'

// Every route's component is a dynamic import() (code-split by Vite into a
// content-hashed /assets/*.js file). If a new build gets deployed while a
// tab has been sitting open, the OLD hashed filename this already-running
// JS still points to no longer exists on the server. Confirmed via a live
// reproduction that router.onError does NOT reliably catch this in this
// Vue Router version -- the URL updates but the component silently fails
// to mount, with no visible error and no recovery until a manual refresh.
// Wrapping each lazy import so its OWN rejection triggers the reload
// directly is what actually works; stashing the destination first means
// the reload lands them where they were going instead of wherever the
// failure happened.
//
// Captured via beforeEach (below) rather than read from window.location at
// failure time -- also confirmed via live reproduction that there's a race
// between Vue Router updating the address bar and the import rejecting, so
// window.location.pathname can still read the OLD path when this fires,
// sending the reload back to where they started instead of where they were
// headed.
let lastAttemptedPath = null

function reloadForStaleChunk() {
  try {
    sessionStorage.setItem('us_post_reload_redirect', lastAttemptedPath || (window.location.pathname + window.location.search))
  } catch {}
  window.location.reload()
}

function lazyLoad(importFn) {
  return () => importFn().catch((err) => {
    const isChunkLoadError = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(err?.message || '')
    if (isChunkLoadError) {
      reloadForStaleChunk()
      return new Promise(() => {}) // never resolves -- a reload is already underway
    }
    throw err
  })
}

const routes = [
  // ── Public ──────────────────────────────────────────────────────────────────
  { 
    path: '/',         
    name: 'Home',       
    component: lazyLoad(() => import('@/views/public/HomeView.vue')),
    meta: { 
      title: 'Fortune Palace — Digital Gaming Lounge',
      description: 'Step into a premium digital gaming lounge. Spin the daily wheel, play premium arcade fish games, slots, and secure instant payouts.'
    }
  },
  {
    // No dedicated page anymore -- Sign In/Create Account is a modal that
    // can open over any page (see AuthModal.vue + ui.js's openAuthModal).
    // These two routes still need to resolve to something real for a
    // direct URL hit (the requiresAuth guard's redirect target below, and
    // /register?ref=CODE shared as a referral link) -- reusing Home's own
    // component keeps their meta.title/description working exactly as
    // before (afterEach below sets those from route meta regardless of
    // which component renders), while App.vue's watcher on route.name
    // opens the modal on top of it.
    path: '/login',
    name: 'Login',
    component: lazyLoad(() => import('@/views/public/HomeView.vue')),
    meta: {
      title: 'Sign In — Fortune Palace Member Access',
      description: 'Log in securely with Google OAuth 2.0 to access your player wallet, view tier status progression, and launch game accounts.'
    }
  },
  {
    path: '/register',
    name: 'Register',
    component: lazyLoad(() => import('@/views/public/HomeView.vue')),
    meta: {
      title: 'Sign Up — Fortune Palace Member Registration',
      description: 'Create your player profile securely. Sign up via Google or email and get 50 free daily spins.'
    }
  },
  { 
    path: '/games',    
    name: 'Games',      
    component: lazyLoad(() => import('@/views/public/GamesView.vue')),
    meta: { 
      title: 'Arcade & Slot Game Lobby — Fortune Palace', 
      description: 'Browse our state-of-the-art catalog including Fire Kirin, Orion Stars, and Juwa. Launch high-payout slots and skill table games.' 
    }
  },
  { 
    path: '/games/:id',
    name: 'GameDetail', 
    component: lazyLoad(() => import('@/views/public/GameDetailView.vue')),
    meta: { 
      title: 'Play Now — Game Details | Fortune Palace',
      description: 'Experience immersive multi-player battle modes, high multipliers, daily drops, and customizable play options.' 
    }
  },
  {
    path: '/auth/callback',
    name: 'AuthCallback',
    component: lazyLoad(() => import('@/views/public/AuthCallback.vue')),
    meta: { title: 'Entering the Lounge... | Fortune Palace' }
  },
  {
    path: '/privacy-policy',
    name: 'PrivacyPolicy',
    component: lazyLoad(() => import('@/views/public/PrivacyPolicyView.vue')),
    meta: {
      title: 'Privacy Policy — Fortune Palace',
      description: 'Learn how Fortune Palace collects, uses, and protects your personal information.'
    }
  },
  {
    path: '/terms',
    name: 'Terms',
    component: lazyLoad(() => import('@/views/public/TermsView.vue')),
    meta: {
      title: 'Terms & Conditions — Fortune Palace',
      description: 'Read the terms and conditions governing your use of Fortune Palace.'
    }
  },

  // ── Authenticated User ───────────────────────────────────────────────────────
  { 
    path: '/dashboard', 
    name: 'Dashboard',     
    component: lazyLoad(() => import('@/views/user/DashboardView.vue')),   
    meta: { 
      requiresAuth: true,
      title: 'Player Command Dashboard — Fortune Palace',
      description: 'Access your active game account credentials, track real-time wins, view tier milestones, and check transaction logs.'
    } 
  },
  {
    path: '/tiers',
    name: 'Tiers',
    component: lazyLoad(() => import('@/views/user/TiersView.vue')),
    meta: {
      requiresAuth: true,
      title: 'Tiers & Loyalty Rewards — Fortune Palace',
      description: 'See your lifetime deposit progress and the bonuses, redeem limits, and withdrawal perks unlocked at every tier.'
    }
  },
  {
    path: '/spin',
    name: 'Spin',
    component: lazyLoad(() => import('@/views/user/SpinView.vue')),         
    meta: { 
      title: 'Daily Spin Wheel — Fortune Palace',
      description: 'Spin our lucky wheel daily to earn free promotional play credits, high-tier loyalty points, and win mega jackpot rewards.'
    } 
  },

  { 
    path: '/profile',   
    name: 'Profile',       
    component: lazyLoad(() => import('@/views/user/ProfileView.vue')),      
    meta: { 
      requiresAuth: true,
      title: 'Profile & Settings — Fortune Palace',
      description: 'Update your display name, choose a unique username, verify personal details, and change your account password.'
    } 
  },
  {
    path: '/support',
    name: 'Support',
    component: lazyLoad(() => import('@/views/user/SupportView.vue')),
    meta: {
      // A logged-out visitor can already chat via the guest session the
      // floating ChatWidget mints (see routes/support.js POST /guest) --
      // this page uses the same mechanism, so it shouldn't force login.
      title: 'Live Support Room — Fortune Palace',
      description: 'Connect immediately with our dedicated operations support team. Open help tickets and chat in real-time.'
    }
  },
  {
    path: '/wallet',
    name: 'Wallet',
    component: lazyLoad(() => import('@/views/user/WalletView.vue')),
    meta: {
      requiresAuth: true,
      title: 'Secure Cash & Token Wallet — Fortune Palace',
      description: 'Add or withdraw funds. Securely complete cryptocurrency or card deposits and review historical ledgers.'
    }
  },
  {
    path: '/kyc',
    name: 'Kyc',
    component: lazyLoad(() => import('@/views/user/KycView.vue')),
    meta: {
      requiresAuth: true,
      title: 'Identity Verification — Fortune Palace',
      description: 'Verify your identity to unlock withdrawals.'
    }
  },

  // ── Fallback ──────────────────────────────────────────────────────────────────
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})

// A click that closes a nav drawer/menu fires synchronously, but the actual
// screen change waits on this whole async guard PLUS Vue Router's own async
// resolution of the destination's lazy-loaded component (the real import()
// fetch, which happens after next() here and before afterEach below) -- on a
// slow connection that gap can run for seconds with nothing on screen
// indicating anything is happening, since whatever closed (a menu, a drawer)
// already closed instantly. Delayed so a fast/cached transition never shows
// it at all -- only a transition still pending after 200ms does.
let navigationLoadingTimer = null

function clearNavigationLoading() {
  if (navigationLoadingTimer) {
    clearTimeout(navigationLoadingTimer)
    navigationLoadingTimer = null
  }
  useUiStore().stopLoading()
}

router.beforeEach(async (to, from, next) => {
  // See lazyLoad()/reloadForStaleChunk() above -- this is the real intended
  // destination to restore after a stale-chunk reload, captured before any
  // async guard logic or component resolution (which is where the failure
  // would happen) runs.
  lastAttemptedPath = to.fullPath

  clearNavigationLoading()
  navigationLoadingTimer = setTimeout(() => useUiStore().startLoading(), 200)

  const auth = useAuthStore()

  // Bootstrap auth on first load
  if (!auth.user && auth.token) {
    await auth.fetchMe()
  }

  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return next({ name: 'Login', query: { redirect: to.fullPath } })
  }

  // An already-logged-in user hitting /login or /register (stale tab, typed
  // URL, old bookmark) could otherwise submit that form and overwrite their
  // current session's token with a brand new one -- redirect them to their
  // dashboard instead of letting the auth forms render at all.
  if ((to.name === 'Login' || to.name === 'Register') && auth.isLoggedIn) {
    return next({ name: 'Dashboard' })
  }

  next()
})

// Sets (creating if absent) a <meta name="..."> tag's content attribute.
function setMetaByName(name, content) {
  let el = document.querySelector(`meta[name="${name}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.name = name
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

router.afterEach((to) => {
  clearNavigationLoading()
  // `to.path`, not `to.fullPath` -- the query string (where UTM params live)
  // would otherwise fragment "top pages" stats into one row per ad campaign
  // instead of one row per page. captureUtm() in useAnalytics.js reads the
  // query string separately, so UTM attribution is unaffected.
  trackPageView(to.path)

  // Update document title dynamically
  if (to.meta.title) {
    document.title = to.meta.title
  } else {
    document.title = 'Fortune Palace — Gaming Platform'
  }

  // Update dynamic meta description tag for search crawler indexing
  const descriptionText = to.meta.description || 'Welcome to the Fortune Palace digital gaming lounge. Play premium slots, skill fish tables, and enjoy instant payouts.'
  setMetaByName('description', descriptionText)

  // requiresAuth routes (dashboard, wallet, profile, support, spin) have no
  // SEO value -- a crawler without a session just sees a redirect to /login --
  // so keep them out of the index regardless of which domain this build is on.
  // VITE_ROBOTS_INDEXABLE is the full meta content string for this deployment
  // ("index, follow" on production/fortunepalace.us, "noindex, nofollow" on
  // staging builds) -- see .env.example for how it's set per branch.
  const siteRobots = import.meta.env.VITE_ROBOTS_INDEXABLE || 'noindex, nofollow'
  const robotsContent = to.meta.requiresAuth ? 'noindex, nofollow' : siteRobots
  setMetaByName('robots', robotsContent)

  // Canonical always points at the production domain (VITE_SITE_URL), even
  // when this code is running on the staging domain -- this is what tells
  // Google "the authoritative copy of this page lives at casinozehub.com",
  // preventing the two domains from being treated as duplicate content.
  const siteUrl = (import.meta.env.VITE_SITE_URL || 'https://fortunepalace.us').replace(/\/$/, '')
  const canonicalUrl = `${siteUrl}${to.path}`
  let canonicalEl = document.querySelector('link[rel="canonical"]')
  if (!canonicalEl) {
    canonicalEl = document.createElement('link')
    canonicalEl.rel = 'canonical'
    document.head.appendChild(canonicalEl)
  }
  canonicalEl.setAttribute('href', canonicalUrl)
})

// Defense-in-depth alongside lazyLoad() above -- covers any stale-chunk
// error that somehow still reaches here (e.g. from a different code path
// than route component resolution) even though the live repro showed
// lazyLoad()'s own per-import catch is what actually fires for the normal
// click-a-nav-link case.
router.onError((error) => {
  clearNavigationLoading()
  const isChunkLoadError = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(error?.message || '')
  if (isChunkLoadError) {
    reloadForStaleChunk()
  }
})

export default router
