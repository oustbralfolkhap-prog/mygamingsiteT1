<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Link Payments</h1>
      <p class="text-on-surface-variant text-base md:text-lg mt-1">
        Card, Google Pay, and Apple Pay deposits -- auto-processed, no manual review needed.
      </p>
    </div>

    <!-- Stats Bar -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-lg mb-xl">
      <div v-for="s in stats" :key="s.label" class="glass p-lg rounded-xl">
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">{{ s.label }}</p>
        <h3 class="font-display font-semibold text-2xl" :class="s.color">{{ s.value }}</h3>
      </div>
    </div>

    <!-- Payments Table -->
    <div class="glass rounded-xl overflow-hidden bg-[#1e192d]/40">
      <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex flex-wrap justify-between items-center gap-sm">
        <h3 class="font-display font-semibold text-xl text-on-surface">All Link Payments</h3>
        <div class="flex gap-sm flex-wrap">
          <button v-for="f in ['All', 'Pending', 'Approved', 'Rejected', 'Expired']" :key="f"
            @click="filter = f"
            :class="filter === f ? 'bg-primary text-on-primary' : 'glass text-on-surface-variant'"
            class="px-md py-xs rounded-full text-xs font-bold uppercase transition-all">{{ f }}</button>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left">
          <thead>
            <tr class="bg-surface-container-highest/20">
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">User</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Method</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Amount</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Status</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Ticket ID</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Date</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-outline-variant/20">
            <tr v-for="p in filteredPayments" :key="p.id" class="hover:bg-surface-variant/20 transition-colors">
              <td class="px-lg py-md">
                <p class="font-bold text-on-surface">{{ p.user }}</p>
                <p class="text-xs text-on-surface-variant">{{ p.username }}</p>
              </td>
              <td class="px-lg py-md text-sm text-on-surface-variant capitalize">{{ p.methodLabel }}</td>
              <td class="px-lg py-md font-bold text-primary">${{ p.amount }}</td>
              <td class="px-lg py-md">
                <span class="text-xs px-2 py-0.5 rounded-full font-bold uppercase inline-block"
                  :class="{
                    'bg-on-surface-variant/10 text-on-surface-variant': p.displayStatus === 'pending',
                    'bg-primary/10 text-primary': p.displayStatus === 'approved',
                    'bg-error/10 text-error': p.displayStatus === 'rejected',
                    'bg-outline-variant/20 text-on-surface-variant': p.displayStatus === 'expired',
                  }">{{ p.displayStatus }}</span>
              </td>
              <td class="px-lg py-md text-xs font-mono text-on-surface-variant">{{ p.ticketId }}</td>
              <td class="px-lg py-md text-sm text-on-surface-variant">{{ p.dateLabel }}</td>
            </tr>
            <tr v-if="filteredPayments.length === 0">
              <td colspan="6" class="p-xl text-center">
                <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">link_off</span>
                <p class="text-on-surface-variant text-sm">No link payments match this filter</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { connectAdminSocket, getAdminSocket } from '@/composables/useAdminSocket'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

const ui = useUiStore()
const filter = ref('All')
const payments = ref([])

// Mirrors the same "Expired" display logic as the player-facing Wallet page
// (frontend/src/views/user/WalletView.vue) -- a Clover session is only valid
// for 15 minutes, so a deposit still 'pending' well past that was never
// completed and never will be via that session. Purely a label: the real
// stored status stays 'pending' so a genuinely late webhook can still
// resolve it correctly.
const LINK_SESSION_EXPIRY_MS = 20 * 60 * 1000
function displayStatusFor(status, createdAt) {
  if (status === 'pending' && Date.now() - new Date(createdAt).getTime() > LINK_SESSION_EXPIRY_MS) return 'expired'
  return status
}

const METHOD_LABELS = { card: 'Card', google_pay: 'Google Pay', apple_pay: 'Apple Pay', clover: 'Card' }

function mapPayment(p) {
  return {
    id: p._id || p.id,
    user: p.userId?.name || 'Guest',
    username: p.userId?.username || 'N/A',
    methodLabel: METHOD_LABELS[p.method] || p.method,
    amount: Number(p.amount).toLocaleString('en-US', { minimumFractionDigits: 2 }),
    status: p.status,
    displayStatus: displayStatusFor(p.status, p.createdAt),
    ticketId: p.ticketId,
    dateLabel: new Date(p.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', hour12: true, timeZone: ADMIN_TIMEZONE })
  }
}

async function fetchLinkPayments() {
  const { data } = await api.get('/admin/link-payments', { params: { limit: 100 } })
  payments.value = data.data.map(mapPayment)
}

const pollingInterval = ref(null)
let isPolling = false

const startPolling = () => {
  stopPolling()
  // Safety net (socket reconnect gap, or a webhook that landed while this
  // tab wasn't focused) -- the socket listeners below are what make a new
  // submission or a status flip show up instantly.
  pollingInterval.value = setInterval(async () => {
    if (isPolling || document.hidden) return
    isPolling = true
    try {
      await fetchLinkPayments()
    } finally {
      isPolling = false
    }
  }, 15000)
}

const stopPolling = () => {
  if (pollingInterval.value) {
    clearInterval(pollingInterval.value)
    pollingInterval.value = null
  }
}

const handleVisibility = () => {
  if (document.hidden) stopPolling()
  else startPolling()
}

// A player just started a new Clover/card/Google Pay/Apple Pay deposit --
// show it instantly instead of waiting for the next poll tick.
function handleLinkPaymentSubmitted(payment) {
  const mapped = mapPayment(payment)
  if (payments.value.some(p => p.id === mapped.id)) return
  payments.value.unshift(mapped)
}

// The Clover webhook just resolved a pending deposit -- flip its status in
// place rather than re-fetching the whole list. The toast for this lives in
// AppLayout.vue (fires from anywhere, not just this page).
function handleLinkPaymentUpdated({ _id, status }) {
  const existing = payments.value.find(p => p.id === _id)
  if (!existing) return
  existing.status = status
  existing.displayStatus = status
}

// This page used to open its own socket.io connection; it now attaches its
// own listeners to the single shared connection every admin page uses (see
// useAdminSocket.js) and detaches just those listeners on unmount, leaving
// the connection itself open for the rest of the panel.
function connectSocket() {
  const socket = connectAdminSocket()
  if (!socket) return
  socket.on('link_payment_submitted', handleLinkPaymentSubmitted)
  socket.on('link_payment_updated', handleLinkPaymentUpdated)
}

function disconnectSocket() {
  const socket = getAdminSocket()
  if (!socket) return
  socket.off('link_payment_submitted', handleLinkPaymentSubmitted)
  socket.off('link_payment_updated', handleLinkPaymentUpdated)
}

const filteredPayments = computed(() => {
  if (filter.value === 'All') return payments.value
  return payments.value.filter(p => p.displayStatus === filter.value.toLowerCase())
})

const stats = computed(() => {
  const approved = payments.value.filter(p => p.displayStatus === 'approved')
  const pending = payments.value.filter(p => p.displayStatus === 'pending')
  const expired = payments.value.filter(p => p.displayStatus === 'expired')
  const approvedValue = approved.reduce((sum, p) => sum + Number(p.amount.replace(/,/g, '')), 0)
  return [
    { label: 'Total Link Payments', value: payments.value.length, color: 'text-on-surface' },
    { label: 'Approved Value', value: `$${approvedValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, color: 'text-primary' },
    { label: 'Pending', value: pending.length, color: 'text-on-surface-variant' },
    { label: 'Expired', value: expired.length, color: 'text-error' }
  ]
})

onMounted(async () => {
  ui.startLoading('Loading Link Payments...')
  try {
    await fetchLinkPayments()
  } finally {
    ui.stopLoading()
  }
  startPolling()
  connectSocket()
  document.addEventListener('visibilitychange', handleVisibility)
})

onUnmounted(() => {
  stopPolling()
  disconnectSocket()
  document.removeEventListener('visibilitychange', handleVisibility)
})
</script>
