<template>
  <header class="fixed top-0 w-full z-50 bg-background/80 backdrop-blur-xl border-b border-outline-variant shadow-md">
    <div class="flex justify-between items-center px-gutter py-md">
      <!-- Logo -->
      <div class="flex items-center gap-xl">
        <router-link to="/" class="font-display font-bold text-2xl text-primary tracking-tight cursor-pointer">
          Uptown Slots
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
      <div class="flex items-center gap-md">
        <!-- System Status Indicator -->
        <div class="hidden sm:flex items-center gap-xs bg-surface-container-highest px-sm py-xs rounded-lg border border-outline-variant">
          <span class="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse"></span>
          <span class="text-xs text-on-surface-variant font-bold uppercase tracking-wider">System Live</span>
        </div>

        <template v-if="auth.isLoggedIn">
          <!-- Administrator Role Badge -->
          <span class="text-xs px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/20 font-bold uppercase">
            {{ auth.user?.role }}
          </span>

          <!-- Profile -->
          <div class="flex items-center gap-sm ml-sm">
            <img :src="auth.user?.avatar || '/default-avatar.png'"
              :alt="auth.user?.name"
              class="w-9 h-9 rounded-full border-2 border-primary object-cover cursor-pointer" />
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

const auth = useAuthStore()

const navLinks = [
  { to: '/',             label: 'Dashboard' },
  { to: '/credentials', label: 'API Credentials' },
  { to: '/support',     label: 'Live Support' },
]
</script>

<script>
export default { name: 'TopNav' }
</script>
