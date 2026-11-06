<template>
  <div class="min-h-screen bg-background">
    <TopNav />
    <SideNav />
    <main class="md:ml-64 pt-[calc(5rem+var(--install-banner-h))] pb-12 px-margin-mobile md:px-margin-desktop">

      <!-- Hero Section -->
      <section class="relative rounded-3xl overflow-hidden mb-xl min-h-[640px] md:min-h-[600px] flex flex-col justify-end">
        <img :src="heroImage" alt="" class="absolute inset-0 w-full h-full object-cover" />
        <div class="absolute inset-0 bg-gradient-to-t from-background via-background/75 to-background/25"></div>
        <div class="absolute inset-0 bg-gradient-to-r from-background/85 via-background/30 to-transparent"></div>

        <div class="relative z-10 p-lg md:p-xl space-y-lg">
          <!-- Top badges -->
          <div class="flex flex-wrap gap-sm">
            <span class="hero-badge">
              <span class="w-1.5 h-1.5 rounded-full bg-primary shrink-0"></span>
              VIP High-Roller Lounge
            </span>
            <span class="hero-badge">
              <span class="material-symbols-outlined text-sm text-primary">redeem</span>
              {{ depositBonusPercent }}% First Deposit Bonus
            </span>
            <span class="hero-badge">
              <span class="material-symbols-outlined text-sm text-secondary">group_add</span>
              {{ referralBonusPercent }}% Referral Match Perk
            </span>
            <span class="hero-badge">
              <span class="material-symbols-outlined text-sm text-primary">verified</span>
              {{ gameCount }}+ Official Verified Platforms Live
            </span>
          </div>

          <!-- Headline -->
          <h1 class="font-display font-extrabold text-3xl sm:text-4xl md:text-6xl text-white leading-tight max-w-3xl">
            Where High Rollers Play.<br />
            <span class="text-gradient-gold">Instant Game IDs</span> &amp; Zero-Delay Cashouts.
          </h1>

          <!-- Subtext -->
          <p class="text-sm sm:text-base md:text-lg text-on-surface-variant max-w-2xl">
            Fund one master Uptown Vault to spawn instant game accounts, transfer credits in real-time, and cash out within seconds across Orion Stars, Fire Kirin, Game Vault, Juwa, and Milky Way.
          </p>

          <!-- Secondary pills -->
          <div class="flex flex-wrap gap-sm">
            <span class="hero-pill">
              <span class="material-symbols-outlined text-sm text-primary">card_giftcard</span>
              First Deposit: {{ depositBonusPercent }}% Instant Vault Match
            </span>
            <span class="hero-pill">
              <span class="material-symbols-outlined text-sm text-secondary">arrow_outward</span>
              Referral: {{ referralBonusPercent }}% Instant Match Bonus on Every Friend Deposit
            </span>
          </div>

          <!-- CTAs -->
          <div class="flex flex-wrap gap-sm sm:gap-md">
            <router-link :to="auth.isLoggedIn ? '/wallet' : '/register'"
              class="gold-gradient text-on-primary px-lg py-md rounded-xl font-bold text-sm sm:text-base shadow-gold flex items-center justify-center gap-xs active:scale-95 transition-all">
              <span class="material-symbols-outlined text-lg" style="font-variation-settings:'FILL' 1">redeem</span>
              {{ auth.isLoggedIn ? 'Deposit & Claim' : 'Sign Up & Claim' }} {{ depositBonusPercent }}% Bonus
            </router-link>
            <button @click="handleReferClick"
              class="bg-secondary-container text-on-secondary-container px-lg py-md rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-xs active:scale-95 transition-all hover:brightness-110 cursor-pointer">
              <span class="material-symbols-outlined text-lg">group_add</span>
              Refer &amp; Earn
            </button>
            <router-link to="/games"
              class="glass text-on-surface px-lg py-md rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-xs active:scale-95 transition-all hover:bg-surface-variant">
              <span class="material-symbols-outlined text-lg">sports_esports</span>
              Browse Games
            </router-link>
          </div>

          <!-- Bottom stats -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-sm pt-md border-t border-outline-variant/20 max-w-2xl">
            <div class="flex items-center gap-sm">
              <span class="material-symbols-outlined text-primary">bolt</span>
              <div>
                <p class="text-sm font-bold text-on-surface">Instant Loads</p>
                <p class="text-xs text-on-surface-variant">Instant platform push</p>
              </div>
            </div>
            <div class="flex items-center gap-sm">
              <span class="material-symbols-outlined text-primary">encrypted</span>
              <div>
                <p class="text-sm font-bold text-on-surface">256-Bit Escrow</p>
                <p class="text-xs text-on-surface-variant">Bank-grade vault safety</p>
              </div>
            </div>
            <div class="flex items-center gap-sm">
              <span class="material-symbols-outlined text-primary">payments</span>
              <div>
                <p class="text-sm font-bold text-on-surface">${{ paidOutThisMonth.toLocaleString() }}+ Paid Out</p>
                <p class="text-xs text-on-surface-variant">Processed this month</p>
              </div>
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
              <img :src="getGameCover(game.id)" loading="lazy" class="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-30 pointer-events-none" />
              <!-- Crisp centered logo (constrained to upper part to avoid text overlap) -->
              <div class="w-full h-[75%] flex items-center justify-center p-2.5 relative z-10 mt-2">
                <img :src="getGameCover(game.id)" loading="lazy" class="max-w-full max-h-full object-contain group-hover:scale-105 transition-transform duration-500" />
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
            <select v-model="selectedCategory" class="bg-surface-container border border-outline-variant text-on-surface-variant rounded-lg px-md py-xs text-xs outline-none focus:border-primary transition-all">
              <option value="all">All Platforms</option>
              <option value="fish">Fish Games</option>
              <option value="slots">Slots</option>
              <option value="table">Table Games</option>
            </select>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-lg">
            <router-link v-for="game in filteredGames" :key="game.id" :to="`/games/${game.id}`"
              class="glass rounded-2xl overflow-hidden group cursor-pointer hover:border-primary/40 hover:shadow-gold-sm transition-all duration-300 flex flex-col h-full bg-surface-container-low/40">
              
              <!-- Game Cover Graphic -->
              <div v-if="getGameCover(game.id)" class="aspect-[143/209] w-full overflow-hidden flex items-center justify-center bg-[#171324] relative p-1.5">
                <!-- Blurred ambient background -->
                <img :src="getGameCover(game.id)" loading="lazy" class="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-30 pointer-events-none" />
                <!-- Crisp centered cover -->
                <img :src="getGameCover(game.id)" loading="lazy" class="w-full h-full object-contain z-10 group-hover:scale-105 transition-transform duration-500 relative" />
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
                  <span class="material-symbols-outlined text-sm">workspace_premium</span>
                  <span>{{ auth.user?.vipPoints?.toLocaleString() }} VIP XP Points</span>
                </div>
              </div>
              <div class="space-y-md mb-xl">
                <p class="text-xs uppercase tracking-widest text-on-surface-variant">VIP PROGRESS</p>
                <div class="w-full bg-background h-3 rounded-full overflow-hidden border border-outline-variant">
                  <div class="bg-primary shadow-gold h-full" :style="`width: ${vipProgress.percent}%`"></div>
                </div>
                <div class="flex justify-between text-xs font-bold">
                  <span class="text-on-surface capitalize">{{ auth.user?.vipTier?.replace('_',' ') }} Tier</span>
                  <span class="text-primary">{{ vipProgress.nextLabel }}</span>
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
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import TopNav    from '@/components/layout/TopNav.vue'
import SideNav   from '@/components/layout/SideNav.vue'
import AppFooter from '@/components/layout/AppFooter.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { useGamesStore } from '@/store/games'
import api from '@/composables/useApi'
import heroImage from '@/assets/hero-casino-lounge.png'

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const gamesStore = useGamesStore()
const selectedCategory = ref('all')

// Usually a no-op by the time this page mounts -- App.vue already kicked this
// off at boot (see store/games.js) -- but calling it again here is free
// (returns the cached/in-flight result) and keeps this page correct even if
// someone lands here first via a direct link.
onMounted(() => gamesStore.fetchGames())

// ─── Hero stats -- real numbers, not the hardcoded marketing copy from the
// reference design (e.g. a fixed "100% Vault Match" or "$2.4M Paid Out"
// would silently go stale the moment an admin changes the bonus rate, or
// just be untrue). Defaults here are only what's shown before these
// resolve, not fallback marketing claims.
const depositBonusPercent = ref(100)
const referralBonusPercent = ref(100)
const gameCount = ref(0)
const paidOutThisMonth = ref(0)

async function loadHeroStats() {
  try {
    const [bonusRes, statsRes] = await Promise.all([
      api.get('/bonuses/public-settings'),
      api.get('/stats/public-home')
    ])
    depositBonusPercent.value = bonusRes.data.data.depositBonusPercent
    referralBonusPercent.value = bonusRes.data.data.referralBonusPercent
    gameCount.value = statsRes.data.data.gameCount
    paidOutThisMonth.value = Math.round(statsRes.data.data.paidOutThisMonth)
  } catch (e) {
    console.error('Failed to load hero stats', e)
  }
}
onMounted(loadHeroStats)

function handleReferClick() {
  if (auth.isLoggedIn) {
    ui.openReferralModal()
  } else {
    router.push('/register')
  }
}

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

// Per-game icon/colors are purely cosmetic (same for every visitor, no
// factual claim attached) so they stay a static lookup client-side; the
// actual displayName/category/hot/isNew badges come from the real API below
// -- these used to be a second hardcoded copy of the whole catalog with
// fabricated subtitles ("Jackpot: $24,500", "2.4k Players Online", etc.).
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
  game_room:       { icon: 'meeting_room',            color1: '#2e1a2e', color2: '#442244' }
}
const DEFAULT_STYLE = { icon: 'sports_esports', color1: '#1a0a2e', color2: '#2d1144' }
const CATEGORY_LABELS = { fish: 'Fish Games', slots: 'Slots', table: 'Table Games' }

const gameLibrary = computed(() => gamesStore.games.map(g => ({
  ...g,
  ...(GAME_STYLE[g.id] || DEFAULT_STYLE)
})))

// "Trending Now" surfaces whatever the admin has actually tagged Hot; if
// nothing's tagged yet, fall back to the first few games so the section
// isn't empty on a fresh install rather than showing fabricated stats.
const trendingGames = computed(() => {
  const hot = gameLibrary.value.filter(g => g.hot)
  return (hot.length > 0 ? hot : gameLibrary.value).slice(0, 4).map(g => ({
    ...g,
    subtitle: CATEGORY_LABELS[g.category] || ''
  }))
})

const filteredGames = computed(() => {
  if (selectedCategory.value === 'all') return gameLibrary.value
  return gameLibrary.value.filter(g => g.category === selectedCategory.value)
})

const vipProgress = computed(() => {
  const points = auth.user?.vipPoints || 0
  const tier = auth.user?.vipTier || 'bronze'
  
  const tiers = {
    bronze: { limit: 1000, next: 'Silver' },
    silver: { limit: 5000, next: 'Gold' },
    gold: { limit: 15000, next: 'Platinum' },
    platinum: { limit: 50000, next: 'Diamond' },
    diamond: { limit: 150000, next: 'Black Diamond' },
    black_diamond: { limit: Infinity, next: null }
  }
  
  const currentTier = tiers[tier] || tiers.bronze
  if (currentTier.limit === Infinity) {
    return {
      nextLabel: 'Max Level',
      percent: 100
    }
  }
  
  const percent = Math.min(100, Math.max(0, (points / currentTier.limit) * 100))
  return {
    nextLabel: `${currentTier.next} Tier`,
    percent
  }
})
</script>
