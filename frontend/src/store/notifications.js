import { defineStore } from 'pinia'
import { ref } from 'vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'

// Self-hosted (public/sounds/) -- see the chat widget's own notification
// sound for why: a previous version of that one pointed at a third-party CDN
// that silently started 403ing, so the sound never actually played.
const successSound = new Audio('/sounds/success.mp3')
successSound.volume = 0.5
const failureSound = new Audio('/sounds/failure.mp3')
failureSound.volume = 0.5
// Reuses the chat widget's own neutral chime for generic ("info"-tone)
// notifications -- game account updates, etc. -- that aren't a clear
// success/failure.
const infoSound = new Audio('/sounds/notify.mp3')
infoSound.volume = 0.5

export const useNotificationsStore = defineStore('notifications', () => {
  const items = ref([])
  const unreadCount = ref(0)
  const loaded = ref(false)

  async function fetchNotifications() {
    try {
      const { data } = await api.get('/users/notifications')
      items.value = data.data
      unreadCount.value = data.unreadCount
      loaded.value = true
    } catch (e) {
      console.error('Failed to load notifications', e)
    }
  }

  async function markAllRead() {
    if (unreadCount.value === 0) return
    unreadCount.value = 0
    items.value = items.value.map(n => ({ ...n, isRead: true }))
    try {
      await api.post('/users/notifications/read-all')
    } catch (e) {
      console.error('Failed to mark notifications read', e)
    }
  }

  // Called when a 'notification' socket event arrives (see
  // components/ui/ChatWidget.vue, which owns the one shared socket
  // connection) -- adds it to the list and bumps the unread count always;
  // the banner + sound are skipped for chat_reply specifically, since the
  // chat widget already shows that live in the open conversation with its
  // own badge/chime -- a second popup for the same message would just be
  // noise rather than useful.
  function handleIncoming(notification) {
    items.value.unshift(notification)
    unreadCount.value += 1

    if (notification.type === 'chat_reply') return

    const ui = useUiStore()
    if (notification.tone === 'success') {
      ui.success(notification.message, 6000)
      successSound.currentTime = 0
      successSound.play().catch(() => {})
    } else if (notification.tone === 'error') {
      ui.error(notification.message, 6000)
      failureSound.currentTime = 0
      failureSound.play().catch(() => {})
    } else {
      ui.info(notification.message, 6000)
      infoSound.currentTime = 0
      infoSound.play().catch(() => {})
    }
  }

  return { items, unreadCount, loaded, fetchNotifications, markAllRead, handleIncoming }
})
