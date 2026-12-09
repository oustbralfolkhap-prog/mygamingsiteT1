<template>
  <AppLayout>
    <div class="space-y-xl">
      <!-- Welcome -->
      <div>
        <h2 class="font-display font-bold text-5xl text-on-surface">
          Welcome back, <span class="text-primary">{{ auth.user?.name?.split(' ')[0] }}</span>
        </h2>
        <p class="text-on-surface-variant text-lg mt-1">The tables are hot tonight. Ready for the next win?</p>
      </div>

      <!-- Bento Grid: Wallet + Referral -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-lg">
        <!-- Balance + Tier, stacked -->
        <div class="lg:col-span-6 flex flex-col gap-lg">
          <!-- Balance -->
          <div class="glass rounded-xl p-lg relative overflow-hidden min-h-[200px] flex flex-col justify-between flex-grow">
            <div class="absolute top-0 right-0 p-lg opacity-10">
              <span class="material-symbols-outlined text-[120px]">payments</span>
            </div>
            <div class="relative">
              <span class="text-xs font-bold uppercase tracking-widest text-on-surface-variant">AVAILABLE BALANCE</span>
              <div class="flex items-baseline gap-sm mt-1">
                <span class="font-display font-bold text-6xl text-primary">${{ fmtMoney(auth.user?.depositBalance) }}</span>
              </div>
            </div>
            <div class="flex flex-wrap gap-md mt-lg relative">
              <button type="button" @click="goToDeposit" class="btn-primary text-sm cursor-pointer">DEPOSIT</button>
              <router-link to="/wallet" class="btn-ghost text-sm">WITHDRAW</router-link>
            </div>
          </div>

          <!-- Tier -->
          <div class="glass rounded-xl p-lg flex items-center gap-lg relative overflow-hidden">
            <div class="animate-shimmer absolute inset-0 opacity-20 pointer-events-none"></div>
            <div class="w-16 h-16 gold-gradient rounded-full flex items-center justify-center shadow-gold flex-shrink-0 relative">
              <span class="material-symbols-outlined text-on-primary text-3xl" style="font-variation-settings:'FILL' 1">workspace_premium</span>
            </div>
            <div class="flex-grow min-w-0 relative">
              <h3 class="font-display font-bold text-xl text-primary uppercase">{{ auth.user?.vipTier?.replace('_',' ') }}</h3>
              <p class="text-xs text-on-surface-variant mt-0.5">{{ vipProgress.pointsLabel }}</p>
              <div class="w-full bg-surface-container-highest h-2 rounded-full mt-sm border border-outline-variant overflow-hidden">
                <div class="bg-primary h-full shadow-gold" :style="`width: ${vipProgress.percent}%`"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Referral Bonus -->
        <div class="lg:col-span-6 glass rounded-xl p-lg flex flex-col border border-primary/20 shadow-gold-sm relative overflow-hidden">
          <div class="animate-shimmer absolute inset-0 opacity-10 pointer-events-none"></div>
          <div class="flex items-center gap-sm mb-md relative">
            <span class="material-symbols-outlined text-primary text-2xl">group_add</span>
            <h3 class="font-display font-bold text-2xl text-on-surface">Referral Bonus</h3>
          </div>

          <div v-if="referralLoading" class="flex-grow flex items-center justify-center py-xl">
            <span class="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
          </div>

          <div v-else class="flex flex-col gap-md flex-grow relative">
            <div class="bg-surface-container rounded-xl p-md space-y-xs border border-outline-variant/30">
              <p class="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-xs">
                <span class="material-symbols-outlined text-sm">info</span>
                How It Works
              </p>
              <ul class="text-xs text-on-surface-variant leading-relaxed space-y-1 list-disc list-inside">
                <li>Share your referral link with a friend.</li>
                <li>They sign up using your link.</li>
                <li>When their <strong class="text-on-surface">first deposit</strong> is approved, you earn
                  <strong class="text-primary">{{ referralData.referralBonusPercent }}%</strong> of that deposit amount, credited straight to your wallet.</li>
              </ul>
              <p v-if="!referralData.referralBonusEnabled" class="text-[10px] text-error font-bold pt-xs">
                Referral bonuses are temporarily paused by the house -- your link still works, but bonus payouts are on hold.
              </p>
            </div>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Your Referral Link</label>
              <div class="flex gap-sm">
                <input :value="referralLink" readonly
                  class="flex-1 min-w-0 bg-[#0F0A1A] border border-outline-variant rounded-lg p-md text-on-surface text-xs font-mono outline-none" />
                <button @click="copyReferralLink"
                  class="shrink-0 btn-primary px-md rounded-lg font-bold text-xs uppercase flex items-center gap-xs active:scale-95 transition-all cursor-pointer">
                  <span class="material-symbols-outlined text-sm">{{ copied ? 'check' : 'content_copy' }}</span>
                  {{ copied ? 'Copied' : 'Copy' }}
                </button>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-sm text-center mt-auto">
              <div class="bg-surface-container rounded-lg p-sm">
                <p class="font-display font-bold text-xl text-on-surface">{{ referralData.totalReferred }}</p>
                <p class="text-[9px] text-on-surface-variant uppercase tracking-wider font-bold mt-1">Referred</p>
              </div>
              <div class="bg-surface-container rounded-lg p-sm">
                <p class="font-display font-bold text-xl text-primary">{{ referralData.totalCompleted }}</p>
                <p class="text-[9px] text-on-surface-variant uppercase tracking-wider font-bold mt-1">Completed</p>
              </div>
              <div class="bg-surface-container rounded-lg p-sm">
                <p class="font-display font-bold text-xl text-primary">${{ referralData.totalEarned.toFixed(2) }}</p>
                <p class="text-[9px] text-on-surface-variant uppercase tracking-wider font-bold mt-1">Earned</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Active Games + Recent Activity -->
      <div class="grid grid-cols-1 xl:grid-cols-3 gap-lg">
        <div class="xl:col-span-2 space-y-lg">
          <div class="flex justify-between items-center">
            <h3 class="font-display font-semibold text-2xl">Active Game Accounts</h3>
            <router-link to="/games" class="text-primary text-xs font-bold uppercase hover:underline">VIEW ALL</router-link>
          </div>
          <div v-if="gameAccounts.length === 0" class="glass rounded-xl p-xl text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-md block">sports_esports</span>
            <p class="text-on-surface-variant mb-md">No game accounts yet</p>
            <router-link to="/games" class="btn-primary text-sm">Browse Games</router-link>
          </div>
          <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-lg">
            <div v-for="acc in gameAccounts" :key="acc._id"
              class="relative overflow-hidden rounded-2xl border border-outline-variant/25 bg-gradient-to-r from-surface-container-low/95 to-[#181124]/95 p-md flex gap-md items-center group transition-all duration-300"
              :class="isGameLive(acc.gameName) ? 'cursor-pointer hover:border-primary/50 hover:shadow-gold-sm' : 'opacity-70'"
              @click="handleAccountClick(acc)">
              
              <!-- Subtle ambient glow background based on game cover -->
              <div v-if="getGameLogo(acc.gameName)" class="absolute -right-16 -bottom-16 w-36 h-36 rounded-full blur-[50px] opacity-25 group-hover:opacity-40 transition-opacity pointer-events-none"
                :style="`background-image: url(${getGameLogo(acc.gameName, 60)}); background-size: cover;`"></div>
              
              <!-- Game Vertical Cover Cover Thumbnail -->
              <div v-if="getGameLogo(acc.gameName)" class="w-20 aspect-[143/209] rounded-xl overflow-hidden shadow-lg border border-outline-variant/30 flex-shrink-0 relative bg-[#171324] z-10">
                <img :src="getGameLogo(acc.gameName)" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div v-else class="w-20 aspect-[143/209] rounded-xl bg-gradient-to-br from-surface-container to-[#1a0a2e] flex items-center justify-center flex-shrink-0 border border-outline-variant/30 z-10">
                <span class="material-symbols-outlined text-primary text-3xl opacity-40">casino</span>
              </div>
              
              <!-- Details Content -->
              <div class="flex-grow flex flex-col justify-between h-full py-xs z-10">
                <div>
                  <h4 class="font-display font-bold text-lg text-white group-hover:text-primary transition-colors leading-snug">{{ acc.gameDisplayName }}</h4>
                  <div class="flex items-center gap-xs mt-1">
                    <span class="w-2 h-2 rounded-full" :class="isGameLive(acc.gameName) ? 'bg-emerald-500 animate-pulse' : 'bg-on-surface-variant'"></span>
                    <span class="text-[10px] font-bold uppercase tracking-wider" :class="isGameLive(acc.gameName) ? 'text-emerald-400' : 'text-on-surface-variant'">
                      {{ isGameLive(acc.gameName) ? 'Account Active' : 'Unavailable' }}
                    </span>
                  </div>
                </div>

                <div class="flex justify-end items-end mt-md">
                  <button v-if="isGameLive(acc.gameName)" class="btn-primary text-xs px-md py-sm flex items-center gap-1 group-hover:shadow-gold shadow-sm font-bold uppercase tracking-wider">
                    PLAY NOW
                    <span class="material-symbols-outlined text-xs group-hover:translate-x-0.5 transition-transform duration-300">arrow_forward</span>
                  </button>
                  <span v-else class="bg-surface-container-highest border border-outline-variant/30 text-on-surface-variant text-xs px-md py-sm rounded-xl font-bold uppercase tracking-wider">
                    UNAVAILABLE
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Recent Activity -->
        <div class="glass rounded-xl p-lg flex flex-col h-full">
          <h3 class="font-display font-semibold text-2xl mb-lg">Recent Activity</h3>
          <div class="space-y-md flex-grow overflow-y-auto pr-sm">
            <div v-if="transactions.length === 0" class="text-center text-on-surface-variant text-sm py-lg">
              No recent activity
            </div>
            <div v-for="tx in transactions" :key="tx._id"
              class="flex items-center gap-md p-md rounded-lg bg-surface-container-low border border-outline-variant/30">
              <div class="w-10 h-10 rounded-full flex items-center justify-center"
                :class="tx.type === 'withdrawal' || tx.type === 'loss' ? 'bg-error/20 text-error' : 'bg-primary/20 text-primary'">
                <span class="material-symbols-outlined">
                  {{ tx.type === 'win' ? 'trending_up' : tx.type === 'withdrawal' ? 'trending_down' : 'casino' }}
                </span>
              </div>
              <div class="flex-grow">
                <p class="font-medium text-on-surface capitalize">{{ tx.type }}</p>
                <p class="text-xs text-on-surface-variant">{{ formatDate(tx.createdAt) }}</p>
              </div>
              <span class="font-bold" :class="tx.type === 'withdrawal' || tx.type === 'loss' ? 'text-on-surface-variant' : 'text-primary'">
                {{ tx.type === 'withdrawal' || tx.type === 'loss' ? '-' : '+' }}${{ fmtMoney(tx.amount) }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { useGamesStore } from '@/store/games'
import api from '@/composables/useApi'
import { useTiers } from '@/composables/useTiers'
import { useDepositLink } from '@/composables/useDepositLink'

const { goToDeposit } = useDepositLink()
const auth         = useAuthStore()
const ui           = useUiStore()
const router       = useRouter()
const gamesStore   = useGamesStore()
const gameAccounts = ref([])
const transactions = ref([])

const referralLoading = ref(true)
const copied = ref(false)
const referralData = ref({
  referralCode: '',
  referralBonusEnabled: true,
  referralBonusPercent: 0,
  totalReferred: 0,
  totalCompleted: 0,
  totalEarned: 0
})
const referralLink = computed(() => referralData.value.referralCode
  ? `${window.location.origin}/register?ref=${referralData.value.referralCode}`
  : '')

async function copyReferralLink() {
  try {
    await navigator.clipboard.writeText(referralLink.value)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch (e) {
    ui.error('Failed to copy link -- please copy it manually.')
  }
}

onMounted(async () => {
  // Fetched independently of the main dashboard payload below (not part of
  // that Promise.all/startLoading pair) so a slow referral lookup never
  // delays the rest of the page from appearing.
  api.get('/bonuses/my-referral')
    .then(({ data }) => { referralData.value = data.data })
    .catch(() => { ui.error('Failed to load your referral info') })
    .finally(() => { referralLoading.value = false })

  ui.startLoading('Loading Dashboard Data...')
  try {
    const [accRes, txRes] = await Promise.all([
      api.get('/games/accounts/my'),
      api.get('/users/transactions?limit=10'),
      gamesStore.fetchGames()
    ])
    gameAccounts.value = accRes.data.data
    transactions.value = txRes.data.data
  } catch {}
  finally {
    ui.stopLoading()
  }
})

// A GameAccount survives even after an admin deletes that game's
// credentials (deleting a credential never touches existing player
// accounts/balances) -- so "do I have an account for this game" and "is
// this game still configured/playable" are two different questions. Only
// the latter decides whether this card is clickable/"Active".
function isGameLive(gameName) {
  return gamesStore.games.some(g => g.id === gameName)
}

function handleAccountClick(acc) {
  if (!isGameLive(acc.gameName)) {
    ui.warning(`${acc.gameDisplayName} is no longer available. Contact support if you need help with your balance.`)
    return
  }
  router.push('/games/' + acc.gameName)
}

function fmtMoney(v = 0) {
  return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function formatDate(d) {
  return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const gamesWithLogos = [
  'orion_stars', 'game_vault', 'juwa', 'juwa_2', 'game_room', 
  'fire_kirin', 'cash_machine', 'panda_masters', 'vblink', 
  'milkyway', 'golden_treasure', 'ultra_panda', 'vegas_sweep', 'egame', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'
]

// Source images are 896x1200 originals -- without a resize transform,
// Cloudinary was serving that full resolution both for the small w-20
// account card (which only needs ~200px) and the blurred decorative glow
// behind it (which only needs a handful of pixels since it's blurred).
function getGameLogo(gameName, width = 200) {
  if (gamesWithLogos.includes(gameName)) {
    const crop = width <= 100 ? '' : ',c_fill,ar_143:209'
    return `https://res.cloudinary.com/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/image/upload/w_${width}${crop},f_auto,q_auto/game_logos/${gameName}.png`
  }
  return ''
}

const { ensureTiersLoaded, computeTierProgress } = useTiers()
ensureTiersLoaded()

const vipProgress = computed(() => {
  const progress = computeTierProgress(auth.user?.vipTier || 'bronze', auth.user?.lifetimeXP || 0)
  // computeTierProgress's own "tier matrix hasn't loaded yet" early-return
  // sets isMaxTier: false alongside nextTier: null -- guard both here so
  // that brief window (before ensureTiersLoaded() resolves) renders as a
  // harmless 0% bar instead of crashing on nextTier.label.
  if (progress.isMaxTier || !progress.nextTier) {
    return { pointsLabel: progress.isMaxTier ? 'Maximum Tier Reached' : '', percent: progress.percent }
  }
  return {
    pointsLabel: `${progress.amountNeeded.toFixed(0)} XP to ${progress.nextTier.label}`,
    percent: progress.percent
  }
})
</script>
