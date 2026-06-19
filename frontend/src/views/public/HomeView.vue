<template>
  <div class="min-h-screen bg-background">
    <TopNav />
    <SideNav />
    <main class="md:ml-64 pt-20 pb-12 px-margin-mobile md:px-margin-desktop">

      <!-- Hero Section -->
      <section class="relative h-[420px] md:h-[500px] rounded-3xl overflow-hidden mb-xl group">
        <div class="w-full h-full bg-gradient-to-br from-surface-container via-[#1a0a2e] to-background flex items-center">
          <div class="absolute inset-0 opacity-20"
            style="background: radial-gradient(ellipse at 70% 50%, rgba(93,3,202,0.6) 0%, transparent 70%)"></div>
        </div>
        <div class="absolute inset-0 bg-gradient-to-r from-background via-background/50 to-transparent flex items-center px-xl">
          <div class="max-w-xl">
            <span class="bg-primary-container text-on-primary-container px-md py-xs rounded-full text-xs font-bold uppercase inline-block mb-md">
              PREMIUM EXPERIENCE
            </span>
            <h2 class="font-display font-bold text-4xl md:text-6xl text-primary mb-md leading-tight">
              Fortune Favors<br/>the Elite
            </h2>
            <p class="text-lg text-on-surface-variant mb-xl max-w-md">
              Step into the most exclusive digital gaming lounge. High stakes, instant rewards, and unmatched precision.
            </p>
            <div class="flex gap-md">
              <router-link to="/spin"
                class="gold-gradient text-on-primary px-xl py-md rounded-xl font-bold text-lg shadow-gold flex items-center gap-md active:scale-95 transition-all">
                <span class="material-symbols-outlined" style="font-variation-settings:'FILL' 1">casino</span>
                Spin to Win
              </router-link>
              <router-link to="/games"
                class="glass text-on-surface px-xl py-md rounded-xl font-bold text-lg active:scale-95 transition-all hover:bg-surface-variant">
                Explore All
              </router-link>
            </div>
          </div>
        </div>
      </section>

      <!-- Trending Games -->
      <section class="mb-xl">
        <div class="flex justify-between items-end mb-lg">
          <div>
            <h3 class="font-display font-semibold text-2xl text-on-surface">Trending Now</h3>
            <p class="text-sm text-on-surface-variant">Hot games everyone is playing</p>
          </div>
          <router-link to="/games" class="text-primary text-xs font-bold uppercase tracking-wider hover:underline">
            View All
          </router-link>
        </div>
        <div class="flex gap-lg overflow-x-auto pb-md" style="scrollbar-width:none">
          <div v-for="game in trendingGames" :key="game.id"
            class="min-w-[260px] h-[320px] rounded-2xl overflow-hidden glass relative group flex-shrink-0 cursor-pointer hover:border-primary/40 hover:shadow-gold-sm transition-all duration-300"
            @click="$router.push(`/games/${game.id}`)">
            
            <div v-if="getGameCover(game.id)" class="w-full h-full bg-[#171324] relative overflow-hidden">
              <!-- Blurred ambient background -->
              <img :src="getGameCover(game.id)" class="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-30 pointer-events-none" />
              <!-- Crisp centered logo (constrained to upper part to avoid text overlap) -->
              <div class="w-full h-[75%] flex items-center justify-center p-2.5 relative z-10 mt-2">
                <img :src="getGameCover(game.id)" class="max-w-full max-h-full object-contain group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div class="absolute inset-0 bg-gradient-to-t from-[#11091c]/95 via-transparent to-transparent pointer-events-none z-20"></div>
            </div>
            <div v-else class="w-full h-full"
              :style="`background: linear-gradient(135deg, ${game.color1} 0%, ${game.color2} 100%)`">
            </div>
            
            <div class="absolute inset-x-0 bottom-0 p-lg bg-gradient-to-t from-background/95 via-background/40 to-transparent z-30">
              <div class="flex gap-1 mb-1">
                <span v-if="game.hot"  class="badge-hot">HOT</span>
                <span v-if="game.isNew" class="badge-new">NEW</span>
              </div>
              <h4 class="font-display font-semibold text-lg text-primary mt-1">{{ game.displayName }}</h4>
              <p class="text-sm text-on-surface-variant leading-snug">{{ game.subtitle }}</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Game Library + Wallet -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-xl">
        <div class="lg:col-span-2">
          <div class="flex items-center justify-between mb-lg">
            <h3 class="font-display font-semibold text-2xl text-on-surface">Game Library</h3>
            <select class="bg-surface-container border border-outline-variant text-on-surface-variant rounded-lg px-md py-xs text-xs">
              <option>All Platforms</option>
              <option>Fish Games</option>
              <option>Slots</option>
              <option>Table</option>
            </select>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-lg">
            <router-link v-for="game in gameLibrary" :key="game.id" :to="`/games/${game.id}`"
              class="glass rounded-2xl overflow-hidden group cursor-pointer hover:border-primary/40 hover:shadow-gold-sm transition-all duration-300 flex flex-col h-full bg-surface-container-low/40">
              
              <!-- Game Cover Graphic -->
              <div v-if="getGameCover(game.id)" class="aspect-[143/209] w-full overflow-hidden flex items-center justify-center bg-[#171324] relative p-1.5">
                <!-- Blurred ambient background -->
                <img :src="getGameCover(game.id)" class="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-30 pointer-events-none" />
                <!-- Crisp centered cover -->
                <img :src="getGameCover(game.id)" class="w-full h-full object-contain z-10 group-hover:scale-105 transition-transform duration-500 relative" />
                <div class="absolute inset-0 bg-gradient-to-t from-[#11091c]/75 via-transparent to-[#11091c]/25 pointer-events-none z-20"></div>
              </div>
              
              <div v-else class="aspect-[143/209] w-full flex flex-col items-center justify-center p-md relative"
                :style="`background: linear-gradient(135deg, ${game.color1 || '#1a0a2e'} 0%, ${game.color2 || '#221144'} 100%)`">
                <span class="material-symbols-outlined text-primary text-5xl mb-sm">{{ game.icon }}</span>
              </div>

              <div class="p-md flex-grow flex flex-col justify-between">
                <p class="font-display font-semibold text-sm text-on-surface leading-snug">{{ game.displayName }}</p>
                <p class="text-xs text-primary font-bold uppercase tracking-wider mt-3 flex items-center gap-1 group-hover:text-white transition-colors">
                  PLAY NOW
                  <span class="material-symbols-outlined text-xs group-hover:translate-x-1 transition-transform duration-300">arrow_forward</span>
                </p>
              </div>
            </router-link>
          </div>
        </div>

        <!-- Wallet Teaser -->
        <div class="lg:col-span-1">
          <div class="sticky top-28 bg-surface-container border border-outline-variant rounded-3xl p-lg shadow-xl">
            <h3 class="font-display font-semibold text-xl text-on-surface mb-md flex items-center gap-sm">
              <span class="material-symbols-outlined text-primary">account_balance_wallet</span>
              Wallet Status
            </h3>
            <template v-if="auth.isLoggedIn">
              <div class="bg-surface-container-highest rounded-2xl p-lg mb-lg relative overflow-hidden">
                <p class="text-xs uppercase tracking-widest text-on-surface-variant mb-xs">AVAILABLE BALANCE</p>
                <h4 class="font-display font-bold text-3xl text-primary">
                  ${{ formatBalance(auth.user?.depositBalance) }}
                </h4>
                <div class="mt-md flex items-center gap-xs text-secondary text-sm">
                  <span class="material-symbols-outlined text-sm">trending_up</span>
                  <span>+15% this week</span>
                </div>
              </div>
              <div class="space-y-md mb-xl">
                <p class="text-xs uppercase tracking-widest text-on-surface-variant">VIP PROGRESS</p>
                <div class="w-full bg-background h-3 rounded-full overflow-hidden border border-outline-variant">
                  <div class="bg-primary shadow-gold h-full w-3/4"></div>
                </div>
                <div class="flex justify-between text-xs font-bold">
                  <span class="text-on-surface capitalize">{{ auth.user?.vipTier }} Tier</span>
                  <span class="text-primary">Next Tier</span>
                </div>
              </div>
              <div class="space-y-sm">
                <router-link to="/wallet" class="w-full gold-gradient text-on-primary py-lg rounded-2xl font-bold text-base block text-center shadow-gold">
                  INSTANT DEPOSIT
                </router-link>
                <router-link to="/wallet" class="w-full glass text-on-surface py-lg rounded-2xl font-bold text-base block text-center hover:bg-surface-variant transition-colors">
                  WITHDRAW FUNDS
                </router-link>
              </div>
            </template>
            <template v-else>
              <div class="text-center py-lg">
                <p class="text-on-surface-variant text-sm mb-lg">Sign in to view your balance and start winning.</p>
                <button @click="auth.loginWithGoogle()"
                  class="w-full gold-gradient text-on-primary py-md rounded-xl font-bold text-sm shadow-gold">
                  SIGN IN TO PLAY
                </button>
              </div>
            </template>
          </div>
        </div>
      </div>
    </main>
    <AppFooter />
  </div>
</template>

<script setup>
import TopNav    from '@/components/layout/TopNav.vue'
import SideNav   from '@/components/layout/SideNav.vue'
import AppFooter from '@/components/layout/AppFooter.vue'
import { useAuthStore } from '@/store/auth'

const auth = useAuthStore()

function formatBalance(val = 0) {
  return Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const gamesWithCovers = [
  'orion_stars', 'game_vault', 'juwa', 'juwa_2', 'game_room', 
  'fire_kirin', 'cash_machine', 'panda_masters', 'vblink', 
  'milkyway', 'golden_treasure', 'ultra_panda', 'vegas_sweep', 'egame'
]

function getGameCover(gameId) {
  if (gamesWithCovers.includes(gameId)) {
    return `https://res.cloudinary.com/dc5lgryo3/image/upload/f_auto,q_auto/game_logos/${gameId}.png`
  }
  return ''
}

const trendingGames = [
  { id: 'fire_kirin',    displayName: 'Fire Kirin',    subtitle: 'Jackpot: $24,500', hot: true,  isNew: false, color1: '#1a0a2e', color2: '#2d1144' },
  { id: 'orion_stars',   displayName: 'Orion Stars',   subtitle: '2.4k Players Online', hot: false, isNew: true,  color1: '#0a1a2e', color2: '#112244' },
  { id: 'juwa',          displayName: 'Juwa',          subtitle: 'Free Spins Available', hot: false, isNew: false, color1: '#0a2e1a', color2: '#114422' },
  { id: 'game_vault',    displayName: 'Game Vault',    subtitle: 'Multi-Jackpot System', hot: false, isNew: false, color1: '#2e1a0a', color2: '#442211' },
]

const gameLibrary = [
  { id: 'milkyway',     displayName: 'Milky Way',     icon: 'token', color1: '#1a0a2e', color2: '#221144' },
  { id: 'panda_masters',displayName: 'Panda Masters', icon: 'diamond', color1: '#1a2e0a', color2: '#334411' },
  { id: 'vegas_sweep',  displayName: 'Vegas Sweep',   icon: 'emoji_events', color1: '#2e0a1a', color2: '#441133' },
  { id: 'golden_treasure',displayName: 'Golden Treasure',icon: 'auto_awesome', color1: '#2e2a0a', color2: '#443311' },
  { id: 'ultra_panda',  displayName: 'Ultra Panda',   icon: 'pets', color1: '#0a2e2e', color2: '#114444' },
  { id: 'vblink',       displayName: 'Vblink',        icon: 'bolt', color1: '#0a1a2e', color2: '#113344' },
]
</script>
