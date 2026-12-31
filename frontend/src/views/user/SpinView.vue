<template>
  <AppLayout>
    <div class="space-y-xl animate-fade-in">

      <!-- Wheel Section (title + spins pill sit inside this same card, kept
           compact, so the whole wheel is visible without scrolling) -->
      <div class="glass rounded-2xl p-lg md:p-xl relative overflow-hidden flex flex-col items-center">
        <div class="absolute -right-16 -top-16 w-56 h-56 bg-primary/10 blur-3xl rounded-full pointer-events-none"></div>
        <div class="absolute -left-16 -bottom-16 w-48 h-48 bg-secondary/10 blur-3xl rounded-full pointer-events-none"></div>
        <div class="absolute inset-0 pointer-events-none" style="background: radial-gradient(circle at 50% 25%, rgba(242,202,80,0.12), transparent 60%)"></div>

        <!-- Compact Header Row -->
        <div class="relative w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-md mb-lg">
          <div>
            <h1 class="font-display font-bold text-2xl md:text-3xl text-on-surface flex items-center gap-sm">
              <span class="material-symbols-outlined text-primary text-2xl md:text-3xl" style="font-variation-settings:'FILL' 1">casino</span>
              Daily Spin Wheel
            </h1>
            <p class="text-on-surface-variant text-sm mt-0.5">
              {{ auth.isLoggedIn ? 'Every 3rd deposit earns you a free spin for a shot at bonus rewards.' : 'Sign up and get a free spin for a shot at bonus rewards.' }}
            </p>
          </div>
          <div class="glass rounded-xl px-lg py-sm border border-primary/20 shadow-gold-sm text-center flex-shrink-0 self-start sm:self-center">
            <span class="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant block">Available Spins</span>
            <div class="flex items-baseline justify-center gap-xs mt-0.5">
              <span class="font-display font-bold text-2xl text-primary">{{ displaySpinsAvailable }}</span>
              <span class="text-xs text-on-surface-variant font-semibold">spin{{ displaySpinsAvailable === 1 ? '' : 's' }}</span>
            </div>
          </div>
        </div>

        <div class="relative w-full max-w-[420px] aspect-square flex items-center justify-center">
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
                    ${{ seg.value }}
                  </text>
                </g>
              </svg>

              <!-- Central Hub -->
              <div class="absolute inset-0 flex items-center justify-center">
                <div class="w-20 h-20 rounded-full bg-background border-4 border-primary z-10 flex items-center justify-center shadow-2xl"
                  :class="{ 'win-pulse': justWon }">
                  <span class="material-symbols-outlined text-primary text-3xl animate-spin-slow" style="font-variation-settings:'FILL' 1">stars</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Spin Button -->
          <div class="mt-xl flex flex-col items-center gap-md w-full">
            <button @click="handleSpinClick"
              :disabled="isSpinning || (auth.isLoggedIn && spinData.spinsAvailable <= 0) || segments.length === 0"
              class="relative h-16 w-full max-w-xs rounded-full gold-gradient border-t border-white/40 shadow-xl active:scale-95
                     transition-transform overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
              <div class="absolute inset-0 animate-shimmer pointer-events-none"></div>
              <span class="relative z-10 font-display font-extrabold text-xl text-on-primary uppercase tracking-tighter">
                {{ isSpinning ? 'SPINNING...' : (!auth.isLoggedIn ? 'SPIN NOW' : (spinData.spinsAvailable <= 0 ? '0 SPINS' : 'SPIN NOW')) }}
              </span>
            </button>
            <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Tap to win rewards</p>
            <router-link v-if="auth.isLoggedIn && spinData.spinsAvailable <= 0 && !hasPendingSuggestion" to="/suggestions"
              class="text-xs font-bold uppercase tracking-wider text-primary hover:underline">
              Out of spins? Submit a suggestion and earn one →
            </router-link>
          </div>
        </div>

      <!-- Prize Legend -->
      <div class="glass rounded-2xl p-lg">
        <h3 class="text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-md text-center">Possible Rewards</h3>
        <div class="flex flex-wrap justify-center gap-sm">
          <div v-for="amt in [10, 5, 3, 1, 0]" :key="amt"
            class="min-w-[84px] px-lg py-sm rounded-xl border text-center"
            :class="amt > 0 ? 'border-primary/30 bg-primary/5' : 'border-outline-variant/30 bg-surface-container-low'">
            <span class="font-display font-bold text-xl" :class="amt > 0 ? 'text-primary' : 'text-on-surface-variant'">${{ amt }}</span>
            <p class="text-[10px] text-on-surface-variant uppercase tracking-wider mt-0.5">{{ amt > 0 ? 'Bonus' : 'Try Again' }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Spin Result Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showResultModal" @click.self="showResultModal = false"
          class="fixed inset-0 z-[200] flex items-center justify-center bg-black/35 p-md">
          <div class="glass-gold w-full max-w-sm rounded-2xl overflow-hidden shadow-gold border border-primary/30 text-center p-xl space-y-lg animate-scale-in">
            <div class="w-20 h-20 mx-auto rounded-full flex items-center justify-center"
              :class="lastSpinResult?.value > 0 ? 'bg-primary/15' : 'bg-surface-container-highest'">
              <span class="material-symbols-outlined text-5xl"
                :class="lastSpinResult?.value > 0 ? 'text-primary' : 'text-on-surface-variant'"
                style="font-variation-settings:'FILL' 1">
                {{ lastSpinResult?.value > 0 ? 'celebration' : 'sentiment_dissatisfied' }}
              </span>
            </div>
            <div class="space-y-xs">
              <h3 class="font-display font-extrabold text-2xl text-on-surface">
                {{ lastSpinResult?.value > 0 ? `You Won ${lastSpinResult.label}!` : 'Better Luck Next Time!' }}
              </h3>
              <p v-if="lastSpinResult?.value > 0" class="text-sm text-on-surface-variant">
                ${{ lastSpinResult.value }} has been added to your Bonus Wallet.
              </p>
              <p v-else class="text-sm text-on-surface-variant">
                No reward this spin -- come back for your next free spin!
              </p>
            </div>
            <button @click="showResultModal = false" class="btn-primary w-full uppercase tracking-wider font-bold">
              Awesome!
            </button>
          </div>
        </div>
      </Transition>
    </Teleport>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api       from '@/composables/useApi'

const route      = useRoute()
const auth       = useAuthStore()
const ui         = useUiStore()
const rotation   = ref(0)
const isSpinning = ref(false)
const justWon    = ref(false)
const showResultModal = ref(false)
const lastSpinResult  = ref(null)

// Hardcoded wheel catalog -- rendered instantly with no backend fetch (this
// used to be an admin-editable DB collection, fetched on page load). The
// actual prize-pick for a real spin still happens server-side (never trust
// the client with that for a real-money credit); POST /spin/spin returns a
// segmentIndex into this exact same list, kept in sync with
// backend/config/spinSegments.js -- if you ever change one, change the other.
const segments = ref([
  { label: '$1 Bonus', value: 1, type: 'bonus', color: '#2A203D' },
  { label: '$1 Bonus', value: 1, type: 'bonus', color: '#2A203D' },
  { label: '$2 Bonus', value: 2, type: 'bonus', color: '#38342b' },
  { label: '$2 Bonus', value: 2, type: 'bonus', color: '#38342b' },
  { label: '$3 Bonus', value: 3, type: 'bonus', color: '#D4AF37' },
  { label: '$5 Bonus', value: 5, type: 'bonus', color: '#5D03CA' },
  { label: '$10 Mega Win', value: 10, type: 'bonus', color: '#B8860B' }
])

const spinData = ref({
  spinsAvailable: 0
})

const hasPendingSuggestion = ref(false)

// Guests can't actually spin yet (sign-up is required first), but the badge
// should still advertise the free spin waiting for them once they do.
const displaySpinsAvailable = computed(() => auth.isLoggedIn ? spinData.value.spinsAvailable : 1)

onMounted(async () => {
  if (!auth.isLoggedIn) return

  ui.startLoading('Loading Daily Wheel...')
  try {
    await loadEligibility()
    await loadSuggestionStatus()
  } finally {
    ui.stopLoading()
  }
})

async function loadEligibility() {
  try {
    const { data } = await api.get('/spin/eligibility')
    Object.assign(spinData.value, data.data)

    // Dynamically refresh the player's central wallets in the Pinia store
    await auth.fetchMe()
  } catch {}
}

async function loadSuggestionStatus() {
  try {
    const { data } = await api.get('/suggestions/mine')
    hasPendingSuggestion.value = data.data.submission?.status === 'pending'
  } catch {}
}

// Keeps spinsAvailable live when the backend grants spins (admin grant,
// approved deposit, signup bonus) while this page is already open -- those
// all push a balance_update socket event that patches auth.user.spinsAvailable
// (see ChatWidget.vue), so mirroring that here avoids needing a page refresh.
watch(() => auth.user?.spinsAvailable, (val) => {
  if (val !== undefined) spinData.value.spinsAvailable = val
})

function handleSpinClick() {
  if (!auth.isLoggedIn) {
    ui.warning('Please Sign In first to spin the Daily Spin Wheel!')
    ui.openAuthModal('login', { redirect: route.fullPath })
    return
  }
  spin()
}

async function spin() {
  if (isSpinning.value || spinData.value.spinsAvailable <= 0 || segments.value.length === 0) return

  isSpinning.value = true
  try {
    const { data } = await api.post('/spin/spin')
    const { segmentIndex, segment, spinsAvailable } = data.data

    // Dynamic rotation alignment math
    const total = segments.value.length
    const anglePerSegment = 360 / total
    const midAngle = (segmentIndex + 0.5) * anglePerSegment

    // Rotate counter-clockwise to match segmentIndex at top (0 degrees relative to top center)
    const targetAngle = 360 - midAngle

    // rotation.value accumulates across spins (never reset), so this must add
    // a forward delta from wherever the wheel currently sits rather than
    // overwriting it with a fresh absolute value -- otherwise a later spin
    // can land on a smaller raw degree than the last one, and the CSS
    // transition animates backward (and for a shorter distance) instead of
    // spinning forward every time.
    const currentAngle = rotation.value % 360
    const deltaToTarget = (targetAngle - currentAngle + 360) % 360

    // Add 6 to 9 full spins for dramatic wheel effect
    const extraSpins = 6 + Math.floor(Math.random() * 4)
    rotation.value += extraSpins * 360 + deltaToTarget

    setTimeout(() => {
      isSpinning.value = false
      spinData.value.spinsAvailable = spinsAvailable
      // Brief pulse on the hub instead of a full-screen takeover -- the
      // bonus credit itself is already reflected via loadEligibility()'s
      // auth.fetchMe() call, which the top nav's balance reads reactively.
      justWon.value = true
      setTimeout(() => { justWon.value = false }, 1200)
      lastSpinResult.value = segment
      showResultModal.value = true
      loadEligibility()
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
.win-pulse {
  animation: win-pulse 0.6s ease-in-out 2;
}
@keyframes win-pulse {
  0%, 100% { transform: scale(1); box-shadow: none; }
  50% { transform: scale(1.18); box-shadow: 0 0 24px 8px rgba(242, 202, 80, 0.7); }
}
.animate-scale-in {
  animation: scaleIn 0.3s ease-out;
}
@keyframes scaleIn {
  from { transform: scale(0.95); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
</style>
