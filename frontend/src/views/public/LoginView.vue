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
    <main class="relative z-10 w-full max-w-lg px-md my-8">
      <div class="glass-gold rounded-xl overflow-hidden shadow-2xl">
        <!-- Branding Header -->
        <div class="p-lg text-center border-b border-outline-variant/30 bg-surface-container-low/40">
          <h1 class="font-display font-bold text-5xl text-primary tracking-tighter mb-xs">Lucky Crown</h1>
          <p class="text-xs uppercase tracking-widest text-on-surface-variant">Elite Nightlife Gaming</p>
        </div>

        <!-- Content -->
        <div class="p-lg md:p-xl space-y-lg">
          
          <!-- Mode Tabs (Only when not in Verify Mode) -->
          <div v-if="['login', 'register'].includes(viewMode)" class="flex gap-sm border-b border-outline-variant/20 pb-xs justify-center">
            <button @click="viewMode = 'login'" 
              :class="viewMode === 'login' ? 'text-secondary border-b-2 border-secondary font-black scale-102' : 'text-on-surface-variant hover:text-white'"
              class="pb-xs font-display font-bold text-sm uppercase cursor-pointer transition-all duration-300">
              Sign In
            </button>
            <button @click="viewMode = 'register'" 
              :class="viewMode === 'register' ? 'text-secondary border-b-2 border-secondary font-black scale-102' : 'text-on-surface-variant hover:text-white'"
              class="pb-xs font-display font-bold text-sm uppercase cursor-pointer transition-all duration-300">
              Sign Up
            </button>
          </div>

          <!-- Feature Grid (Only on Signup view) -->
          <div v-if="viewMode === 'register'" class="grid grid-cols-2 gap-sm animate-fade-in">
            <div class="bg-surface-container-low/30 p-sm rounded-lg border border-outline-variant/20 flex flex-col items-center text-center">
              <span class="material-symbols-outlined text-primary mb-xs" style="font-variation-settings:'FILL' 1">redeem</span>
              <span class="text-[10px] font-bold text-primary uppercase tracking-wider">50 FREE SPINS</span>
              <p class="text-[10px] text-on-surface-variant mt-xs">On registration</p>
            </div>
            <div class="bg-surface-container-low/30 p-sm rounded-lg border border-outline-variant/20 flex flex-col items-center text-center">
              <span class="material-symbols-outlined text-secondary mb-xs" style="font-variation-settings:'FILL' 1">leaderboard</span>
              <span class="text-[10px] font-bold text-secondary uppercase tracking-wider">GLOBAL STATS</span>
              <p class="text-[10px] text-on-surface-variant mt-xs">Track every win</p>
            </div>
          </div>

          <!-- Google OAuth (Always present in Login/Register modes) -->
          <div v-if="['login', 'register'].includes(viewMode)" class="space-y-md animate-fade-in">
            <button @click="loginGoogle"
              :disabled="loading"
              class="w-full gold-gradient text-on-primary py-md px-lg rounded-xl font-bold flex items-center justify-center gap-md
                     active:scale-95 transition-transform shadow-gold group disabled:opacity-50 cursor-pointer">
              <svg class="w-6 h-6 shrink-0" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="currentColor"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="currentColor"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="currentColor"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="currentColor"/>
              </svg>
              <span class="text-base font-display font-semibold">
                Continue with Google
              </span>
            </button>

            <div class="relative flex items-center py-xs">
              <div class="flex-grow border-t border-outline-variant/20"></div>
              <span class="flex-shrink mx-md text-[10px] uppercase tracking-widest text-on-surface-variant">OR JOIN VIA CREDENTIALS</span>
              <div class="flex-grow border-t border-outline-variant/20"></div>
            </div>
          </div>

          <!-- Forms -->
          <form @submit.prevent="handleSubmit" class="space-y-md">
            <!-- Email Mode (Verification code input) -->
            <div v-if="viewMode === 'verify'" class="space-y-md animate-fade-in text-center">
              <div class="w-16 h-16 rounded-full bg-[#1b152a] border border-primary/30 flex items-center justify-center mx-auto mb-sm shadow-gold">
                <span class="material-symbols-outlined text-primary text-3xl">mark_email_unread</span>
              </div>
              <h2 class="font-display font-bold text-xl text-on-surface">Verify Your VIP Account</h2>
              <p class="text-xs text-on-surface-variant leading-relaxed px-md">
                We sent a secure One-Time Verification Code (OTP) to:
                <br /><strong class="text-primary font-mono">{{ emailInput }}</strong>
              </p>

              <!-- OTP 6-Digit input -->
              <div class="relative max-w-xs mx-auto pt-sm">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">6-DIGIT VERIFICATION CODE</label>
                <input v-model="otpInput" type="text" maxlength="6" placeholder="e.g. 123456"
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-center text-on-surface font-mono font-bold text-lg focus:border-secondary outline-none transition-all tracking-widest" />
              </div>

              <!-- Submit OTP Code -->
              <button type="submit" :disabled="loading || otpInput.trim().length !== 6"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
                <span>{{ loading ? 'Verifying OTP...' : 'Activate My Account' }}</span>
              </button>

              <!-- Resend code drawer -->
              <div class="text-xs text-on-surface-variant pt-sm">
                Didn't get the code?
                <button v-if="resendCooldown === 0" @click="resendOtp" type="button"
                  class="text-primary font-bold hover:underline cursor-pointer bg-transparent border-none p-0 inline">
                  Resend Code
                </button>
                <span v-else class="text-on-surface-variant/70 font-semibold font-mono">
                  Resend available in {{ resendCooldown }}s
                </span>
              </div>
              
              <!-- Quick back button -->
              <div class="pt-xs">
                <button @click="viewMode = 'login'" type="button"
                  class="text-[10px] text-on-surface-variant/80 hover:text-white cursor-pointer bg-transparent border-none">
                  ← Back to Login
                </button>
              </div>
            </div>

            <!-- Login View -->
            <div v-else-if="viewMode === 'login'" class="space-y-md animate-fade-in">
              <!-- Email Input -->
              <div class="relative">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">VIP EMAIL</label>
                <input v-model="emailInput" type="email" placeholder="crown@elite.com" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-secondary outline-none transition-all text-sm" />
              </div>

              <!-- Password Input -->
              <div class="relative">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">PASSWORD</label>
                <input v-model="passwordInput" :type="showPassword ? 'text' : 'password'" placeholder="••••••••" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-secondary outline-none transition-all text-sm pr-12 font-mono" />
                <button @click="showPassword = !showPassword" type="button"
                  class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                  <span class="material-symbols-outlined text-base">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>

              <!-- Forgot Password link -->
              <div class="text-right -mt-sm animate-fade-in">
                <button @click="viewMode = 'forgot'; passwordInput = ''" type="button"
                  class="text-[10px] text-primary font-bold hover:underline cursor-pointer bg-transparent border-none p-0 inline">
                  Forgot Password?
                </button>
              </div>

              <!-- Terms Checkbox (Simple reminder check) -->
              <div class="flex items-start gap-md pt-xs">
                <input v-model="termsAccepted" type="checkbox" id="login-terms"
                  class="mt-1 w-4 h-4 rounded border-outline-variant text-primary cursor-pointer" />
                <label for="login-terms" class="text-[11px] text-on-surface-variant leading-tight cursor-pointer">
                  I accept the <a href="#" class="text-primary hover:underline">Terms of Service</a> and confirm I am over 21.
                </label>
              </div>

              <!-- Submit Login -->
              <button type="submit" :disabled="loading"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
                <span>{{ loading ? 'Signing In...' : 'Sign In with Email' }}</span>
              </button>
            </div>

            <!-- Register View -->
            <div v-else-if="viewMode === 'register'" class="space-y-md animate-fade-in">
              <!-- Name Input -->
              <div class="relative">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">VIP NICKNAME</label>
                <input v-model="nameInput" type="text" placeholder="e.g. LuckyJack" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-secondary outline-none transition-all text-sm" />
              </div>

              <!-- Email Input -->
              <div class="relative">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">VIP EMAIL</label>
                <input v-model="emailInput" type="email" placeholder="crown@elite.com" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-secondary outline-none transition-all text-sm" />
              </div>

              <!-- Password Input -->
              <div class="relative">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">PASSWORD</label>
                <input v-model="passwordInput" :type="showPassword ? 'text' : 'password'" placeholder="Min. 6 characters" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-secondary outline-none transition-all text-sm pr-12 font-mono" />
                <button @click="showPassword = !showPassword" type="button"
                  class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                  <span class="material-symbols-outlined text-base">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>

              <!-- Terms Checkbox -->
              <div class="flex items-start gap-md pt-xs">
                <input v-model="termsAccepted" type="checkbox" id="register-terms"
                  class="mt-1 w-4 h-4 rounded border-outline-variant text-primary cursor-pointer" />
                <label for="register-terms" class="text-[11px] text-on-surface-variant leading-tight cursor-pointer">
                  I accept the <a href="#" class="text-primary hover:underline">Terms of Service</a>
                  and confirm I am over 21. I agree to receive exclusive VIP bonuses.
                </label>
              </div>

              <!-- Submit Register -->
              <button type="submit" :disabled="loading"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
                <span>{{ loading ? 'Creating Account...' : 'Sign Up with Email' }}</span>
              </button>
            </div>

            <!-- Forgot Password View -->
            <div v-else-if="viewMode === 'forgot'" class="space-y-md animate-fade-in text-center">
              <div class="w-16 h-16 rounded-full bg-[#1b152a] border border-primary/30 flex items-center justify-center mx-auto mb-sm shadow-gold">
                <span class="material-symbols-outlined text-primary text-3xl">lock_reset</span>
              </div>
              <h2 class="font-display font-bold text-xl text-on-surface">Recover VIP Password</h2>
              <p class="text-xs text-on-surface-variant leading-relaxed px-md">
                Enter your registered VIP email address below and we'll send you a 6-digit One-Time reset code.
              </p>

              <!-- Email Input -->
              <div class="relative text-left pt-sm">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">REGISTERED VIP EMAIL</label>
                <input v-model="emailInput" type="email" placeholder="crown@elite.com" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-secondary outline-none transition-all text-sm" />
              </div>

              <!-- Submit Request -->
              <button type="submit" :disabled="loading"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
                <span>{{ loading ? 'Sending Reset Code...' : 'Send Password Reset Code' }}</span>
              </button>

              <!-- Back to Login Link -->
              <div class="pt-xs">
                <button @click="viewMode = 'login'" type="button"
                  class="text-[10px] text-on-surface-variant/80 hover:text-white cursor-pointer bg-transparent border-none">
                  ← Back to Sign In
                </button>
              </div>
            </div>

            <!-- Reset Password View -->
            <div v-else-if="viewMode === 'reset'" class="space-y-md animate-fade-in text-center">
              <div class="w-16 h-16 rounded-full bg-[#1b152a] border border-primary/30 flex items-center justify-center mx-auto mb-sm shadow-gold">
                <span class="material-symbols-outlined text-primary text-3xl">lock_open</span>
              </div>
              <h2 class="font-display font-bold text-xl text-on-surface">Set New VIP Password</h2>
              <p class="text-xs text-on-surface-variant leading-relaxed px-md">
                We sent a 6-digit verification reset code to:<br />
                <strong class="text-primary font-mono">{{ emailInput }}</strong>
              </p>

              <!-- OTP 6-Digit input -->
              <div class="relative max-w-xs mx-auto pt-sm text-left">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">6-DIGIT RESET CODE</label>
                <input v-model="otpInput" type="text" maxlength="6" placeholder="e.g. 123456" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-center text-on-surface font-mono font-bold text-lg focus:border-secondary outline-none transition-all tracking-widest" />
              </div>

              <!-- New Password Input -->
              <div class="relative text-left">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">NEW SECURE PASSWORD</label>
                <input v-model="passwordInput" :type="showPassword ? 'text' : 'password'" placeholder="Min. 6 characters" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-secondary outline-none transition-all text-sm pr-12 font-mono" />
                <button @click="showPassword = !showPassword" type="button"
                  class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                  <span class="material-symbols-outlined text-base">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>

              <!-- Submit Reset -->
              <button type="submit" :disabled="loading || otpInput.trim().length !== 6 || passwordInput.length < 6"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
                <span>{{ loading ? 'Updating Password...' : 'Save New VIP Password' }}</span>
              </button>

              <!-- Resend code drawer -->
              <div class="text-xs text-on-surface-variant pt-sm">
                Didn't get the code?
                <button v-if="resendCooldown === 0" @click="handleSendForgotOtp" type="button"
                  class="text-primary font-bold hover:underline cursor-pointer bg-transparent border-none p-0 inline">
                  Resend Code
                </button>
                <span v-else class="text-on-surface-variant/70 font-semibold font-mono">
                  Resend available in {{ resendCooldown }}s
                </span>
              </div>

              <!-- Back to Sign In link -->
              <div class="pt-xs">
                <button @click="viewMode = 'login'" type="button"
                  class="text-[10px] text-on-surface-variant/80 hover:text-white cursor-pointer bg-transparent border-none">
                  ← Cancel & Back to Sign In
                </button>
              </div>
            </div>
          </form>

          <p class="text-center text-[10px] text-on-surface-variant">
            By continuing, you join 50,000+ elite players.
            <br/><span class="font-bold text-secondary uppercase tracking-wider">Play Responsibly.</span>
          </p>
        </div>
        <!-- Gold accent bar -->
        <div class="h-1 gold-gradient w-full opacity-50"></div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'

const route         = useRoute()
const router        = useRouter()
const auth          = useAuthStore()
const ui            = useUiStore()

const loading       = ref(false)
const termsAccepted = ref(false)
const showPassword  = ref(false)

// State management
const viewMode      = ref('login') // 'login' | 'register' | 'verify'

// Form Fields
const nameInput     = ref('')
const emailInput    = ref('')
const passwordInput = ref('')
const otpInput      = ref('')

// Cooldown Management
const resendCooldown= ref(0)
let resendTimer     = null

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

async function handleSubmit() {
  if (viewMode.value === 'login') {
    await loginEmail()
  } else if (viewMode.value === 'register') {
    await registerEmail()
  } else if (viewMode.value === 'verify') {
    await verifyOtpCode()
  } else if (viewMode.value === 'forgot') {
    await handleSendForgotOtp()
  } else if (viewMode.value === 'reset') {
    await handleResetPassword()
  }
}

async function loginEmail() {
  if (!termsAccepted.value) {
    ui.warning('Please accept the terms of service first.')
    return
  }
  if (!emailInput.value.trim() || !passwordInput.value) {
    ui.warning('Please enter both email and password.')
    return
  }

  loading.value = true
  try {
    const { data } = await api.post('/auth/login', {
      email: emailInput.value.trim(),
      password: passwordInput.value
    })

    if (data.pendingVerification) {
      ui.success('Verification OTP code sent to your email!')
      viewMode.value = 'verify'
      startResendCooldown()
    } else {
      auth.setToken(data.token)
      auth.user = data.user
      ui.success(`Welcome back, ${data.user.name}!`)
      const redirect = route.query.redirect || '/'
      router.push(redirect)
    }
  } catch (e) {
    ui.error(e.response?.data?.message || 'Invalid email or password.')
  } finally {
    loading.value = false
  }
}

async function registerEmail() {
  if (!termsAccepted.value) {
    ui.warning('Please accept the terms of service first.')
    return
  }
  if (!nameInput.value.trim()) {
    ui.warning('Please choose a VIP nickname.')
    return
  }
  if (!emailInput.value.trim() || !passwordInput.value) {
    ui.warning('Please provide an email and password.')
    return
  }
  if (passwordInput.value.length < 6) {
    ui.warning('Password must be at least 6 characters.')
    return
  }

  loading.value = true
  try {
    const { data } = await api.post('/auth/register', {
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      password: passwordInput.value
    })

    ui.success('Verification OTP code sent to your email!')
    viewMode.value = 'verify'
    startResendCooldown()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to create account.')
  } finally {
    loading.value = false
  }
}

async function verifyOtpCode() {
  if (otpInput.value.trim().length !== 6) {
    ui.warning('Please enter the 6-digit OTP verification code.')
    return
  }

  loading.value = true
  try {
    const { data } = await api.post('/auth/verify-otp', {
      email: emailInput.value.trim(),
      otp: otpInput.value.trim()
    })

    auth.setToken(data.token)
    auth.user = data.user
    ui.success(`Registration complete! Welcome, ${data.user.name}!`)
    const redirect = route.query.redirect || '/'
    router.push(redirect)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Invalid or expired OTP code.')
  } finally {
    loading.value = false
  }
}

async function resendOtp() {
  try {
    await api.post('/auth/resend-otp', {
      email: emailInput.value.trim()
    })
    ui.success('Verification OTP code resent successfully!')
    startResendCooldown()
  } catch (e) {
    ui.error('Failed to resend verification code.')
  }
}

function startResendCooldown() {
  resendCooldown.value = 60
  if (resendTimer) clearInterval(resendTimer)
  resendTimer = setInterval(() => {
    if (resendCooldown.value > 0) {
      resendCooldown.value--
    } else {
      clearInterval(resendTimer)
    }
  }, 1000)
}

async function handleSendForgotOtp() {
  if (!emailInput.value.trim()) {
    ui.warning('Please enter your VIP email address.')
    return
  }

  loading.value = true
  try {
    const { data } = await api.post('/auth/forgot-password', {
      email: emailInput.value.trim()
    })
    ui.success(data.message || 'OTP reset code sent successfully!')
    viewMode.value = 'reset'
    otpInput.value = ''
    passwordInput.value = ''
    startResendCooldown()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to send password reset code.')
  } finally {
    loading.value = false
  }
}

async function handleResetPassword() {
  if (otpInput.value.trim().length !== 6) {
    ui.warning('Please enter the 6-digit verification code.')
    return
  }
  if (!passwordInput.value || passwordInput.value.length < 6) {
    ui.warning('Password must be at least 6 characters.')
    return
  }

  loading.value = true
  try {
    const { data } = await api.post('/auth/reset-password', {
      email: emailInput.value.trim(),
      otp: otpInput.value.trim(),
      password: passwordInput.value
    })
    ui.success(data.message || 'Password reset successfully!')
    viewMode.value = 'login'
    passwordInput.value = ''
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to reset password.')
  } finally {
    loading.value = false
  }
}

onUnmounted(() => {
  if (resendTimer) clearInterval(resendTimer)
})
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
