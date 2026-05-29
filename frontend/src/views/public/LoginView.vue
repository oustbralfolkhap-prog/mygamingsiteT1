<template>
  <div class="min-h-screen bg-background flex items-center justify-center overflow-hidden relative">
    <!-- Atmospheric Background -->
    <div class="fixed inset-0 z-0">
      <div class="w-full h-full" style="background: radial-gradient(ellipse at center, #1A122B 0%, #16130B 70%)"></div>
    </div>
    <div class="fixed top-1/4 left-1/4 w-64 h-64 bg-primary/10 rounded-full blur-[100px] pointer-events-none"></div>
    <div class="fixed bottom-1/4 right-1/4 w-96 h-96 bg-secondary/10 rounded-full blur-[120px] pointer-events-none"></div>

    <!-- Back to Lobby link in top-left -->
    <div class="fixed top-6 left-6 z-20">
      <router-link to="/" class="flex items-center gap-xs text-on-surface-variant hover:text-primary transition-all cursor-pointer font-bold text-xs uppercase tracking-wider no-underline">
        <span class="material-symbols-outlined text-sm">arrow_back</span>
        <span>Back to Lobby</span>
      </router-link>
    </div>

    <!-- Modal Card -->
    <main class="relative z-10 w-full max-w-lg px-md">
      <div class="glass-gold rounded-xl overflow-hidden shadow-2xl">
        <!-- Branding Header -->
        <div class="p-lg text-center border-b border-outline-variant/30">
          <h1 class="font-display font-bold text-5xl text-primary tracking-tighter mb-xs">Lucky Crown</h1>
          <p class="text-xs uppercase tracking-widest text-on-surface-variant">Elite Nightlife Gaming</p>
        </div>

        <!-- Content -->
        <div class="p-lg md:p-xl space-y-lg">
          <div class="space-y-md text-center">
            <h2 class="font-display font-bold text-2xl text-on-surface">Claim Your Throne</h2>
            <p class="text-on-surface-variant">Access the inner circle of premium high-stakes gaming.</p>

            <!-- Feature Grid -->
            <div class="grid grid-cols-2 gap-sm pt-md">
              <div class="bg-surface-container-low p-md rounded-lg border border-outline-variant/20 flex flex-col items-center text-center">
                <span class="material-symbols-outlined text-primary mb-xs" style="font-variation-settings:'FILL' 1">redeem</span>
                <span class="text-xs font-bold text-primary uppercase tracking-wider">50 FREE SPINS</span>
                <p class="text-xs text-on-surface-variant mt-xs">On first login</p>
              </div>
              <div class="bg-surface-container-low p-md rounded-lg border border-outline-variant/20 flex flex-col items-center text-center">
                <span class="material-symbols-outlined text-secondary mb-xs" style="font-variation-settings:'FILL' 1">leaderboard</span>
                <span class="text-xs font-bold text-secondary uppercase tracking-wider">GLOBAL STATS</span>
                <p class="text-xs text-on-surface-variant mt-xs">Track every win</p>
              </div>
            </div>
          </div>

          <!-- Google Sign In -->
          <div class="space-y-md">
            <button @click="loginGoogle"
              :disabled="loading"
              class="w-full gold-gradient text-on-primary py-md px-lg rounded-lg font-bold flex items-center justify-center gap-md
                     active:scale-95 transition-transform shadow-gold group disabled:opacity-50">
              <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
              <svg v-else class="w-6 h-6" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="currentColor"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="currentColor"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="currentColor"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="currentColor"/>
              </svg>
              <span class="text-lg font-display font-semibold">
                {{ loading ? 'Signing in...' : 'Continue with Google' }}
              </span>
            </button>

            <div class="relative flex items-center py-sm">
              <div class="flex-grow border-t border-outline-variant/20"></div>
              <span class="flex-shrink mx-md text-xs uppercase tracking-widest text-on-surface-variant">OR JOIN THE ELITE</span>
              <div class="flex-grow border-t border-outline-variant/20"></div>
            </div>

            <!-- Email field (UI only, Google OAuth handles auth) -->
            <div class="relative">
              <label class="absolute -top-2 left-3 bg-surface-container px-1 text-xs text-primary">VIP EMAIL</label>
              <input v-model="emailInput" type="email" placeholder="crown@elite.com"
                class="w-full bg-[#0F0A1A] border border-outline-variant/50 rounded-lg p-md text-on-surface
                       focus:border-secondary focus:ring-1 focus:ring-secondary/50 outline-none transition-all" />
            </div>

            <!-- Terms -->
            <div class="flex items-start gap-md">
              <input v-model="termsAccepted" type="checkbox" id="terms"
                class="mt-1 w-4 h-4 rounded border-outline-variant text-primary cursor-pointer" />
              <label for="terms" class="text-xs text-on-surface-variant leading-tight cursor-pointer">
                I accept the <a href="#" class="text-primary hover:underline">Terms of Service</a>
                and confirm I am over 21. I agree to receive exclusive VIP bonuses.
              </label>
            </div>
          </div>

          <p class="text-center text-xs text-on-surface-variant">
            By continuing, you join 50,000+ elite players.
            <br/><span class="font-bold text-secondary">Play Responsibly.</span>
          </p>
        </div>
        <!-- Gold accent bar -->
        <div class="h-1 gold-gradient w-full opacity-50"></div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'

const route         = useRoute()
const auth          = useAuthStore()
const ui            = useUiStore()
const loading       = ref(false)
const emailInput    = ref('')
const termsAccepted = ref(false)

function loginGoogle() {
  if (!termsAccepted.value) {
    ui.warning('Please accept the terms of service first.')
    return
  }
  loading.value = true
  
  let redirectPath = ''
  if (route.query.redirect) {
    redirectPath = `/auth/callback?redirect=${encodeURIComponent(route.query.redirect)}`
  }
  
  auth.loginWithGoogle(redirectPath)
}
</script>
