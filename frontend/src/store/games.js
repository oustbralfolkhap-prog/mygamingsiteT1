import { defineStore } from 'pinia'
import { ref } from 'vue'
import api from '@/composables/useApi'

// The game catalog (names, categories, hot/new badges) is now real
// admin-configured data from the backend rather than a hardcoded array, which
// means every page that shows it has to wait on a network request. Centralizing
// the fetch here -- kicked off once at app boot (see App.vue) and shared by
// every consumer (Home, Games, GameDetail) -- means only the very first visitor
// in the browser session ever sees a loading gap; every navigation after that
// reads from this already-resolved cache instead of re-fetching.
export const useGamesStore = defineStore('games', () => {
  const games = ref([])
  const loaded = ref(false)
  const loading = ref(false)
  let inFlight = null

  async function fetchGames() {
    if (loaded.value) return games.value
    if (inFlight) return inFlight

    loading.value = true
    inFlight = api.get('/games')
      .then(({ data }) => {
        games.value = data.data || []
        loaded.value = true
        return games.value
      })
      .catch((e) => {
        console.error('Failed to load games catalog', e)
        return games.value
      })
      .finally(() => {
        loading.value = false
        inFlight = null
      })

    return inFlight
  }

  function getGameById(id) {
    return games.value.find(g => g.id === id) || null
  }

  return { games, loaded, loading, fetchGames, getGameById }
})
