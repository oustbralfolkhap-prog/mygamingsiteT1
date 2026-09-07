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
    meta: { requiresAuth: true, requiresAgent: true }
  },
  {
    path: '/roles',
    name: 'RoleManagement',
    component: () => import('@/views/RoleManagement.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/players',
    name: 'Players',
    component: () => import('@/views/PlayersView.vue'),
    meta: { requiresAuth: true, requiresAgent: true }
  },
  {
    path: '/players/:id',
    name: 'PlayerDetail',
    component: () => import('@/views/PlayerDetailView.vue'),
    meta: { requiresAuth: true, requiresAgent: true }
  },
  {
    path: '/credentials',
    name: 'Credentials',
    component: () => import('@/views/CredentialsView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/payments',
    name: 'PaymentQueue',
    component: () => import('@/views/PaymentQueue.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/withdrawals',
    name: 'WithdrawalQueue',
    component: () => import('@/views/WithdrawalQueue.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/support',
    name: 'AdminSupport',
    component: () => import('@/views/AdminSupport.vue'),
    meta: { requiresAuth: true, requiresAgent: true }
  },
  {
    path: '/spin-prizes',
    name: 'SpinPrizes',
    component: () => import('@/views/SpinPrizes.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/branding',
    name: 'Branding',
    component: () => import('@/views/BrandingView.vue'),
    meta: { requiresAuth: true, requiresSuperAdmin: true }
  },
  {
    path: '/email-templates',
    name: 'EmailTemplates',
    component: () => import('@/views/EmailTemplatesView.vue'),
    meta: { requiresAuth: true, requiresSuperAdmin: true }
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

  // Staff Authorization checks
  if (to.meta.requiresSuperAdmin && !auth.isSuperAdmin) {
    nextTick(() => {
      const ui = useUiStore(pinia)
      ui.warning('Access Denied: Superadmin permissions required.')
    })
    return next({ name: 'AdminDashboard' })
  }
  if (to.meta.requiresAdmin && !auth.isAdmin) {
    nextTick(() => {
      const ui = useUiStore(pinia)
      ui.warning('Access Denied: Administrative permissions required.')
    })
    return next({ name: 'AdminDashboard' })
  }
  if (to.meta.requiresAgent && !auth.isAgent) {
    nextTick(() => {
      const ui = useUiStore(pinia)
      ui.error('Access Denied: Agent staff access required. Logging out...')
    })
    await auth.logout()
    return
  }

  next()
})

export default router
