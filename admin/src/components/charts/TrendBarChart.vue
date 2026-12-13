<template>
  <div class="w-full select-none">
    <svg :viewBox="`0 0 ${width} ${height}`" class="w-full h-auto overflow-visible">
      <!-- Gridlines: hairline, one-step-off-surface, recessive -->
      <line v-for="(g, i) in gridLines" :key="'g' + i"
        :x1="padLeft" :x2="width - padRight" :y1="g.y" :y2="g.y"
        stroke="#3a3425" stroke-width="1" />
      <text v-for="(g, i) in gridLines" :key="'gt' + i"
        :x="padLeft - 8" :y="g.y + 3" text-anchor="end" font-size="9" fill="#9c9382">{{ g.label }}</text>

      <!-- Bars: <=24px thick, 4px rounded data-end, square baseline, own hover/focus tooltip -->
      <g v-for="(v, i) in values" :key="i" @mousemove="hoverIndex = i" @mouseleave="hoverIndex = -1" class="cursor-pointer">
        <rect :x="xFor(i)" :y="yFor(v)" :width="barWidth" :height="Math.max(0, baseline - yFor(v))"
          :fill="color" :opacity="hoverIndex === i ? 1 : 0.85" :rx="4" />
        <!-- invisible, full-height hit target bigger than the (possibly tiny) bar -->
        <rect :x="xFor(i) - 2" y="0" :width="barWidth + 4" :height="height" fill="transparent" />
      </g>

      <!-- X-axis sparse date labels -->
      <text v-for="(lbl, i) in xLabels" :key="'x' + i" :x="lbl.x" :y="height - 4" text-anchor="middle" font-size="9" fill="#9c9382">{{ lbl.text }}</text>
    </svg>

    <div v-if="hoverIndex >= 0" class="mt-xs bg-surface-container-high border border-outline-variant/30 rounded-lg px-sm py-xs text-[11px] inline-flex items-center gap-xs shadow-md">
      <span class="inline-block w-2.5 h-2.5 rounded-sm" :style="`background:${color}`"></span>
      <strong class="text-on-surface">{{ values[hoverIndex] }}</strong>
      <span class="text-on-surface-variant">{{ labels[hoverIndex] }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  values: { type: Array, required: true },
  labels: { type: Array, required: true },
  color: { type: String, default: '#9887ef' }
})

const width = 600
const height = 140
const padLeft = 32
const padRight = 8
const padTop = 10
const padBottom = 18
const baseline = height - padBottom

const hoverIndex = ref(-1)

const maxValue = computed(() => Math.max(1, ...props.values))

const slotWidth = computed(() => (width - padLeft - padRight) / Math.max(1, props.values.length))
const barWidth = computed(() => Math.min(24, slotWidth.value * 0.6))

function xFor(i) {
  return padLeft + i * slotWidth.value + (slotWidth.value - barWidth.value) / 2
}
function yFor(v) {
  return padTop + (1 - v / maxValue.value) * (baseline - padTop)
}

const gridLines = computed(() => {
  const steps = 2
  return Array.from({ length: steps + 1 }, (_, i) => {
    const v = (maxValue.value / steps) * i
    return { y: yFor(v), label: String(Math.round(v)) }
  })
})

const xLabels = computed(() => {
  const n = props.labels.length
  if (n === 0) return []
  const maxLabels = 6
  const step = Math.max(1, Math.ceil(n / maxLabels))
  const result = []
  for (let i = 0; i < n; i += step) {
    result.push({ x: xFor(i) + barWidth.value / 2, text: props.labels[i] })
  }
  return result
})
</script>
