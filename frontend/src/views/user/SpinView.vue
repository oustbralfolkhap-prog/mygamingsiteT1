<template>
  <AppLayout>
    <div class="space-y-lg animate-fade-in">
      <router-link to="/" class="inline-flex items-center gap-xs text-on-surface-variant hover:text-primary mb-md">
        <span class="material-symbols-outlined">arrow_back</span>
        <span class="text-xs font-bold uppercase tracking-wider">Back to Lobby</span>
      </router-link>

      <div class="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-lg lg:gap-xl">

        <!-- Left Panel: Stats -->
        <div class="md:col-span-1 lg:col-span-3 flex flex-col gap-lg order-2 lg:order-1">
          <div class="glass p-lg rounded-xl">
            <h2 class="font-display font-semibold text-xl text-primary flex items-center gap-sm mb-md">
              <span class="material-symbols-outlined" style="font-variation-settings:'FILL' 1">workspace_premium</span>
              DAILY STATUS
            </h2>
            <div class="space-y-md">
              <div class="flex justify-between items-center border-b border-outline-variant pb-sm">
                <span class="text-sm text-on-surface-variant">Today's Earnings</span>
                <span class="text-primary font-bold">{{ spinData.todayEarnings.toLocaleString() }} pts</span>
              </div>
              <div class="flex justify-between items-center border-b border-outline-variant pb-sm">
                <span class="text-sm text-on-surface-variant">Best Spin</span>
                <span class="text-tertiary font-bold">{{ spinData.bestSpin.toLocaleString() }} pts</span>
              </div>
              <div class="flex justify-between items-center border-b border-outline-variant pb-sm">
                <span class="text-sm text-on-surface-variant">Streak</span>
                <span class="text-on-surface font-bold">{{ spinData.spinStreak }} Days</span>
              </div>
            </div>
            <div class="bg-surface-container-high p-md rounded-lg mt-md">
              <p class="text-sm text-on-surface-variant leading-relaxed">
                Complete your daily spins to unlock the
                <span class="text-primary font-bold">VIP Mega Vault</span> at the end of the week.
              </p>
            </div>
          </div>

          <div class="glass p-lg rounded-xl">
            <h3 class="text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-sm">Available Spins</h3>
            <div class="flex items-baseline gap-sm">
              <span class="font-display font-bold text-5xl text-primary">{{ String(spinData.spinsLeft).padStart(2,'0') }}</span>
              <span class="text-xl text-on-surface-variant font-display font-semibold">/ {{ spinData.spinsTotal }}</span>
            </div>
            <div class="w-full bg-outline-variant h-1 rounded-full mt-md overflow-hidden">
              <div class="bg-primary h-full shadow-gold transition-all duration-500"
                :style="`width: ${(spinData.spinsLeft / spinData.spinsTotal) * 100}%`"></div>
            </div>
            <div v-if="spinData.spinsLeft <= 0 && countdownText" class="mt-sm text-xs font-bold uppercase tracking-wider text-secondary text-center flex items-center justify-center gap-xs animate-fade-in">
              <span class="material-symbols-outlined text-sm">schedule</span> Next spin in: {{ countdownText }}
            </div>
          </div>
        </div>

        <!-- Wheel Center -->
        <div class="md:col-span-2 lg:col-span-6 flex flex-col items-center order-1 lg:order-2 justify-self-center w-full max-w-[460px]">
          <div class="relative w-full aspect-square flex items-center justify-center">
            <!-- Glow rings -->
            <div class="absolute inset-0 rounded-full border-4 border-primary/30 blur-md animate-pulse"></div>
            <div class="absolute inset-[-10px] rounded-full border border-primary/20 pointer-events-none"></div>

            <!-- Pointer (Top center) -->
            <div class="absolute top-[-20px] left-1/2 -translate-x-1/2 z-20">
              <div class="w-10 h-12 bg-primary flex items-start justify-center pt-2"
                style="clip-path: polygon(0% 0%, 100% 0%, 50% 100%)">
                <div class="w-2 h-2 bg-white rounded-full"></div>
              </div>
            </div>

            <!-- Wheel SVG container -->
            <div class="w-full h-full rounded-full border-8 border-surface-container-highest shadow-2xl overflow-hidden relative"
              id="wheel-el"
              :style="`transform: rotate(${rotation}deg); transition: transform ${isSpinning ? '4s cubic-bezier(0.15, 0, 0.15, 1)' : '0s'}`">
              
              <!-- Dynamically rendered mathematical SVG wedges and outward-rotated labels -->
              <svg viewBox="0 0 100 100" class="w-full h-full animate-fade-in" v-if="segments.length > 0">
                <!-- Outer Ring Border -->
                <circle cx="50" cy="50" r="49" fill="none" stroke="#D4AF37" stroke-width="1.5" />
                
                <!-- Wedges -->
                <g>
                  <path v-for="(seg, idx) in segments" :key="'wedge-' + idx"
                    :d="getWedgePath(idx, segments.length)"
                    :fill="seg.color || getSegmentColor(idx)"
                    stroke="#4d4635" stroke-width="0.3" />
                </g>

                <!-- Outward Rotated Labels -->
                <g style="font-family: Montserrat, sans-serif; font-weight: 800; font-size: 3.2px;">
                  <text v-for="(seg, idx) in segments" :key="'label-' + idx"
                    :x="getTextX(idx, segments.length)"
                    :y="getTextY(idx, segments.length)"
                    :transform="getTextTransform(idx, segments.length)"
                    :fill="getTextColor(idx, seg)"
                    text-anchor="middle"
                    dominant-baseline="middle">
                    {{ seg.label }}
                  </text>
                </g>
              </svg>

              <!-- Central Hub -->
              <div class="absolute inset-0 flex items-center justify-center">
                <div class="w-20 h-20 rounded-full bg-background border-4 border-primary z-10 flex items-center justify-center shadow-2xl">
                  <span class="material-symbols-outlined text-primary text-3xl animate-spin-slow" style="font-variation-settings:'FILL' 1">stars</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Spin Button -->
          <div class="mt-xl flex flex-col items-center gap-md w-full">
            <button @click="handleSpinClick"
              :disabled="isSpinning || (auth.isLoggedIn && spinData.spinsLeft <= 0) || segments.length === 0"
              class="relative h-16 w-full max-w-xs rounded-full gold-gradient border-t border-white/40 shadow-xl active:scale-95
                     transition-transform overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
              <div class="absolute inset-0 animate-shimmer pointer-events-none"></div>
              <span class="relative z-10 font-display font-extrabold text-xl text-on-primary uppercase tracking-tighter">
                {{ isSpinning ? 'SPINNING...' : (!auth.isLoggedIn ? 'SPIN NOW' : (spinData.spinsLeft <= 0 ? (countdownText ? countdownText : 'NO SPINS LEFT') : 'SPIN NOW')) }}
              </span>
            </button>
            <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Tap to win elite rewards</p>
          </div>
        </div>

        <!-- Right: Recent Spins History -->
        <div class="md:col-span-1 lg:col-span-3 flex flex-col gap-lg order-3">
          <div class="glass p-lg rounded-xl flex flex-col h-[400px]">
            <h2 class="font-display font-semibold text-xl text-on-surface flex items-center gap-sm mb-md">
              <span class="material-symbols-outlined">history</span> RECENT SPINS
            </h2>
            <div class="flex-grow overflow-y-auto space-y-sm pr-sm">
              <div v-if="recentSpins.length === 0" class="text-center text-on-surface-variant text-sm py-lg">
                No spins yet today
              </div>
              <div v-for="spin in recentSpins" :key="spin._id"
                class="bg-surface-container-low p-md rounded-lg flex items-center justify-between border-l-4 border-primary">
                <div>
                  <p class="font-bold text-on-surface text-sm">{{ spin.segmentLabel }}</p>
                  <p class="text-xs text-on-surface-variant">{{ formatTime(spin.spinDate) }}</p>
                </div>
                <div class="w-8 h-8 rounded-full flex items-center justify-center bg-primary/10 text-primary">
                  <span class="material-symbols-outlined text-sm" style="font-variation-settings:'FILL' 1">verified</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Win Overlay Modal -->
      <Transition name="fade">
        <div v-if="showWin" @click="showWin = false"
          class="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-md cursor-pointer">
          <div class="text-center space-y-md">
            <h1 class="font-display font-black text-6xl md:text-8xl text-primary drop-shadow-[0_0_30px_rgba(242,202,80,0.8)] uppercase animate-bounce">
              CONGRATULATIONS!
            </h1>
            <p class="font-display font-semibold text-2xl md:text-4xl text-white">YOU UNLOCKED:</p>
            <div class="inline-block px-8 py-4 bg-primary/10 border border-primary/30 rounded-2xl shadow-gold shadow-lg">
              <span class="font-display font-black text-4xl md:text-6xl text-gradient-gold uppercase">{{ winAmount }}</span>
            </div>
            <p class="text-on-surface-variant text-sm pt-xl">Click anywhere to return to lounge</p>
          </div>
        </div>
      </Transition>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api       from '@/composables/useApi'

const router     = useRouter()
const route      = useRoute()
const auth       = useAuthStore()
const ui         = useUiStore()
const rotation   = ref(0)
const isSpinning = ref(false)
const showWin    = ref(false)
const winAmount  = ref('')
const recentSpins = ref([])
const segments    = ref([])

const spinData = ref({
  spinsLeft: 1, spinsTotal: 1, spinsUsed: 0,
  spinStreak: 0, todayEarnings: 0, bestSpin: 0
})

onMounted(async () => {
  if (!auth.isLoggedIn) {
    // Seed default segments to draw the wheel for guest users
    segments.value = [
      { label: '$1 Free Play', value: 1, type: 'freeplay', color: '#2A203D' },
      { label: '$0 Try Again', value: 0, type: 'no_prize', color: '#38342b' },
      { label: '$3 Free Play', value: 3, type: 'freeplay', color: '#D4AF37' },
      { label: '$0 Try Again', value: 0, type: 'no_prize', color: '#38342b' },
      { label: '$5 Free Play', value: 5, type: 'freeplay', color: '#5D03CA' },
      { label: '$0 Try Again', value: 0, type: 'no_prize', color: '#38342b' },
      { label: '$10 Mega Win', value: 10, type: 'freeplay', color: '#B8860B' },
      { label: '$0 Try Again', value: 0, type: 'no_prize', color: '#38342b' }
    ]
    return
  }

  ui.startLoading('Loading Daily Wheel...')
  try {
    await Promise.all([
      loadEligibility(),
      loadHistory()
    ])
  } finally {
    ui.stopLoading()
  }
})

const countdownText = ref('')
let countdownInterval = null

function startCountdown(targetDateIso) {
  if (countdownInterval) clearInterval(countdownInterval)
  if (!targetDateIso) return

  const targetTime = new Date(targetDateIso).getTime()
  
  const update = () => {
    const now = Date.now()
    const diff = targetTime - now
    if (diff <= 0) {
      countdownText.value = ''
      clearInterval(countdownInterval)
      countdownInterval = null
      loadEligibility()
      return
    }

    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    const seconds = Math.floor((diff % (1000 * 60)) / 1000)

    countdownText.value = `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`
  }

  update()
  countdownInterval = setInterval(update, 1000)
}

async function loadEligibility() {
  try {
    const { data } = await api.get('/spin/eligibility')
    Object.assign(spinData.value, data.data)
    segments.value = data.data.segments || []
    
    // Dynamically refresh the player's central wallets in the Pinia store
    await auth.fetchMe()

    // Trigger countdown if spinsLeft is 0 and nextResetAt is present
    if (spinData.value.spinsLeft <= 0 && spinData.value.nextResetAt) {
      startCountdown(spinData.value.nextResetAt)
    } else {
      countdownText.value = ''
      if (countdownInterval) {
        clearInterval(countdownInterval)
        countdownInterval = null
      }
    }
  } catch {}
}

onUnmounted(() => {
  if (countdownInterval) {
    clearInterval(countdownInterval)
  }
})

async function loadHistory() {
  try {
    const { data } = await api.get('/spin/history?limit=5')
    recentSpins.value = data.data
  } catch {}
}

function handleSpinClick() {
  if (!auth.isLoggedIn) {
    ui.warning('Please Sign In first to spin the Daily VIP Wheel!')
    setTimeout(() => {
      router.push({ path: '/login', query: { redirect: route.fullPath } })
    }, 1500)
    return
  }
  spin()
}

async function spin() {
  if (isSpinning.value || spinData.value.spinsLeft <= 0 || segments.value.length === 0) return

  isSpinning.value = true
  try {
    const { data } = await api.post('/spin/spin')
    const { segmentIndex, segment, spinsLeft } = data.data

    // Dynamic rotation alignment math
    const total = segments.value.length
    const anglePerSegment = 360 / total
    const midAngle = (segmentIndex + 0.5) * anglePerSegment
    
    // Rotate counter-clockwise to match segmentIndex at top (0 degrees relative to top center)
    const targetAngle = 360 - midAngle
    
    // Add 6 to 9 full spins for dramatic wheel effect
    const extraSpins = 6 + Math.floor(Math.random() * 4)
    rotation.value = extraSpins * 360 + targetAngle

    setTimeout(() => {
      isSpinning.value = false
      spinData.value.spinsLeft = spinsLeft
      winAmount.value = segment.label
      showWin.value = true
      recentSpins.value.unshift({
        _id: Date.now(),
        segmentLabel: segment.label,
        spinDate: new Date()
      })
      loadEligibility()
      setTimeout(() => { showWin.value = false }, 4000)
    }, 4100)
  } catch (err) {
    isSpinning.value = false
    ui.error(err.response?.data?.message || 'Spin failed')
  }
}

// ─── Mathematical Wedge Drawing & Rotations ───
const R = 50
const R_text = 35

function polarToCartesian(centerX, centerY, radius, angleInDegrees) {
  const angleInRadians = (angleInDegrees * Math.PI) / 180.0
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians)
  }
}

function getWedgePath(index, total) {
  const anglePerSegment = 360 / total
  const startAngle = index * anglePerSegment - 90
  const endAngle = (index + 1) * anglePerSegment - 90
  
  const start = polarToCartesian(50, 50, R, startAngle)
  const end = polarToCartesian(50, 50, R, endAngle)
  
  return `M 50 50 L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${R} ${R} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`
}

function getTextX(index, total) {
  const anglePerSegment = 360 / total
  const midAngle = (index + 0.5) * anglePerSegment - 90
  const pos = polarToCartesian(50, 50, R_text, midAngle)
  return pos.x
}

function getTextY(index, total) {
  const anglePerSegment = 360 / total
  const midAngle = (index + 0.5) * anglePerSegment - 90
  const pos = polarToCartesian(50, 50, R_text, midAngle)
  return pos.y
}

function getTextTransform(index, total) {
  const anglePerSegment = 360 / total
  const midAngle = (index + 0.5) * anglePerSegment - 90
  const pos = polarToCartesian(50, 50, R_text, midAngle)
  
  // Rotate the text labels to face outward from center
  const rotateAngle = midAngle + 90
  return `rotate(${rotateAngle}, ${pos.x}, ${pos.y})`
}

function getSegmentColor(idx) {
  const colors = ['#2A203D', '#D4AF37', '#5D03CA', '#B8860B']
  return colors[idx % colors.length]
}

function getTextColor(idx, seg) {
  const color = seg.color || getSegmentColor(idx)
  // Contrast color mapping
  const lightColors = ['#D4AF37', '#F2CA50', '#C7AAFF', '#FFE088', '#EAE1D4', '#FFFFFF', '#FFFF00']
  if (lightColors.includes(color.toUpperCase())) {
    return '#16130B'
  }
  return '#ffffff'
}

function formatTime(date) {
  const d = new Date(date)
  const diff = Math.round((Date.now() - d.getTime()) / 60000)
  if (diff < 1) return 'Just now'
  if (diff < 60) return `${diff} minute${diff > 1 ? 's' : ''} ago`
  return `${Math.round(diff/60)} hour${Math.round(diff/60) > 1 ? 's' : ''} ago`
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.4s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.animate-spin-slow {
  animation: spin 8s linear infinite;
}
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>
