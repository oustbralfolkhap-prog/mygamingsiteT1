import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { pinia } from '@/pinia'
import { nextTick } from 'vue'

const routes = [
  {
    path: '/',
    name: 'AdminDashboard',
    component: () => import('@/views/AdminDashboard.vue'),
    meta: { requiresAuth: true, requiresPermission: 'dashboard' }
  },
  {
    path: '/roles',
    name: 'RoleManagement',
    component: () => import('@/views/RoleManagement.vue'),
    meta: { requiresAuth: true, requiresPermission: 'staffManagement' }
  },
  {
    path: '/players',
    name: 'Players',
    component: () => import('@/views/PlayersView.vue'),
    meta: { requiresAuth: true, requiresPermission: 'players' }
  },
  {
    path: '/players/:id',
    name: 'PlayerDetail',
    component: () => import('@/views/PlayerDetailView.vue'),
    meta: { requiresAuth: true, requiresPermission: 'players' }
  },
  {
    path: '/credentials',
    name: 'Credentials',
    component: () => import('@/views/CredentialsView.vue'),
    meta: { requiresAuth: true, requiresPermission: 'gameCredentials' }
  },
  {
    path: '/payments',
    name: 'PaymentQueue',
    component: () => import('@/views/PaymentQueue.vue'),
    meta: { requiresAuth: true, requiresPermission: 'payments' }
  },
  {
    path: '/withdrawals',
    name: 'WithdrawalQueue',
    component: () => import('@/views/WithdrawalQueue.vue'),
    meta: { requiresAuth: true, requiresPermission: 'withdrawals' }
  },
  {
    path: '/kyc',
    name: 'AdminKyc',
    component: () => import('@/views/AdminKyc.vue'),
    meta: { requiresAuth: true, requiresPermission: 'kyc' }
  },
  {
    path: '/bonuses',
    name: 'AdminBonuses',
    component: () => import('@/views/AdminBonuses.vue'),
    meta: { requiresAuth: true, requiresPermission: 'bonuses' }
  },
  {
    path: '/support',
    name: 'AdminSupport',
    component: () => import('@/views/AdminSupport.vue'),
    meta: { requiresAuth: true, requiresPermission: 'chat' }
  },
  {
    path: '/spin-prizes',
    name: 'SpinPrizes',
    component: () => import('@/views/SpinPrizes.vue'),
    meta: { requiresAuth: true, requiresPermission: 'spinPrizes' }
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/LoginView.vue'),
    meta: { guest: true }
  },
  {
    path: '/auth/callback',
    name: 'AuthCallback',
    component: () => import('@/views/AuthCallback.vue'),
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

export default router
