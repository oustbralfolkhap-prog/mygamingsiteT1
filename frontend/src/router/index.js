import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/store/auth'

const routes = [
  // ── Public ──────────────────────────────────────────────────────────────────
  { 
    path: '/',         
    name: 'Home',       
    component: () => import('@/views/public/HomeView.vue'),
    meta: { 
      title: 'Uptown Slots — Elite Digital Nightlife Lounge', 
      description: 'Step into the most exclusive digital gaming lounge. Spin the daily wheel, play premium arcade fish games, slots, and secure instant payouts.' 
    }
  },
  { 
    path: '/login',    
    name: 'Login',      
    component: () => import('@/views/public/LoginView.vue'),
    meta: { 
      title: 'Sign In — Uptown Slots VIP Member Access', 
      description: 'Log in securely with Google OAuth 2.0 to access your elite player wallet, view VIP status progression, and launch game accounts.' 
    }
  },
  { 
    path: '/register',    
    name: 'Register',      
    component: () => import('@/views/public/RegisterView.vue'),
    meta: { 
      title: 'Sign Up — Uptown Slots VIP Member Registration', 
      description: 'Create your elite VIP player profile securely. Sign up via Google or email and get 50 free daily spins.' 
    }
  },
  { 
    path: '/games',    
    name: 'Games',      
    component: () => import('@/views/public/GamesView.vue'),
    meta: { 
      title: 'Arcade & Slot Game Lobby — Uptown Slots', 
      description: 'Browse our state-of-the-art catalog including Fire Kirin, Orion Stars, and Juwa. Launch high-payout slots and skill table games.' 
    }
  },
  { 
    path: '/games/:id',
    name: 'GameDetail', 
    component: () => import('@/views/public/GameDetailView.vue'),
    meta: { 
      title: 'Play Now — Elite Game Details | Uptown Slots', 
      description: 'Experience immersive multi-player battle modes, high multipliers, daily drops, and customizable play options.' 
    }
  },
  { 
    path: '/auth/callback', 
    name: 'AuthCallback', 
    component: () => import('@/views/public/AuthCallback.vue'),
    meta: { title: 'Entering the Lounge... | Uptown Slots' }
  },

  // ── Authenticated User ───────────────────────────────────────────────────────
  { 
    path: '/dashboard', 
    name: 'Dashboard',     
    component: () => import('@/views/user/DashboardView.vue'),   
    meta: { 
      requiresAuth: true,
      title: 'Player Command Dashboard — Uptown Slots VIP',
      description: 'Access your active game account credentials, track real-time wins, view VIP tier milestones, and check transaction logs.'
    } 
  },
  { 
    path: '/spin',      
    name: 'Spin',          
    component: () => import('@/views/user/SpinView.vue'),         
    meta: { 
      title: 'Daily VIP Spin Wheel — Uptown Slots',
      description: 'Spin our lucky wheel daily to earn free promotional play credits, high-tier loyalty points, and win mega jackpot rewards.'
    } 
  },
  { 
    path: '/account',   
    name: 'Account',       
    component: () => import('@/views/user/AccountView.vue'),      
    meta: { 
      requiresAuth: true,
      title: 'Elite Credentials & Security Hub — Uptown Slots',
      description: 'Securely view your player account credentials, reset game passwords, and deposit or withdraw score instantly.'
    } 
  },
  { 
    path: '/profile',   
    name: 'Profile',       
    component: () => import('@/views/user/ProfileView.vue'),      
    meta: { 
      requiresAuth: true,
      title: 'VIP Profile & Settings — Uptown Slots',
      description: 'Update your display name, choose a unique username, verify personal details, and change your account password.'
    } 
  },
  { 
    path: '/support',   
    name: 'Support',       
    component: () => import('@/views/user/SupportView.vue'),      
    meta: { 
      requiresAuth: true,
      title: 'VIP live Support Room — Uptown Slots',
      description: 'Connect immediately with our dedicated operations support team. Open help tickets and chat in real-time.'
    } 
  },
  { 
    path: '/wallet',    
    name: 'Wallet',        
    component: () => import('@/views/user/WalletView.vue'),       
    meta: { 
      requiresAuth: true,
      title: 'Secure Cash & Token Wallet — Uptown Slots',
      description: 'Add or withdraw funds. Securely complete cryptocurrency or card deposits and review historical ledgers.'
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

router.beforeEach(async (to, from, next) => {
  const auth = useAuthStore()

  // Bootstrap auth on first load
  if (!auth.user && auth.token) {
    await auth.fetchMe()
  }

  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return next({ name: 'Login', query: { redirect: to.fullPath } })
  }

  next()
})

router.afterEach((to) => {
  // Update document title dynamically
  if (to.meta.title) {
    document.title = to.meta.title
  } else {
    document.title = 'Uptown Slots — Elite Nightlife Gaming'
  }

  // Update dynamic meta description tag for search crawler indexing
  const descriptionElement = document.querySelector('meta[name="description"]')
  const descriptionText = to.meta.description || 'Welcome to the elite Uptown Slots digital gaming lounge. Play premium slots, skill fish tables, and enjoy instant payouts.'
  if (descriptionElement) {
    descriptionElement.setAttribute('content', descriptionText)
  } else {
    const meta = document.createElement('meta')
    meta.name = 'description'
    meta.content = descriptionText
    document.head.appendChild(meta)
  }
})

export default router
