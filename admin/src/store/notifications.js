import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/composables/useApi'

const CATEGORIES = ['payments', 'withdrawals', 'kyc', 'chat']
const ROUTE_FOR = { payments: '/payments', withdrawals: '/withdrawals', kyc: '/kyc', chat: '/support' }
const STORAGE_KEY = 'us_admin_notif_seen'
const MAX_RECENT = 20

function loadSeen() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

// Per-category unseen bell items (persisted so a refresh doesn't wipe a
// badge the admin hasn't actually looked at) + per-category pending-action
// counts for the SideNav.vue badges (NOT persisted -- always trust the
// server snapshot + live deltas so a stale count can't survive in storage).
export const useNotificationsStore = defineStore('notifications', () => {
  const recentItems = ref([]) // [{ id, category, title, ts }], newest first, capped
  const lastSeenAt = ref(loadSeen()) // { [category]: isoTimestamp }
  const pendingCounts = ref({ payments: 0, withdrawals: 0, kyc: 0, chat: 0 })

  const unseenByCategory = computed(() => {
    const counts = { payments: 0, withdrawals: 0, kyc: 0, chat: 0 }
    for (const item of recentItems.value) {
      const seenAt = lastSeenAt.value[item.category]
      if (!seenAt || item.ts > seenAt) counts[item.category]++
    }
    return counts
  })

  const totalUnread = computed(() =>
    CATEGORIES.reduce((sum, c) => sum + unseenByCategory.value[c], 0)
  )

  function pushItem(category, title) {
    recentItems.value.unshift({ id: `${category}-${Date.now()}-${Math.random()}`, category, title, ts: new Date().toISOString() })
    if (recentItems.value.length > MAX_RECENT) recentItems.value.length = MAX_RECENT
  }

  function markCategorySeen(category) {
    lastSeenAt.value = { ...lastSeenAt.value, [category]: new Date().toISOString() }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lastSeenAt.value))
  }

  function markAllSeen() {
    const now = new Date().toISOString()
    const next = { ...lastSeenAt.value }
    for (const c of CATEGORIES) next[c] = now
    lastSeenAt.value = next
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  function routeFor(category) {
    return ROUTE_FOR[category]
  }

  // Initial snapshot (socket events only deliver forward from connection
  // time, not historical backlog) AND the re-sync used on every live event
  // below. Deliberately a full re-fetch rather than local +1/-1 math on each
  // socket event -- a chat thread's status transitions depend on what it
  // *was* (e.g. a new message forces status back to 'open' regardless of
  // whether it was 'assigned', 'resolved', or already 'open', which are 3
  // different deltas for the same event), and getting that arithmetic wrong
  // would leave the badge silently drifted from the truth forever. A
  // cheap count-only query re-run on each event can't drift.
  let refetchTimer = null
  async function fetchPendingCounts() {
    try {
      const { data } = await api.get('/admin/notifications/counts')
      pendingCounts.value = { ...pendingCounts.value, ...data.data }
    } catch (e) {
      console.error('Failed to fetch notification counts', e)
    }
  }

  // Coalesces a burst of events (e.g. several chat messages in a row) into
  // one request instead of one per socket event.
  function scheduleRefetchPendingCounts() {
    if (refetchTimer) clearTimeout(refetchTimer)
    refetchTimer = setTimeout(fetchPendingCounts, 400)
  }

  return {
    recentItems, pendingCounts, unseenByCategory, totalUnread,
    pushItem, markCategorySeen, markAllSeen, routeFor,
    fetchPendingCounts, scheduleRefetchPendingCounts
  }
})
