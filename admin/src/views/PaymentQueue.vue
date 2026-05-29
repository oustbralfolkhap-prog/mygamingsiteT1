<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-5xl text-on-surface">Payment Queue</h1>
      <p class="text-on-surface-variant text-lg mt-1">Review, verify and process all player deposit confirmations.</p>
    </div>

    <!-- Stats Bar -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-lg mb-xl">
      <div v-for="s in stats" :key="s.label" class="glass p-lg rounded-xl">
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">{{ s.label }}</p>
        <h3 class="font-display font-semibold text-2xl" :class="s.color">{{ s.value }}</h3>
      </div>
    </div>

    <!-- Queue Table -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-lg">
      <div class="xl:col-span-7">
        <div class="glass rounded-xl overflow-hidden">
          <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
            <h3 class="font-display font-semibold text-xl text-on-surface">Pending Confirmations</h3>
            <div class="flex gap-sm">
              <button v-for="f in ['All', 'Pending', 'Urgent']" :key="f"
                @click="filter = f"
                :class="filter === f ? 'bg-primary text-on-primary' : 'glass text-on-surface-variant'"
                class="px-md py-xs rounded-full text-xs font-bold uppercase transition-all">{{ f }}</button>
            </div>
          </div>
          <div class="divide-y divide-outline-variant/20">
            <div v-for="p in filteredPayments" :key="p.id"
              @click="selectedPayment = p"
              class="p-md flex items-center justify-between cursor-pointer transition-all"
              :class="selectedPayment?.id === p.id ? 'bg-primary/5 border-l-2 border-primary' : 'hover:bg-surface-variant/20'">
              <div class="flex items-center gap-md">
                <div class="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center">
                  <span class="material-symbols-outlined text-primary text-sm">person</span>
                </div>
                <div>
                  <div class="flex items-center gap-sm">
                    <p class="font-bold text-on-surface">{{ p.user }}</p>
                    <span v-if="p.priority === 'urgent'"
                      class="px-1.5 py-0.5 rounded text-xs font-bold bg-error/10 text-error border border-error/20">URGENT</span>
                  </div>
                  <p class="text-xs text-on-surface-variant">{{ p.method }} · {{ p.time }}</p>
                </div>
              </div>
              <div class="text-right">
                <p class="font-bold text-primary">${{ p.amount }}</p>
                <span class="text-xs px-2 py-0.5 rounded-full font-bold uppercase"
                  :class="{
                    'bg-on-surface-variant/10 text-on-surface-variant': p.status === 'pending',
                    'bg-primary/10 text-primary': p.status === 'approved',
                    'bg-error/10 text-error': p.status === 'rejected',
                    'bg-secondary/10 text-secondary': p.status === 'under_review',
                  }">{{ p.status }}</span>
              </div>
            </div>
            <div v-if="filteredPayments.length === 0" class="p-xl text-center">
              <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">receipt_long</span>
              <p class="text-on-surface-variant text-sm">No transactions matches this filter</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Detail Panel -->
      <div class="xl:col-span-5">
        <div class="glass rounded-xl overflow-hidden sticky top-24">
          <template v-if="selectedPayment">
            <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex justify-between">
              <h3 class="font-display font-semibold text-xl text-on-surface">Verification Detail</h3>
              <span class="text-xs text-on-surface-variant font-mono">{{ selectedPayment.ticketId }}</span>
            </div>
            <div class="p-lg space-y-lg">
              <!-- User Card -->
              <div class="flex items-center gap-md p-md bg-surface-container rounded-xl border border-outline-variant/30">
                <div class="w-12 h-12 rounded-full bg-secondary-container flex items-center justify-center">
                  <span class="material-symbols-outlined text-on-secondary-container">person</span>
                </div>
                <div>
                  <p class="font-bold text-on-surface">{{ selectedPayment.user }}</p>
                  <p class="text-xs text-on-surface-variant">{{ selectedPayment.email }}</p>
                  <span class="badge-vip uppercase">{{ selectedPayment.vipTier }}</span>
                </div>
              </div>

              <!-- Details Grid -->
              <div class="grid grid-cols-2 gap-md">
                <div v-for="d in paymentDetails" :key="d.label" class="bg-surface-container-low p-md rounded-lg border border-outline-variant/20">
                  <p class="text-xs text-on-surface-variant uppercase tracking-wider mb-xs">{{ d.label }}</p>
                  <p class="font-bold text-sm" :class="d.color || 'text-on-surface'">{{ d.value }}</p>
                </div>
              </div>

              <!-- Proof Preview -->
              <div class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30">
                <p class="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-md">Payment Proof</p>
                <div class="aspect-video bg-surface-container rounded-lg flex items-center justify-center border border-outline-variant/30 overflow-hidden">
                  <a v-if="selectedPayment.proofUrl" :href="selectedPayment.proofUrl" target="_blank" class="w-full h-full flex flex-col items-center justify-center p-xs hover:bg-white/5 transition-all">
                    <span class="material-symbols-outlined text-primary text-4xl block mb-sm">link</span>
                    <p class="text-xs text-primary font-bold underline break-all text-center px-md">{{ selectedPayment.proofUrl }}</p>
                  </a>
                  <div v-else class="text-center">
                    <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">image</span>
                    <p class="text-xs text-on-surface-variant">No screenshot URL provided</p>
                  </div>
                </div>
              </div>

              <!-- Notes -->
              <textarea v-model="reviewNotes" placeholder="Internal review notes..."
                class="input-field resize-none h-20 text-sm"></textarea>

              <!-- Action Buttons -->
              <div class="flex gap-md">
                <button
                  @click="processPayment('approved')"
                  :disabled="processingPayment"
                  class="flex-1 gold-gradient text-on-primary font-bold py-md rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-gold text-xs disabled:opacity-50"
                >
                  <LoadingSpinner v-if="processingPayment" size="sm" color="#ffffff" />
                  <template v-else>
                    <span class="material-symbols-outlined text-sm">check_circle</span> APPROVE
                  </template>
                </button>
                <button
                  @click="processPayment('under_review')"
                  :disabled="processingPayment"
                  class="flex-1 bg-secondary-container text-on-secondary-container font-bold py-md rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-transform text-xs disabled:opacity-50"
                >
                  <span class="material-symbols-outlined text-sm">search</span> REVIEW
                </button>
                <button
                  @click="processPayment('rejected')"
                  :disabled="processingPayment"
                  class="flex-1 bg-error-container text-on-error-container font-bold py-md rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-transform text-xs disabled:opacity-50"
                >
                  <span class="material-symbols-outlined text-sm">cancel</span> REJECT
                </button>
              </div>
            </div>
          </template>
          <div v-else class="p-xl text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-md">payments</span>
            <p class="text-on-surface-variant">Select a payment to review</p>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

const ui = useUiStore()

const filter          = ref('All')
const selectedPayment = ref(null)
const reviewNotes     = ref('')
const payments        = ref([])
const processingPayment = ref(false)

onMounted(async () => {
  ui.startLoading('Loading Payments Queue...')
  try {
    await fetchPayments()
  } finally {
    ui.stopLoading()
  }
})

async function fetchPayments() {
  try {
    const { data } = await api.get('/admin/payments')
    payments.value = data.data.map(p => ({
      id: p._id || p.id,
      user: p.userId?.name || 'Guest',
      email: p.userId?.email || 'N/A',
      vipTier: p.userId?.vipTier || 'Bronze',
      method: p.method?.replace('_', ' ') || 'Deposit',
      amount: p.amount.toLocaleString('en-US', { minimumFractionDigits: 2 }),
      time: new Date(p.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: p.status,
      priority: p.priority,
      ticketId: p.ticketId,
      riskLevel: p.riskLevel || 'Low',
      kycVerified: p.kycVerified,
      proofUrl: p.proofUrl
    }))
  } catch (e) {
    console.error("Failed to fetch payments queue", e)
  }
}

const stats = computed(() => {
  const pendingCount = payments.value.filter(p => p.status === 'pending').length
  const totalPendingValue = payments.value.filter(p => p.status === 'pending')
    .reduce((sum, p) => sum + Number(p.amount.replace(/,/g, '')), 0)
    .toLocaleString('en-US', { minimumFractionDigits: 2 })

  return [
    { label: 'Pending Review', value: String(pendingCount), color: 'text-on-surface' },
    { label: 'Pending Value',  value: `$${totalPendingValue}`, color: 'text-primary' },
    { label: 'Avg. Wait Time', value: '8 min', color: 'text-secondary' },
    { label: 'Approved Count', value: String(payments.value.filter(p => p.status === 'approved').length), color: 'text-tertiary' },
  ]
})

const filteredPayments = computed(() => {
  if (filter.value === 'All') return payments.value
  if (filter.value === 'Pending') return payments.value.filter(p => p.status === 'pending')
  if (filter.value === 'Urgent') return payments.value.filter(p => p.priority === 'urgent')
  return payments.value
})

const paymentDetails = computed(() => selectedPayment.value ? [
  { label: 'Amount',       value: `$${selectedPayment.value.amount}`,         color: 'text-primary' },
  { label: 'Method',       value: selectedPayment.value.method,               color: 'text-on-surface' },
  { label: 'Risk Level',   value: selectedPayment.value.riskLevel,
    color: selectedPayment.value.riskLevel === 'High' ? 'text-error' : selectedPayment.value.riskLevel === 'Medium' ? 'text-secondary' : 'text-primary' },
  { label: 'KYC Status',   value: selectedPayment.value.kycVerified ? '✓ Verified' : '✗ Pending',
    color: selectedPayment.value.kycVerified ? 'text-primary' : 'text-error' },
  { label: 'Ticket ID',    value: selectedPayment.value.ticketId,             color: 'text-on-surface-variant' },
  { label: 'VIP Tier',     value: selectedPayment.value.vipTier,              color: 'text-secondary' },
] : [])

async function processPayment(status) {
  if (!selectedPayment.value) return
  const id = selectedPayment.value.id
  processingPayment.value = true
  try {
    await api.patch(`/admin/payments/${id}`, { status, internalNotes: reviewNotes.value })
    selectedPayment.value.status = status
    await fetchPayments()
    reviewNotes.value = ''
    ui.success(`Payment ${status}!`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to update payment')
  } finally {
    processingPayment.value = false
  }
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
