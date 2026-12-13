import { defineStore } from 'pinia'
import { ref } from 'vue'

// Relays live GameAccount changes made from outside the current page (an
// admin adding/withdrawing score on the player's behalf -- see
// routes/admin.js) over the one socket connection ChatWidget.vue already
// keeps open on every page. GameDetailView.vue watches `lastUpdate` and
// patches its own local account refs when the id matches what's on screen,
// so the player's live score reflects an admin action without a refresh.
export const useGameSyncStore = defineStore('gameSync', () => {
  const lastUpdate = ref(null)

  function setAccountUpdate(payload) {
    lastUpdate.value = { ...payload, ts: Date.now() }
  }

  return { lastUpdate, setAccountUpdate }
})
