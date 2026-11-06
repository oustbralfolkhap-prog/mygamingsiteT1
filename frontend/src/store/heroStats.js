import { defineStore } from 'pinia'
import { ref } from 'vue'
import api from '@/composables/useApi'
import { readTtlCache, writeTtlCache } from '@/composables/ttlCache'

const CACHE_KEY = 'uptown_hero_stats_cache_v1'
const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour

// Homepage marketing stats (bonus %, live game count) -- real backend data.
// Cached in-memory for the SPA session AND in localStorage for 1 hour, so a
// visitor doesn't refetch (or re-see the full-screen loader) on every visit
// to Home, even across a page refresh within that window.
export const useHeroStatsStore = defineStore('heroStats', () => {
  const depositBonusPercent = ref(100)
  const referralBonusPercent = ref(100)
  const gameCount = ref(0)
  const paidOutThisMonth = ref(0)
  const loaded = ref(false)
  const loading = ref(false)
  let inFlight = null

  function applyData(data) {
    depositBonusPercent.value = data.depositBonusPercent
    referralBonusPercent.value = data.referralBonusPercent
    gameCount.value = data.gameCount
    paidOutThisMonth.value = data.paidOutThisMonth
  }

  async function fetchHeroStats() {
    if (loaded.value) return
    if (inFlight) return inFlight

    const cached = readTtlCache(CACHE_KEY, CACHE_TTL_MS)
    if (cached) {
      applyData(cached)
      loaded.value = true
      return
    }

    loading.value = true
    inFlight = Promise.all([
      api.get('/bonuses/public-settings'),
      api.get('/stats/public-home')
    ])
      .then(([bonusRes, statsRes]) => {
        const data = {
          depositBonusPercent: bonusRes.data.data.depositBonusPercent,
          referralBonusPercent: bonusRes.data.data.referralBonusPercent,
          gameCount: statsRes.data.data.gameCount,
          paidOutThisMonth: Math.round(statsRes.data.data.paidOutThisMonth)
        }
        applyData(data)
        loaded.value = true
        writeTtlCache(CACHE_KEY, data)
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
