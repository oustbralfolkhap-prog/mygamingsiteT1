import { defineStore } from 'pinia'
import { ref } from 'vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'

// One classic bell "ding" for every non-chat notification (success, error,
// and info tones alike) -- chat has its own distinct sound (see
// components/ui/ChatWidget.vue) since that's a different kind of event. Self
// -hosted (public/sounds/) so playback never depends on a third-party CDN
// staying up.
const bellSound = new Audio('/sounds/bell.mp3')
bellSound.volume = 0.5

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
    } else if (notification.tone === 'error') {
      ui.error(notification.message, 6000)
    } else {
      ui.info(notification.message, 6000)
    }
    bellSound.currentTime = 0
    bellSound.play().catch(() => {})
  }

  return { items, unreadCount, loaded, fetchNotifications, markAllRead, handleIncoming }
})
