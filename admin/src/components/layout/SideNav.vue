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

    <!-- Nav Items -- the list has grown past what a shorter viewport can show
         in full, so this scrolls independently of the fixed branding/logout
         around it. min-h-0 is required here: a flex child defaults to
         min-height:auto (its content size), which would silently defeat
         overflow-y-auto and push the logout button off-screen instead of
         scrolling. -->
    <nav class="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-px pr-1" style="scrollbar-width: thin;">
      <router-link v-for="item in visibleAdminItems" :key="item.to" :to="item.to"
        @click="ui.closeSidebar()"
        :class="isActive(item.to) ? 'sidebar-item-active' : 'sidebar-item'">
        <span class="material-symbols-outlined text-lg">{{ item.icon }}</span>
        <span class="uppercase tracking-wider text-[10.5px] font-bold flex-1">{{ item.label }}</span>
        <span
          v-if="item.badgeKey && pendingCount(item.badgeKey) > 0"
          class="min-w-[18px] h-[18px] px-1 rounded-full bg-error text-white text-[10px] font-bold flex items-center justify-center leading-none"
        >
          {{ pendingCount(item.badgeKey) > 99 ? '99+' : pendingCount(item.badgeKey) }}
        </span>
      </router-link>
    </nav>

    <!-- Logout CTA -->
    <button @click="handleLogout"
      class="mt-auto shrink-0 bg-surface-container-high border border-outline-variant hover:border-error/40 hover:text-error text-on-surface font-bold py-md rounded-xl text-center uppercase tracking-wider text-xs active:scale-95 transition-all block">
      LOGOUT SYSTEM
    </button>
  </aside>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { useNotificationsStore } from '@/store/notifications'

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
const notifications = useNotificationsStore()

const adminItems = [
  { to: '/',             icon: 'admin_panel_settings', label: 'Dashboard',   permission: 'dashboard' },
  { to: '/reports',     icon: 'analytics',            label: 'Reports',     permission: 'reports' },
  { to: '/analytics',   icon: 'trending_up',          label: 'Analytics',   permission: 'analytics' },
  { to: '/players',     icon: 'group',                label: 'Users',       permission: 'players' },
  { to: '/credentials', icon: 'key',                  label: 'Credentials', permission: 'gameCredentials' },
  { to: '/panels',      icon: 'dashboard_customize',  label: 'Panels',      permission: 'panels' },
  { to: '/payments',    icon: 'payments',             label: 'Payments',    permission: 'payments', badgeKey: 'payments' },
  { to: '/link-payments', icon: 'link',               label: 'Link Payments', permission: 'payments' },
  { to: '/withdrawals', icon: 'account_balance_wallet', label: 'Withdrawals', permission: 'withdrawals', badgeKey: 'withdrawals' },
  { to: '/kyc',         icon: 'badge',                 label: 'KYC',         permission: 'kyc', badgeKey: 'kyc' },
  { to: '/bonuses',     icon: 'redeem',                label: 'Bonuses',     permission: 'bonuses' },
  { to: '/spin-wheel',  icon: 'casino',                label: 'Spin Wheel',  permission: 'spinWheel' },
  { to: '/signup-protection', icon: 'shield',          label: 'Signup Protection', permission: 'signupLimit' },
  { to: '/suggestions', icon: 'report',                label: 'Suggestion Box', permission: 'suggestions', badgeKey: 'suggestions' },
  { to: '/email-templates', icon: 'mail',             label: 'Email Marketing', permission: 'emailTemplates' },
  { to: '/support',     icon: 'headset_mic',          label: 'Live Chat',   permission: 'chat', badgeKey: 'chat' },
  { to: '/roles',       icon: 'manage_accounts',      label: 'Staff',       permission: 'staffManagement' },
  { to: '/audit-log',   icon: 'fact_check',           label: 'Audit Log',   permission: 'auditLogs' },
]

const visibleAdminItems = computed(() => adminItems.filter(item => auth.hasPermission(item.permission)))

function pendingCount(badgeKey) {
  return notifications.pendingCounts[badgeKey] || 0
}

async function handleLogout() {
  ui.closeSidebar()
  await auth.logout()
  router.push('/login')
}

function isActive(path) {
  if (path === '/') return route.path === '/'
  return route.path === path
}
</script>
