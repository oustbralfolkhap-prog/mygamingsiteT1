<template>
  <div class="relative">
    <button
      @click="open = !open"
      class="relative p-1.5 sm:p-2 text-on-surface-variant hover:text-primary transition-colors cursor-pointer flex items-center justify-center rounded-lg hover:bg-surface-container-highest"
      aria-label="Notifications"
    >
      <span class="material-symbols-outlined text-xl sm:text-2xl">notifications</span>
      <span
        v-if="notifications.totalUnread > 0"
        class="absolute top-0 right-0 min-w-[16px] h-4 px-1 rounded-full bg-error text-white text-[10px] font-bold flex items-center justify-center leading-none"
      >
        {{ notifications.totalUnread > 99 ? '99+' : notifications.totalUnread }}
      </span>
    </button>

    <Transition name="dropdown">
      <div
        v-if="open"
        v-click-outside="() => (open = false)"
        class="notif-dropdown absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-outline-variant shadow-xl overflow-hidden z-50"
      >
        <div class="flex items-center justify-between px-md py-sm border-b border-outline-variant bg-surface-container-low">
          <span class="text-sm font-display font-semibold text-on-surface">Notifications</span>
          <button
            v-if="notifications.totalUnread > 0"
            @click="notifications.markAllSeen()"
            class="text-xs text-primary hover:underline cursor-pointer"
          >
            Mark all as read
          </button>
        </div>

        <div class="max-h-96 overflow-y-auto">
          <p v-if="!notifications.recentItems.length" class="px-md py-lg text-center text-xs text-on-surface-variant">
            No notifications yet.
          </p>

          <button
            v-for="item in notifications.recentItems"
            :key="item.id"
            @click="goTo(item)"
            class="w-full text-left px-md py-sm flex items-start gap-sm border-b border-outline-variant/50 last:border-0 hover:bg-surface-container-highest transition-colors cursor-pointer"
          >
            <span class="material-symbols-outlined text-base mt-0.5" :class="iconClass(item.category)">
              {{ iconFor(item.category) }}
            </span>
            <span class="flex-1 min-w-0">
              <span class="block text-xs text-on-surface truncate">{{ item.title }}</span>
              <span class="block text-[10px] text-on-surface-variant mt-0.5">{{ formatDate(item.ts) }}</span>
            </span>
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useNotificationsStore } from '@/store/notifications'
import { useFormatters } from '@/composables/useFormatters'

const notifications = useNotificationsStore()
const router = useRouter()
const { formatDate } = useFormatters()
const open = ref(false)

const ICONS = { payments: 'payments', withdrawals: 'account_balance_wallet', kyc: 'badge', chat: 'chat' }
const ICON_CLASSES = { payments: 'text-success', withdrawals: 'text-warning', kyc: 'text-primary', chat: 'text-secondary' }

function iconFor(category) {
  return ICONS[category] || 'notifications'
}

function iconClass(category) {
  return ICON_CLASSES[category] || 'text-primary'
}

function goTo(item) {
  notifications.markCategorySeen(item.category)
  open.value = false
  router.push(notifications.routeFor(item.category))
}

// Minimal inline directive -- no project-wide click-outside utility exists
// yet, and this is the only place that needs one.
const vClickOutside = {
  mounted(el, binding) {
    el._clickOutsideHandler = (e) => {
      if (!el.contains(e.target)) binding.value(e)
    }
    document.addEventListener('mousedown', el._clickOutsideHandler)
  },
  unmounted(el) {
    document.removeEventListener('mousedown', el._clickOutsideHandler)
  }
}
</script>

<style scoped>
/* The shared .glass utility (60% opacity) is meant for cards sitting inline
   in the page's own background, not a floating panel over arbitrary live
   content -- at that opacity, text/colors from whatever happens to be
   underneath (e.g. a status pill) show through clearly enough to read.
   Matches Snackbar.vue's near-opaque floating-panel background instead. */
.notif-dropdown {
  background: rgba(15, 15, 20, 0.97);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}

.dropdown-enter-active,
.dropdown-leave-active {
  transition: all 0.15s ease;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
