<template>
  <div class="flip-card h-full" :class="{ 'is-flipped': flipped }" tabindex="0"
    @click="flipped = !flipped" @keydown.enter="flipped = !flipped" @keydown.space.prevent="flipped = !flipped">
    <div class="flip-card-inner">
      <!-- Front -->
      <div class="flip-card-face glass rounded-xl p-lg flex flex-col relative"
        :style="{ borderWidth: isActive ? '2px' : '1px', borderColor: isActive ? color : color + '55', borderStyle: 'solid', boxShadow: isActive ? `0 0 24px ${color}40` : 'none' }">
        <span v-if="isActive" class="absolute top-sm right-sm px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border"
          :style="{ color, borderColor: color + '55', backgroundColor: color + '20' }">Active</span>

        <div class="flex flex-col items-center text-center mb-md">
          <div class="w-24 h-24 rounded-2xl overflow-hidden mb-sm" :style="{ boxShadow: `0 0 16px ${color}55`, border: `1px solid ${color}aa` }">
            <img :src="badgeUrl" :alt="`${tier.label} VIP badge`" class="w-full h-full object-cover" />
          </div>
          <h3 class="font-display font-bold text-2xl" :style="{ color }">{{ tier.label }}</h3>
          <p class="text-xs font-semibold mt-0.5" :style="{ color: color + 'cc' }">{{ tier.tagline }}</p>
        </div>

        <div class="rounded-lg p-md text-center mb-md border" :style="{ borderColor: color + '55', backgroundColor: color + '14' }">
          <p class="text-[10px] uppercase tracking-wider font-bold mb-0.5" :style="{ color }">Qualifying Deposits</p>
          <p class="font-display font-extrabold text-xl text-on-surface">
            ${{ tier.min.toLocaleString() }} &ndash; {{ tier.max === Infinity ? '&infin;' : '$' + tier.max.toLocaleString() }}
          </p>
        </div>

        <div class="space-y-xs text-sm flex-grow">
          <div class="flex justify-between items-center rounded-lg border px-sm py-xs" :style="{ borderColor: color + '30' }">
            <span class="text-on-surface-variant text-xs">{{ tier.bonusLabel }}</span>
            <span class="font-bold" :style="{ color }">+{{ tier.chimeBonusPercent }}%</span>
          </div>
          <div class="flex justify-between items-center rounded-lg border px-sm py-xs" :style="{ borderColor: color + '30' }">
            <span class="text-on-surface-variant text-xs">Withdraw Limit</span>
            <span class="font-bold text-on-surface">${{ tier.withdrawLimit }}</span>
          </div>
          <div class="flex justify-between items-center rounded-lg border px-sm py-xs" :style="{ borderColor: color + '30' }">
            <span class="text-on-surface-variant text-xs">Max Redeem</span>
            <span class="font-bold text-on-surface">{{ tier.maxRedeemMultiplier }}X</span>
          </div>
        </div>

        <button type="button" class="mt-md rounded-xl py-sm text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1 border transition-colors"
          :style="tier.isPremiumCta
            ? { backgroundColor: color, borderColor: color, color: '#1a1200' }
            : { backgroundColor: 'transparent', borderColor: color + '66', color }">
          {{ tier.ctaLabel }} <span class="material-symbols-outlined text-sm">refresh</span>
        </button>
      </div>

      <!-- Back -->
      <div class="flip-card-face flip-card-back glass rounded-xl p-lg flex flex-col"
        :style="{ borderWidth: isActive ? '2px' : '1px', borderColor: isActive ? color : color + '55', borderStyle: 'solid', boxShadow: isActive ? `0 0 24px ${color}40` : 'none' }">
        <p class="text-xs font-bold uppercase tracking-wider mb-md" :style="{ color }">Deposit Bonuses</p>
        <div class="grid grid-cols-2 gap-sm mb-md">
          <div v-for="gw in gateways" :key="gw.name"
            class="bg-surface-container-low rounded-lg border border-outline-variant/30 px-sm py-xs flex justify-between items-center">
            <span class="text-xs text-on-surface-variant">{{ gw.name }}</span>
            <span class="font-bold text-sm" :style="{ color }">+{{ gw.percent }}%</span>
          </div>
        </div>

        <div class="space-y-xs text-sm flex-grow">
          <div class="flex justify-between border-b border-outline-variant/20 py-xs">
            <span class="text-on-surface-variant">Withdraw Limit</span>
            <span class="font-bold text-on-surface">${{ tier.withdrawLimit }}</span>
          </div>
          <div class="flex justify-between border-b border-outline-variant/20 py-xs">
            <span class="text-on-surface-variant">Max Redeem Multiplier</span>
            <span class="font-bold text-on-surface">{{ tier.maxRedeemMultiplier }}X</span>
          </div>
          <div class="flex justify-between border-b border-outline-variant/20 py-xs">
            <span class="text-on-surface-variant">Max Redeem Cap</span>
            <span class="font-bold" :style="{ color }">${{ tier.maxRedeemCap }}</span>
          </div>
          <div class="flex justify-between py-xs">
            <span class="text-on-surface-variant">Withdrawal Fee</span>
            <span class="font-bold text-on-surface">{{ tier.withdrawalFeePercent }}%</span>
          </div>
        </div>

        <p class="text-xs font-bold uppercase text-center mt-md flex items-center justify-center gap-1" :style="{ color }">
          Click to flip back <span class="material-symbols-outlined text-sm">refresh</span>
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useTiers } from '@/composables/useTiers'

const props = defineProps({
  tier: { type: Object, required: true },
  isActive: { type: Boolean, default: false }
})

const flipped = ref(false)
const { getTierColor } = useTiers()
const color = computed(() => getTierColor(props.tier.key))

const badgeUrl = computed(() => `https://res.cloudinary.com/dc5lgryo3/image/upload/f_auto,q_auto/tier_badges/${props.tier.key}.png`)

// Other available gateways (Zelle/Venmo/CashTap excluded per request). All
// of these share the tier's single otherGatewayBonusPercent rate (the
// backend only tracks Chime vs. everything-else, not a per-gateway rate),
// listed individually so the card matches the provided design instead of
// one blended "Other Gateways" pill.
const OTHER_GATEWAY_NAMES = ['PayPal', 'Google Pay', 'Apple Pay', 'CashApp']

const gateways = computed(() => [
  { name: 'Chime', percent: props.tier.chimeBonusPercent },
  ...OTHER_GATEWAY_NAMES.map(name => ({ name, percent: props.tier.otherGatewayBonusPercent }))
])
</script>

<style scoped>
.flip-card {
  perspective: 1200px;
  cursor: pointer;
  outline: none;
  min-height: 480px;
}

.flip-card-inner {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 480px;
  transition: transform 0.6s;
  transform-style: preserve-3d;
}

.flip-card.is-flipped .flip-card-inner {
  transform: rotateY(180deg);
}

.flip-card-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.flip-card-back {
  transform: rotateY(180deg);
}
</style>
