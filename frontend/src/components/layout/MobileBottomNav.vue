<template>
  <!-- Persistent mobile quick-access bar -- a supplement to the full nav
       drawer (SideNav), not a replacement for it; only the most-used
       destinations live here. Deposit needs an account, so the whole bar
       (including its center action) only shows once logged in, matching
       TopNav's own balance/deposit cluster which is gated the same way. -->
  <!-- Hidden while a text field is focused anywhere (ui.isKeyboardOpen) --
       `fixed bottom-0` positions against the layout viewport, which iOS
       Safari doesn't shrink for the on-screen keyboard, so left visible this
       bar ends up floating above the keyboard mid-screen instead of staying
       put at the real bottom. -->
  <nav v-if="auth.isLoggedIn && !ui.isKeyboardOpen"
    class="md:hidden fixed bottom-0 inset-x-0 z-50 bg-surface-container border-t border-outline-variant"
    style="padding-bottom: env(safe-area-inset-bottom)">
    <div class="grid grid-cols-5 items-center h-16">
      <router-link to="/" class="flex flex-col items-center justify-center gap-0.5 h-full no-underline"
        :class="isActive('/') ? 'text-primary' : 'text-on-surface-variant'">
        <span class="material-symbols-outlined text-xl">home</span>
        <span class="text-[9px] font-bold uppercase tracking-wide">Home</span>
      </router-link>

      <router-link to="/dashboard" class="flex flex-col items-center justify-center gap-0.5 h-full no-underline"
        :class="isActive('/dashboard') ? 'text-primary' : 'text-on-surface-variant'">
        <span class="material-symbols-outlined text-xl">dashboard</span>
        <span class="text-[9px] font-bold uppercase tracking-wide">Dashboard</span>
      </router-link>

      <!-- Deposit also goes to /wallet, so there's no separate Wallet icon --
           goToDeposit scrolls straight to the deposit methods list, whether
           that means navigating there or (already on /wallet) just scrolling. -->
      <div class="flex flex-col items-center justify-center h-full gap-0.5">
        <button type="button" @click="goToDeposit"
          class="flex items-center justify-center w-14 h-14 -mt-8 rounded-full gold-gradient text-on-primary shadow-gold border-4 border-surface-container active:scale-95 transition-transform cursor-pointer">
          <span class="material-symbols-outlined text-3xl">add</span>
        </button>
        <span class="text-[9px] font-bold uppercase tracking-wide text-primary">Deposit</span>
      </div>

      <router-link to="/games" class="flex flex-col items-center justify-center gap-0.5 h-full no-underline"
        :class="isActive('/games') ? 'text-primary' : 'text-on-surface-variant'">
        <span class="material-symbols-outlined text-xl">sports_esports</span>
        <span class="text-[9px] font-bold uppercase tracking-wide">Games</span>
      </router-link>

      <!-- Goes to the dedicated /support page, not the floating ChatWidget
           popup -- ChatWidget's own trigger button hides itself on mobile
           once logged in, since this is the real mobile chat entry point now. -->
      <router-link to="/support" class="flex flex-col items-center justify-center gap-0.5 h-full relative no-underline"
        :class="isActive('/support') ? 'text-primary' : 'text-on-surface-variant'">
        <span v-if="ui.hasUnreadChat" class="absolute top-2 right-[calc(50%-14px)] w-2 h-2 bg-primary rounded-full border border-surface-container animate-pulse"></span>
        <span class="material-symbols-outlined text-xl">chat</span>
        <span class="text-[9px] font-bold uppercase tracking-wide">Chat</span>
      </router-link>
    </div>
  </nav>
</template>

<script setup>
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { useDepositLink } from '@/composables/useDepositLink'

const route = useRoute()
const auth = useAuthStore()
const ui = useUiStore()
const { goToDeposit } = useDepositLink()

function isActive(path) {
  if (path === '/') return route.path === '/'
  return route.path.startsWith(path)
}
</script>
