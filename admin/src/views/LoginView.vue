<template>
  <div class="min-h-screen bg-background flex items-center justify-center overflow-hidden relative font-body text-on-surface">
    <!-- Atmospheric Ambient Lights -->
    <div class="fixed inset-0 z-0">
      <div class="w-full h-full" style="background: radial-gradient(circle at 50% 50%, #201335 0%, #110e07 100%)"></div>
    </div>
    
    <!-- Neon Golden Orbit Glows -->
    <div class="fixed top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[120px] pointer-events-none"></div>
    <div class="fixed bottom-10 right-10 w-80 h-80 bg-secondary/5 rounded-full blur-[100px] pointer-events-none"></div>

    <!-- Login Container -->
    <main class="relative z-10 w-full max-w-md px-md">
      <div class="glass-gold rounded-xl overflow-hidden shadow-gold">
        <!-- Logo and Heading -->
        <div class="p-lg text-center border-b border-outline-variant/30">
          <div class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-surface-container-high border border-primary/20 mb-md shadow-gold-sm">
            <span class="material-symbols-outlined text-primary text-3xl" style="font-variation-settings: 'FILL' 1">shield_person</span>
          </div>
          <h1 class="font-display font-bold text-4xl tracking-tight text-primary mb-xs">
            LUCKY CROWN
          </h1>
          <p class="text-[10px] uppercase tracking-widest text-on-surface-variant font-semibold">
            Administrative Command Operations
          </p>
        </div>

        <!-- Form and Auth Action -->
        <div class="p-lg md:p-xl space-y-lg">
          <div class="space-y-sm text-center">
            <h2 class="font-display font-bold text-xl text-on-surface">Staff Authentication</h2>
            <p class="text-xs text-on-surface-variant leading-relaxed">
              Access requires pre-authorized administrative credentials via your active staff Google Account.
            </p>
          </div>

          <!-- OAuth Button -->
          <div class="space-y-md">
            <button @click="loginGoogle"
              :disabled="loading"
              class="w-full gold-gradient text-on-primary py-md px-lg rounded-xl font-bold font-display
                     flex items-center justify-center gap-md active:scale-95 transition-all duration-300
                     shadow-gold hover:brightness-110 group disabled:opacity-50 cursor-pointer">
              <!-- Google Icon or Spinner -->
              <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
              <svg v-else class="w-5 h-5 transition-transform duration-300 group-hover:rotate-12" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="currentColor"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="currentColor"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="currentColor"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="currentColor"/>
              </svg>
              <span class="text-base font-semibold">
                {{ loading ? 'Securing Gateway...' : 'Authenticate with Google' }}
              </span>
            </button>
          </div>

          <!-- Audit Policy & Warning -->
          <div class="bg-[#1c1407] rounded-lg border border-primary/10 p-md space-y-xs">
            <div class="flex items-center gap-xs text-[10px] font-bold text-primary tracking-wider uppercase">
              <span class="material-symbols-outlined text-sm">gavel</span>
              Security Audit Policy
            </div>
            <p class="text-[11px] text-on-surface-variant leading-relaxed">
              This terminal is strictly for authorized Lucky Crown staff. All operations, IP addresses, session data, and database mutations are encrypted, audited, and logged. Unauthorized attempts are subject to disciplinary action and law enforcement prosecution.
            </p>
          </div>
        </div>
        
        <!-- Gold Accent Line -->
        <div class="h-[2px] gold-gradient w-full opacity-60"></div>
      </div>
      
      <!-- Footer Copyright -->
      <p class="text-center text-[10px] text-on-surface-variant/40 mt-lg tracking-wide uppercase font-semibold">
        © 2026 Lucky Crown. System Ops v2.4.1
      </p>
    </main>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

const loading = ref(false)

function loginGoogle() {
  loading.value = true
  const redirectTarget = `${window.location.origin}/auth/callback`
  window.location.href = `/api/auth/google?redirect=${encodeURIComponent(redirectTarget)}`
}
</script>
