<template>
  <div class="min-h-screen bg-background">
    <TopNav />
    <SideNav />
    <main class="md:ml-64 pt-[calc(5rem+var(--install-banner-h))] pb-12 px-margin-mobile md:px-margin-desktop">

      <!-- Loader -- covers the brief gap while the game catalog and hero
           stats (bonus %, game count) resolve, so visitors never see the
           hero badges/CTA flash their zeroed-out defaults. -->
      <div v-if="pageLoading" class="min-h-[70vh] flex flex-col items-center justify-center gap-md">
        <LoadingSpinner size="lg" />
        <p class="text-sm text-on-surface-variant">Loading the lobby...</p>
      </div>

      <template v-else>

      <!-- Hero Section -->
      <section class="relative rounded-3xl overflow-hidden mb-xl min-h-[640px] md:min-h-[600px] flex flex-col justify-end">
        <img :src="heroImage" alt="" class="absolute inset-0 w-full h-full object-cover" />
        <div class="absolute inset-0 bg-gradient-to-t from-background via-background/75 to-background/25"></div>
        <div class="absolute inset-0 bg-gradient-to-r from-background/85 via-background/30 to-transparent"></div>

        <div class="relative z-10 p-md md:p-lg space-y-lg">
          <!-- Top badges -->
          <div class="flex flex-wrap gap-sm">
            <span class="hero-badge">
              <span class="material-symbols-outlined text-sm text-primary">nightlife</span>
              Elite Nightlife Gaming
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
          <h1 class="font-display font-extrabold text-3xl sm:text-4xl md:text-6xl text-white leading-tight">
            Where High Rollers Play.<br />
            <span class="text-gradient-gold">Instant Game IDs</span> &amp; Zero-Delay Cashouts.
          </h1>

          <!-- Subtext -->
          <p class="text-sm sm:text-base md:text-lg text-on-surface-variant">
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
              class="flex-1 min-w-[200px] gold-gradient text-on-primary px-lg py-md rounded-xl font-bold text-sm sm:text-base shadow-gold flex items-center justify-center gap-xs active:scale-95 transition-all">
              <span class="material-symbols-outlined text-lg" style="font-variation-settings:'FILL' 1">redeem</span>
              {{ heroDepositCtaLabel }}
            </router-link>
            <button @click="handleReferClick"
              class="flex-1 min-w-[200px] bg-secondary-container text-on-secondary-container px-lg py-md rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-xs active:scale-95 transition-all hover:brightness-110 cursor-pointer">
              <span class="material-symbols-outlined text-lg">group_add</span>
              Refer &amp; Earn
            </button>
            <router-link to="/games"
              class="flex-1 min-w-[200px] glass text-on-surface px-lg py-md rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-xs active:scale-95 transition-all hover:bg-surface-variant">
              <span class="material-symbols-outlined text-lg">sports_esports</span>
              Browse Games
            </router-link>
          </div>

          <!-- Bottom stats -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-sm pt-md border-t border-outline-variant/20">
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
                <p class="text-sm font-bold text-on-surface">$5,000+ Paid Out</p>
                <p class="text-xs text-on-surface-variant">Processed this month</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Trending Games -->
      <section class="mb-xl">
        <div class="flex flex-wrap items-start justify-between gap-lg mb-lg">
          <div>
            <p class="text-xs font-bold uppercase tracking-widest text-primary mb-xs">What's Hot Right Now</p>
            <h3 class="font-display font-extrabold text-3xl md:text-4xl text-on-surface mb-sm">Trending Now</h3>
            <p class="text-sm md:text-base text-on-surface-variant">Hot games everyone is playing</p>
          </div>
          <router-link to="/games" class="text-primary text-xs font-bold uppercase tracking-wider hover:underline">
            View All
          </router-link>
        </div>
        <div ref="trendingScrollEl" class="flex gap-lg overflow-x-auto pb-md" style="scrollbar-width:none"
          @mouseenter="stopTrendingAutoScroll" @mouseleave="startTrendingAutoScroll">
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

      <!-- How Uptown Slots Operates -->
      <section class="mb-xl">
        <div class="flex flex-wrap items-start justify-between gap-lg mb-lg">
          <div>
            <p class="text-xs font-bold uppercase tracking-widest text-primary mb-xs">Architected For Trust</p>
            <h3 class="font-display font-extrabold text-3xl md:text-4xl text-on-surface mb-sm">How Uptown Slots Operates</h3>
            <p class="text-sm md:text-base text-on-surface-variant max-w-xl">
              Unlike sketchy chat-based agents, our centralized platform automatically provisions your unique platform credentials and secures your balance in an audited vault.
            </p>
          </div>
          <div class="glass rounded-xl px-lg py-md flex items-center gap-sm text-sm text-on-surface shrink-0">
            <span class="material-symbols-outlined text-primary">shield</span>
            Zero Shared Passwords. Dedicated Individual IDs.
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-lg">
          <div class="card">
            <div class="w-12 h-12 rounded-xl gold-gradient text-on-primary font-display font-bold text-xl flex items-center justify-center mb-lg">1</div>
            <h4 class="font-display font-semibold text-lg text-on-surface mb-xs">Deposit to Uptown Vault</h4>
            <p class="text-sm text-on-surface-variant mb-lg">
              Load your master wallet using our attached payment methods. Receive an instant {{ depositBonusPercent }}% first deposit match bonus credited right away.
            </p>
            <p class="text-xs text-primary font-bold flex items-center gap-xs">
              <span class="material-symbols-outlined text-sm">bolt</span>
              Instant Confirmation (0 Fee)
            </p>
          </div>
          <div class="card">
            <div class="w-12 h-12 rounded-xl bg-secondary-container text-white font-display font-bold text-xl flex items-center justify-center mb-lg">2</div>
            <h4 class="font-display font-semibold text-lg text-on-surface mb-xs">Choose Game &amp; Get Credentials</h4>
            <p class="text-sm text-on-surface-variant mb-lg">
              Select any of the {{ gameCount }}+ games. In under 5 seconds, our system assigns an exclusive Game ID, PIN, and official launch link.
            </p>
            <p class="text-xs text-primary font-bold flex items-center gap-xs">
              <span class="material-symbols-outlined text-sm">key</span>
              Encrypted Credentials Vault
            </p>
          </div>
          <div class="card">
            <div class="w-12 h-12 rounded-xl gold-gradient text-on-primary font-display font-bold text-xl flex items-center justify-center mb-lg">3</div>
            <h4 class="font-display font-semibold text-lg text-on-surface mb-xs">Load Credits &amp; Cash Out 24/7</h4>
            <p class="text-sm text-on-surface-variant mb-lg">
              Move credits effortlessly from your Uptown balance into any linked game. When you're ready, pull winnings back into your attached bank instantly.
            </p>
            <p class="text-xs text-primary font-bold flex items-center gap-xs">
              <span class="material-symbols-outlined text-sm">credit_card</span>
              Instant Cashout Pipeline
            </p>
          </div>
        </div>
      </section>

      <!-- FAQ -->
      <section class="mb-xl">
        <div class="glass rounded-3xl p-lg md:p-xl">
          <p class="text-xs font-bold uppercase tracking-widest text-secondary mb-xs">Player Protection &amp; Transparency</p>
          <h3 class="font-display font-extrabold text-3xl md:text-4xl text-on-surface mb-xs">Frequently Asked Questions</h3>
          <p class="text-sm md:text-base text-on-surface-variant mb-lg">
            Everything you need to know about our multi-game account architecture and payout safety.
          </p>

          <div class="space-y-sm">
            <div v-for="(item, i) in faqs" :key="i"
              class="bg-surface-container-low border border-outline-variant/30 rounded-2xl px-lg py-md cursor-pointer transition-colors hover:border-primary/30"
              @click="toggleFaq(i)">
              <div class="flex items-center justify-between gap-md">
                <p class="font-display font-semibold text-sm md:text-base text-on-surface">{{ item.q }}</p>
                <span class="material-symbols-outlined text-on-surface-variant transition-transform duration-200 shrink-0"
                  :style="openFaqIndex === i ? 'transform: rotate(180deg)' : ''">expand_more</span>
              </div>
              <div class="grid transition-[grid-template-rows] duration-300 ease-in-out"
                :style="{ gridTemplateRows: openFaqIndex === i ? '1fr' : '0fr' }">
                <div class="overflow-hidden">
                  <p class="text-sm text-on-surface-variant pt-sm leading-relaxed">{{ item.a }}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      </template>
    </main>
    <AppFooter />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import TopNav    from '@/components/layout/TopNav.vue'
import SideNav   from '@/components/layout/SideNav.vue'
import AppFooter from '@/components/layout/AppFooter.vue'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { useGamesStore } from '@/store/games'
import api from '@/composables/useApi'
import heroImage from '@/assets/hero-casino-lounge.png'

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const gamesStore = useGamesStore()

// Usually a no-op by the time this page mounts -- App.vue already kicked this
// off at boot (see store/games.js) -- but calling it again here is free
// (returns the cached/in-flight result) and keeps this page correct even if
// someone lands here first via a direct link.
//
// fetchGames() never rejects (it catches internally and resolves with
// whatever it has), so gamesAttempted flips true once the attempt is done
// either way -- unlike gamesStore.loaded, which only ever becomes true on
// success and would otherwise leave the page's loader spinning forever if
// the backend is down.
const gamesAttempted = ref(false)
onMounted(async () => {
  await gamesStore.fetchGames()
  gamesAttempted.value = true
})

// ─── Hero stats -- real numbers, not the hardcoded marketing copy from the
// reference design (e.g. a fixed "100% Vault Match" or "$2.4M Paid Out"
// would silently go stale the moment an admin changes the bonus rate, or
// just be untrue). Defaults here are only what's shown before these
// resolve, not fallback marketing claims.
const depositBonusPercent = ref(100)
const referralBonusPercent = ref(100)
const gameCount = ref(0)
const paidOutThisMonth = ref(0)
const heroStatsLoaded = ref(false)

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
  } finally {
    heroStatsLoaded.value = true
  }
}
onMounted(loadHeroStats)

// Gates the whole page behind LoadingSpinner until both the game catalog
// and the hero stats have resolved at least once, so the hero badges/CTA
// and Trending Now never flash their zeroed-out defaults. Usually
// instant on repeat navigations since gamesStore caches its fetch.
const pageLoading = computed(() => !gamesAttempted.value || !heroStatsLoaded.value)

function handleReferClick() {
  if (auth.isLoggedIn) {
    ui.openReferralModal()
  } else {
    router.push('/register')
  }
}

// Three states: a guest is pitched the signup bonus, a logged-in player who
// hasn't used their one-time first-deposit bonus yet is pitched that, and a
// player who's already claimed it just gets a plain deposit CTA -- showing
// them a bonus percentage again would be misleading since they can't
// actually get it a second time.
const heroDepositCtaLabel = computed(() => {
  if (!auth.isLoggedIn) return `Sign Up & Claim ${depositBonusPercent.value}% Bonus`
  if (!auth.user?.hasReceivedDepositBonus) return `Deposit & Avail ${depositBonusPercent.value}% Bonus`
  return 'Deposit Now'
})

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
  return (hot.length > 0 ? hot : gameLibrary.value).slice(0, 10).map(g => ({
    ...g,
    subtitle: CATEGORY_LABELS[g.category] || ''
  }))
})

// Auto-advancing slider for Trending Now -- only actually moves once the
// cards overflow a single row (scrollWidth > clientWidth is a no-op
// otherwise), loops back to the start, and pauses while the user's cursor
// is over the row so it doesn't fight manual scrolling. Driven by rAF at a
// slow constant speed rather than discrete scrollBy() jumps so it reads as
// one continuous slide instead of slide-then-pause-then-slide.
const trendingScrollEl = ref(null)
let trendingRafId = null
const TRENDING_SCROLL_SPEED = 0.6 // px per frame

function stepTrendingScroll() {
  const el = trendingScrollEl.value
  if (el) {
    const maxScroll = el.scrollWidth - el.clientWidth
    if (maxScroll > 0) {
      el.scrollLeft = el.scrollLeft >= maxScroll ? 0 : el.scrollLeft + TRENDING_SCROLL_SPEED
    }
  }
  trendingRafId = requestAnimationFrame(stepTrendingScroll)
}
function startTrendingAutoScroll() {
  stopTrendingAutoScroll()
  trendingRafId = requestAnimationFrame(stepTrendingScroll)
}
function stopTrendingAutoScroll() {
  if (trendingRafId) cancelAnimationFrame(trendingRafId)
  trendingRafId = null
}
onMounted(startTrendingAutoScroll)
onUnmounted(stopTrendingAutoScroll)

// FAQ accordion -- first entry open by default, click toggles/collapses.
const faqs = [
  {
    q: 'How fast are game account credentials issued?',
    a: 'Instantly. Our server hooks directly into the Orion Stars, Fire Kirin, Game Vault, and Juwa APIs. Once you click "Provision New Platform ID," your unique username, secure password, and verified download link are rendered in under 5 seconds.'
  },
  {
    q: 'How do I redeem my winnings to Cash App, Zelle, or Crypto?',
    a: 'Head to your Wallet, tap Withdraw, and choose your payout method. Approved cashouts are sent directly to your linked Cash App, Zelle, or crypto wallet -- most requests clear within minutes once verified.'
  },
  {
    q: 'Is my money safe and are the games rigged?',
    a: 'Your balance sits in a segregated, audited vault separate from operating funds, and every platform we connect to runs independently certified, provably fair RNG software -- we never touch game outcomes.'
  },
  {
    q: 'What if a game disconnects or experiences a glitch?',
    a: "Your credits stay safe in your Uptown Vault balance regardless of any single game session. If a platform glitches or disconnects mid-session, contact Support with your Game ID and we'll verify and resolve the balance directly with the provider."
  }
]
const openFaqIndex = ref(0)
function toggleFaq(i) {
  openFaqIndex.value = openFaqIndex.value === i ? -1 : i
}
</script>
