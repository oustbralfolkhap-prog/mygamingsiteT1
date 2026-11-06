import { defineStore } from 'pinia'
import { ref } from 'vue'
import api from '@/composables/useApi'

const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour

// Homepage marketing stats (bonus %, live game count) -- real backend data,
// cached for the life of the SPA session exactly like store/games.js, so a
// visitor only ever waits on this once. Without this, HomeView re-fetched
// (and re-showed the full-screen loader) on every single visit to Home.
// Purely in-memory (no localStorage) -- a reload or closed tab clears it just
// like before -- but if the tab stays open past CACHE_TTL_MS, the next
// fetchHeroStats() call treats it as stale and refetches rather than serving
// hour(s)-old bonus/game-count data indefinitely.
export const useHeroStatsStore = defineStore('heroStats', () => {
  const depositBonusPercent = ref(100)
  const referralBonusPercent = ref(100)
  const gameCount = ref(0)
  const paidOutThisMonth = ref(0)
  const loaded = ref(false)
  const loading = ref(false)
  let inFlight = null
  let cachedAt = 0

  async function fetchHeroStats() {
    if (loaded.value && Date.now() - cachedAt < CACHE_TTL_MS) return
    if (inFlight) return inFlight

    loading.value = true
    inFlight = Promise.all([
      api.get('/bonuses/public-settings'),
      api.get('/stats/public-home')
    ])
      .then(([bonusRes, statsRes]) => {
        depositBonusPercent.value = bonusRes.data.data.depositBonusPercent
        referralBonusPercent.value = bonusRes.data.data.referralBonusPercent
        gameCount.value = statsRes.data.data.gameCount
        paidOutThisMonth.value = Math.round(statsRes.data.data.paidOutThisMonth)
        loaded.value = true
        cachedAt = Date.now()
      })
      .catch((e) => {
        console.error('Failed to load hero stats', e)
      })
      .finally(() => {
        loading.value = false
        inFlight = null
      })

    return inFlight
  }

  return {
    depositBonusPercent, referralBonusPercent, gameCount, paidOutThisMonth,
    loaded, loading, fetchHeroStats
  }
})
