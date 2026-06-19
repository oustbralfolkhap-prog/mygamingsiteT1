<template>
  <aside class="fixed left-0 top-0 h-full w-64 z-40 bg-surface-container shadow-xl hidden md:flex flex-col p-lg">
    <!-- Branding -->
    <div class="mb-xl pt-4">
      <router-link to="/" class="font-display font-bold text-2xl text-primary leading-none block">
        Uptown Slots
      </router-link>
      <p class="text-xs text-on-surface-variant mt-1 uppercase tracking-widest">Admin Command Center</p>
    </div>

    <!-- Nav Items -->
    <nav class="flex-1 flex flex-col gap-1">
      <router-link v-for="item in adminItems" :key="item.to" :to="item.to"
        :class="isActive(item.to) ? 'sidebar-item-active' : 'sidebar-item'">
        <span class="material-symbols-outlined text-xl">{{ item.icon }}</span>
        <span class="uppercase tracking-wider text-xs font-bold">{{ item.label }}</span>
      </router-link>
    </nav>

    <!-- Logout CTA -->
    <button @click="auth.logout()"
      class="mt-auto bg-surface-container-high border border-outline-variant hover:border-error/40 hover:text-error text-on-surface font-bold py-md rounded-xl text-center uppercase tracking-wider text-xs active:scale-95 transition-all block">
      LOGOUT SYSTEM
    </button>
  </aside>
</template>

<script setup>
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/store/auth'

const route = useRoute()
const auth  = useAuthStore()

const adminItems = [
  { to: '/',             icon: 'admin_panel_settings', label: 'Dashboard'   },
  { to: '/roles',       icon: 'manage_accounts',      label: 'Roles'       },
  { to: '/credentials', icon: 'key',                  label: 'Credentials' },
  { to: '/payments',    icon: 'payments',             label: 'Payments'    },
  { to: '/withdrawals', icon: 'account_balance_wallet', label: 'Withdrawals' },
  { to: '/support',     icon: 'headset_mic',          label: 'Live Chat'   },
  { to: '/spin-prizes', icon: 'casino',               label: 'Spin Prizes' },
]

function isActive(path) {
  if (path === '/') return route.path === '/'
  return route.path === path
}
</script>
