<template>
  <div class="min-h-screen bg-background">
    <TopNav />
    <SideNav />
    <main class="md:ml-64 pt-24 pb-xl px-margin-mobile md:px-margin-desktop">
      <div class="mb-xl">
        <h1 class="font-display font-bold text-5xl text-on-surface">Game Library</h1>
        <p class="text-on-surface-variant text-lg mt-1">15 premium games — high stakes, instant rewards</p>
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
        <router-link v-for="game in filteredGames" :key="game.id" :to="`/games/${game.id}`"
          class="glass rounded-2xl overflow-hidden group cursor-pointer hover:border-primary/40 hover:shadow-gold-sm transition-all duration-300 flex flex-col h-full bg-surface-container-low/40">
          
          <!-- Game Cover Graphic -->
          <div v-if="getGameCover(game.id)" class="aspect-[143/209] w-full overflow-hidden flex items-center justify-center bg-[#171324] relative">
            <!-- Blurred ambient background -->
            <img :src="getGameCover(game.id)" class="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-30 pointer-events-none" />
            <!-- Crisp centered cover -->
            <img :src="getGameCover(game.id)" class="w-full h-full object-contain z-10 group-hover:scale-108 transition-transform duration-500 relative" />
            <div class="absolute inset-0 bg-gradient-to-t from-[#11091c]/75 via-transparent to-[#11091c]/25 pointer-events-none z-20"></div>
          </div>
          
          <div v-else class="aspect-[143/209] w-full flex flex-col items-center justify-center p-md relative"
            :style="`background: linear-gradient(135deg, ${game.color1} 0%, ${game.color2} 100%)`">
            <span class="material-symbols-outlined text-primary text-5xl mb-sm">{{ game.icon }}</span>
          </div>

          <div class="p-md flex-grow flex flex-col justify-between">
            <div>
              <div class="flex gap-1 mb-1.5">
                <span v-if="game.hot"  class="badge-hot">HOT</span>
                <span v-if="game.isNew" class="badge-new">NEW</span>
              </div>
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
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import TopNav    from '@/components/layout/TopNav.vue'
import SideNav   from '@/components/layout/SideNav.vue'
import AppFooter from '@/components/layout/AppFooter.vue'

const selectedCategory = ref('all')
const categories = [
  { value: 'all',   label: 'All Games' },
  { value: 'fish',  label: 'Fish Games' },
  { value: 'slots', label: 'Slots' },
  { value: 'table', label: 'Table Games' },
]

const gamesWithCovers = [
  'orion_stars', 'game_vault', 'juwa', 'juwa_2', 'game_room', 
  'fire_kirin', 'cash_machine', 'panda_masters', 'vblink', 
  'milkyway', 'golden_treasure', 'ultra_panda', 'vegas_sweep', 'egame'
]

function getGameCover(gameId) {
  if (gamesWithCovers.includes(gameId)) {
    return new URL(`../../assets/games/${gameId}.png`, import.meta.url).href
  }
  return ''
}

const allGames = [
  { id: 'fire_kirin',      displayName: 'Fire Kirin',      category: 'fish',  hot: true,  isNew: false, icon: 'local_fire_department', color1: '#1a0a2e', color2: '#3d1144' },
  { id: 'orion_stars',     displayName: 'Orion Stars',     category: 'fish',  hot: false, isNew: true,  icon: 'star',                  color1: '#0a1a3e', color2: '#112266' },
  { id: 'juwa',            displayName: 'Juwa',            category: 'slots', hot: false, isNew: false, icon: 'casino',                color1: '#0a2e1a', color2: '#114433' },
  { id: 'juwa_2',          displayName: 'Juwa 2.0',        category: 'slots', hot: false, isNew: true,  icon: 'casino',                color1: '#0a2e1a', color2: '#114433' },
  { id: 'game_vault',      displayName: 'Game Vault',      category: 'slots', hot: false, isNew: false, icon: 'lock',                  color1: '#2e1a0a', color2: '#441122' },
  { id: 'vegas_sweep',     displayName: 'Vegas Sweep',     category: 'slots', hot: false, isNew: false, icon: 'emoji_events',          color1: '#2e0a1a', color2: '#441133' },
  { id: 'panda_masters',   displayName: 'Panda Masters',   category: 'fish',  hot: false, isNew: false, icon: 'pets',                  color1: '#1a2e0a', color2: '#334411' },
  { id: 'golden_treasure', displayName: 'Golden Treasure', category: 'slots', hot: false, isNew: false, icon: 'workspace_premium',     color1: '#2e2a0a', color2: '#443311' },
  { id: 'vblink',          displayName: 'Vblink',          category: 'table', hot: false, isNew: false, icon: 'bolt',                  color1: '#0a1a2e', color2: '#113344' },
  { id: 'milkyway',        displayName: 'Milky Way',       category: 'fish',  hot: false, isNew: false, icon: 'token',                 color1: '#1a0a2e', color2: '#221144' },
  { id: 'ultra_panda',     displayName: 'Ultra Panda',     category: 'fish',  hot: false, isNew: false, icon: 'sports_esports',        color1: '#0a2e2e', color2: '#114444' },
  { id: 'egame',           displayName: 'Egame',           category: 'table', hot: false, isNew: false, icon: 'videogame_asset',       color1: '#2e0a2e', color2: '#441144' },
  { id: 'acebook',         displayName: 'Acebook',         category: 'table', hot: false, isNew: false, icon: 'style',                 color1: '#1a2e2e', color2: '#224444' },
  { id: 'cash_machine',    displayName: 'Cash Machine',    category: 'slots', hot: false, isNew: false, icon: 'atm',                   color1: '#2e2e0a', color2: '#444411' },
  { id: 'game_room',       displayName: 'Game Room',       category: 'table', hot: false, isNew: false, icon: 'meeting_room',          color1: '#2e1a2e', color2: '#442244' },
]

const filteredGames = computed(() =>
  selectedCategory.value === 'all'
    ? allGames
    : allGames.filter(g => g.category === selectedCategory.value)
)
</script>
