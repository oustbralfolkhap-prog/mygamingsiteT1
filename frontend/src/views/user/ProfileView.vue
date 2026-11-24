<template>
  <AppLayout>
    <header class="mb-xl">
      <h1 class="font-display font-bold text-5xl text-on-surface">VIP Profile</h1>
      <p class="text-on-surface-variant text-lg mt-1">Review and manage your personal VIP credentials and preferences.</p>
    </header>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-lg">
      <!-- Edit Profile Card -->
      <div class="lg:col-span-8">
        <section class="glass rounded-xl p-lg shadow-2xl relative overflow-hidden">
          <div class="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 blur-[100px] rounded-full pointer-events-none"></div>
          
          <div class="flex items-center gap-3 mb-lg">
            <span class="material-symbols-outlined text-primary">account_circle</span>
            <h2 class="font-display font-semibold text-2xl text-on-surface">Personal Information</h2>
          </div>

          <!-- Loading state -->
          <div v-if="loading" class="flex flex-col items-center justify-center py-xl">
            <LoadingSpinner size="lg" color="#ffd700" />
            <p class="text-on-surface-variant mt-md">Loading VIP profile...</p>
          </div>

          <form v-else @submit.prevent="handleSaveProfile" class="space-y-lg">
            <!-- Avatar Section -->
            <div class="flex flex-col md:flex-row items-center gap-lg bg-[#150f24]/50 p-lg rounded-xl border border-outline-variant/20 mb-xl">
              <!-- Avatar Preview -->
              <div @click="triggerAvatarFileInput" class="relative group cursor-pointer hover:scale-105 active:scale-95 transition-all" title="Upload custom profile picture">
                <img :src="profileForm.avatar || 'https://api.dicebear.com/7.x/bottts/svg?seed=goldCrown'"
                  alt="Profile Preview"
                  class="w-24 h-24 rounded-full border-4 border-primary group-hover:border-secondary object-cover shadow-gold transition-colors" />
                <div class="absolute bottom-0 right-0 bg-primary text-on-primary p-2 rounded-full border-2 border-background shadow group-hover:bg-secondary group-hover:text-primary transition-colors">
                  <span class="material-symbols-outlined text-sm">photo_camera</span>
                </div>
                <input type="file" ref="avatarFileInput" class="hidden" accept="image/*" @change="onAvatarFileSelected" />
              </div>

              <!-- Avatar Details & Presets -->
              <div class="flex-1 space-y-md w-full">
                <div>
                  <h3 class="text-sm font-bold text-on-surface uppercase tracking-wider">VIP Avatar</h3>
                  <p class="text-xs text-on-surface-variant mt-0.5">Click the image to upload a file, or select a preset below.</p>
                </div>

                <!-- Presets Grid -->
                <div class="grid grid-cols-6 gap-sm max-w-sm">
                  <button v-for="av in avatarPresets" :key="av.name" type="button" @click="profileForm.avatar = av.url"
                    class="relative aspect-square rounded-full border-2 overflow-hidden hover:scale-105 active:scale-95 transition-all cursor-pointer"
                    :class="profileForm.avatar === av.url ? 'border-primary shadow-gold' : 'border-outline-variant/30 hover:border-primary/50'">
                    <img :src="av.url" :alt="av.name" class="w-full h-full object-cover" />
                  </button>
                </div>

                <!-- Custom URL -->
                <div class="space-y-xs">
                  <label class="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block">Custom Avatar URL</label>
                  <input v-model="profileForm.avatar" placeholder="https://example.com/avatar.jpg" 
                    class="w-full bg-[#0F0A1A] border border-outline-variant rounded-lg p-sm text-xs text-on-surface outline-none focus:border-primary transition-all font-mono" />
                </div>
              </div>
            </div>

            <!-- Profile Info Fields -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-lg">
              <!-- Full Display Name -->
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Display Name</label>
                <input v-model="profileForm.name" placeholder="VIP Display Name" required
                  class="input-field" />
              </div>

              <!-- Username -->
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Username</label>
                <div class="flex items-center gap-md bg-surface-container-high border border-outline-variant/30 rounded-lg p-md">
                  <span class="material-symbols-outlined text-primary text-sm">lock</span>
                  <input :value="profileForm.username" readonly
                    class="bg-transparent border-none flex-1 text-on-surface outline-none cursor-default font-mono" />
                </div>
                <p class="text-[10px] text-on-surface-variant/70">Your unique VIP username is locked and cannot be changed.</p>
              </div>

              <!-- First Name -->
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">First Name</label>
                <input v-model="profileForm.firstName" placeholder="Your First Name"
                  class="input-field" />
              </div>

              <!-- Last Name -->
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Last Name</label>
                <input v-model="profileForm.lastName" placeholder="Your Last Name"
                  class="input-field" />
              </div>

              <!-- Age -->
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Age</label>
                <input v-model.number="profileForm.age" type="number" placeholder="Must be 18 or older"
                  class="input-field" />
              </div>

              <!-- Gender -->
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Gender</label>
                <select v-model="profileForm.gender"
                  class="input-field bg-[#0F0A1A]">
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Prefer Not To Say">Prefer Not To Say</option>
                </select>
              </div>
            </div>

            <!-- Email (Read Only) -->
            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Email Address (Permanent)</label>
              <input :value="profileForm.email" readonly disabled
                class="input-field bg-surface-container-high text-on-surface-variant cursor-not-allowed opacity-70" />
              <p class="text-[10px] text-primary/70">✔ Verified Account via {{ auth.user?.authProvider === 'google' ? 'Google OAuth' : 'Email Otp Verification' }}</p>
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
                <input v-model="profileForm.currentPassword" type="password" placeholder="Required to change your password"
                  class="input-field" />
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-lg">
                <div class="space-y-xs">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">New Password</label>
                  <input v-model="profileForm.password" type="password" placeholder="Min. 8 chars, a letter, a number, a symbol"
                    class="input-field" />
                </div>
                <div class="space-y-xs">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Confirm New Password</label>
                  <input v-model="profileForm.confirmPassword" type="password" placeholder="Confirm new password"
                    class="input-field" />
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
                <span>{{ saving ? 'Saving Profile...' : 'Save Changes' }}</span>
              </button>
            </div>
          </form>
        </section>
      </div>

      <!-- VIP Level Card -->
      <div class="lg:col-span-4 space-y-lg">
        <!-- Card 1: VIP Tier Details -->
        <section class="glass rounded-xl p-lg text-center flex flex-col items-center justify-center relative overflow-hidden shadow-2xl">
          <div class="animate-shimmer absolute inset-0 opacity-10 pointer-events-none"></div>
          <div class="w-24 h-24 gold-gradient rounded-full flex items-center justify-center mb-md shadow-gold">
            <span class="material-symbols-outlined text-on-primary text-5xl" style="font-variation-settings:'FILL' 1">workspace_premium</span>
          </div>
          <h3 class="font-display font-bold text-3xl text-primary uppercase">{{ auth.user?.vipTier?.replace('_',' ') }} VIP</h3>
          <p class="text-sm text-on-surface-variant mt-md">Loyalty Status Account</p>
          <div class="w-full bg-[#1b152a] p-md rounded-lg border border-outline-variant/30 text-left mt-lg text-xs space-y-sm">
            <div class="flex justify-between">
              <span class="text-on-surface-variant">Lifetime Deposits:</span>
              <span class="font-bold text-primary">${{ (auth.user?.lifetimeDepositTotal || 0).toFixed(2) }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-on-surface-variant">Email Provider:</span>
              <span class="font-bold text-on-surface capitalize">{{ auth.user?.authProvider }}</span>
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
          <router-link to="/tiers" class="text-primary text-xs font-bold uppercase hover:underline mt-md inline-block">View VIP Tiers &rarr;</router-link>
        </section>

        <!-- Card 2: Security Information -->
        <section class="glass rounded-xl p-lg border border-outline-variant/30 flex items-start gap-md shadow-lg">
          <div class="p-2 bg-error-container text-on-error-container rounded-lg flex-shrink-0">
            <span class="material-symbols-outlined">shield</span>
          </div>
          <div>
            <h4 class="font-display font-semibold text-lg text-on-surface mb-xs">Profile Security</h4>
            <p class="text-on-surface-variant text-sm leading-relaxed">
              Ensure your details match your legal payout identity (Chime/PayPal tag name). Discrepancies in first/last names could delay withdrawal approvals.
            </p>
          </div>
        </section>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'

const auth = useAuthStore()
const ui = useUiStore()

const loading = ref(false)
const saving = ref(false)
const avatarFileInput = ref(null)

const profileForm = ref({
  name: '',
  username: '',
  firstName: '',
  lastName: '',
  age: null,
  gender: '',
  email: '',
  avatar: '',
  currentPassword: '',
  password: '',
  confirmPassword: ''
})

const avatarPresets = [
  { name: 'VIP Crown', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=goldCrown' },
  { name: 'Diamond Jack', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=diamond' },
  { name: 'Ace Ace', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=ace' },
  { name: 'Royal Star', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=star' },
  { name: 'Tiger Streak', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=tiger' },
  { name: 'Fire Dragon', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=dragon' }
]

function loadUserData() {
  if (auth.user) {
    profileForm.value.name = auth.user.name || ''
    profileForm.value.username = auth.user.username || ''
    profileForm.value.firstName = auth.user.firstName || ''
    profileForm.value.lastName = auth.user.lastName || ''
    profileForm.value.age = auth.user.age || null
    profileForm.value.gender = auth.user.gender || ''
    profileForm.value.email = auth.user.email || ''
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
  if (file.size > 2 * 1024 * 1024) {
    ui.error('Image must be less than 2MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => {
    profileForm.value.avatar = e.target.result // base64
  }
  reader.readAsDataURL(file)
}

async function handleSaveProfile() {
  if (!profileForm.value.name.trim()) {
    ui.warning('Display name cannot be empty.')
    return
  }
  
  if (profileForm.value.age) {
    const ageNum = Number(profileForm.value.age)
    if (isNaN(ageNum) || ageNum < 18 || ageNum >= 100) {
      ui.warning('Age must be between 18 and 99.')
      return
    }
  }

  saving.value = true
  try {
    const payload = {
      name: profileForm.value.name,
      firstName: profileForm.value.firstName,
      lastName: profileForm.value.lastName,
      age: profileForm.value.age,
      gender: profileForm.value.gender,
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
    ui.success('VIP Profile updated successfully!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to update profile')
  } finally {
    saving.value = false
  }
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A'
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}
</script>
