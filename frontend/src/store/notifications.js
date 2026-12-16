import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import { isMobilePhone } from '@/composables/useIsMobilePhone'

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

  // Banner + sound for a single notification -- skipped for chat_reply
  // specifically, since the chat widget already shows that live in the open
  // conversation with its own badge/chime, so a second popup for the same
  // message would just be noise rather than useful. Shared by the live
  // socket path (handleIncoming) and the reconnect catch-up path
  // (resyncMissed) below, so a notification looks the same either way.
  function presentNotification(notification) {
    if (notification.type === 'chat_reply') return

    const ui = useUiStore()
    if (notification.tone === 'success') {
      ui.success(notification.message, 6000)
    } else if (notification.tone === 'error') {
      ui.error(notification.message, 6000)
    } else {
      ui.info(notification.message, 6000)
    }
    // A phone only ever gets the snackbar + bell badge, never the sound --
    // see ChatWidget.vue/SupportView.vue's playChime() for the same rule
    // applied to the chat chime.
    if (!isMobilePhone()) {
      bellSound.currentTime = 0
      bellSound.play().catch(() => {})
    }
  }

  // Called when a 'notification' socket event arrives (see
  // components/ui/ChatWidget.vue, which owns the one shared socket
  // connection) -- adds it to the list and bumps the unread count always.
  function handleIncoming(notification) {
    items.value.unshift(notification)
    unreadCount.value += 1
    total.value += 1
    presentNotification(notification)
  }

  // A deposit/withdrawal approved/rejected while the phone's socket was
  // disconnected (locked/backgrounded -- the ordinary way this happens on
  // mobile) never reaches handleIncoming above: socket.io doesn't replay
  // missed room broadcasts to a client that wasn't connected when they
  // fired. Called on socket reconnect and on the tab becoming visible again
  // (see ChatWidget.vue) to catch those up -- same gap, and same fix
  // shape, as the chat unread-badge resync next to it.
  async function resyncMissed() {
    try {
      const { data } = await api.get('/users/notifications?page=1&limit=20')
      const known = new Set(items.value.map(n => n._id))
      const missed = data.data.filter(n => !known.has(n._id) && !n.isRead)
      // Oldest first, so a burst of several missed notifications toasts in
      // the order they actually happened.
      missed.slice().reverse().forEach(n => {
        items.value.unshift(n)
        presentNotification(n)
      })
      total.value = data.pagination?.total ?? total.value
      unreadCount.value = data.unreadCount
    } catch (e) {
      console.error('Failed to resync notifications', e)
    }
  }

  return { items, unreadCount, loaded, hasMore, loadingMore,
           fetchNotifications, loadMoreNotifications, markAllRead, handleIncoming, resyncMissed }
})
