<template>
  <AppLayout>
    <div class="mb-xl">
      <h2 class="font-display font-bold text-5xl text-on-surface">Tiers</h2>
      <p class="text-on-surface-variant text-lg mt-1">Earn XP from capped game redeems to unlock better bonuses, higher redeem limits, and lower withdrawal fees.</p>
    </div>

    <div v-if="!loaded" class="glass rounded-xl p-xl text-center text-on-surface-variant">
      Loading your tier status...
    </div>

    <div v-else class="space-y-xl">
      <CurrentStatusCard :current-tier="currentTierConfig" :progress="progress" />

      <!-- How XP is calculated -->
      <div class="glass rounded-xl p-lg flex items-start gap-md">
        <span class="material-symbols-outlined text-2xl text-primary flex-shrink-0">bolt</span>
        <div>
          <h3 class="font-display font-bold text-base text-on-surface mb-1">How is XP calculated?</h3>
          <p class="text-sm text-on-surface-variant leading-relaxed">
            Every game redemption pays out up to your tier's Max Redeem Cap in real cash. If your redeemed amount goes over that cap,
            the excess isn't lost -- it's converted <strong class="text-on-surface">1:1 into Tier XP</strong> instead of being credited to your wallet.
            Tier XP only ever adds up, never resets, and crossing a tier's threshold automatically upgrades you to better bonuses,
            higher redeem limits, and lower withdrawal fees.
          </p>
        </div>
      </div>

      <div>
        <div class="flex flex-wrap items-center justify-between gap-sm mb-md">
          <div>
            <h3 class="font-display font-bold text-2xl text-on-surface">Tiers</h3>
            <p class="text-on-surface-variant text-sm">Select and flip any card below to view full deposit method multipliers and limits.</p>
          </div>
          <span class="px-3 py-1.5 rounded-full text-xs font-bold bg-surface-container-highest border border-outline-variant text-on-surface-variant">
            Click any card to flip & view full details
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-lg">
          <TierCard v-for="tier in tiers" :key="tier.key" :tier="tier" :is-active="tier.key === auth.user?.vipTier" />
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import CurrentStatusCard from '@/components/tiers/CurrentStatusCard.vue'
import TierCard from '@/components/tiers/TierCard.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { useTiers } from '@/composables/useTiers'

const auth = useAuthStore()
const ui = useUiStore()
const { tiers, loaded, ensureTiersLoaded, computeTierProgress } = useTiers()

// Same global full-screen LoadingScreen used by Dashboard/Wallet/Spin/
// GameDetail/Games (see App.vue + store/ui.js) -- without this, the header
// above appeared immediately while the tier matrix + card grid below sat on
// the plain "Loading your tier status..." placeholder for however long the
// fetch took.
onMounted(async () => {
  const alreadyCached = loaded.value
  if (!alreadyCached) ui.startLoading('Loading your tier status...')
  try {
    await ensureTiersLoaded()
  } finally {
    if (!alreadyCached) ui.stopLoading()
  }
})

const currentTierConfig = computed(() => {
  return tiers.value.find(t => t.key === auth.user?.vipTier) || tiers.value[0] || {}
})

const progress = computed(() => computeTierProgress(auth.user?.vipTier || 'bronze', auth.user?.lifetimeXP || 0))
</script>
