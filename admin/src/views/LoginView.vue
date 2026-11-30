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
          <div class="inline-flex items-center justify-center w-20 h-20 mb-md">
            <img src="@/assets/logo.png" alt="Fortune Palace Logo" class="w-full h-full object-contain" />
          </div>
          <h1 class="font-display font-bold text-4xl tracking-tight text-primary mb-xs">
            FORTUNE PALACE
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
              Enter your pre-authorized administrative credentials to access operations.
            </p>
          </div>

          <!-- Email/Password Login Form -->
          <form @submit.prevent="handleLogin" novalidate class="space-y-md">
            <!-- General Error Block -->
            <div v-if="formErrors.general" class="bg-error-container/20 border border-error/30 text-error p-md rounded-xl text-xs flex items-center gap-sm animate-fade-in text-left">
              <span class="material-symbols-outlined text-lg shrink-0">error</span>
              <span>{{ formErrors.general }}</span>
            </div>

            <!-- Email Input -->
            <div class="relative">
              <label class="absolute -top-2 left-3 bg-[#110e07] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">EMAIL</label>
              <input v-model="emailInput" type="email" placeholder="admin@fortunepalace.us" required
                class="w-full bg-[#110e07] border border-outline-variant rounded-xl p-md text-on-surface focus:border-primary outline-none transition-all text-sm" />
              <p v-if="formErrors.email" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center text-left gap-xs">
                <span>⚠️ {{ formErrors.email }}</span>
              </p>
            </div>

            <!-- Password Input -->
            <div class="relative">
              <label class="absolute -top-2 left-3 bg-[#110e07] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">PASSWORD</label>
              <input v-model="passwordInput" :type="showPassword ? 'text' : 'password'" placeholder="••••••••" required
                class="w-full bg-[#110e07] border border-outline-variant rounded-xl p-md text-on-surface focus:border-primary outline-none transition-all text-sm pr-12 font-mono" />
              <button @click="showPassword = !showPassword" type="button"
                class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                <span class="material-symbols-outlined text-base">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
              </button>
              <p v-if="formErrors.password" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center text-left gap-xs">
                <span>⚠️ {{ formErrors.password }}</span>
              </p>
            </div>

            <!-- Cloudflare Turnstile -- rendered explicitly in onMounted below
                 so it can be reset after a failed attempt (tokens are
                 single-use and expire after a few minutes). -->
            <div ref="turnstileEl" class="flex justify-center"></div>
            <p v-if="formErrors.turnstile" class="text-[10px] text-error font-semibold text-center animate-fade-in">
              ⚠️ {{ formErrors.turnstile }}
            </p>

            <!-- Submit Login -->
            <button type="submit" :disabled="loading"
              class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
              <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
              <span>{{ loading ? 'Signing In...' : 'Sign In to Terminal' }}</span>
            </button>
          </form>

          <!-- Audit Policy & Warning -->
          <div class="bg-[#1c1407] rounded-lg border border-primary/10 p-md space-y-xs">
            <div class="flex items-center gap-xs text-[10px] font-bold text-primary tracking-wider uppercase">
              <span class="material-symbols-outlined text-sm">gavel</span>
              Security Audit Policy
            </div>
            <p class="text-[11px] text-on-surface-variant leading-relaxed">
              This terminal is strictly for authorized Fortune Palace staff. All operations, IP addresses, session data, and database mutations are encrypted, audited, and logged. Unauthorized attempts are subject to disciplinary action and law enforcement prosecution.
            </p>
          </div>
        </div>
        
        <!-- Gold Accent Line -->
        <div class="h-[2px] gold-gradient w-full opacity-60"></div>
      </div>
      
      <!-- Footer Copyright -->
      <p class="text-center text-[10px] text-on-surface-variant/40 mt-lg tracking-wide uppercase font-semibold">
        © 2026 Fortune Palace. System Ops v2.4.1
      </p>
    </main>

    <!-- Account Locked Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showLockedModal" @click.self="showLockedModal = false"
          class="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 backdrop-blur-sm p-md">
          <div class="bg-surface w-full max-w-sm rounded-2xl border border-error/30 overflow-hidden shadow-2xl text-center">
            <div class="p-lg space-y-md">
              <div class="w-14 h-14 mx-auto rounded-full bg-error/10 flex items-center justify-center">
                <span class="material-symbols-outlined text-error text-3xl">lock</span>
              </div>
              <div class="space-y-xs">
                <h3 class="font-display font-bold text-xl text-on-surface">Account Locked</h3>
                <p class="text-sm text-on-surface-variant leading-relaxed">
                  This account was locked after too many failed login attempts. Ask your administrator to reset your password -- it cannot be unlocked any other way.
                </p>
              </div>
              <button @click="showLockedModal = false"
                class="w-full btn-primary py-sm rounded-xl font-bold uppercase tracking-wider text-xs cursor-pointer">
                Understood
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


const router = useRouter()
const auth = useAuthStore()
const ui = useUiStore()

const loading = ref(false)
const showPassword = ref(false)
const emailInput = ref('')
const passwordInput = ref('')
const showLockedModal = ref(false)

const formErrors = ref({
  email: '',
  password: '',
  general: '',
  turnstile: ''
})

// Explicit render (not the implicit `cf-turnstile` div) so the widget can be
// reset after a failed login -- tokens are single-use and expire after a
// few minutes, so without this a second attempt would always fail captcha
// verification even with the right password.
const turnstileEl = ref(null)
const turnstileToken = ref('')
let turnstileWidgetId = null

function renderTurnstile() {
  if (!window.turnstile || !turnstileEl.value) {
    // api.js loads async -- poll briefly until it's ready rather than
    // assuming it's available the instant this component mounts.
    setTimeout(renderTurnstile, 150)
    return
  }
  turnstileWidgetId = window.turnstile.render(turnstileEl.value, {
    sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY,
    theme: 'dark',
    callback: (token) => { turnstileToken.value = token },
    'expired-callback': () => { turnstileToken.value = '' },
    'error-callback': () => { turnstileToken.value = '' }
  })
}

onMounted(() => {
  renderTurnstile()
})

onBeforeUnmount(() => {
  if (turnstileWidgetId !== null && window.turnstile) {
    window.turnstile.remove(turnstileWidgetId)
  }
})

async function handleLogin() {
  formErrors.value = { email: '', password: '', general: '', turnstile: '' }

  let hasErrors = false
  if (!emailInput.value.trim()) {
    formErrors.value.email = 'Email address is required.'
    hasErrors = true
  } else if (!emailRegex.test(emailInput.value.trim())) {
    formErrors.value.email = 'Please enter a valid email address.'
    hasErrors = true
  }
  if (!passwordInput.value) {
    formErrors.value.password = 'Password is required.'
    hasErrors = true
  }
  if (!turnstileToken.value) {
    formErrors.value.turnstile = 'Please complete the security check.'
    hasErrors = true
  }

  if (hasErrors) return

  loading.value = true
  try {
    const data = await auth.loginWithEmail(emailInput.value.trim(), passwordInput.value, turnstileToken.value)

    // Check role to verify they are administrative staff
    if (!['staff', 'superadmin'].includes(data.user?.role)) {
      formErrors.value.general = 'Access Denied: You do not have staff permissions.'
      await auth.logout()
      return
    }

    ui.success(`Welcome back, ${data.user.name}!`)
    router.push('/')
  } catch (e) {
    if (e.response?.data?.accountLocked) {
      showLockedModal.value = true
    } else {
      formErrors.value.general = e.response?.data?.message || 'Invalid email or password.'
    }
  } finally {
    loading.value = false
    // Tokens are single-use regardless of outcome -- always reset so the
    // next attempt (if any) gets a fresh one.
    turnstileToken.value = ''
    if (turnstileWidgetId !== null && window.turnstile) {
      window.turnstile.reset(turnstileWidgetId)
    }
  }
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
