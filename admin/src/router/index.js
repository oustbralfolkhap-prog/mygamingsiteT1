import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { pinia } from '@/pinia'
import { nextTick } from 'vue'

// Every route's component is a dynamic import() (code-split by Vite into a
// content-hashed /assets/*.js file). If a new build gets deployed while a
// staff member's dashboard tab has been sitting open, the OLD hashed
// filename this already-running JS still points to no longer exists on the
// server. Confirmed via a live reproduction (on the player-facing app,
// same router version) that router.onError does NOT reliably catch this --
// the URL updates but the component silently fails to mount, with no
// visible error and no recovery until a manual refresh. Wrapping each lazy
// import so its OWN rejection triggers the reload directly is what
// actually works; stashing the destination first means the reload lands
// them where they were going instead of wherever the failure happened.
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
    sessionStorage.setItem('us_admin_post_reload_redirect', lastAttemptedPath || (window.location.pathname + window.location.search))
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
  {
    path: '/',
    name: 'AdminDashboard',
    component: lazyLoad(() => import('@/views/AdminDashboard.vue')),
    meta: { requiresAuth: true, requiresPermission: 'dashboard' }
  },
  {
    path: '/reports',
    name: 'Reports',
    component: lazyLoad(() => import('@/views/ReportsView.vue')),
    meta: { requiresAuth: true, requiresPermission: 'reports' }
  },
  {
    path: '/analytics',
    name: 'Analytics',
    component: lazyLoad(() => import('@/views/AnalyticsView.vue')),
    meta: { requiresAuth: true, requiresPermission: 'analytics' }
  },
  {
    path: '/roles',
    name: 'RoleManagement',
    component: lazyLoad(() => import('@/views/RoleManagement.vue')),
    meta: { requiresAuth: true, requiresPermission: 'staffManagement' }
  },
  {
    path: '/audit-log',
    name: 'AuditLog',
    component: lazyLoad(() => import('@/views/AuditLogView.vue')),
    meta: { requiresAuth: true, requiresPermission: 'auditLogs' }
  },
  {
    path: '/players',
    name: 'Players',
    component: lazyLoad(() => import('@/views/PlayersView.vue')),
    meta: { requiresAuth: true, requiresPermission: 'players' }
  },
  {
    path: '/players/:id',
    name: 'PlayerDetail',
    component: lazyLoad(() => import('@/views/PlayerDetailView.vue')),
    meta: { requiresAuth: true, requiresPermission: 'players' }
  },
  {
    path: '/credentials',
    name: 'Credentials',
    component: lazyLoad(() => import('@/views/CredentialsView.vue')),
    meta: { requiresAuth: true, requiresPermission: 'gameCredentials' }
  },
  {
    path: '/panels',
    name: 'Panels',
    component: lazyLoad(() => import('@/views/PanelsView.vue')),
    meta: { requiresAuth: true, requiresPermission: 'panels' }
  },
  {
    path: '/payments',
    name: 'PaymentQueue',
    component: lazyLoad(() => import('@/views/PaymentQueue.vue')),
    meta: { requiresAuth: true, requiresPermission: 'payments' }
  },
  {
    path: '/link-payments',
    name: 'LinkPayments',
    component: lazyLoad(() => import('@/views/LinkPayments.vue')),
    meta: { requiresAuth: true, requiresPermission: 'payments' }
  },
  {
    path: '/withdrawals',
    name: 'WithdrawalQueue',
    component: lazyLoad(() => import('@/views/WithdrawalQueue.vue')),
    meta: { requiresAuth: true, requiresPermission: 'withdrawals' }
  },
  {
    path: '/kyc',
    name: 'AdminKyc',
    component: lazyLoad(() => import('@/views/AdminKyc.vue')),
    meta: { requiresAuth: true, requiresPermission: 'kyc' }
  },
  {
    path: '/bonuses',
    name: 'AdminBonuses',
    component: lazyLoad(() => import('@/views/AdminBonuses.vue')),
    meta: { requiresAuth: true, requiresPermission: 'bonuses' }
  },
  {
    path: '/email-templates',
    name: 'EmailTemplates',
    component: lazyLoad(() => import('@/views/EmailTemplatesView.vue')),
    meta: { requiresAuth: true, requiresPermission: 'emailTemplates' }
  },
  {
    path: '/spin-wheel',
    name: 'SpinWheelStats',
    component: lazyLoad(() => import('@/views/SpinWheelStatsView.vue')),
    meta: { requiresAuth: true, requiresPermission: 'spinWheel' }
  },
  {
    path: '/signup-protection',
    name: 'SignupProtection',
    component: lazyLoad(() => import('@/views/SignupProtectionView.vue')),
    meta: { requiresAuth: true, requiresPermission: 'signupLimit' }
  },
  {
    path: '/suggestions',
    name: 'AdminSuggestions',
    component: lazyLoad(() => import('@/views/AdminSuggestions.vue')),
    meta: { requiresAuth: true, requiresPermission: 'suggestions' }
  },
  {
    path: '/support',
    name: 'AdminSupport',
    component: lazyLoad(() => import('@/views/AdminSupport.vue')),
    meta: { requiresAuth: true, requiresPermission: 'chat' }
  },
  {
    path: '/login',
    name: 'Login',
    component: lazyLoad(() => import('@/views/LoginView.vue')),
    meta: { guest: true }
  },
  {
    path: '/auth/callback',
    name: 'AuthCallback',
    component: lazyLoad(() => import('@/views/AuthCallback.vue')),
    meta: { guest: true }
  },

  // Fallback
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})

router.beforeEach(async (to, from, next) => {
  // See lazyLoad()/reloadForStaleChunk() above -- this is the real intended
  // destination to restore after a stale-chunk reload, captured before any
  // async guard logic or component resolution (which is where the failure
  // would happen) runs.
  lastAttemptedPath = to.fullPath

  const auth = useAuthStore()

  // Bootstrap auth on load
  if (!auth.user && auth.token) {
    await auth.fetchMe()
  }

  // Guest-only redirection (e.g. login pages)
  if (to.meta.guest && auth.isLoggedIn) {
    return next({ name: 'AdminDashboard' })
  }

  // Direct login checking
  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    // If not authenticated, redirect to local Login view
    return next({ name: 'Login' })
  }

  // Per-route permission check -- superadmin always passes; a staff account
  // needs the specific permission this route requires. Not the same as "is
  // this a staff account at all" (see auth.isStaff), which only gates login.
  if (to.meta.requiresPermission && !auth.hasPermission(to.meta.requiresPermission)) {
    const firstAllowed = routes.find(r => r.meta?.requiresPermission && auth.hasPermission(r.meta.requiresPermission))
    if (firstAllowed) {
      nextTick(() => {
        const ui = useUiStore(pinia)
        ui.warning("Access Denied: You don't have permission to view this page.")
      })
      return next({ name: firstAllowed.name })
    }
    // No permission grants access to anything at all (e.g. a brand-new staff
    // account with nothing assigned yet) -- redirecting to Login would just
    // bounce straight back here since they're still authenticated, looping
    // forever. Log them out with a clear reason instead.
    nextTick(() => {
      const ui = useUiStore(pinia)
      ui.error("Access Denied: Your account doesn't have any permissions assigned yet. Contact a superadmin.")
    })
    await auth.logout()
    return
  }

  next()
})

// Defense-in-depth alongside lazyLoad() above -- covers any stale-chunk
// error that somehow still reaches here even though the live repro showed
// lazyLoad()'s own per-import catch is what actually fires for the normal
// click-a-nav-link case.
router.onError((error) => {
  const isChunkLoadError = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(error?.message || '')
  if (isChunkLoadError) {
    reloadForStaleChunk()
  }
})

export default router
