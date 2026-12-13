<template>
  <!-- Mobile backdrop overlay -->
  <div v-if="ui.isSidebarOpen" @click="ui.closeSidebar()" 
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-[59] md:hidden transition-all duration-300"></div>

  <aside 
    :class="[
      ui.isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
      !showSide ? 'md:hidden' : ''
    ]"
    class="fixed left-0 top-0 h-full w-64 z-[60] md:z-40 bg-surface-container shadow-xl flex flex-col p-lg transition-transform duration-300 ease-in-out">
    <!-- Branding -->
    <div class="mb-xl pt-2 flex justify-between items-start">
      <router-link to="/" @click="ui.closeSidebar()" class="flex items-center gap-sm no-underline group">
        <img src="@/assets/logo.png" alt="Fortune Palace Logo" class="h-12 w-12 object-contain group-hover:scale-105 transition-transform duration-300" />
        <div>
          <span class="font-display font-bold text-xl text-primary leading-none block">Fortune Palace</span>
          <p class="text-[9px] text-on-surface-variant mt-1 uppercase tracking-widest leading-none">Admin Command Center</p>
        </div>
      </router-link>
      
      <!-- Mobile Close Button -->
      <button @click="ui.closeSidebar()" class="md:hidden p-1 text-on-surface-variant hover:text-error transition-colors cursor-pointer flex items-center justify-center mt-1">
        <span class="material-symbols-outlined text-2xl">close</span>
      </button>
    </div>

    <!-- Nav Items -->
    <nav class="flex-1 flex flex-col gap-1">
      <router-link v-for="item in visibleAdminItems" :key="item.to" :to="item.to"
        :target="item.to === '/support' ? '_blank' : undefined"
        @click="ui.closeSidebar()"
        :class="isActive(item.to) ? 'sidebar-item-active' : 'sidebar-item'">
        <span class="material-symbols-outlined text-xl">{{ item.icon }}</span>
        <span class="uppercase tracking-wider text-xs font-bold flex-1">{{ item.label }}</span>
        <span v-if="item.to === '/support' && needsReplyCount > 0"
          class="bg-secondary text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 flex-shrink-0">
          {{ needsReplyCount > 99 ? '99+' : needsReplyCount }}
        </span>
      </router-link>
    </nav>

    <!-- Logout CTA -->
    <button @click="handleLogout"
      class="mt-auto bg-surface-container-high border border-outline-variant hover:border-error/40 hover:text-error text-on-surface font-bold py-md rounded-xl text-center uppercase tracking-wider text-xs active:scale-95 transition-all block">
      LOGOUT SYSTEM
    </button>
  </aside>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { io } from 'socket.io-client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'

defineProps({
  showSide: {
    type: Boolean,
    default: true
  }
})

const route  = useRoute()
const router = useRouter()
const auth   = useAuthStore()
const ui     = useUiStore()

const adminItems = [
  { to: '/',             icon: 'admin_panel_settings', label: 'Dashboard',   permission: 'dashboard' },
  { to: '/players',     icon: 'group',                label: 'Users',       permission: 'players' },
  { to: '/credentials', icon: 'key',                  label: 'Credentials', permission: 'gameCredentials' },
  { to: '/panels',      icon: 'dashboard_customize',  label: 'Panels',      permission: 'panels' },
  { to: '/payments',    icon: 'payments',             label: 'Payments',    permission: 'payments' },
  { to: '/link-payments', icon: 'link',               label: 'Link Payments', permission: 'payments' },
  { to: '/withdrawals', icon: 'account_balance_wallet', label: 'Withdrawals', permission: 'withdrawals' },
  { to: '/kyc',         icon: 'badge',                 label: 'KYC',         permission: 'kyc' },
  { to: '/bonuses',     icon: 'redeem',                label: 'Bonuses',     permission: 'bonuses' },
  { to: '/spin-wheel',  icon: 'casino',                label: 'Spin Wheel',  permission: 'spinWheel' },
  { to: '/email-templates', icon: 'mail',             label: 'Email Marketing', permission: 'emailTemplates' },
  { to: '/support',     icon: 'headset_mic',          label: 'Live Chat',   permission: 'chat' },
  { to: '/roles',       icon: 'manage_accounts',      label: 'Staff',       permission: 'staffManagement' },
  { to: '/audit-log',   icon: 'fact_check',           label: 'Audit Log',   permission: 'auditLogs' },
]

const visibleAdminItems = computed(() => adminItems.filter(item => auth.hasPermission(item.permission)))

async function handleLogout() {
  ui.closeSidebar()
  await auth.logout()
  router.push('/login')
}

function isActive(path) {
  if (path === '/') return route.path === '/'
  return route.path === path
}

// ─── "Live Chat" nav badge -- how many tickets are awaiting a reply ─────────
// Visible from anywhere in the admin panel, not just the chat page itself
// (which opens in its own tab -- see the target="_blank" above).
const needsReplyCount = ref(0)
let chatBadgeSocket = null
let chatBadgePolling = null

async function fetchNeedsReplyCount() {
  try {
    const { data } = await api.get('/support/needs-reply-count')
    needsReplyCount.value = data.data.count
  } catch (e) {
    // Non-critical -- badge just keeps its last known value.
  }
}

function connectChatBadgeSocket() {
  const token = localStorage.getItem('us_token')
  if (!token) return
  const socketUrl = import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
    : (window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin)

  chatBadgeSocket = io(socketUrl, { auth: { token } })
  chatBadgeSocket.on('connect', () => chatBadgeSocket.emit('join_admin_lobby'))
  // A new message or a reply anywhere changes the count -- cheap enough to
  // just refetch rather than guess the delta client-side.
  chatBadgeSocket.on('thread_activity', fetchNeedsReplyCount)
}

onMounted(() => {
  if (!auth.hasPermission('chat')) return
  fetchNeedsReplyCount()
  connectChatBadgeSocket()
  chatBadgePolling = setInterval(fetchNeedsReplyCount, 30000)
})

onUnmounted(() => {
  if (chatBadgeSocket) chatBadgeSocket.disconnect()
  if (chatBadgePolling) clearInterval(chatBadgePolling)
})
</script>
