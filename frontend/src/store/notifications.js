import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'

// One classic bell "ding" for every non-chat notification (success, error,
// and info tones alike) -- chat has its own distinct sound (see
// components/ui/ChatWidget.vue) since that's a different kind of event. Self
// -hosted (public/sounds/) so playback never depends on a third-party CDN
// staying up. Lazily constructed (not at module load) -- `Audio` doesn't
// exist in Node, and this store is imported by components that render
// during vite-ssg's Node-side prerender pass.
let bellSound = null
function getBellSound() {
  if (!bellSound) {
    bellSound = new Audio('/sounds/bell.mp3')
    bellSound.volume = 0.5
  }
  return bellSound
}

export const useNotificationsStore = defineStore('notifications', () => {
  const items = ref([])
  const unreadCount = ref(0)
  const loaded = ref(false)
  const page = ref(1)
  const total = ref(0)
  const loadingMore = ref(false)
  const hasMore = computed(() => items.value.length < total.value)

  async function fetchNotifications() {
    try {
      const { data } = await api.get('/users/notifications?page=1&limit=20')
      items.value = data.data
      unreadCount.value = data.unreadCount
      total.value = data.pagination?.total ?? data.data.length
      page.value = 1
      loaded.value = true
    } catch (e) {
      console.error('Failed to load notifications', e)
    }
  }

  // Scroll-triggered from the bell dropdown -- appends the next page rather
  // than replacing items.value, since (unlike Wallet's transaction list)
  // nothing here needs to be refreshed in place: new notifications only ever
  // arrive live via the socket (prepended by handleIncoming below), never by
  // mutating an already-loaded one.
  async function loadMoreNotifications() {
    if (loadingMore.value || !hasMore.value) return
    loadingMore.value = true
    try {
      const nextPage = page.value + 1
      const { data } = await api.get(`/users/notifications?page=${nextPage}&limit=20`)
      items.value.push(...data.data)
      page.value = nextPage
    } catch (e) {
      console.error('Failed to load more notifications', e)
    } finally {
      loadingMore.value = false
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
    total.value += 1

    if (notification.type === 'chat_reply') return

    const ui = useUiStore()
    if (notification.tone === 'success') {
      ui.success(notification.message, 6000)
    } else if (notification.tone === 'error') {
      ui.error(notification.message, 6000)
    } else {
      ui.info(notification.message, 6000)
    }
    const sound = getBellSound()
    sound.currentTime = 0
    sound.play().catch(() => {})
  }

  return { items, unreadCount, loaded, hasMore, loadingMore,
           fetchNotifications, loadMoreNotifications, markAllRead, handleIncoming }
})
