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
  // connection) -- adds it to the list, bumps the unread count, and surfaces
  // it as a bottom banner + sound exactly like the request described.
  function handleIncoming(notification) {
    items.value.unshift(notification)
    unreadCount.value += 1

    const ui = useUiStore()
    const isSuccess = notification.type.endsWith('_approved')
    if (isSuccess) {
      ui.success(notification.message, 6000)
      successSound.currentTime = 0
      successSound.play().catch(() => {})
    } else {
      ui.error(notification.message, 6000)
      failureSound.currentTime = 0
      failureSound.play().catch(() => {})
    }
  }

  return { items, unreadCount, loaded, fetchNotifications, markAllRead, handleIncoming }
})
