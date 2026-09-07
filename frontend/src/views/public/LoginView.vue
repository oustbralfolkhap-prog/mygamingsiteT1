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
        <div class="p-lg flex flex-col items-center justify-center border-b border-outline-variant/30 bg-surface-container-low/40">
          <img src="@/assets/logo.png" alt="Uptown Slots Logo" class="h-24 w-24 object-contain mb-sm" />
          <h1 class="font-display font-bold text-4xl text-primary tracking-tighter mb-xs">Uptown Slots</h1>
          <p class="text-[10px] uppercase tracking-widest text-on-surface-variant">Elite Nightlife Gaming</p>
        </div>

        <!-- Content -->
        <div class="p-lg md:p-xl space-y-lg">
          
          <div class="text-center" v-if="viewMode === 'login'">
            <h2 class="font-display font-bold text-2xl text-secondary uppercase tracking-wider mb-sm">Sign In to Lounge</h2>
            <p class="text-xs text-on-surface-variant">Log in to your elite profile and access your wallet</p>
          </div>

          <!-- Google OAuth (Always present in Login mode) -->
          <div v-if="viewMode === 'login'" class="space-y-md animate-fade-in">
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
                Sign In with Google
              </span>
            </button>

            <div class="relative flex items-center py-xs">
              <div class="flex-grow border-t border-outline-variant/20"></div>
              <span class="flex-shrink mx-md text-[10px] uppercase tracking-widest text-on-surface-variant">OR SIGN IN WITH EMAIL</span>
              <div class="flex-grow border-t border-outline-variant/20"></div>
            </div>
          </div>

          <!-- Forms -->
          <form @submit.prevent="handleSubmit" novalidate class="space-y-md">
            <!-- General Error Block -->
            <div v-if="formErrors.general" class="bg-error-container/20 border border-error/30 text-error p-md rounded-xl text-xs flex items-center gap-sm animate-fade-in text-left">
              <span class="material-symbols-outlined text-lg shrink-0">error</span>
              <span>{{ formErrors.general }}</span>
            </div>

            <!-- Email Mode (Verification code input) -->
            <div v-if="viewMode === 'verify'" class="space-y-md animate-fade-in text-center">
              <div class="w-16 h-16 rounded-full bg-[#1b152a] border border-primary/30 flex items-center justify-center mx-auto mb-sm shadow-gold">
                <span class="material-symbols-outlined text-primary text-3xl">mark_email_unread</span>
              </div>
              <h2 class="font-display font-bold text-xl text-on-surface">Verify Your Account</h2>
              <p class="text-xs text-on-surface-variant leading-relaxed px-md">
                We sent a secure One-Time Verification Code (OTP) to:
                <br /><strong class="text-primary font-mono">{{ emailInput }}</strong>
              </p>

              <!-- OTP 6-Digit input -->
              <div class="relative max-w-xs mx-auto pt-sm">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">6-DIGIT VERIFICATION CODE</label>
                <input v-model="otpInput" type="text" maxlength="6" placeholder="e.g. 123456"
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-center text-on-surface font-mono font-bold text-lg focus:border-secondary outline-none transition-all tracking-widest" />
                <p v-if="formErrors.otp" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center justify-center gap-xs">
                  <span>⚠️ {{ formErrors.otp }}</span>
                </p>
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
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">EMAIL</label>
                <input v-model="emailInput" type="email" placeholder="crown@elite.com" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-secondary outline-none transition-all text-sm" />
                <p v-if="formErrors.email" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center text-left gap-xs">
                  <span>⚠️ {{ formErrors.email }}</span>
                </p>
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
                <p v-if="formErrors.password" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center text-left gap-xs">
                  <span>⚠️ {{ formErrors.password }}</span>
                </p>
              </div>

              <!-- Forgot Password link -->
              <div class="text-right -mt-sm animate-fade-in">
                <button @click="viewMode = 'forgot'; passwordInput = ''; confirmPasswordInput = ''; formErrors = { email: '', password: '', confirmPassword: '', otp: '', general: '' }" type="button"
                  class="text-[10px] text-primary font-bold hover:underline cursor-pointer bg-transparent border-none p-0 inline">
                  Forgot Password?
                </button>
              </div>

              <!-- Submit Login -->
              <button type="submit" :disabled="loading"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
                <span>{{ loading ? 'Signing In...' : 'Sign In with Email' }}</span>
              </button>
            </div>

            <!-- Forgot Password View -->
            <div v-else-if="viewMode === 'forgot'" class="space-y-md animate-fade-in text-center">
              <div class="w-16 h-16 rounded-full bg-[#1b152a] border border-primary/30 flex items-center justify-center mx-auto mb-sm shadow-gold">
                <span class="material-symbols-outlined text-primary text-3xl">lock_reset</span>
              </div>
              <h2 class="font-display font-bold text-xl text-on-surface">Recover Password</h2>
              <p class="text-xs text-on-surface-variant leading-relaxed px-md">
                Enter your registered email address below and we'll send you a 6-digit One-Time reset code.
              </p>

              <!-- Email Input -->
              <div class="relative text-left pt-sm">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">REGISTERED EMAIL</label>
                <input v-model="emailInput" type="email" placeholder="crown@elite.com" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-secondary outline-none transition-all text-sm" />
                <p v-if="formErrors.email" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                  <span>⚠️ {{ formErrors.email }}</span>
                </p>
              </div>

              <!-- Submit Request -->
              <button type="submit" :disabled="loading"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
                <span>{{ loading ? 'Sending Reset Code...' : 'Send Password Reset Code' }}</span>
              </button>

              <!-- Back to Login Link -->
              <div class="pt-xs">
                <button @click="viewMode = 'login'; formErrors = { email: '', password: '', confirmPassword: '', otp: '', general: '' }" type="button"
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
              <h2 class="font-display font-bold text-xl text-on-surface">Set New Password</h2>
              <p class="text-xs text-on-surface-variant leading-relaxed px-md">
                We sent a 6-digit verification reset code to:<br />
                <strong class="text-primary font-mono">{{ emailInput }}</strong>
              </p>

              <!-- OTP 6-Digit input -->
              <div class="relative max-w-xs mx-auto pt-sm text-left">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">6-DIGIT RESET CODE</label>
                <input v-model="otpInput" type="text" maxlength="6" placeholder="e.g. 123456" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-center text-on-surface font-mono font-bold text-lg focus:border-secondary outline-none transition-all tracking-widest" />
                <p v-if="formErrors.otp" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center justify-center gap-xs">
                  <span>⚠️ {{ formErrors.otp }}</span>
                </p>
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
                <p v-if="formErrors.password" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                  <span>⚠️ {{ formErrors.password }}</span>
                </p>
              </div>

              <!-- Confirm Password Input -->
              <div class="relative text-left">
                <label class="absolute -top-2 left-3 bg-[#0F0A1A] px-1.5 text-[10px] text-primary uppercase font-bold tracking-wider">CONFIRM PASSWORD</label>
                <input v-model="confirmPasswordInput" :type="showPassword ? 'text' : 'password'" placeholder="Repeat password" required
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-secondary outline-none transition-all text-sm pr-12 font-mono" />
                <button @click="showPassword = !showPassword" type="button"
                  class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                  <span class="material-symbols-outlined text-base">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
                <p v-if="formErrors.confirmPassword" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                  <span>⚠️ {{ formErrors.confirmPassword }}</span>
                </p>
                <p v-else-if="passwordInput && confirmPasswordInput && passwordInput !== confirmPasswordInput"
                  class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                  <span>⚠️ Passwords do not match</span>
                </p>
              </div>

              <!-- Submit Reset -->
              <button type="submit" :disabled="loading || otpInput.trim().length !== 6 || passwordInput.length < 6 || passwordInput !== confirmPasswordInput"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
                <span>{{ loading ? 'Updating Password...' : 'Save New Password' }}</span>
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
                <button @click="viewMode = 'login'; formErrors = { email: '', password: '', confirmPassword: '', otp: '', general: '' }" type="button"
                  class="text-[10px] text-on-surface-variant/80 hover:text-white cursor-pointer bg-transparent border-none">
                  ← Cancel & Back to Sign In
                </button>
              </div>
            </div>
          </form>

          <!-- Create VIP Account link -->
          <div v-if="viewMode === 'login'" class="text-center pt-md border-t border-outline-variant/10">
            <span class="text-xs text-on-surface-variant mr-xs">New to Uptown Slots?</span>
            <router-link :to="{ path: '/register', query: { redirect: route.query.redirect } }" class="text-xs text-primary font-bold hover:underline no-underline uppercase tracking-wider">
              Create Account
            </router-link>
          </div>

          <p class="text-center text-[10px] text-on-surface-variant">
            By continuing, you agree to our Terms of Service.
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

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


const route         = useRoute()
const router        = useRouter()
const auth          = useAuthStore()
const ui            = useUiStore()
const adminUrl      = import.meta.env.VITE_ADMIN_URL || 'http://localhost:5174'

const loading       = ref(false)
const termsAccepted = ref(true)
const showPassword  = ref(false)

// State management
const viewMode      = ref('login') // 'login' | 'verify' | 'forgot' | 'reset'

// Form Fields
const emailInput           = ref('')
const passwordInput        = ref('')
const confirmPasswordInput = ref('')
const otpInput             = ref('')

const formErrors = ref({
  email: '',
  password: '',
  confirmPassword: '',
  otp: '',
  general: ''
})

// Cooldown Management
const resendCooldown= ref(0)
let resendTimer     = null

function loginGoogle() {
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
  } else if (viewMode.value === 'verify') {
    await verifyOtpCode()
  } else if (viewMode.value === 'forgot') {
    await handleSendForgotOtp()
  } else if (viewMode.value === 'reset') {
    await handleResetPassword()
  }
}

async function loginEmail() {
  formErrors.value = {
    email: '',
    password: '',
    confirmPassword: '',
    otp: '',
    general: ''
  }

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

  if (hasErrors) {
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
      if (auth.isStaff) {
        window.location.href = adminUrl
      } else {
        const redirect = route.query.redirect || '/'
        router.push(redirect)
      }
    }
  } catch (e) {
    const errMsg = e.response?.data?.message || 'Invalid email or password.'
    if (errMsg.toLowerCase().includes('email')) {
      formErrors.value.email = errMsg
    } else if (errMsg.toLowerCase().includes('password')) {
      formErrors.value.password = errMsg
    } else {
      formErrors.value.general = errMsg
    }
  } finally {
    loading.value = false
  }
}

async function verifyOtpCode() {
  formErrors.value = {
    email: '',
    password: '',
    confirmPassword: '',
    otp: '',
    general: ''
  }

  if (otpInput.value.trim().length !== 6) {
    formErrors.value.otp = 'Please enter the 6-digit OTP verification code.'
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
    if (auth.isStaff) {
      window.location.href = adminUrl
    } else {
      const redirect = route.query.redirect || '/'
      router.push(redirect)
    }
  } catch (e) {
    formErrors.value.otp = e.response?.data?.message || 'Invalid or expired OTP code.'
  } finally {
    loading.value = false
  }
}

async function resendOtp() {
  formErrors.value.general = ''
  try {
    await api.post('/auth/resend-otp', {
      email: emailInput.value.trim()
    })
    ui.success('Verification OTP code resent successfully!')
    startResendCooldown()
  } catch (e) {
    formErrors.value.general = 'Failed to resend verification code.'
  }
}

function startResendCooldown() {
  resendCooldown.value = 30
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
  formErrors.value = {
    email: '',
    password: '',
    confirmPassword: '',
    otp: '',
    general: ''
  }

  if (!emailInput.value.trim()) {
    formErrors.value.email = 'Please enter your email address.'
    return
  } else if (!emailRegex.test(emailInput.value.trim())) {
    formErrors.value.email = 'Please enter a valid email address.'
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
    confirmPasswordInput.value = ''
    startResendCooldown()
  } catch (e) {
    formErrors.value.email = e.response?.data?.message || 'Failed to send password reset code.'
  } finally {
    loading.value = false
  }
}

async function handleResetPassword() {
  formErrors.value = {
    email: '',
    password: '',
    confirmPassword: '',
    otp: '',
    general: ''
  }

  let hasErrors = false
  if (otpInput.value.trim().length !== 6) {
    formErrors.value.otp = 'Please enter the 6-digit verification code.'
    hasErrors = true
  }
  if (!passwordInput.value || passwordInput.value.length < 6) {
    formErrors.value.password = 'Password must be at least 6 characters.'
    hasErrors = true
  }
  if (passwordInput.value !== confirmPasswordInput.value) {
    formErrors.value.confirmPassword = 'Passwords do not match.'
    hasErrors = true
  }

  if (hasErrors) {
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
    confirmPasswordInput.value = ''
  } catch (e) {
    const errMsg = e.response?.data?.message || 'Failed to reset password.'
    if (errMsg.toLowerCase().includes('code') || errMsg.toLowerCase().includes('otp')) {
      formErrors.value.otp = errMsg
    } else {
      formErrors.value.general = errMsg
    }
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
