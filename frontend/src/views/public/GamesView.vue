<template>
  <div class="min-h-screen bg-background pb-20 md:pb-0">
    <TopNav />
    <SideNav />
    <main class="md:ml-64 pt-[calc(6rem+var(--install-banner-h))] pb-xl px-margin-mobile md:px-margin-desktop">
      <div class="mb-xl">
        <h1 class="font-display font-bold text-5xl text-on-surface">All Your Favorite Games, One Platform — Game Library</h1>
        <p class="text-on-surface-variant text-lg mt-1">{{ allGames.length }} premium games, one account — high stakes, instant rewards</p>
      </div>

      <!-- Filters -->
      <div class="flex flex-wrap gap-md mb-xl">
        <button v-for="cat in categories" :key="cat.value"
          @click="selectedCategory = cat.value"
          :class="selectedCategory === cat.value
            ? 'bg-primary text-on-primary shadow-gold'
            : 'glass text-on-surface-variant hover:text-primary'"
          class="px-lg py-sm rounded-full text-xs font-bold uppercase tracking-wider transition-all">
          {{ cat.label }}
        </button>
      </div>

      <!-- Grid -->
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-lg">
        <router-link v-for="(game, index) in filteredGames" :key="game.id" :to="`/games/${game.id}`"
          @click="handleGameClick($event, game)"
          class="glass rounded-2xl overflow-hidden group cursor-pointer hover:border-primary/40 hover:shadow-gold-sm transition-all duration-300 flex flex-col h-full bg-surface-container-low/40 relative">

          <!-- Corner Badges -- overlaid on the cover image, not in the text
               flow, so a badge's presence never shifts the title's position
               between cards. -->
          <div v-if="game.hot || game.isNew" class="absolute top-2 left-2 z-30 flex gap-1">
            <span v-if="game.hot"  class="badge-hot">HOT</span>
            <span v-if="game.isNew" class="badge-new">NEW</span>
          </div>

          <!-- Game Cover Graphic -- the first couple of rows are already on
               screen at load, so they're fetched eagerly and at high
               priority instead of competing with (or waiting behind) the
               JS/API calls; everything past that stays lazy since it's
               off-screen until scrolled to anyway. -->
          <div v-if="getGameCover(game.id)" class="aspect-[143/209] w-full overflow-hidden relative bg-[#171324]">
            <img :src="getGameCover(game.id)" :loading="index < 10 ? 'eager' : 'lazy'" :fetchpriority="index < 5 ? 'high' : 'auto'" :alt="`${game.displayName} — play online at Fortune Palace`" class="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            <div class="absolute inset-0 bg-gradient-to-t from-[#11091c]/75 via-transparent to-[#11091c]/25 pointer-events-none z-20"></div>
          </div>

          <div v-else class="aspect-[143/209] w-full flex flex-col items-center justify-center p-md relative"
            :style="`background: linear-gradient(135deg, ${game.color1} 0%, ${game.color2} 100%)`">
            <span class="material-symbols-outlined text-primary text-5xl mb-sm">{{ game.icon }}</span>
          </div>

          <div class="p-md flex-grow flex flex-col justify-between">
            <div>
              <p class="font-display font-semibold text-sm text-on-surface leading-snug">{{ game.displayName }}</p>
            </div>
            <p class="text-xs text-primary font-bold uppercase tracking-wider mt-3 flex items-center gap-1 group-hover:text-white transition-colors">
              PLAY NOW
              <span class="material-symbols-outlined text-xs group-hover:translate-x-1 transition-transform duration-300">arrow_forward</span>
            </p>
          </div>
        </router-link>
      </div>
    </main>
    <AppFooter />
    <MobileBottomNav />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onServerPrefetch } from 'vue'
import TopNav          from '@/components/layout/TopNav.vue'
import SideNav         from '@/components/layout/SideNav.vue'
import AppFooter       from '@/components/layout/AppFooter.vue'
import MobileBottomNav from '@/components/layout/MobileBottomNav.vue'
import { useGamesStore } from '@/store/games'
import { useUiStore } from '@/store/ui'

const gamesStore = useGamesStore()
const ui = useUiStore()

// No "under update" badge on the card itself -- the admin just wants it
// invisible until someone actually tries to play it, at which point this
// blocks the navigation and tells them via a snackbar instead.
function handleGameClick(event, game) {
  if (game.underUpdate) {
    event.preventDefault()
    ui.warning(`${game.displayName} is currently under update. Please try another game.`)
  }
}
const selectedCategory = ref('all')
const categories = [
  { value: 'all',   label: 'All Games' },
  { value: 'fish',  label: 'Fish Games' },
  { value: 'slots', label: 'Slots' },
]

const gamesWithCovers = [
  'orion_stars', 'game_vault', 'juwa', 'juwa_2', 'game_room',
  'fire_kirin', 'cash_machine', 'panda_masters', 'vblink',
  'milkyway', 'golden_treasure', 'ultra_panda', 'vegas_sweep', 'egame', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'
]

// Source images are 896x1200 originals -- without a resize transform,
// Cloudinary was serving that full resolution for every grid thumbnail
// (which only ever displays at ~150-300px wide), downloading 4-8x more
// pixels than needed for every card on this page. w_450,c_fill,ar_143:209
// matches the card's own aspect-[143/209] CSS so the crop lines up exactly.
function getGameCover(gameId) {
  if (gamesWithCovers.includes(gameId)) {
    return `https://res.cloudinary.com/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/image/upload/w_450,c_fill,ar_143:209,f_auto,q_auto/game_logos/${gameId}.png`
  }
  return ''
}

// Icon/colors are purely cosmetic styling, deterministic per game id (no
// factual claim attached) -- kept as a static lookup. displayName/category/
// hot/isNew now come from the real API, not a second hardcoded catalog copy.
const GAME_STYLE = {
  fire_kirin:      { icon: 'local_fire_department', color1: '#1a0a2e', color2: '#3d1144' },
  orion_stars:     { icon: 'star',                  color1: '#0a1a3e', color2: '#112266' },
  juwa:            { icon: 'casino',                color1: '#0a2e1a', color2: '#114433' },
  juwa_2:          { icon: 'casino',                color1: '#0a2e1a', color2: '#114433' },
  game_vault:      { icon: 'lock',                  color1: '#2e1a0a', color2: '#441122' },
  vegas_sweep:     { icon: 'emoji_events',           color1: '#2e0a1a', color2: '#441133' },
  panda_masters:   { icon: 'pets',                  color1: '#1a2e0a', color2: '#334411' },
  golden_treasure: { icon: 'workspace_premium',      color1: '#2e2a0a', color2: '#443311' },
  vblink:          { icon: 'bolt',                  color1: '#0a1a2e', color2: '#113344' },
  milkyway:        { icon: 'token',                 color1: '#1a0a2e', color2: '#221144' },
  ultra_panda:     { icon: 'sports_esports',         color1: '#0a2e2e', color2: '#114444' },
  egame:           { icon: 'videogame_asset',         color1: '#2e0a2e', color2: '#441144' },
  cash_machine:    { icon: 'atm',                     color1: '#2e2e0a', color2: '#444411' },
  game_room:       { icon: 'meeting_room',            color1: '#2e1a2e', color2: '#442244' },
  dragon_fury:     { icon: 'local_fire_department',   color1: '#2e0a3e', color2: '#44114d' },
  ultra_thunder:   { icon: 'bolt',                    color1: '#0a1a3e', color2: '#15206e' },
  royal_treasure:  { icon: 'workspace_premium',       color1: '#3e2a0a', color2: '#5c3d11' },
  noble_777:       { icon: 'stars',                   color1: '#3e0a0a', color2: '#5c1111' },
  mr_all_in_one:   { icon: 'casino',                   color1: '#0a3e2a', color2: '#115c3d' },
  mafia_panda:     { icon: 'pets',                     color1: '#1a1a1a', color2: '#2e2e2e' },
  lucky_stars:     { icon: 'star',                      color1: '#2a0a3e', color2: '#3d115c' },
  yolo_777:        { icon: 'casino',                     color1: '#3e1a0a', color2: '#5c2a11' },
  blue_dragon:     { icon: 'local_fire_department',       color1: '#0a2a3e', color2: '#113d5c' }
}
const DEFAULT_STYLE = { icon: 'sports_esports', color1: '#1a0a2e', color2: '#2d1144' }

// Usually a no-op by the time this page mounts -- App.vue already kicked this
// off at boot (see store/games.js) -- but awaiting it again here is free
// (returns the cached/in-flight result) and keeps this page correct even if
// someone lands here first via a direct link. Same global full-screen
// LoadingScreen used by Home/Dashboard/Wallet/Spin/GameDetail (see App.vue +
// store/ui.js) -- without this, the grid below just rendered empty (header/
// footer visible, no games) for however long the catalog fetch took.
onMounted(async () => {
  const alreadyCached = gamesStore.loaded
  if (!alreadyCached) ui.startLoading('Loading the game library...')
  try {
    await gamesStore.fetchGames()
  } finally {
    if (!alreadyCached) ui.stopLoading()
  }
})

// onMounted never fires during vite-ssg's Node-side prerender pass -- without
// this, the game grid would bake into the static HTML empty (or populated
// only by luck, if App.vue's own unawaited fetchGames() call happened to
// resolve before the renderer got here). onServerPrefetch is Vue's SSR-only
// counterpart: ignored on the client, awaited by the server renderer before
// it serializes this component's output.
onServerPrefetch(() => gamesStore.fetchGames())

const allGames = computed(() => gamesStore.games.map(g => ({
  ...g,
  ...(GAME_STYLE[g.id] || DEFAULT_STYLE)
})))

const filteredGames = computed(() =>
  selectedCategory.value === 'all'
    ? allGames.value
    : allGames.value.filter(g => g.category === selectedCategory.value)
)
</script>
