import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/composables/useApi'

const CATEGORIES = ['payments', 'withdrawals', 'kyc', 'chat', 'suggestions']
const ROUTE_FOR = { payments: '/payments', withdrawals: '/withdrawals', kyc: '/kyc', chat: '/support', suggestions: '/suggestions' }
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
  const pendingCounts = ref({ payments: 0, withdrawals: 0, kyc: 0, chat: 0, suggestions: 0 })

  const unseenByCategory = computed(() => {
    const counts = { payments: 0, withdrawals: 0, kyc: 0, chat: 0, suggestions: 0 }
    for (const item of recentItems.value) {
      const seenAt = lastSeenAt.value[item.category]
      if (!seenAt || item.ts > seenAt) counts[item.category]++
    }
    return counts
  })

  const totalUnread = computed(() =>
    CATEGORIES.reduce((sum, c) => sum + unseenByCategory.value[c], 0)
  )

  // De-dupes a live socket event against a later resyncMissed() backfill for
  // the same underlying record (payment/withdrawal/KYC _id, or a composite
  // threadId+lastMessageAt for chat -- see routes/admin.js's
  // /notifications/recent) -- without this, catching up after a reconnect
  // would re-toast something that already arrived live moments earlier.
  const seenEventIds = new Set()
  let seededRecent = false

  function pushItem(category, title, eventId) {
    if (eventId) seenEventIds.add(eventId)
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

  // Catches up on anything that happened while this admin's socket was
  // disconnected or mid-reconnect (zombie connection, ping-timeout,
  // backgrounded tab) -- fetchPendingCounts() alone already keeps the
  // numbers accurate, but a missed event never got its actual toast/sound/
  // bell-list entry, which is the part staff actually notice. Called on
  // socket reconnect, on the tab becoming visible again, and on a plain
  // interval as a hard backstop regardless of either firing (see
  // AppLayout.vue) -- same three-pronged shape as the player-side chat/
  // notification resync. The FIRST call after a fresh page load only seeds
  // seenEventIds (nothing's actually "missed" yet, there's nothing to
  // compare against) -- returns no items to toast for, so a reload doesn't
  // replay a burst of alerts for everything already pending.
  async function resyncMissed() {
    const missed = { payments: [], withdrawals: [], kyc: [], chat: [], suggestions: [] }
    try {
      const { data } = await api.get('/admin/notifications/recent')
      for (const category of CATEGORIES) {
        for (const item of (data.data[category] || [])) {
          if (seenEventIds.has(item.id)) continue
          seenEventIds.add(item.id)
          if (seededRecent) missed[category].push(item)
        }
      }
      seededRecent = true
    } catch (e) {
      console.error('Failed to resync admin notifications', e)
    }
    // Counts can drift independently of the recent-items list (e.g. an item
    // dropping off the "most recent 10" window while still pending) -- keep
    // them accurate the same way the plain reconnect handler already did.
    await fetchPendingCounts()
    return missed
  }

  return {
    recentItems, pendingCounts, unseenByCategory, totalUnread,
    pushItem, markCategorySeen, markAllSeen, routeFor,
    fetchPendingCounts, scheduleRefetchPendingCounts, resyncMissed
  }
})
