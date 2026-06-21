<template>
  <header class="fixed top-0 w-full md:left-64 md:w-[calc(100%-16rem)] z-50 bg-background/80 backdrop-blur-xl border-b border-outline-variant shadow-md">
    <div class="flex justify-between items-center px-sm py-sm md:px-gutter md:py-md">
      <!-- Logo -->
      <div class="flex items-center gap-xs sm:gap-sm md:gap-xl">
        <!-- Mobile Hamburger -->
        <button @click="ui.toggleSidebar()" class="md:hidden p-1 text-on-surface-variant hover:text-primary transition-colors cursor-pointer mr-xs flex items-center justify-center">
          <span class="material-symbols-outlined text-2xl">menu</span>
        </button>

        <router-link to="/" class="font-display font-bold text-primary tracking-tight cursor-pointer md:hidden flex items-center gap-xs no-underline">
          <img src="@/assets/logo.png" alt="Uptown Slots Logo" class="h-9 w-9 object-contain" />
          <div class="flex flex-col leading-none">
            <span class="text-sm font-bold text-primary">Uptown</span>
            <span class="text-[9px] font-bold text-secondary uppercase tracking-wider mt-0.5">Slots</span>
          </div>
        </router-link>
        <!-- Desktop Nav -->
        <nav class="hidden md:flex gap-lg">
          <router-link v-for="link in navLinks" :key="link.to" :to="link.to"
            class="font-body text-sm transition-colors duration-200 cursor-pointer"
            :class="$route.path === link.to
              ? 'text-primary font-bold border-b-2 border-primary pb-0.5'
              : 'text-on-surface-variant hover:text-primary'">
            {{ link.label }}
          </router-link>
        </nav>
      </div>

      <!-- Right Side -->
      <div class="flex items-center gap-xs sm:gap-md">
        <!-- System Status Indicator -->
        <div class="hidden sm:flex items-center gap-xs bg-surface-container-highest px-sm py-xs rounded-lg border border-outline-variant">
          <span class="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse"></span>
          <span class="text-xs text-on-surface-variant font-bold uppercase tracking-wider">System Live</span>
        </div>

        <template v-if="auth.isLoggedIn">
          <!-- Administrator Role Badge -->
          <span class="text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/20 font-bold uppercase">
            {{ auth.user?.role }}
          </span>

          <!-- Profile -->
          <div class="flex items-center gap-xs sm:gap-sm ml-xs sm:ml-sm flex-shrink-0">
            <img :src="auth.user?.avatar || '/default-avatar.png'"
              :alt="auth.user?.name"
              class="w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 border-primary object-cover cursor-pointer" />
            <div class="hidden lg:flex flex-col justify-center leading-none">
              <span class="text-sm font-bold text-on-surface">{{ auth.user?.name }}</span>
              <span class="text-xs text-on-surface-variant mt-0.5">{{ auth.user?.email }}</span>
            </div>
          </div>
        </template>
      </div>
    </div>
  </header>
</template>

<script setup>
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'

const auth = useAuthStore()
const ui   = useUiStore()

const navLinks = [
  { to: '/',             label: 'Dashboard' },
  { to: '/credentials', label: 'API Credentials' },
  { to: '/support',     label: 'Live Support' },
]
</script>

<script>
export default { name: 'TopNav' }
</script>
