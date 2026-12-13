<template>
  <div class="relative" ref="rootEl">
    <button @click="toggle" class="relative p-1 cursor-pointer flex items-center justify-center" title="Notifications">
      <span class="material-symbols-outlined text-on-surface-variant hover:text-primary transition-colors text-xl sm:text-2xl">notifications</span>
      <span v-if="notifications.unreadCount > 0"
        class="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-primary text-on-primary text-[9px] font-black flex items-center justify-center border border-background">
        {{ notifications.unreadCount > 9 ? '9+' : notifications.unreadCount }}
      </span>
    </button>

    <Transition name="fade">
      <div v-if="open" @scroll="onScroll"
        class="absolute right-0 top-full mt-sm w-80 max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto glass-purple rounded-2xl shadow-2xl border border-outline-variant/30 z-[56]">
        <div class="px-lg py-md border-b border-outline-variant/30 sticky top-0 bg-surface-container/95 backdrop-blur-sm">
          <p class="font-display font-bold text-sm text-on-surface">Notifications</p>
        </div>

        <div v-if="notifications.items.length === 0" class="p-xl text-center">
          <span class="material-symbols-outlined text-on-surface-variant text-4xl block mb-xs">notifications_none</span>
          <p class="text-xs text-on-surface-variant">No notifications yet</p>
        </div>

        <div v-else>
          <div v-for="n in notifications.items" :key="n._id || n.id"
            class="px-lg py-md border-b border-outline-variant/15 flex gap-sm"
            :class="!n.isRead ? 'bg-primary/5' : ''">
            <span class="material-symbols-outlined text-lg shrink-0 mt-0.5"
              :class="toneClass(n.tone)">
              {{ toneIcon(n.tone) }}
            </span>
            <div class="min-w-0">
              <p class="font-bold text-xs text-on-surface">{{ n.title }}</p>
              <p class="text-[11px] text-on-surface-variant mt-0.5 leading-relaxed">{{ n.message }}</p>
              <p class="text-[10px] text-on-surface-variant/70 mt-1">{{ formatTime(n.createdAt) }}</p>
            </div>
          </div>

          <div v-if="notifications.loadingMore" class="p-md flex justify-center">
            <span class="material-symbols-outlined animate-spin text-on-surface-variant text-lg">progress_activity</span>
          </div>
          <p v-else-if="!notifications.hasMore" class="p-md text-center text-[10px] text-on-surface-variant/70">
            No more notifications
          </p>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useNotificationsStore } from '@/store/notifications'

const notifications = useNotificationsStore()
const open = ref(false)
const rootEl = ref(null)

onMounted(() => {
  if (!notifications.loaded) notifications.fetchNotifications()
  document.addEventListener('click', onDocumentClick)
})

onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick)
})

function onDocumentClick(e) {
  if (open.value && rootEl.value && !rootEl.value.contains(e.target)) {
    open.value = false
  }
}

function toggle() {
  open.value = !open.value
  if (open.value) notifications.markAllRead()
}

function onScroll(event) {
  const el = event.target
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 100) {
    notifications.loadMoreNotifications()
  }
}

function toneClass(tone) {
  if (tone === 'success') return 'text-green-400'
  if (tone === 'error') return 'text-error'
  return 'text-secondary'
}

function toneIcon(tone) {
  if (tone === 'success') return 'check_circle'
  if (tone === 'error') return 'cancel'
  return 'info'
}

// Relative time only for the first 6 hours -- anything older switches to an
// absolute date+time instead, so an old notification never gets misread as
// being from earlier today.
function formatTime(date) {
  if (!date) return ''
  const d = new Date(date)
  const diffMin = Math.round((Date.now() - d.getTime()) / 60000)
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 6) return `${diffHr}h ago`
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s, transform 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; transform: translateY(-6px); }

.glass-purple {
  background: rgba(22, 19, 31, 0.97);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(199, 170, 255, 0.15);
}
</style>
