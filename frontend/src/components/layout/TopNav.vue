<template>
  <header class="fixed top-[var(--install-banner-h)] w-full md:left-64 md:w-[calc(100%-16rem)] z-40 bg-background/80 backdrop-blur-xl border-b border-outline-variant shadow-md transition-[top] duration-300">
      <div class="flex justify-between items-center px-sm py-sm md:px-gutter md:py-md">
      <!-- Logo & Mobile Drawer Trigger -->
      <div class="flex items-center gap-xs sm:gap-sm">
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
      </div>

      <!-- Right Side -->
      <div class="flex items-center gap-xs sm:gap-md">
        <template v-if="auth.isLoggedIn">
          <!-- Balances (Deposit Cash and Freeplay Promo credit) -->
          <div class="flex items-center gap-xs sm:gap-md">
            <!-- Deposit Cash Wallet -->
            <div class="flex items-center gap-xs bg-[#1f1b13] px-2 py-1 sm:px-md sm:py-2 rounded-lg sm:rounded-xl border border-primary/25 shadow-gold-sm hover:scale-102 transition-transform duration-300">
              <span class="material-symbols-outlined text-primary text-xs sm:text-base" style="font-variation-settings:'FILL' 1">payments</span>
              <div class="flex flex-col leading-none">
                <span class="text-[9px] text-on-surface-variant uppercase tracking-wider font-bold mb-0.5 hidden sm:block">Deposit</span>
                <span class="text-xs sm:text-sm font-black text-primary">${{ formatBalance(auth.user?.depositBalance) }}</span>
              </div>
            </div>
            <!-- Freeplay Wallet -->
            <div class="flex items-center gap-xs bg-[#190a2e] px-2 py-1 sm:px-md sm:py-2 rounded-lg sm:rounded-xl border border-secondary/25 shadow-purple hover:scale-102 transition-transform duration-300">
              <span class="material-symbols-outlined text-secondary text-xs sm:text-base" style="font-variation-settings:'FILL' 1">stars</span>
              <div class="flex flex-col leading-none">
                <span class="text-[9px] text-on-surface-variant uppercase tracking-wider font-bold mb-0.5 hidden sm:block">Freeplay</span>
                <span class="text-xs sm:text-sm font-black text-secondary">${{ formatBalance(auth.user?.freeplayBalance) }}</span>
              </div>
            </div>
          </div>

          <!-- Deposit Button -->
          <router-link to="/wallet"
            class="hidden sm:flex gold-gradient text-on-primary px-md py-2 rounded-lg font-bold text-xs uppercase active:scale-95 transition-transform cursor-pointer shadow-gold hover:brightness-110">
            DEPOSIT
          </router-link>

          <!-- Referral Bonus Button -->
          <button @click="ui.openReferralModal()"
            class="hidden sm:flex items-center gap-xs bg-secondary-container text-on-secondary-container px-md py-2 rounded-lg font-bold text-xs uppercase active:scale-95 transition-transform cursor-pointer hover:brightness-110">
            <span class="material-symbols-outlined text-sm">group_add</span>
            Referral Bonus
          </button>

          <!-- Notifications -->
          <NotificationBell />

          <!-- Avatar (Clickable to redirect to profile page) -->
          <router-link to="/profile" class="relative group cursor-pointer active:scale-95 transition-transform flex-shrink-0" title="View Profile">
            <img :src="auth.user?.avatar || 'https://api.dicebear.com/7.x/bottts/svg?seed=goldCrown'"
              :alt="auth.user?.name"
              class="w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 border-primary object-cover group-hover:border-secondary transition-all" />
            <span v-if="auth.user?.kycStatus === 'approved'" title="Identity Verified"
              class="material-symbols-outlined absolute -bottom-0.5 -right-0.5 text-green-400 bg-background rounded-full text-[12px] sm:text-sm leading-none"
              style="font-variation-settings: 'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 24;">verified</span>
          </router-link>
        </template>

        <template v-else>
          <div class="flex items-center gap-sm">
            <router-link :to="{ path: '/login', query: { redirect: route.fullPath } }"
              class="px-lg py-sm rounded-lg border border-primary/40 text-primary font-bold text-xs uppercase hover:bg-primary/10 hover:border-primary transition-all active:scale-95 cursor-pointer no-underline">
              SIGN IN
            </router-link>
            <router-link :to="{ path: '/register', query: { redirect: route.fullPath } }"
              class="gold-gradient text-on-primary px-lg py-sm rounded-lg font-bold text-xs uppercase hover:brightness-110 shadow-gold active:scale-95 transition-all cursor-pointer no-underline">
              SIGN UP
            </router-link>
          </div>
        </template>
      </div>
    </div>
  </header>

  <!-- Profile Editing Modal -->
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="showProfileModal" @click.self="showProfileModal = false"
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-md">
        <div class="glass-gold w-full max-w-md rounded-2xl overflow-hidden shadow-gold border border-primary/20 text-on-surface">
          <!-- Modal Header -->
          <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
            <h3 class="font-display font-semibold text-xl text-primary flex items-center gap-sm">
              <span class="material-symbols-outlined">account_circle</span>
              Edit VIP Profile
            </h3>
            <button @click="showProfileModal = false" class="cursor-pointer">
              <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
            </button>
          </div>
          
          <!-- Modal Body -->
          <div class="p-lg space-y-lg">
            <!-- Current Avatar Preview (Clickable to Upload) -->
            <div class="flex flex-col items-center gap-md">
              <div @click="triggerAvatarFileInput" class="relative group cursor-pointer hover:scale-105 active:scale-95 transition-all" title="Upload custom profile picture">
                <img :src="profileForm.avatar || 'https://api.dicebear.com/7.x/bottts/svg?seed=goldCrown'"
                  alt="Profile Preview"
                  class="w-24 h-24 rounded-full border-4 border-primary group-hover:border-secondary object-cover shadow-gold transition-colors" />
                <div class="absolute bottom-0 right-0 bg-primary text-on-primary p-1 rounded-full border-2 border-background shadow group-hover:bg-secondary group-hover:text-primary transition-colors">
                  <span class="material-symbols-outlined text-sm">photo_camera</span>
                </div>
                <input type="file" ref="avatarFileInput" class="hidden" accept="image/*" @change="onAvatarFileSelected" />
              </div>
              <p class="text-xs text-on-surface-variant uppercase tracking-wider font-semibold">VIP Avatar Profile Picture</p>
              <p class="text-[10px] text-on-surface-variant/85 italic -mt-xs">💡 Click the photo or icon above to upload a picture from your device</p>
            </div>
            
            <!-- Nickname Input -->
            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">VIP Name / Nickname</label>
              <input v-model="profileForm.name" placeholder="Enter your VIP name" 
                class="w-full bg-[#0F0A1A] border border-outline-variant rounded-lg p-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary/50 outline-none transition-all" />
            </div>

            <!-- Avatar Presets -->
            <div class="space-y-sm">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Select Premium Avatar Preset</label>
              <div class="grid grid-cols-6 gap-sm">
                <button v-for="av in avatarPresets" :key="av.name" @click="profileForm.avatar = av.url"
                  class="relative aspect-square rounded-full border-2 overflow-hidden hover:scale-105 active:scale-95 transition-all cursor-pointer"
                  :class="profileForm.avatar === av.url ? 'border-primary shadow-gold' : 'border-outline-variant/30 hover:border-primary/50'">
                  <img :src="av.url" :alt="av.name" class="w-full h-full object-cover" />
                </button>
              </div>
            </div>

            <!-- Custom Avatar URL -->
            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Or Custom Image URL</label>
              <input v-model="profileForm.avatar" placeholder="https://example.com/avatar.jpg" 
                class="w-full bg-[#0F0A1A] border border-outline-variant rounded-lg p-sm text-xs text-on-surface outline-none focus:border-primary transition-all font-mono" />
            </div>

            <!-- Collapsible Security Settings -->
            <div class="border-t border-outline-variant/20 pt-md space-y-sm">
              <button @click="showSecurityFields = !showSecurityFields" type="button"
                class="flex items-center justify-between w-full text-left text-xs font-bold text-on-surface-variant uppercase tracking-wider bg-transparent border-none cursor-pointer hover:text-white transition-colors">
                <span class="flex items-center gap-xs">
                  <span class="material-symbols-outlined text-sm text-primary">security</span>
                  Manage Security Credentials
                </span>
                <span class="material-symbols-outlined text-base">
                  {{ showSecurityFields ? 'expand_less' : 'expand_more' }}
                </span>
              </button>

              <div v-if="showSecurityFields" class="space-y-sm pt-xs animate-fade-in">
                <p class="text-[10px] text-on-surface-variant/80 italic leading-relaxed">
                  🔒 Set or change your account password to enable direct Email & Password sign-in.
                </p>
                <div class="space-y-xs">
                  <label class="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block">New Password</label>
                  <input v-model="profileForm.password" type="password" placeholder="Min. 6 characters" 
                    class="w-full bg-[#0F0A1A] border border-outline-variant rounded-lg p-sm text-xs text-on-surface outline-none focus:border-primary transition-all font-mono" />
                </div>
                <div class="space-y-xs">
                  <label class="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block">Confirm Password</label>
                  <input v-model="profileForm.confirmPassword" type="password" placeholder="Confirm your password" 
                    class="w-full bg-[#0F0A1A] border border-outline-variant rounded-lg p-sm text-xs text-on-surface outline-none focus:border-primary transition-all font-mono" />
                  <p v-if="profileForm.password && profileForm.confirmPassword && profileForm.password !== profileForm.confirmPassword" 
                    class="text-[9px] text-error font-semibold">
                    ⚠️ Passwords do not match
                  </p>
                </div>
              </div>
            </div>
            
            <!-- Save Button -->
            <button @click="saveProfile" :disabled="saving"
              class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
              <span v-if="saving" class="w-4 h-4 border-2 border-on-primary border-t-transparent rounded-full animate-spin"></span>
              <span>{{ saving ? 'Saving Changes...' : 'Save VIP Profile' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>

  <!-- Referral Bonus Modal -->
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="ui.showReferralModal" @click.self="ui.closeReferralModal()"
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-md">
        <div class="glass-gold w-full max-w-md rounded-2xl overflow-hidden shadow-gold border border-primary/20 text-on-surface">
          <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
            <h3 class="font-display font-semibold text-xl text-primary flex items-center gap-sm">
              <span class="material-symbols-outlined">group_add</span>
              Referral Bonus
            </h3>
            <button @click="ui.closeReferralModal()" class="cursor-pointer">
              <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
            </button>
          </div>

          <div class="p-lg space-y-lg">
            <div v-if="referralLoading" class="flex flex-col items-center justify-center py-xl">
              <span class="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
            </div>

            <template v-else>
              <!-- Rules -->
              <div class="bg-surface-container rounded-xl p-md space-y-xs border border-outline-variant/30">
                <p class="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-xs">
                  <span class="material-symbols-outlined text-sm">info</span>
                  How It Works
                </p>
                <ul class="text-xs text-on-surface-variant leading-relaxed space-y-1 list-disc list-inside">
                  <li>Share your referral link with a friend.</li>
                  <li>They sign up using your link.</li>
                  <li>When their <strong class="text-on-surface">first deposit</strong> is approved, you earn
                    <strong class="text-primary">{{ referralData.referralBonusPercent }}%</strong> of that deposit amount, credited straight to your wallet.</li>
                </ul>
                <p v-if="!referralData.referralBonusEnabled" class="text-[10px] text-error font-bold pt-xs">
                  Referral bonuses are temporarily paused by the house -- your link still works, but bonus payouts are on hold.
                </p>
              </div>

              <!-- Referral Link -->
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Your Referral Link</label>
                <div class="flex gap-sm">
                  <input :value="referralLink" readonly
                    class="flex-1 min-w-0 bg-[#0F0A1A] border border-outline-variant rounded-lg p-md text-on-surface text-xs font-mono outline-none" />
                  <button @click="copyReferralLink"
                    class="shrink-0 btn-primary px-md rounded-lg font-bold text-xs uppercase flex items-center gap-xs active:scale-95 transition-all">
                    <span class="material-symbols-outlined text-sm">{{ copied ? 'check' : 'content_copy' }}</span>
                    {{ copied ? 'Copied' : 'Copy' }}
                  </button>
                </div>
              </div>

              <!-- Stats -->
              <div class="grid grid-cols-3 gap-sm text-center">
                <div class="bg-surface-container rounded-lg p-sm">
                  <p class="font-display font-bold text-lg text-on-surface">{{ referralData.totalReferred }}</p>
                  <p class="text-[9px] text-on-surface-variant uppercase tracking-wider font-bold">Referred</p>
                </div>
                <div class="bg-surface-container rounded-lg p-sm">
                  <p class="font-display font-bold text-lg text-primary">{{ referralData.totalCompleted }}</p>
                  <p class="text-[9px] text-on-surface-variant uppercase tracking-wider font-bold">Completed</p>
                </div>
                <div class="bg-surface-container rounded-lg p-sm">
                  <p class="font-display font-bold text-lg text-primary">${{ referralData.totalEarned.toFixed(2) }}</p>
                  <p class="text-[9px] text-on-surface-variant uppercase tracking-wider font-bold">Earned</p>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import NotificationBell from '@/components/ui/NotificationBell.vue'

const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()

const showProfileModal = ref(false)
const saving = ref(false)
const avatarFileInput = ref(null)
const showSecurityFields = ref(false)

const referralLoading = ref(false)
const copied = ref(false)
const referralData = ref({
  referralCode: '',
  referralBonusEnabled: true,
  referralBonusPercent: 0,
  totalReferred: 0,
  totalCompleted: 0,
  totalEarned: 0
})
const referralLink = computed(() => referralData.value.referralCode
  ? `${window.location.origin}/register?ref=${referralData.value.referralCode}`
  : '')

const profileForm = ref({
  name: '',
  avatar: '',
  password: '',
  confirmPassword: ''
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
    profileForm.value.avatar = e.target.result // base64 representation
  }
  reader.readAsDataURL(file)
}

const navLinks = [
  { to: '/',      label: 'Home'       },
  { to: '/games', label: 'Games'      },
  { to: '/wallet',label: 'Wallet'     },
  { to: '/spin',  label: 'Spin Wheel' },
]

const avatarPresets = [
  { name: 'VIP Crown', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=goldCrown' },
  { name: 'Diamond Jack', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=diamond' },
  { name: 'Ace Ace', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=ace' },
  { name: 'Royal Star', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=star' },
  { name: 'Tiger Streak', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=tiger' },
  { name: 'Fire Dragon', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=dragon' }
]

function formatBalance(val = 0) {
  return Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}



function loginGoogle() {
  let redirectPath = ''
  if (route.path && route.path !== '/login') {
    redirectPath = `/auth/callback?redirect=${encodeURIComponent(route.fullPath)}`
  }
  auth.loginWithGoogle(redirectPath)
}

function openProfileModal() {
  profileForm.value.name = auth.user?.name || ''
  profileForm.value.avatar = auth.user?.avatar || ''
  profileForm.value.password = ''
  profileForm.value.confirmPassword = ''
  showSecurityFields.value = false
  showProfileModal.value = true
}

// Fetches fresh every time the modal opens (rather than once on mount)
// since it's reached from two places -- this button and the mobile SideNav
// link -- both just flip ui.showReferralModal rather than calling a local
// function directly.
watch(() => ui.showReferralModal, async (open) => {
  if (!open) return
  copied.value = false
  referralLoading.value = true
  try {
    const { data } = await api.get('/bonuses/my-referral')
    referralData.value = data.data
  } catch (e) {
    ui.error('Failed to load your referral info')
    ui.closeReferralModal()
  } finally {
    referralLoading.value = false
  }
})

async function copyReferralLink() {
  try {
    await navigator.clipboard.writeText(referralLink.value)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch (e) {
    ui.error('Failed to copy link -- please copy it manually.')
  }
}

async function saveProfile() {
  if (!profileForm.value.name.trim()) { ui.warning('Name/Nickname cannot be empty'); return }
  saving.value = true
  try {
    const payload = {
      name: profileForm.value.name,
      avatar: profileForm.value.avatar
    }

    if (showSecurityFields.value && profileForm.value.password.trim()) {
      if (profileForm.value.password.length < 6) {
        ui.warning('Password must be at least 6 characters.')
        saving.value = false
        return
      }
      if (profileForm.value.password !== profileForm.value.confirmPassword) {
        ui.warning('Passwords do not match.')
        saving.value = false
        return
      }
      payload.password = profileForm.value.password
    }

    await api.patch('/users/profile', payload)
    await auth.fetchMe() // refresh central state
    showProfileModal.value = false
    ui.success('VIP profile updated successfully!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to update profile')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
