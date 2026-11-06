import { defineStore } from 'pinia'
import { ref } from 'vue'
import api from '@/composables/useApi'

// Homepage marketing stats (bonus %, live game count) -- real backend data,
// cached for the life of the SPA session exactly like store/games.js, so a
// visitor only ever waits on this once. Without this, HomeView re-fetched
// (and re-showed the full-screen loader) on every single visit to Home.
export const useHeroStatsStore = defineStore('heroStats', () => {
  const depositBonusPercent = ref(100)
  const referralBonusPercent = ref(100)
  const gameCount = ref(0)
  const paidOutThisMonth = ref(0)
  const loaded = ref(false)
  const loading = ref(false)
  let inFlight = null

  async function fetchHeroStats() {
    if (loaded.value) return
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
