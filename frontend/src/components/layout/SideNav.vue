<template>
  <!-- Mobile backdrop overlay -->
  <div v-if="ui.isSidebarOpen" @click="ui.closeSidebar()" 
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 md:hidden transition-all duration-300"></div>

  <!-- Toggle sliding classes for mobile drawer -->
  <aside 
    :class="ui.isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'"
    class="fixed left-0 top-0 h-full w-64 z-50 md:z-40 bg-surface-container shadow-xl flex flex-col p-lg transition-transform duration-300 ease-in-out">
    
    <!-- Branding -->
    <div class="mb-xl pt-2 flex justify-between items-start">
      <router-link to="/" @click="ui.closeSidebar()" class="flex items-center gap-sm no-underline group">
        <img src="@/assets/logo.png" alt="Uptown Slots Logo" class="h-12 w-12 object-contain group-hover:scale-105 transition-transform duration-300" />
        <div>
          <span class="font-display font-bold text-xl text-primary leading-none block">Uptown Slots</span>
          <p class="text-[9px] text-on-surface-variant mt-1 uppercase tracking-widest leading-none">Elite Nightlife Gaming</p>
        </div>
      </router-link>
      
      <!-- Mobile Close Button -->
      <button @click="ui.closeSidebar()" class="md:hidden p-1 text-on-surface-variant hover:text-error transition-colors cursor-pointer flex items-center justify-center mt-1">
        <span class="material-symbols-outlined text-2xl">close</span>
      </button>
    </div>

    <!-- Nav Items -->
    <nav class="flex-1 flex flex-col gap-1">
      <router-link v-for="item in navItems" :key="item.to" :to="item.to"
        @click="ui.closeSidebar()"
        :class="isActive(item.to) ? 'sidebar-item-active' : 'sidebar-item'">
        <span class="material-symbols-outlined text-xl">{{ item.icon }}</span>
        <span class="uppercase tracking-wider text-xs font-bold">{{ item.label }}</span>
      </router-link>

      <!-- Admin Portal External Link -->
      <a v-if="auth.isAgent" href="http://localhost:5174" target="_blank"
        @click="ui.closeSidebar()"
        class="sidebar-item border border-dashed border-primary/30 text-primary hover:bg-primary/5 mt-md">
        <span class="material-symbols-outlined text-xl text-primary">admin_panel_settings</span>
        <span class="uppercase tracking-wider text-xs font-bold text-gradient-gold">Admin Portal</span>
      </a>
    </nav>

    <!-- Deposit & Logout CTA Footer -->
    <div class="mt-auto flex flex-col gap-sm">
      <router-link v-if="auth.isLoggedIn" to="/wallet"
        @click="ui.closeSidebar()"
        class="gold-gradient text-on-primary font-bold py-md rounded-xl text-center uppercase tracking-wider text-sm shadow-gold active:scale-95 transition-transform block">
        DEPOSIT NOW
      </router-link>

      <button v-if="auth.isLoggedIn" @click="handleLogout"
        class="border border-outline-variant/30 text-on-surface-variant hover:text-error hover:bg-error/5 hover:border-error/30 font-bold py-sm rounded-xl text-center uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-xs">
        <span class="material-symbols-outlined text-sm font-bold">logout</span>
        <span>LOGOUT</span>
      </button>
    </div>
  </aside>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'

const route  = useRoute()
const router = useRouter()
const auth   = useAuthStore()
const ui     = useUiStore()

async function handleLogout() {
  ui.closeSidebar()
  await auth.logout()
  router.push('/login')
}

const navItems = [
  { to: '/',          icon: 'home',              label: 'Home'      },
  { to: '/games',     icon: 'sports_esports',    label: 'Games'     },
  { to: '/dashboard', icon: 'dashboard',         label: 'Dashboard' },
  { to: '/wallet',    icon: 'account_balance_wallet', label: 'Wallet' },
  { to: '/profile',   icon: 'person',            label: 'Profile'   },
  { to: '/spin',      icon: 'casino',            label: 'Spin Wheel'},
  { to: '/support',   icon: 'support_agent',     label: 'Support'   },
]

function isActive(path) {
  if (path === '/') return route.path === '/'
  return route.path.startsWith(path)
}
</script>

