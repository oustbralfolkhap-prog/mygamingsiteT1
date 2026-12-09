<template>
  <div class="glass rounded-xl p-lg flex flex-col md:flex-row md:items-center gap-lg justify-between">
    <div class="flex items-center gap-md">
      <div class="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0" :style="{ boxShadow: `0 0 16px ${color}55`, border: `1px solid ${color}` }">
        <img :src="badgeUrl" :alt="`${currentTier.label} tier badge`" class="w-full h-full object-cover" />
      </div>
      <div>
        <div class="flex items-center gap-sm mb-1">
          <span class="text-[10px] uppercase tracking-widest text-on-surface-variant font-bold">Current Status</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border flex items-center gap-1"
            :style="{ color, borderColor: color + '55', backgroundColor: color + '20' }">
            <span class="w-1.5 h-1.5 rounded-full" :style="{ backgroundColor: color }"></span> Active Tier
          </span>
        </div>
        <h2 class="font-display font-bold text-3xl text-on-surface">{{ currentTier.label }} Member</h2>
        <p class="text-xs font-semibold" :style="{ color: color + 'cc' }">{{ currentTier.tagline }}</p>
        <p class="text-xs text-on-surface-variant mt-1">Tier XP: {{ currentTier.min.toLocaleString() }} &ndash; {{ currentTier.max === Infinity ? '&infin;' : currentTier.max.toLocaleString() }} XP</p>
      </div>
    </div>

    <div class="w-full md:w-80 flex-shrink-0">
      <template v-if="progress.isMaxTier">
        <p class="text-right font-display font-bold text-lg" :style="{ color }">Maximum Tier Reached</p>
        <div class="w-full bg-surface-container-highest h-2 rounded-full mt-sm border border-outline-variant overflow-hidden">
          <div class="h-full" :style="{ width: '100%', backgroundColor: color, boxShadow: `0 0 8px ${color}` }"></div>
        </div>
      </template>
      <template v-else>
        <div class="flex justify-between items-center text-sm mb-1">
          <span class="text-on-surface-variant">Next Tier: <strong class="text-on-surface">{{ progress.nextTier.label }}</strong> ({{ progress.nextTier.min.toLocaleString() }}+ XP)</span>
          <span class="font-bold" :style="{ color }">{{ progress.percent.toFixed(0) }}% Complete</span>
        </div>
        <div class="w-full bg-surface-container-highest h-2 rounded-full border border-outline-variant overflow-hidden">
          <div class="h-full transition-all duration-500" :style="{ width: `${progress.percent}%`, backgroundColor: color, boxShadow: `0 0 8px ${color}` }"></div>
        </div>
        <div class="flex justify-between items-center text-xs mt-sm">
          <span class="text-on-surface-variant">Target: <strong class="text-on-surface">{{ progress.nextTier.min.toLocaleString() }} XP</strong></span>
          <span class="px-2 py-0.5 rounded-full bg-surface-container-highest border border-outline-variant text-on-surface font-bold">{{ progress.amountNeeded.toLocaleString() }} XP needed</span>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useTiers } from '@/composables/useTiers'

const props = defineProps({
  currentTier: { type: Object, required: true },
  progress: { type: Object, required: true }
})

const { getTierColor } = useTiers()
const color = computed(() => getTierColor(props.currentTier.key))
// Source badges are 1024x1024 originals -- without a resize transform,
// Cloudinary served that full resolution for a badge that only ever
// displays at 64px (w-16 h-16 above).
const badgeUrl = computed(() => `https://res.cloudinary.com/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/image/upload/w_150,c_fill,ar_1:1,f_auto,q_auto/tier_badges/${props.currentTier.key}.png`)
</script>
