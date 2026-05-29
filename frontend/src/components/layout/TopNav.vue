<template>
  <header class="fixed top-0 w-full md:left-64 md:w-[calc(100%-16rem)] z-40 bg-background/80 backdrop-blur-xl border-b border-outline-variant shadow-md">
    <div class="flex justify-between items-center px-gutter py-md">
      <!-- Logo & Mobile Drawer Trigger -->
      <div class="flex items-center gap-sm">
        <!-- Mobile Hamburger -->
        <button @click="ui.toggleSidebar()" class="md:hidden p-1 text-on-surface-variant hover:text-primary transition-colors cursor-pointer mr-xs flex items-center justify-center">
          <span class="material-symbols-outlined text-2xl">menu</span>
        </button>
        
        <router-link to="/" class="font-display font-bold text-2xl text-primary tracking-tight cursor-pointer md:hidden block">
          Lucky Crown
        </router-link>
      </div>

      <!-- Right Side -->
      <div class="flex items-center gap-md">
        <!-- Search (desktop) -->
        <div class="hidden sm:flex items-center bg-surface-container-low px-md py-xs rounded-full border border-outline-variant">
          <span class="material-symbols-outlined text-on-surface-variant mr-xs text-sm">search</span>
          <input class="bg-transparent border-none focus:ring-0 text-sm w-36 outline-none text-on-surface placeholder:text-on-surface-variant"
            placeholder="Search games..." v-model="searchQuery" @keyup.enter="doSearch" />
        </div>

        <template v-if="auth.isLoggedIn">
          <!-- Balances (Deposit Cash and Freeplay Promo credit) -->
          <div class="flex items-center gap-sm">
            <!-- Deposit Cash Wallet -->
            <div class="flex items-center gap-xs bg-[#1f1b13] px-sm py-1 rounded-lg border border-primary/20 shadow-gold-sm">
              <span class="material-symbols-outlined text-primary text-sm" style="font-variation-settings:'FILL' 1">payments</span>
              <div class="flex flex-col leading-none">
                <span class="text-[8px] text-on-surface-variant uppercase tracking-wider font-semibold">Deposit</span>
                <span class="text-xs font-bold text-primary">${{ formatBalance(auth.user?.depositBalance) }}</span>
              </div>
            </div>
            <!-- Freeplay Wallet -->
            <div class="flex items-center gap-xs bg-[#190a2e] px-sm py-1 rounded-lg border border-secondary/20 shadow-purple">
              <span class="material-symbols-outlined text-secondary text-sm" style="font-variation-settings:'FILL' 1">stars</span>
              <div class="flex flex-col leading-none">
                <span class="text-[8px] text-on-surface-variant uppercase tracking-wider font-semibold">Freeplay</span>
                <span class="text-xs font-bold text-secondary">${{ formatBalance(auth.user?.freeplayBalance) }}</span>
              </div>
            </div>
          </div>

          <!-- Deposit Button -->
          <router-link to="/wallet"
            class="hidden sm:flex gold-gradient text-on-primary px-md py-2 rounded-lg font-bold text-xs uppercase active:scale-95 transition-transform cursor-pointer shadow-gold hover:brightness-110">
            DEPOSIT
          </router-link>

          <!-- Notifications -->
          <button class="relative p-1 cursor-pointer">
            <span class="material-symbols-outlined text-on-surface-variant hover:text-primary transition-colors">notifications</span>
          </button>

          <!-- Avatar (Clickable to open profile edit modal) -->
          <div @click="openProfileModal" class="relative group cursor-pointer active:scale-95 transition-transform" title="Edit Profile">
            <img :src="auth.user?.avatar || 'https://api.dicebear.com/7.x/bottts/svg?seed=goldCrown'"
              :alt="auth.user?.name"
              class="w-9 h-9 rounded-full border-2 border-primary object-cover group-hover:border-secondary transition-all" />
            <div class="absolute -bottom-1 -right-1 bg-primary text-on-primary w-4 h-4 rounded-full flex items-center justify-center border border-background shadow-md">
              <span class="material-symbols-outlined text-[10px] font-bold">edit</span>
            </div>
          </div>
        </template>

        <template v-else>
          <button @click="loginGoogle"
            class="gold-gradient text-on-primary px-lg py-sm rounded-lg font-bold text-xs uppercase active:scale-95 transition-transform cursor-pointer">
            SIGN IN
          </button>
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
            <!-- Current Avatar Preview -->
            <div class="flex flex-col items-center gap-md">
              <div class="relative">
                <img :src="profileForm.avatar || 'https://api.dicebear.com/7.x/bottts/svg?seed=goldCrown'"
                  alt="Profile Preview"
                  class="w-24 h-24 rounded-full border-4 border-primary object-cover shadow-gold" />
                <div class="absolute bottom-0 right-0 bg-primary text-on-primary p-1 rounded-full border-2 border-background shadow">
                  <span class="material-symbols-outlined text-sm">photo_camera</span>
                </div>
              </div>
              <p class="text-xs text-on-surface-variant uppercase tracking-wider font-semibold">VIP Avatar Profile Picture</p>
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
</template>

<script setup>
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const route = useRoute()

const searchQuery = ref('')
const showProfileModal = ref(false)
const saving = ref(false)

const profileForm = ref({
  name: '',
  avatar: ''
})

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

function doSearch() {
  if (searchQuery.value.trim()) {
    router.push({ path: '/games', query: { search: searchQuery.value }})
  }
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
  showProfileModal.value = true
}

async function saveProfile() {
  if (!profileForm.value.name.trim()) { ui.warning('Name/Nickname cannot be empty'); return }
  saving.value = true
  try {
    await api.patch('/users/profile', {
      name: profileForm.value.name,
      avatar: profileForm.value.avatar
    })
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
