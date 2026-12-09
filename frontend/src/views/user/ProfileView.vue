<template>
  <AppLayout>
    <header class="mb-xl">
      <h1 class="font-display font-bold text-5xl text-on-surface">Profile</h1>
      <p class="text-on-surface-variant text-lg mt-1">Your account identity and security settings.</p>
    </header>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-lg">
      <!-- Main Card -->
      <div class="lg:col-span-8">
        <section class="glass rounded-xl p-lg md:p-xl shadow-2xl relative overflow-hidden">
          <div class="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 blur-[100px] rounded-full pointer-events-none"></div>

          <!-- Loading state -->
          <div v-if="loading" class="flex flex-col items-center justify-center py-xl">
            <LoadingSpinner size="lg" color="#ffd700" />
            <p class="text-on-surface-variant mt-md">Loading profile...</p>
          </div>

          <form v-else @submit.prevent="handleSaveProfile" class="space-y-xl">
            <!-- Avatar + Identity -->
            <div class="flex flex-col sm:flex-row items-center gap-lg bg-[#150f24]/50 p-lg rounded-xl border border-outline-variant/20">
              <div @click="triggerAvatarFileInput" class="relative group cursor-pointer hover:scale-105 active:scale-95 transition-all flex-shrink-0" title="Upload a profile picture">
                <img :src="profileForm.avatar || 'https://api.dicebear.com/7.x/bottts/svg?seed=goldCrown'"
                  alt="Profile Picture"
                  class="w-24 h-24 rounded-full border-4 border-primary group-hover:border-secondary object-cover shadow-gold transition-colors" />
                <div class="absolute bottom-0 right-0 bg-primary text-on-primary p-2 rounded-full border-2 border-background shadow group-hover:bg-secondary group-hover:text-primary transition-colors">
                  <span class="material-symbols-outlined text-sm">photo_camera</span>
                </div>
                <input type="file" ref="avatarFileInput" class="hidden" accept="image/*" @change="onAvatarFileSelected" />
              </div>

              <div class="flex-1 text-center sm:text-left">
                <h2 class="font-display font-bold text-2xl text-on-surface">{{ auth.user?.name }}</h2>
                <p class="text-xs font-bold uppercase tracking-wider mt-1" :style="{ color: tierColor }">{{ auth.user?.vipTier?.replace('_',' ') }} VIP</p>
                <button type="button" @click="triggerAvatarFileInput" class="text-primary text-xs font-bold uppercase tracking-wider hover:underline cursor-pointer mt-sm">
                  Upload Picture
                </button>
              </div>
            </div>

            <!-- Identity (read-only) -->
            <div class="space-y-md">
              <div class="flex items-center gap-xs">
                <span class="material-symbols-outlined text-primary">badge</span>
                <h3 class="font-display font-semibold text-lg text-on-surface">Account Identity</h3>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-lg">
                <div class="space-y-xs">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Username</label>
                  <div class="flex items-center gap-md bg-surface-container-high border border-outline-variant/30 rounded-lg p-md">
                    <span class="material-symbols-outlined text-primary text-sm">lock</span>
                    <span class="text-on-surface font-mono text-sm truncate">{{ auth.user?.username }}</span>
                  </div>
                </div>
                <div class="space-y-xs">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Email Address</label>
                  <div class="flex items-center gap-md bg-surface-container-high border border-outline-variant/30 rounded-lg p-md">
                    <span class="material-symbols-outlined text-primary text-sm">lock</span>
                    <span class="text-on-surface text-sm truncate">{{ auth.user?.email }}</span>
                  </div>
                </div>
              </div>
              <p class="text-[10px] text-on-surface-variant/70">Your username and email are permanent and cannot be changed.</p>
            </div>

            <!-- Password Update Section -->
            <div class="border-t border-outline-variant/20 pt-lg space-y-md">
              <div class="flex items-center gap-xs">
                <span class="material-symbols-outlined text-primary">lock</span>
                <h3 class="font-display font-semibold text-lg text-on-surface">Change Password</h3>
              </div>
              <p class="text-xs text-on-surface-variant">
                {{ auth.user?.hasPassword ? 'Leave password fields blank if you do not want to change your password.' : 'Set a password to enable logging in via email and password in the future.' }}
              </p>

              <div v-if="auth.user?.hasPassword" class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Current Password</label>
                <div class="relative">
                  <input v-model="profileForm.currentPassword" :type="showCurrentPassword ? 'text' : 'password'"
                    class="input-field pr-12" />
                  <button @click="showCurrentPassword = !showCurrentPassword" type="button"
                    class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                    <span class="material-symbols-outlined text-base">{{ showCurrentPassword ? 'visibility_off' : 'visibility' }}</span>
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-lg">
                <div class="space-y-xs">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">New Password</label>
                  <div class="relative">
                    <input v-model="profileForm.password" :type="showNewPassword ? 'text' : 'password'"
                      class="input-field pr-12" />
                    <button @click="showNewPassword = !showNewPassword" type="button"
                      class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                      <span class="material-symbols-outlined text-base">{{ showNewPassword ? 'visibility_off' : 'visibility' }}</span>
                    </button>
                  </div>
                  <p class="text-[10px] text-on-surface-variant/70 mt-1">Min. 8 characters, a letter, a number, and a symbol.</p>
                </div>
                <div class="space-y-xs">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Confirm New Password</label>
                  <div class="relative">
                    <input v-model="profileForm.confirmPassword" :type="showConfirmPassword ? 'text' : 'password'"
                      class="input-field pr-12" />
                    <button @click="showConfirmPassword = !showConfirmPassword" type="button"
                      class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                      <span class="material-symbols-outlined text-base">{{ showConfirmPassword ? 'visibility_off' : 'visibility' }}</span>
                    </button>
                  </div>
                  <p v-if="profileForm.password && profileForm.confirmPassword && profileForm.password !== profileForm.confirmPassword"
                    class="text-[11px] text-error font-semibold mt-1">
                    ⚠️ Passwords do not match
                  </p>
                </div>
              </div>
            </div>

            <!-- Submit Button -->
            <div class="flex justify-end pt-lg border-t border-outline-variant/10">
              <button type="submit" :disabled="saving"
                class="btn-primary w-full md:w-auto px-xl py-md font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer">
                <span v-if="saving" class="w-4 h-4 border-2 border-on-primary border-t-transparent rounded-full animate-spin"></span>
                <span>{{ saving ? 'Saving...' : 'Save Changes' }}</span>
              </button>
            </div>
          </form>
        </section>
      </div>

      <!-- Sidebar -->
      <div class="lg:col-span-4 space-y-lg">
        <!-- Tier Card -->
        <section class="glass rounded-xl p-lg text-center flex flex-col items-center justify-center relative overflow-hidden shadow-2xl"
          :style="{ borderColor: tierColor + '55', borderWidth: '1px', borderStyle: 'solid' }">
          <div class="animate-shimmer absolute inset-0 opacity-10 pointer-events-none"></div>
          <div class="w-20 h-20 rounded-2xl overflow-hidden mb-md" :style="{ boxShadow: `0 0 20px ${tierColor}55`, border: `1px solid ${tierColor}aa` }">
            <img :src="tierBadgeUrl" :alt="`${auth.user?.vipTier} VIP badge`" class="w-full h-full object-cover" />
          </div>
          <h3 class="font-display font-bold text-2xl uppercase" :style="{ color: tierColor }">{{ auth.user?.vipTier?.replace('_',' ') }} VIP</h3>
          <p class="text-sm text-on-surface-variant mt-xs">Loyalty Status Account</p>

          <!-- Progress to next tier -->
          <div class="w-full mt-md">
            <p class="text-[11px] text-on-surface-variant mb-xs">{{ vipProgress.pointsLabel }}</p>
            <div class="w-full bg-surface-container-highest h-2 rounded-full border border-outline-variant overflow-hidden">
              <div class="h-full transition-all" :style="{ width: vipProgress.percent + '%', backgroundColor: tierColor }"></div>
            </div>
          </div>

          <div class="w-full bg-[#1b152a] p-md rounded-lg border border-outline-variant/30 text-left mt-lg text-xs space-y-sm">
            <div class="flex justify-between">
              <span class="text-on-surface-variant">Lifetime Deposits:</span>
              <span class="font-bold" :style="{ color: tierColor }">${{ (auth.user?.lifetimeDepositTotal || 0).toFixed(2) }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-on-surface-variant">Tier XP:</span>
              <span class="font-bold" :style="{ color: tierColor }">{{ (auth.user?.lifetimeXP || 0).toFixed(0) }} XP</span>
            </div>
            <div class="flex justify-between">
              <span class="text-on-surface-variant">Member Since:</span>
              <span class="font-bold text-on-surface">{{ formatDate(auth.user?.createdAt) }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-on-surface-variant">Account Status:</span>
              <span class="font-bold text-primary capitalize">{{ auth.user?.status }}</span>
            </div>
          </div>
          <router-link to="/tiers" class="text-xs font-bold uppercase hover:underline mt-md inline-block" :style="{ color: tierColor }">View Tiers &rarr;</router-link>
        </section>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import { useTiers } from '@/composables/useTiers'

const auth = useAuthStore()
const ui = useUiStore()

const loading = ref(false)
const saving = ref(false)
const avatarFileInput = ref(null)
const showCurrentPassword = ref(false)
const showNewPassword = ref(false)
const showConfirmPassword = ref(false)

const profileForm = ref({
  avatar: '',
  currentPassword: '',
  password: '',
  confirmPassword: ''
})

function loadUserData() {
  if (auth.user) {
    profileForm.value.avatar = auth.user.avatar || ''
    profileForm.value.currentPassword = ''
    profileForm.value.password = ''
    profileForm.value.confirmPassword = ''
  }
}

function validatePasswordComplexity(password) {
  if (password.length < 8) return 'Password must be at least 8 characters long.'
  if (!/[a-zA-Z]/.test(password)) return 'Password must contain at least one letter.'
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number.'
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must contain at least one special character.'
  return null
}

onMounted(() => {
  loadUserData()
})

function triggerAvatarFileInput() {
  if (avatarFileInput.value) {
    avatarFileInput.value.click()
  }
}

function onAvatarFileSelected(event) {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 10 * 1024 * 1024) {
    ui.error('Image must be less than 10MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => {
    profileForm.value.avatar = e.target.result // base64
  }
  reader.readAsDataURL(file)
}

async function handleSaveProfile() {
  saving.value = true
  try {
    const payload = {
      avatar: profileForm.value.avatar
    }

    if (profileForm.value.password.trim()) {
      const passwordError = validatePasswordComplexity(profileForm.value.password)
      if (passwordError) {
        ui.warning(passwordError)
        saving.value = false
        return
      }
      if (profileForm.value.password !== profileForm.value.confirmPassword) {
        ui.warning('Passwords do not match.')
        saving.value = false
        return
      }
      if (auth.user?.hasPassword && !profileForm.value.currentPassword) {
        ui.warning('Current password is required to set a new one.')
        saving.value = false
        return
      }
      payload.password = profileForm.value.password
      payload.confirmPassword = profileForm.value.confirmPassword
      if (profileForm.value.currentPassword) {
        payload.currentPassword = profileForm.value.currentPassword
      }
    }

    const { data } = await api.patch('/users/profile', payload)
    // Changing the password invalidates the old token server-side, so a fresh
    // one is issued for this session — apply it before fetchMe() or the
    // very next request would fail and silently log the user out.
    if (data.token) auth.setToken(data.token)
    await auth.fetchMe() // refresh state
    loadUserData() // reset inputs
    ui.success('Profile updated successfully!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to update profile')
  } finally {
    saving.value = false
  }
}

const { ensureTiersLoaded, computeTierProgress, getTierColor } = useTiers()
ensureTiersLoaded()

const tierColor = computed(() => getTierColor(auth.user?.vipTier))
// Source badges are 1024x1024 originals -- without a resize transform,
// Cloudinary served that full resolution for a badge that only ever
// displays at 80px (w-20 h-20 above).
const tierBadgeUrl = computed(() => `https://res.cloudinary.com/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/image/upload/w_180,c_fill,ar_1:1,f_auto,q_auto/tier_badges/${auth.user?.vipTier || 'bronze'}.png`)

const vipProgress = computed(() => {
  const progress = computeTierProgress(auth.user?.vipTier || 'bronze', auth.user?.lifetimeXP || 0)
  if (progress.isMaxTier || !progress.nextTier) {
    return { pointsLabel: progress.isMaxTier ? 'Maximum Tier Reached' : '', percent: progress.percent }
  }
  return {
    pointsLabel: `${progress.amountNeeded.toFixed(0)} XP to ${progress.nextTier.label}`,
    percent: progress.percent
  }
})

function formatDate(dateStr) {
  if (!dateStr) return 'N/A'
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}
</script>
