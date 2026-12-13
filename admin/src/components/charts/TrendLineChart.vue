<template>
  <div class="w-full select-none">
    <!-- Legend: a dependable identity channel for 2+ series (dataviz skill) -->
    <div class="flex items-center gap-lg mb-sm">
      <div v-for="s in series" :key="s.name" class="flex items-center gap-xs">
        <span class="inline-block w-3 h-[2px] rounded-full" :style="`background:${s.color}`"></span>
        <span class="text-[11px] text-on-surface-variant">{{ s.name }}</span>
      </div>
    </div>

    <svg :viewBox="`0 0 ${width} ${height}`" class="w-full h-auto overflow-visible"
      @mousemove="onMouseMove" @mouseleave="hoverIndex = -1">
      <!-- Gridlines: hairline, one-step-off-surface, recessive -->
      <line v-for="(g, i) in gridLines" :key="'g' + i"
        :x1="padLeft" :x2="width - padRight" :y1="g.y" :y2="g.y"
        stroke="#3a3425" stroke-width="1" />
      <text v-for="(g, i) in gridLines" :key="'gt' + i"
        :x="padLeft - 8" :y="g.y + 3" text-anchor="end" font-size="9" fill="#9c9382">{{ g.label }}</text>

      <!-- Area fill ~10% opacity, then the 2px line, per series -->
      <template v-for="s in series" :key="s.name">
        <path :d="areaPath(s)" :fill="s.color" opacity="0.1" />
        <path :d="linePath(s)" fill="none" :stroke="s.color" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
        <!-- End-dot: >=8px, surface ring -->
        <circle v-if="s.points.length" :cx="xFor(s.points.length - 1)" :cy="yFor(s.points[s.points.length - 1].y)"
          r="4" :fill="s.color" stroke="#16130b" stroke-width="2" />
      </template>

      <!-- X-axis sparse date labels -->
      <text v-for="(lbl, i) in xLabels" :key="'x' + i" :x="lbl.x" :y="height - 4" text-anchor="middle" font-size="9" fill="#9c9382">{{ lbl.text }}</text>

      <!-- Crosshair -->
      <line v-if="hoverIndex >= 0" :x1="xFor(hoverIndex)" :x2="xFor(hoverIndex)" :y1="padTop" :y2="height - padBottom"
        stroke="#9c9382" stroke-width="1" stroke-dasharray="2,2" />
    </svg>

    <!-- Tooltip: one box, every series, values lead -->
    <div v-if="hoverIndex >= 0" class="mt-xs bg-surface-container-high border border-outline-variant/30 rounded-lg px-sm py-xs text-[11px] inline-flex flex-col gap-0.5 shadow-md">
      <span class="text-on-surface-variant font-bold">{{ labels[hoverIndex] }}</span>
      <span v-for="s in series" :key="s.name" class="flex items-center gap-xs">
        <span class="inline-block w-2.5 h-[2px] rounded-full" :style="`background:${s.color}`"></span>
        <strong class="text-on-surface">{{ s.format ? s.format(s.points[hoverIndex]?.y) : s.points[hoverIndex]?.y }}</strong>
        <span class="text-on-surface-variant">{{ s.name }}</span>
      </span>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  // [{ name, color, points: [{ y }], format?: (n) => string }]
  series: { type: Array, required: true },
  labels: { type: Array, required: true } // x-axis category labels, one per data point
})

const width = 600
const height = 180
const padLeft = 44
const padRight = 8
const padTop = 10
const padBottom = 18

const hoverIndex = ref(-1)

const maxCount = computed(() => props.labels.length)

const maxValue = computed(() => {
  let max = 0
  for (const s of props.series) {
    for (const p of s.points) max = Math.max(max, p.y || 0)
  }
  return max || 1
})

function xFor(i) {
  if (maxCount.value <= 1) return padLeft
  return padLeft + (i / (maxCount.value - 1)) * (width - padLeft - padRight)
}
function yFor(v) {
  return padTop + (1 - v / maxValue.value) * (height - padTop - padBottom)
}

function linePath(s) {
  return s.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i)} ${yFor(p.y)}`).join(' ')
}
function areaPath(s) {
  if (!s.points.length) return ''
  const baseline = height - padBottom
  const start = `M ${xFor(0)} ${baseline}`
  const line = s.points.map((p, i) => `L ${xFor(i)} ${yFor(p.y)}`).join(' ')
  const end = `L ${xFor(s.points.length - 1)} ${baseline} Z`
  return `${start} ${line} ${end}`
}

const gridLines = computed(() => {
  const steps = 3
  return Array.from({ length: steps + 1 }, (_, i) => {
    const v = (maxValue.value / steps) * i
    return { y: yFor(v), label: formatCompact(v) }
  })
})

function formatCompact(n) {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`
  return String(Math.round(n))
}

// Show at most ~6 sparse x-axis labels regardless of range length (1-31 days)
const xLabels = computed(() => {
  const n = props.labels.length
  if (n === 0) return []
  const maxLabels = 6
  const step = Math.max(1, Math.ceil(n / maxLabels))
  const result = []
  for (let i = 0; i < n; i += step) {
    result.push({ x: xFor(i), text: props.labels[i] })
  }
  return result
})

function onMouseMove(e) {
  const svg = e.currentTarget
  const rect = svg.getBoundingClientRect()
  const relX = ((e.clientX - rect.left) / rect.width) * width
  if (maxCount.value <= 1) { hoverIndex.value = 0; return }
  const ratio = (relX - padLeft) / (width - padLeft - padRight)
  const idx = Math.round(ratio * (maxCount.value - 1))
  hoverIndex.value = Math.min(Math.max(idx, 0), maxCount.value - 1)
}
</script>
