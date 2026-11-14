<template>
  <div class="min-h-screen bg-background flex items-center justify-center overflow-hidden relative">
    <!-- Atmospheric Background: a blurred, dark-overlaid collage of the same
         game cover art shown elsewhere on the site -- thematic texture, not
         a distraction from the form (see getGameCover callers in Home/Games/
         GameDetailView for the same asset source). -->
    <div class="fixed inset-0 z-0 overflow-hidden">
      <div class="w-full h-full" style="background: radial-gradient(ellipse at center, #1A122B 0%, #16130B 70%)"></div>
      <div class="absolute inset-0 grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1 scale-110" style="filter: blur(18px);">
        <img v-for="(id, i) in collageCovers" :key="i" :src="getGameCover(id)" loading="lazy" alt=""
          class="w-full aspect-square object-cover" />
      </div>
      <div class="absolute inset-0" style="background: radial-gradient(ellipse at center, rgba(15,10,26,0.80) 0%, rgba(15,10,26,0.94) 55%, #0F0A1A 100%)"></div>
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
          
          <div class="text-center">
            <h2 class="font-display font-bold text-2xl text-secondary uppercase tracking-wider mb-sm">Create Account</h2>
            <p class="text-xs text-on-surface-variant">Establish your elite player profile and start winning</p>
          </div>

          <!-- Feature Grid -->
          <div class="grid grid-cols-2 gap-sm animate-fade-in">
            <div class="bg-surface-container-low/30 p-sm rounded-lg border border-outline-variant/20 flex flex-col items-center text-center">
              <div class="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center mb-xs">
                <span class="material-symbols-outlined text-primary text-lg" style="font-variation-settings:'FILL' 1">redeem</span>
              </div>
              <span class="text-[10px] font-bold text-primary uppercase tracking-wider">FREE SPINS</span>
              <p class="text-[10px] text-on-surface-variant mt-xs">On registration</p>
            </div>
            <div class="bg-surface-container-low/30 p-sm rounded-lg border border-outline-variant/20 flex flex-col items-center text-center">
              <div class="w-8 h-8 rounded-full bg-secondary/15 flex items-center justify-center mb-xs">
                <span class="material-symbols-outlined text-secondary text-lg" style="font-variation-settings:'FILL' 1">leaderboard</span>
              </div>
              <span class="text-[10px] font-bold text-secondary uppercase tracking-wider">GLOBAL STATS</span>
              <p class="text-[10px] text-on-surface-variant mt-xs">Track every win</p>
            </div>
          </div>

          <!-- Google OAuth (Always present in Register modes) -->
          <div v-if="viewMode !== 'verify'" class="space-y-md animate-fade-in">
            <button @click="loginGoogle"
              :disabled="loading"
              class="w-full bg-white text-[#1F1F1F] py-md px-lg rounded-xl font-medium flex items-center justify-center gap-md border border-[#747775]
                     hover:bg-[#f8f8f8] active:scale-95 transition-all shadow-sm disabled:opacity-50 cursor-pointer">
              <svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.52 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.44c-.28 1.48-1.13 2.73-2.4 3.58v2.84h3.86c2.26-2.08 3.62-5.16 3.62-8.66z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-2.84c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v2.93C3.26 21.3 7.31 24 12 24z"/>
                <path fill="#FBBC05" d="M5.27 14.45c-.24-.72-.38-1.49-.38-2.28s.14-1.56.38-2.28V6.96H1.29A11.94 11.94 0 000 12.17c0 1.93.46 3.76 1.29 5.38l3.98-3.1z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.63l3.98 3.1c.95-2.85 3.6-4.98 6.73-4.98z"/>
              </svg>
              <span class="text-base font-medium">
                Sign up with Google
              </span>
            </button>

            <div class="relative flex items-center py-xs">
              <div class="flex-grow border-t border-outline-variant/20"></div>
              <span class="flex-shrink mx-md text-[10px] uppercase tracking-widest text-on-surface-variant">OR REGISTER WITH EMAIL</span>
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
              <span class="flex items-center justify-center gap-xs text-[10px] font-bold text-primary uppercase tracking-widest">
                <span class="material-symbols-outlined text-sm">shield</span> Two-Factor Auth
              </span>
              <h2 class="font-display font-bold text-xl text-on-surface -mt-xs">Security Verification</h2>
              <p class="text-xs text-on-surface-variant leading-relaxed px-md">
                We sent a 6-digit verification code to
                <br />
                <span class="inline-flex items-center gap-xs mt-1 bg-[#1b152a] border border-outline-variant/30 rounded-full px-md py-1">
                  <strong class="text-primary font-mono">{{ emailInput }}</strong>
                </span>
              </p>

              <!-- OTP 6-Digit input -->
              <div class="pt-sm">
                <p class="text-[10px] text-on-surface-variant uppercase tracking-widest font-bold mb-sm">Enter 6-Digit Verification Code</p>
                <OtpInput v-model="otpInput" />
                <p v-if="formErrors.otp" class="text-[10px] text-error font-semibold mt-2 animate-fade-in flex items-center justify-center gap-xs">
                  <span>⚠️ {{ formErrors.otp }}</span>
                </p>
              </div>

              <!-- Submit OTP Code -->
              <button type="submit" :disabled="loading || otpInput.trim().length !== 6"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
                <span>{{ loading ? 'Verifying OTP...' : 'Activate My Account' }}</span>
                <span v-if="!loading" class="material-symbols-outlined text-lg">arrow_forward</span>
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
                <router-link to="/login"
                  class="text-[10px] text-on-surface-variant/80 hover:text-white cursor-pointer no-underline">
                  ← Cancel & Back to Sign In
                </router-link>
              </div>
            </div>

            <!-- Register View -->
            <div v-else class="space-y-md animate-fade-in">
              <!-- First & Last Name Grid -->
              <div class="grid grid-cols-2 gap-md">
                <div>
                  <div class="relative">
                    <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">person</span>
                    <input v-model="firstNameInput" type="text" placeholder="First Name" required
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm" />
                  </div>
                  <p v-if="formErrors.firstName" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                    <span>⚠️ {{ formErrors.firstName }}</span>
                  </p>
                </div>
                <div>
                  <div class="relative">
                    <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">person</span>
                    <input v-model="lastNameInput" type="text" placeholder="Last Name" required
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm" />
                  </div>
                  <p v-if="formErrors.lastName" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                    <span>⚠️ {{ formErrors.lastName }}</span>
                  </p>
                </div>
              </div>

              <!-- Age & Gender Grid -->
              <div class="grid grid-cols-2 gap-md">
                <div>
                  <div class="relative">
                    <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">calendar_today</span>
                    <input v-model.number="ageInput" type="number" min="18" max="99" placeholder="Age" required
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm" />
                  </div>
                  <p v-if="formErrors.age" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                    <span>⚠️ {{ formErrors.age }}</span>
                  </p>
                </div>
                <div>
                  <div class="relative">
                    <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">wc</span>
                    <select v-model="genderInput" required
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm appearance-none cursor-pointer">
                      <option value="" disabled selected>Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Prefer Not To Say">Prefer Not To Say</option>
                    </select>
                  </div>
                  <p v-if="formErrors.gender" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                    <span>⚠️ {{ formErrors.gender }}</span>
                  </p>
                </div>
              </div>

              <!-- Username Input -->
              <div>
                <div class="relative">
                  <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">alternate_email</span>
                  <input v-model="usernameInput" type="text" placeholder="Username" required
                    class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm" />
                </div>
                <p v-if="formErrors.username" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                  <span>⚠️ {{ formErrors.username }}</span>
                </p>
              </div>

              <!-- Email Input -->
              <div>
                <div class="relative">
                  <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">mail</span>
                  <input v-model="emailInput" type="email" placeholder="Email Address" required
                    class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm" />
                </div>
                <p v-if="formErrors.email" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                  <span>⚠️ {{ formErrors.email }}</span>
                </p>
              </div>

              <!-- Password Input -->
              <div>
                <div class="relative">
                  <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">lock</span>
                  <input v-model="passwordInput" :type="showPassword ? 'text' : 'password'" placeholder="Password (min. 6 characters)" required
                    class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm pr-12 font-mono" />
                  <button @click="showPassword = !showPassword" type="button"
                    class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                    <span class="material-symbols-outlined text-base">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                  </button>
                </div>
                <p v-if="formErrors.password" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                  <span>⚠️ {{ formErrors.password }}</span>
                </p>
              </div>

              <!-- Confirm Password Input -->
              <div>
                <div class="relative">
                  <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">lock</span>
                  <input v-model="confirmPasswordInput" :type="showPassword ? 'text' : 'password'" placeholder="Confirm Password" required
                    class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm pr-12 font-mono" />
                </div>
                <p v-if="formErrors.confirmPassword" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                  <span>⚠️ {{ formErrors.confirmPassword }}</span>
                </p>
                <p v-else-if="passwordInput && confirmPasswordInput && passwordInput !== confirmPasswordInput"
                  class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                  <span>⚠️ Passwords do not match</span>
                </p>
              </div>

              <!-- Terms / Age Confirmation -->
              <label class="flex items-start gap-sm text-[10px] text-on-surface-variant leading-relaxed cursor-pointer">
                <input v-model="termsAccepted" type="checkbox" class="mt-0.5 w-4 h-4 flex-shrink-0 accent-primary cursor-pointer" />
                <span>I confirm I am 18+ and agree to the Terms of Service.</span>
              </label>

              <!-- Submit Register -->
              <button type="submit" :disabled="loading || (passwordInput && confirmPasswordInput && passwordInput !== confirmPasswordInput)"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
                <span>{{ loading ? 'Creating Account...' : 'Claim Spins & Create Account' }}</span>
                <span v-if="!loading" class="material-symbols-outlined text-lg">arrow_forward</span>
              </button>
            </div>
          </form>

          <!-- Back to Login -->
          <div v-if="viewMode !== 'verify'" class="text-center pt-md border-t border-outline-variant/10">
            <span class="text-xs text-on-surface-variant mr-xs">Already a member?</span>
            <router-link :to="{ path: '/login', query: { redirect: route.query.redirect } }" class="text-xs text-primary font-bold hover:underline no-underline uppercase tracking-wider">
              Sign In
            </router-link>
          </div>

          <p class="text-center text-[10px] text-on-surface-variant">
            By continuing, you confirm you are 18+ and agree to our Terms of Service.
            <br/><span class="font-bold text-secondary uppercase tracking-wider">Play Responsibly.</span>
          </p>
        </div>
        <!-- Gold accent bar -->
        <div class="h-1 gold-gradient w-full opacity-50"></div>
      </div>

      <!-- Trust badges -- only claims we can actually back (real TLS
           encryption); no fabricated player counts. -->
      <div class="flex items-center justify-center gap-md mt-lg text-[10px] text-on-surface-variant">
        <span class="flex items-center gap-xs">
          <span class="material-symbols-outlined text-sm text-primary">verified_user</span> 256-Bit SSL Encrypted
        </span>
        <span class="w-1 h-1 rounded-full bg-on-surface-variant/40"></span>
        <span class="flex items-center gap-xs">
          <span class="material-symbols-outlined text-sm text-primary">shield</span> Play Responsibly
        </span>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api, { getGuestToken, clearGuestToken } from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import OtpInput from '@/components/ui/OtpInput.vue'

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Background collage: same Cloudinary cover assets used on Home/Games/
// GameDetailView, tiled + blurred behind the form (see the atmospheric
// background block above). Repeated a few times since there are only 14
// unique covers but the grid needs more tiles to fill a large screen.
const GAMES_WITH_COVERS = [
  'orion_stars', 'game_vault', 'juwa', 'juwa_2', 'game_room',
  'fire_kirin', 'cash_machine', 'panda_masters', 'vblink',
  'milkyway', 'golden_treasure', 'ultra_panda', 'vegas_sweep', 'egame', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'
]
const collageCovers = Array(3).fill(GAMES_WITH_COVERS).flat()
function getGameCover(gameId) {
  return `https://res.cloudinary.com/dc5lgryo3/image/upload/f_auto,q_auto/game_logos/${gameId}.png`
}

const route         = useRoute()
const router        = useRouter()
const auth          = useAuthStore()
const ui            = useUiStore()

const loading       = ref(false)
const showPassword  = ref(false)

// State management
const viewMode      = ref('register') // 'register' | 'verify'

// Form Fields
const firstNameInput        = ref('')
const lastNameInput         = ref('')
const ageInput              = ref('')
const genderInput           = ref('')
const usernameInput         = ref('')
const emailInput            = ref('')
const passwordInput         = ref('')
const confirmPasswordInput  = ref('')
const otpInput              = ref('')
const termsAccepted         = ref(false)

const formErrors = ref({
  firstName: '',
  lastName: '',
  age: '',
  gender: '',
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  otp: '',
  general: ''
})

// Cooldown Management
const resendCooldown= ref(0)
const resendTimer     = ref(null)

function loginGoogle() {
  loading.value = true

  let redirectPath = ''
  if (route.query.redirect) {
    redirectPath = `/auth/callback?redirect=${encodeURIComponent(route.query.redirect)}`
  }

  auth.loginWithGoogle(redirectPath, route.query.ref)
}

async function handleSubmit() {
  if (viewMode.value === 'register') {
    await registerEmail()
  } else if (viewMode.value === 'verify') {
    await verifyOtpCode()
  }
}

async function registerEmail() {
  // Reset errors
  formErrors.value = {
    firstName: '',
    lastName: '',
    age: '',
    gender: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    otp: '',
    general: ''
  }

  let hasErrors = false

  if (!firstNameInput.value.trim()) {
    formErrors.value.firstName = 'First name is required.'
    hasErrors = true
  }
  if (!lastNameInput.value.trim()) {
    formErrors.value.lastName = 'Last name is required.'
    hasErrors = true
  }
  if (ageInput.value === undefined || ageInput.value === null || ageInput.value === '') {
    formErrors.value.age = 'Age is required.'
    hasErrors = true
  } else {
    const age = parseInt(ageInput.value)
    if (isNaN(age) || age < 18 || age >= 100) {
      formErrors.value.age = 'Age must be 18 years or older and less than 100.'
      hasErrors = true
    }
  }
  if (!genderInput.value) {
    formErrors.value.gender = 'Gender is required.'
    hasErrors = true
  }
  if (!usernameInput.value.trim()) {
    formErrors.value.username = 'Username is required.'
    hasErrors = true
  }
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
  } else if (passwordInput.value.length < 6) {
    formErrors.value.password = 'Password must be at least 6 characters.'
    hasErrors = true
  }
  if (passwordInput.value !== confirmPasswordInput.value) {
    formErrors.value.confirmPassword = 'Passwords do not match.'
    hasErrors = true
  }
  if (!termsAccepted.value) {
    formErrors.value.general = 'Please confirm you are 18+ and agree to the Terms of Service to continue.'
    hasErrors = true
  }

  if (hasErrors) {
    return
  }

  loading.value = true
  try {
    const age = parseInt(ageInput.value)
    const { data } = await api.post('/auth/register', {
      firstName: firstNameInput.value.trim(),
      lastName: lastNameInput.value.trim(),
      age: age,
      gender: genderInput.value,
      username: usernameInput.value.trim(),
      email: emailInput.value.trim(),
      password: passwordInput.value,
      confirmPassword: confirmPasswordInput.value,
      referralCode: route.query.ref
    })

    ui.success('Verification OTP code sent to your email!')
    viewMode.value = 'verify'
    startResendCooldown()
  } catch (e) {
    const errMsg = e.response?.data?.message || 'Failed to create account.'

    // Map common server errors to form fields
    if (errMsg.toLowerCase().includes('username')) {
      formErrors.value.username = errMsg
    } else if (errMsg.toLowerCase().includes('email')) {
      formErrors.value.email = errMsg
    } else if (errMsg.toLowerCase().includes('age')) {
      formErrors.value.age = errMsg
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
  formErrors.value.otp = ''
  formErrors.value.general = ''

  if (otpInput.value.trim().length !== 6) {
    formErrors.value.otp = 'Please enter the 6-digit OTP verification code.'
    return
  }

  loading.value = true
  try {
    const { data } = await api.post('/auth/verify-otp', {
      email: emailInput.value.trim(),
      otp: otpInput.value.trim(),
      guestToken: getGuestToken()
    })

    clearGuestToken()
    auth.setToken(data.token)
    auth.user = data.user
    ui.success(`Registration complete! Welcome, ${data.user.name}!`)
    const redirect = route.query.redirect || '/'
    router.push(redirect)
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
  if (resendTimer.value) clearInterval(resendTimer.value)
  resendTimer.value = setInterval(() => {
    if (resendCooldown.value > 0) {
      resendCooldown.value--
    } else {
      clearInterval(resendTimer.value)
    }
  }, 1000)
}

onUnmounted(() => {
  if (resendTimer.value) clearInterval(resendTimer.value)
})
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
