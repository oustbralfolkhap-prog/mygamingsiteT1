<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Offers</h1>
      <p class="text-on-surface-variant text-base md:text-lg mt-1">Send engagement reminder emails to players grouped by behavior.</p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-lg">
      <!-- No Deposit Yet -->
      <div class="glass rounded-xl p-lg space-y-md">
        <div class="flex items-start gap-sm">
          <span class="material-symbols-outlined text-primary text-2xl">card_giftcard</span>
          <div>
            <h3 class="font-display font-semibold text-xl text-on-surface">Signup Bonus Still Available</h3>
            <p class="text-xs text-on-surface-variant mt-0.5">Registered players who have never made a deposit -- reminds them their 100% signup bonus is waiting.</p>
          </div>
        </div>

        <div class="p-md rounded-xl border border-outline-variant/30 flex items-center justify-between">
          <span class="text-sm text-on-surface-variant">Players matching this segment</span>
          <span class="font-display font-bold text-2xl text-primary">{{ loadingNoDeposit ? '…' : noDeposit.count }}</span>
        </div>

        <div v-if="noDeposit.users.length" class="max-h-48 overflow-y-auto space-y-1 pr-xs" style="scrollbar-width: thin;">
          <div v-for="u in noDeposit.users.slice(0, 20)" :key="u._id" class="flex justify-between text-xs py-1 border-b border-outline-variant/10">
            <span class="text-on-surface truncate">{{ u.name }}</span>
            <span class="text-on-surface-variant truncate ml-sm">{{ u.email }}</span>
          </div>
          <p v-if="noDeposit.count > 20" class="text-[10px] text-on-surface-variant pt-1">+ {{ noDeposit.count - 20 }} more</p>
        </div>

        <button type="button" @click="openConfirm('no_deposit')" :disabled="loadingNoDeposit || noDeposit.count === 0"
          class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm disabled:opacity-40">
          <span class="material-symbols-outlined text-lg">send</span>
          Send to {{ noDeposit.count }} Player{{ noDeposit.count === 1 ? '' : 's' }}
        </button>
      </div>

      <!-- Inactive After Playing -->
      <div class="glass rounded-xl p-lg space-y-md">
        <div class="flex items-start gap-sm">
          <span class="material-symbols-outlined text-secondary text-2xl">schedule</span>
          <div>
            <h3 class="font-display font-semibold text-xl text-on-surface">Come Back, Games Are Hitting</h3>
            <p class="text-xs text-on-surface-variant mt-0.5">Players who deposited and played, then went quiet for a while -- nudges them to come back.</p>
          </div>
        </div>

        <div class="flex items-center gap-sm">
          <span class="text-sm text-on-surface-variant">Inactive for at least</span>
          <input v-model.number="inactivityDays" type="number" min="1" step="1" class="input-field w-20" @change="loadInactive" />
          <span class="text-sm text-on-surface-variant">days</span>
        </div>

        <div class="p-md rounded-xl border border-outline-variant/30 flex items-center justify-between">
          <span class="text-sm text-on-surface-variant">Players matching this segment</span>
          <span class="font-display font-bold text-2xl text-secondary">{{ loadingInactive ? '…' : inactive.count }}</span>
        </div>

        <div v-if="inactive.users.length" class="max-h-48 overflow-y-auto space-y-1 pr-xs" style="scrollbar-width: thin;">
          <div v-for="u in inactive.users.slice(0, 20)" :key="u._id" class="flex justify-between text-xs py-1 border-b border-outline-variant/10">
            <span class="text-on-surface truncate">{{ u.name }}</span>
            <span class="text-on-surface-variant truncate ml-sm shrink-0">{{ formatDate(u.lastActivityAt) }}</span>
          </div>
          <p v-if="inactive.count > 20" class="text-[10px] text-on-surface-variant pt-1">+ {{ inactive.count - 20 }} more</p>
        </div>

        <button type="button" @click="openConfirm('inactive')" :disabled="loadingInactive || inactive.count === 0"
          class="w-full py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm disabled:opacity-40 bg-secondary text-on-secondary">
          <span class="material-symbols-outlined text-lg">send</span>
          Send to {{ inactive.count }} Player{{ inactive.count === 1 ? '' : 's' }}
        </button>
      </div>
    </div>

    <!-- Send Confirmation Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="confirmSegment" @click.self="confirmSegment = null"
          class="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-sm p-md">
          <div class="glass-gold w-full max-w-md rounded-2xl overflow-hidden shadow-gold border border-primary/20 text-on-surface bg-[#1e192d] p-lg text-center space-y-lg">
            <div class="w-14 h-14 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
              <span class="material-symbols-outlined text-primary text-3xl">mail</span>
            </div>
            <div class="space-y-xs">
              <h3 class="font-display font-bold text-xl text-on-surface">Send this offer now?</h3>
              <p class="text-sm text-on-surface-variant">
                This will immediately email <strong class="text-on-surface">{{ confirmCount }}</strong> player{{ confirmCount === 1 ? '' : 's' }}
                ({{ confirmSegment === 'no_deposit' ? 'signup bonus reminder' : 'come-back reminder' }}). This can't be undone.
              </p>
            </div>
            <div class="flex gap-sm">
              <button @click="confirmSegment = null" :disabled="sending"
                class="flex-1 border border-outline-variant/30 text-on-surface-variant hover:text-white hover:bg-white/5 font-bold py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                Cancel
              </button>
              <button @click="confirmSend" :disabled="sending"
                class="flex-1 btn-primary py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                {{ sending ? 'Sending...' : 'Send Now' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'

const ui = useUiStore()

const noDeposit = ref({ count: 0, users: [] })
const inactive = ref({ count: 0, users: [] })
const loadingNoDeposit = ref(false)
const loadingInactive = ref(false)
const inactivityDays = ref(2)

const confirmSegment = ref(null)
const confirmCount = ref(0)
const sending = ref(false)

async function loadNoDeposit() {
  loadingNoDeposit.value = true
  try {
    const { data } = await api.get('/admin/offers/segments/no_deposit')
    noDeposit.value = data.data
  } catch (e) {
    ui.error('Failed to load signup bonus segment')
  } finally {
    loadingNoDeposit.value = false
  }
}

async function loadInactive() {
  loadingInactive.value = true
  try {
    const { data } = await api.get('/admin/offers/segments/inactive', { params: { days: inactivityDays.value } })
    inactive.value = data.data
  } catch (e) {
    ui.error('Failed to load re-engagement segment')
  } finally {
    loadingInactive.value = false
  }
}

onMounted(() => {
  loadNoDeposit()
  loadInactive()
})

function openConfirm(segment) {
  confirmSegment.value = segment
  confirmCount.value = segment === 'no_deposit' ? noDeposit.value.count : inactive.value.count
}

async function confirmSend() {
  sending.value = true
  try {
    const { data } = await api.post('/admin/offers/send', {
      segment: confirmSegment.value,
      days: confirmSegment.value === 'inactive' ? inactivityDays.value : undefined
    })
    ui.success(`Sent to ${data.data.sentCount} player${data.data.sentCount === 1 ? '' : 's'}${data.data.failedCount ? ` (${data.data.failedCount} failed)` : ''}.`)
    confirmSegment.value = null
    loadNoDeposit()
    loadInactive()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to send offer')
  } finally {
    sending.value = false
  }
}

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
