<template>
  <!-- Mobile backdrop overlay -->
  <div v-if="ui.isSidebarOpen" @click="ui.closeSidebar()" 
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 md:hidden transition-all duration-300"></div>

  <!-- Toggle sliding classes for mobile drawer -->
  <aside
    :class="ui.isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'"
    class="fixed left-0 top-[var(--install-banner-h)] h-[calc(100%-var(--install-banner-h))] w-64 z-50 md:z-40 bg-surface-container shadow-xl flex flex-col p-lg pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-lg transition-[top,height,transform] duration-300 ease-in-out">
    
    <!-- Branding -->
    <div class="mb-xl pt-2 flex items-start">
      <router-link to="/" @click="ui.closeSidebar()" class="flex items-center gap-sm no-underline group">
        <img src="@/assets/logo.png" alt="Fortune Palace Logo" class="h-12 w-12 object-contain group-hover:scale-105 transition-transform duration-300" />
        <div>
          <span class="font-display font-bold text-xl text-primary leading-none block">Fortune Palace</span>
          <p class="text-[9px] text-on-surface-variant mt-1 uppercase tracking-widest leading-none">Premium Gaming</p>
        </div>
      </router-link>
    </div>

    <!-- Nav Items -->
    <nav class="flex-1 flex flex-col gap-1">
      <router-link v-for="item in visibleNavItems" :key="item.to" :to="item.to"
        @click="ui.closeSidebar()"
        :class="isActive(item.to) ? 'sidebar-item-active' : 'sidebar-item'">
        <span class="material-symbols-outlined text-xl">{{ item.icon }}</span>
        <span class="uppercase tracking-wider text-xs font-bold">{{ item.label }}</span>
      </router-link>

      <!-- Admin Portal External Link -->
      <a v-if="auth.isStaff" :href="adminUrl" target="_blank"
        @click="ui.closeSidebar()"
        class="sidebar-item border border-dashed border-primary/30 text-primary hover:bg-primary/5 mt-md">
        <span class="material-symbols-outlined text-xl text-primary">admin_panel_settings</span>
        <span class="uppercase tracking-wider text-xs font-bold text-gradient-gold">Admin Portal</span>
      </a>
    </nav>

    <!-- Deposit & Logout CTA Footer -->
    <div class="mt-auto flex flex-col gap-sm">
      <button v-if="auth.isLoggedIn" type="button"
        @click="ui.closeSidebar(); goToDeposit()"
        class="gold-gradient text-on-primary font-bold py-md rounded-xl text-center uppercase tracking-wider text-sm shadow-gold active:scale-95 transition-transform block cursor-pointer">
        DEPOSIT NOW
      </button>

      <button v-if="auth.isLoggedIn" @click="showLogoutConfirm = true"
        class="border border-outline-variant/30 text-on-surface-variant hover:text-error hover:bg-error/5 hover:border-error/30 font-bold py-sm rounded-xl text-center uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-xs">
        <span class="material-symbols-outlined text-sm font-bold">logout</span>
        <span>LOGOUT</span>
      </button>
    </div>
  </aside>

  <!-- Logout Confirmation Popup -->
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="showLogoutConfirm" @click.self="showLogoutConfirm = false"
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-md">
        <div class="glass-gold w-full max-w-sm rounded-2xl overflow-hidden shadow-gold border border-primary/20 text-on-surface p-lg text-center space-y-lg">
          <div class="w-14 h-14 mx-auto rounded-full bg-error/10 flex items-center justify-center">
            <span class="material-symbols-outlined text-error text-3xl">logout</span>
          </div>
          <div class="space-y-xs">
            <h3 class="font-display font-bold text-xl text-on-surface">Log Out?</h3>
            <p class="text-sm text-on-surface-variant">Are you sure you want to log out of your account?</p>
          </div>
          <div class="flex gap-sm">
            <button @click="showLogoutConfirm = false"
              class="flex-1 border border-outline-variant/30 text-on-surface-variant hover:text-white hover:bg-white/5 font-bold py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer">
              Cancel
            </button>
            <button @click="handleLogout"
              class="flex-1 bg-error text-white font-bold py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer hover:brightness-110">
              Log Out
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { useDepositLink } from '@/composables/useDepositLink'

const route  = useRoute()
const router = useRouter()
const auth   = useAuthStore()
const ui     = useUiStore()
const { goToDeposit } = useDepositLink()
const adminUrl = import.meta.env.VITE_ADMIN_URL || 'http://localhost:5174'

const showLogoutConfirm = ref(false)

async function handleLogout() {
  showLogoutConfirm.value = false
  ui.closeSidebar()
  // Covers the whole gap between clicking logout and the destination page
  // actually being ready -- without this, a slow logout API call clears the
  // user's session (hiding the auth-only nav items) well before router.push
  // resolves, leaving a visibly broken-looking page in between on a slow
  // connection. (/login itself just reuses Home's chunk and pops the auth
  // modal on top -- see router/index.js and App.vue's route.name watcher.)
  ui.startLoading('Logging out...')
  try {
    await auth.logout()
    await router.push('/login')
  } finally {
    ui.stopLoading()
  }
}

const navItems = [
  { to: '/',          icon: 'home',              label: 'Home'      },
  { to: '/games',     icon: 'sports_esports',    label: 'Games'     },
  { to: '/dashboard', icon: 'dashboard',         label: 'Dashboard', authOnly: true },
  { to: '/tiers',     icon: 'workspace_premium', label: 'Tiers', authOnly: true },
  { to: '/wallet',    icon: 'account_balance_wallet', label: 'Wallet', authOnly: true },
  { to: '/kyc',       icon: 'badge',             label: 'KYC Verification', authOnly: true },
  { to: '/spin',      icon: 'casino',            label: 'Spin Wheel'},
  { to: '/support',   icon: 'support_agent',     label: 'Support'   },
]

// VIP Tiers, Wallet, and KYC only make sense once a real account exists --
// hidden for a logged-out/guest visitor rather than just redirecting them to
// login after the fact.
const visibleNavItems = computed(() => navItems.filter(item => !item.authOnly || auth.isLoggedIn))

function isActive(path) {
  if (path === '/') return route.path === '/'
  return route.path.startsWith(path)
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>

