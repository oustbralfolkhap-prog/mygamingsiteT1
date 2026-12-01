<template>
  <!-- Persistent mobile quick-access bar -- a supplement to the full nav
       drawer (SideNav), not a replacement for it; only the 5 most-used
       destinations live here. Deposit needs an account, so the whole bar
       (including its center action) only shows once logged in, matching
       TopNav's own balance/deposit cluster which is gated the same way. -->
  <nav v-if="auth.isLoggedIn"
    class="md:hidden fixed bottom-0 inset-x-0 z-50 bg-surface-container border-t border-outline-variant"
    style="padding-bottom: env(safe-area-inset-bottom)">
    <div class="grid grid-cols-5 items-center h-16">
      <router-link to="/" class="flex flex-col items-center justify-center gap-0.5 h-full no-underline"
        :class="isActive('/') ? 'text-primary' : 'text-on-surface-variant'">
        <span class="material-symbols-outlined text-xl">home</span>
        <span class="text-[9px] font-bold uppercase tracking-wide">Home</span>
      </router-link>

      <router-link to="/wallet" class="flex flex-col items-center justify-center gap-0.5 h-full no-underline"
        :class="isActive('/wallet') ? 'text-primary' : 'text-on-surface-variant'">
        <span class="material-symbols-outlined text-xl">account_balance_wallet</span>
        <span class="text-[9px] font-bold uppercase tracking-wide">Wallet</span>
      </router-link>

      <div class="flex items-center justify-center h-full">
        <router-link to="/wallet"
          class="flex items-center justify-center w-14 h-14 -mt-8 rounded-full gold-gradient text-on-primary shadow-gold border-4 border-surface-container active:scale-95 transition-transform no-underline">
          <span class="material-symbols-outlined text-3xl">add</span>
        </router-link>
      </div>

      <router-link to="/dashboard" class="flex flex-col items-center justify-center gap-0.5 h-full no-underline"
        :class="isActive('/dashboard') ? 'text-primary' : 'text-on-surface-variant'">
        <span class="material-symbols-outlined text-xl">dashboard</span>
        <span class="text-[9px] font-bold uppercase tracking-wide">Dashboard</span>
      </router-link>

      <router-link to="/games" class="flex flex-col items-center justify-center gap-0.5 h-full no-underline"
        :class="isActive('/games') ? 'text-primary' : 'text-on-surface-variant'">
        <span class="material-symbols-outlined text-xl">sports_esports</span>
        <span class="text-[9px] font-bold uppercase tracking-wide">Games</span>
      </router-link>
    </div>
  </nav>
</template>

<script setup>
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/store/auth'

const route = useRoute()
const auth = useAuthStore()

function isActive(path) {
  if (path === '/') return route.path === '/'
  return route.path.startsWith(path)
}
</script>
