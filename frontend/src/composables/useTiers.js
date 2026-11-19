// Fetches the (static) tier matrix once and caches it in module scope, since
// it never changes during a session -- every consumer (Dashboard's VIP
// widget, the Tiers page) shares the same fetch instead of each loading it
// independently. Live per-user progress (vipTier/lifetimeDepositTotal) comes
// from the reactive auth store instead, not from this cached response.
import { ref } from 'vue'
import api from './useApi'

const tiers = ref([])
const loaded = ref(false)
let loadingPromise = null

async function ensureTiersLoaded() {
  if (loaded.value) return
  if (!loadingPromise) {
    loadingPromise = api.get('/users/tiers').then(({ data }) => {
      // Infinity (Legend's `max`) doesn't survive JSON -- JSON.stringify
      // turns it into null. Restore it here, once, so every consumer can
      // keep comparing `=== Infinity` without each having to special-case null.
      tiers.value = data.data.tiers.map(t => ({ ...t, max: t.max === null ? Infinity : t.max }))
      loaded.value = true
    }).catch(e => {
      console.error('Failed to load tier matrix', e)
      loadingPromise = null // allow a retry on next call
    })
  }
  await loadingPromise
}

// Progress toward the next tier, or the max-tier state at the top (Legend).
// currentTierKey/lifetimeDepositTotal should come from the reactive auth
// store (auth.user.vipTier / auth.user.lifetimeDepositTotal), not a one-time
// fetch, so this stays live as deposits come in.
function computeTierProgress(currentTierKey, lifetimeDepositTotal) {
  const list = tiers.value
  if (!list.length) return { percent: 0, amountNeeded: 0, isMaxTier: false, nextTier: null }

  const currentTier = list.find(t => t.key === currentTierKey) || list[0]
  const idx = list.findIndex(t => t.key === currentTier.key)
  const nextTier = list[idx + 1] || null
  const total = lifetimeDepositTotal || 0

  if (!nextTier) {
    return { percent: 100, amountNeeded: 0, isMaxTier: true, nextTier: null }
  }

  const span = nextTier.min - currentTier.min
  const progressed = total - currentTier.min
  const percent = Math.min(100, Math.max(0, (progressed / span) * 100))
  const amountNeeded = Math.max(0, nextTier.min - total)
  return { percent, amountNeeded, isMaxTier: false, nextTier }
}

// Per-tier accent color (card border/title/glow) -- purely cosmetic, so kept
// frontend-only rather than added to the backend's business-data matrix.
const TIER_COLORS = {
  bronze: '#cd7f32',
  silver: '#c7ced6',
  platinum: '#5eead4',
  diamond: '#60a5fa',
  crown: '#fbbf24',
  ace: '#c084fc',
  legend: '#fb923c'
}
function getTierColor(tierKey) {
  return TIER_COLORS[tierKey] || TIER_COLORS.bronze
}

export function useTiers() {
  return { tiers, loaded, ensureTiersLoaded, computeTierProgress, getTierColor }
}
