<template>
  <AppLayout>
    <div class="mb-xl flex flex-col sm:flex-row justify-between items-start sm:items-end gap-md mb-xl">
      <div>
        <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Payment Queue</h1>
        <p class="text-on-surface-variant text-base md:text-lg mt-1">Review, verify and process all player deposit confirmations.</p>
      </div>
      <!-- Configure Gateway Button -->
      <button @click="openGatewayModal" class="btn-secondary px-lg py-md flex items-center justify-center gap-2 cursor-pointer shadow-purple flex-shrink-0">
        <span class="material-symbols-outlined text-sm">settings</span>
        <span>CONFIGURE GATEWAYS</span>
      </button>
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
        <div class="glass rounded-xl overflow-hidden bg-[#1e192d]/40">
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
              @click="selectPayment(p)"
              class="p-md flex items-center justify-between gap-sm cursor-pointer transition-all border-b border-outline-variant/10 min-w-0"
              :class="selectedPayment?.id === p.id ? 'bg-primary/5 border-l-2 border-primary' : 'hover:bg-surface-variant/20'">
              <div class="flex items-center gap-md min-w-0">
                <div class="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center flex-shrink-0">
                  <span class="material-symbols-outlined text-primary text-sm">person</span>
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-sm">
                    <p class="font-bold text-on-surface truncate">{{ p.user }}</p>
                    <span v-if="p.priority === 'urgent'"
                      class="px-1.5 py-0.5 rounded text-xs font-bold bg-error/10 text-error border border-error/20 flex-shrink-0">URGENT</span>
                  </div>
                  <p class="text-xs text-on-surface-variant truncate">{{ p.method }} · {{ p.time }}</p>
                </div>
              </div>
              <div class="text-right flex-shrink-0">
                <p class="font-bold text-primary">${{ p.amount }}</p>
                <span class="text-xs px-2 py-0.5 rounded-full font-bold uppercase inline-block mt-0.5"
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
        <div class="glass rounded-xl overflow-hidden sticky top-24 bg-[#1e192d]/40">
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
                  <div class="flex items-center gap-sm">
                    <p class="font-bold text-on-surface">{{ selectedPayment.user }}</p>
                    <span class="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-full"
                      :class="selectedPayment.kycVerified ? 'bg-primary/10 text-primary' : 'bg-error/10 text-error'">
                      {{ selectedPayment.kycVerified ? '✓ KYC Verified' : '✗ KYC Pending' }}
                    </span>
                  </div>
                  <p class="text-xs text-on-surface-variant">@{{ selectedPayment.username }}</p>
                  <span class="badge-vip uppercase">{{ selectedPayment.vipTier }}</span>
                </div>
              </div>

              <!-- User's Recent Deposits History Audit Panel (collapsible) -->
              <div class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30">
                <button type="button" @click="showRecentDeposits = !showRecentDeposits"
                  class="w-full flex justify-between items-center cursor-pointer">
                  <p class="text-xs font-bold uppercase tracking-wider text-on-surface-variant">User's Recent Deposits</p>
                  <div class="flex items-center gap-xs">
                    <span v-if="loadingHistory" class="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                    <span class="text-[10px] text-on-surface-variant font-medium">(Last 10 attempts)</span>
                    <span class="material-symbols-outlined text-on-surface-variant text-lg transition-transform duration-200"
                      :class="showRecentDeposits ? 'rotate-180' : ''">arrow_downward</span>
                  </div>
                </button>

                <div class="grid transition-all duration-300 ease-in-out" :style="{ gridTemplateRows: showRecentDeposits ? '1fr' : '0fr' }">
                  <div class="overflow-hidden">
                    <div class="space-y-sm pt-sm">
                      <div v-if="userHistory.length > 0" class="space-y-sm max-h-48 overflow-y-auto pr-xs" style="scrollbar-width: thin;">
                        <div v-for="h in userHistory" :key="h._id"
                          class="p-sm bg-background/40 rounded-lg border border-outline-variant/10 flex justify-between items-center gap-sm">
                          <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-sm">
                              <span class="font-bold text-primary font-mono text-[10px]">{{ h.ticketId }}</span>
                              <span class="text-on-surface capitalize font-semibold text-[10px]">{{ h.method?.replace('_', ' ') }}</span>
                            </div>
                            <p class="text-[9px] text-on-surface-variant mt-0.5">
                              {{ new Date(h.createdAt).toLocaleDateString('en-US', { timeZone: ADMIN_TIMEZONE }) }} · {{ new Date(h.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: ADMIN_TIMEZONE }) }}
                            </p>
                            <p v-if="h.internalNotes" class="text-[9px] text-error/80 italic mt-0.5 max-w-[200px] truncate" :title="h.internalNotes">
                              Note: {{ h.internalNotes }}
                            </p>
                          </div>
                          <div class="text-right flex-shrink-0">
                            <p class="font-bold text-primary text-[11px]">${{ h.amount.toLocaleString('en-US', { minimumFractionDigits: 2 }) }}</p>
                            <span class="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full inline-block mt-0.5"
                              :class="{
                                'bg-primary/10 text-primary': h.status === 'approved',
                                'bg-error/10 text-error': h.status === 'rejected',
                                'bg-on-surface-variant/10 text-on-surface-variant': h.status === 'pending',
                                'bg-secondary/10 text-secondary': h.status === 'under_review'
                              }">{{ h.status }}</span>
                          </div>
                        </div>
                      </div>
                      <p v-else-if="!loadingHistory" class="text-xs text-on-surface-variant/70 text-center py-xs italic">
                        No previous deposits found for this user.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Details Grid -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
                <div v-for="d in paymentDetails" :key="d.label" class="bg-surface-container-low p-md rounded-lg border border-outline-variant/20 min-w-0">
                  <p class="text-xs text-on-surface-variant uppercase tracking-wider mb-xs truncate">{{ d.label }}</p>
                  <p class="font-bold text-sm truncate" :class="d.color || 'text-on-surface'" :title="d.value">{{ d.value }}</p>
                </div>
              </div>

              <!-- Verification Editable Amount Received -->
              <div v-if="selectedPayment.status === 'pending'" class="bg-surface-container-low p-md rounded-xl border border-outline-variant/30 space-y-xs">
                <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Verify & Confirm Amount Received</label>
                <div class="relative">
                  <span class="absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant font-bold">$</span>
                  <input v-model="overrideAmount" type="number" placeholder="0.00"
                    class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-8 text-sm text-on-surface focus:border-primary outline-none font-bold" />
                </div>
                <p class="text-[10px] text-on-surface-variant leading-relaxed">Default matches user's input. You can adjust this value if you received a different amount in Chime/PayPal.</p>
              </div>

              <!-- Proof Preview -->
              <div class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30">
                <p class="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-md">Payment Proof Screenshot</p>
                <div class="aspect-video bg-surface-container rounded-lg flex items-center justify-center border border-outline-variant/30 overflow-hidden relative group">
                  <template v-if="selectedPayment.proofUrl">
                    <img :src="selectedPayment.proofUrl"
                      class="w-full h-full object-cover cursor-zoom-in group-hover:scale-105 transition-transform duration-300"
                      @click="openLightbox(selectedPayment.proofUrl)" />
                    <div class="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                      <span class="material-symbols-outlined text-white text-2xl">zoom_in</span>
                    </div>
                  </template>
                  <div v-else-if="loadingProof" class="flex flex-col items-center gap-sm text-on-surface-variant">
                    <span class="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                    <p class="text-[10px] uppercase tracking-wider">Loading screenshot...</p>
                  </div>
                  <div v-else class="text-center">
                    <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">image</span>
                    <p class="text-xs text-on-surface-variant">No screenshot provided</p>
                  </div>
                </div>
              </div>

              <!-- Notes / Decline Comments -->
              <div v-if="selectedPayment.status === 'pending'" class="space-y-xs">
                <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Internal Review Notes / Rejection Comment</label>
                <textarea v-model="reviewNotes" placeholder="Explain why payment is approved/rejected... (Required for rejection)"
                  class="input-field resize-none h-20 text-sm"></textarea>
              </div>
              <div v-else-if="selectedPayment.internalNotes" class="space-y-xs">
                <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Internal Review Notes / Rejection Comment</label>
                <p class="text-sm text-on-surface bg-surface-container-low p-md rounded-xl border border-outline-variant/30 italic">
                  {{ selectedPayment.internalNotes }}
                </p>
              </div>

              <!-- Action Buttons -->
              <div v-if="selectedPayment.status === 'pending'" class="flex gap-md">
                <button
                  @click="processPayment('approved')"
                  :disabled="processingPayment"
                  class="flex-grow gold-gradient text-on-primary font-bold py-md rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-gold text-xs disabled:opacity-50 cursor-pointer"
                >
                  <LoadingSpinner v-slot:loading v-if="processingPayment" size="sm" color="#ffffff" />
                  <template v-else>
                    <span class="material-symbols-outlined text-sm">check_circle</span> APPROVE
                  </template>
                </button>
                <button
                  @click="processPayment('rejected')"
                  :disabled="processingPayment"
                  class="flex-grow bg-error/20 text-error border border-error/30 font-bold py-md rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-transform text-xs disabled:opacity-50 cursor-pointer hover:bg-error/30"
                >
                  <span class="material-symbols-outlined text-sm">cancel</span> DECLINE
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

    <!-- Configure Gateways Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showGatewayModal" @click.self="showGatewayModal = false"
          class="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-sm p-md overflow-y-auto">
          <div class="glass-gold w-full max-w-2xl rounded-2xl overflow-hidden shadow-gold border border-primary/20 text-on-surface my-auto bg-[#1e192d]">
            <!-- Header -->
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-primary flex items-center gap-sm">
                <span class="material-symbols-outlined">settings_suggest</span>
                Configure Receiving Accounts (Chime / PayPal)
              </h3>
              <button @click="showGatewayModal = false" class="cursor-pointer text-on-surface-variant hover:text-error">
                <span class="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <!-- Body -->
            <div class="p-lg grid grid-cols-1 md:grid-cols-2 gap-lg max-h-[75vh] overflow-y-auto" style="scrollbar-width: thin;">
              <!-- Left Side: Configured List -->
              <div class="space-y-md">
                <h4 class="text-xs font-bold uppercase tracking-wider text-primary">Active Receiving Accounts</h4>
                
                <div v-if="loadingGateways" class="p-lg text-center flex flex-col items-center justify-center space-y-sm">
                  <div class="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                </div>
                <div v-else-if="gateways.length > 0" class="space-y-sm overflow-y-auto max-h-[350px] pr-xs" style="scrollbar-width: thin;">
                  <div v-for="g in gateways" :key="g._id"
                    class="p-md rounded-xl bg-surface-container border border-outline-variant/30 flex justify-between items-center">
                    <div class="flex items-center gap-sm">
                      <div class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
                        :class="g.type === 'chime' ? 'bg-green-500/10 text-green-400' : 'bg-blue-500/10 text-blue-400'">
                        {{ g.type === 'chime' ? 'CH' : 'PP' }}
                      </div>
                      <div>
                        <p class="font-bold text-xs">{{ g.name }}</p>
                        <p class="text-[10px] text-on-surface-variant font-mono">{{ g.tag }}</p>
                      </div>
                    </div>
                    <button @click="deleteGateway(g._id)" class="text-on-surface-variant hover:text-error cursor-pointer flex items-center">
                      <span class="material-symbols-outlined text-sm">delete</span>
                    </button>
                  </div>
                </div>
                <div v-else class="text-center p-lg bg-surface-container-low rounded-xl border border-dashed border-outline-variant/30">
                  <span class="material-symbols-outlined text-on-surface-variant text-3xl block mb-xs">payments</span>
                  <p class="text-xs text-on-surface-variant">No accounts configured yet</p>
                </div>
              </div>

              <!-- Right Side: Add Form -->
              <div class="space-y-md border-t md:border-t-0 md:border-l border-outline-variant/30 pt-lg md:pt-0 md:pl-lg">
                <h4 class="text-xs font-bold uppercase tracking-wider text-primary">Add New Account</h4>
                
                <div class="space-y-sm">
                  <div>
                    <label class="text-[10px] font-bold uppercase text-on-surface-variant block mb-1">Gateway Type</label>
                    <select v-model="gatewayForm.type"
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-lg p-sm text-xs text-on-surface focus:border-primary outline-none">
                      <option value="chime">Chime</option>
                      <option value="paypal">PayPal</option>
                    </select>
                  </div>
                  <div>
                    <label class="text-[10px] font-bold uppercase text-on-surface-variant block mb-1">Account Display Name</label>
                    <input v-model="gatewayForm.name" placeholder="e.g. John Smith"
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-lg p-sm text-xs text-on-surface focus:border-primary outline-none" />
                  </div>
                  <div>
                    <label class="text-[10px] font-bold uppercase text-on-surface-variant block mb-1">Account Tag / Email</label>
                    <input v-model="gatewayForm.tag" :placeholder="gatewayForm.type === 'chime' ? 'e.g. $chimetag' : 'e.g. paypal@email.com'"
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-lg p-sm text-xs text-on-surface focus:border-primary outline-none font-mono" />
                  </div>
                  
                  <!-- Base64 QR Selector -->
                  <div>
                    <label class="text-[10px] font-bold uppercase text-on-surface-variant block mb-1">QR Code Image</label>
                    <div class="flex gap-sm items-center">
                      <div v-if="gatewayForm.qrCodeUrl" class="relative w-12 h-12 rounded border overflow-hidden bg-white/5 flex items-center justify-center">
                        <img :src="gatewayForm.qrCodeUrl" class="w-full h-full object-contain" />
                        <button @click="gatewayForm.qrCodeUrl = ''" class="absolute inset-0 bg-black/60 flex items-center justify-center text-error cursor-pointer opacity-0 hover:opacity-100 transition-opacity">
                          <span class="material-symbols-outlined text-xs">delete</span>
                        </button>
                      </div>
                      <button @click="triggerQrFileInput" class="btn-secondary text-[10px] px-sm py-1.5 cursor-pointer">
                        {{ gatewayForm.qrCodeUrl ? 'Change Image' : 'Choose QR File' }}
                      </button>
                      <input type="file" ref="qrFileInput" class="hidden" accept="image/*" @change="onQrFileSelected" />
                    </div>
                  </div>

                  <button @click="createGateway" :disabled="submittingGateway || !gatewayForm.name || !gatewayForm.tag"
                    class="w-full btn-primary py-sm text-xs rounded-lg uppercase tracking-wider flex items-center justify-center gap-xs cursor-pointer disabled:opacity-50">
                    <span v-if="submittingGateway" class="w-3.5 h-3.5 border-2 border-on-primary border-t-transparent rounded-full animate-spin"></span>
                    <span>ADD ACCOUNT</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Global Image Lightbox -->
    <Transition name="fade">
      <div v-if="lightboxImage" 
        class="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-md p-lg"
        @click="lightboxImage = null">
        <button class="absolute top-6 right-6 text-white/80 hover:text-white transition-colors cursor-pointer bg-white/10 hover:bg-white/20 p-2 rounded-full flex items-center justify-center">
          <span class="material-symbols-outlined text-lg">close</span>
        </button>
        <img :src="lightboxImage" class="max-h-[85vh] max-w-[90vw] object-contain rounded-lg shadow-2xl border border-white/10 animate-scale-in" />
      </div>
    </Transition>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import { connectAdminSocket, getAdminSocket } from '@/composables/useAdminSocket'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

const ui = useUiStore()

const filter            = ref('All')
const selectedPayment   = ref(null)
const overrideAmount    = ref('')
const reviewNotes       = ref('')
const payments          = ref([])
const processingPayment = ref(false)
const userHistory       = ref([])
const loadingHistory    = ref(false)
const showRecentDeposits = ref(false)
const loadingProof      = ref(false)

const showGatewayModal  = ref(false)
const loadingGateways   = ref(false)
const submittingGateway = ref(false)
const gateways          = ref([])
const qrFileInput       = ref(null)
const lightboxImage     = ref(null)

const gatewayForm = ref({
  type: 'chime',
  name: '',
  tag: '',
  qrCodeUrl: ''
})

const pollingInterval = ref(null)
let isPolling = false

async function fetchPaymentsSilent() {
  try {
    const { data } = await api.get('/admin/payments')
    const newPaymentsList = data.data.map(mapPayment)
    payments.value = newPaymentsList

    if (selectedPayment.value) {
      const updatedSelected = newPaymentsList.find(p => p.id === selectedPayment.value.id)
      if (updatedSelected && updatedSelected.status !== selectedPayment.value.status) {
        selectedPayment.value.status = updatedSelected.status
        selectedPayment.value.internalNotes = updatedSelected.internalNotes
      }
    }
  } catch (e) {
    console.error("Silent fetch of payments queue failed", e)
  }
}

const startPolling = () => {
  stopPolling()
  // Kept as a safety net (e.g. a socket reconnect gap, or a status change
  // made by a different admin elsewhere) -- the socket listener below is
  // what makes a brand new submission show up instantly.
  pollingInterval.value = setInterval(async () => {
    if (isPolling || document.hidden) return
    isPolling = true
    try {
      await fetchPaymentsSilent()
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

// A player just submitted a new deposit confirmation -- show it instantly
// instead of waiting for the next poll tick. The toast + sound for this now
// live in AppLayout.vue's global listener (fires on every admin page, this
// one included) -- this handler only needs to keep the in-page list itself
// live, not duplicate that alert a second time.
function handlePaymentSubmitted(payment) {
  const mapped = mapPayment(payment)
  if (payments.value.some(p => p.id === mapped.id)) return
  payments.value.unshift(mapped)
}

// This page used to open its own socket.io connection; it now attaches its
// own listener to the single shared connection every admin page uses (see
// useAdminSocket.js) and detaches just that listener on unmount, leaving
// the connection itself open for the rest of the panel.
function connectSocket() {
  const socket = connectAdminSocket()
  if (!socket) return
  socket.on('payment_submitted', handlePaymentSubmitted)
}

function disconnectSocket() {
  const socket = getAdminSocket()
  if (!socket) return
  socket.off('payment_submitted', handlePaymentSubmitted)
}

onMounted(async () => {
  ui.startLoading('Loading Payments Queue...')
  try {
    await fetchPayments()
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

async function fetchUserHistory(userId) {
  if (!userId) return
  loadingHistory.value = true
  try {
    const { data } = await api.get(`/admin/payments/user-history/${userId}`)
    userHistory.value = data.data
  } catch (e) {
    console.error("Failed to fetch user payment history", e)
  } finally {
    loadingHistory.value = false
  }
}

// Synced selection tracking for amount overrides
watch(selectedPayment, (newVal) => {
  if (newVal) {
    overrideAmount.value = Number(newVal.amount.replace(/,/g, ''))
    reviewNotes.value = newVal.internalNotes || ''
    userHistory.value = []
    if (newVal.userId) {
      fetchUserHistory(newVal.userId)
    }
  } else {
    overrideAmount.value = ''
    reviewNotes.value = ''
    userHistory.value = []
  }
})

function mapPayment(p) {
  return {
    id: p._id || p.id,
    userId: p.userId?._id,
    user: p.userId?.name || 'Guest',
    username: p.userId?.username || 'N/A',
    vipTier: p.userId?.vipTier || 'Bronze',
    method: p.method?.replace('_', ' ') || 'Deposit',
    amount: p.amount.toLocaleString('en-US', { minimumFractionDigits: 2 }),
    time: new Date(p.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: ADMIN_TIMEZONE }),
    status: p.status,
    priority: p.priority,
    ticketId: p.ticketId,
    riskLevel: p.riskLevel || 'Low',
    kycVerified: p.kycVerified,
    proofUrl: p.proofUrl,
    senderTag: p.senderTag,
    referenceNote: p.referenceNote,
    receivingAccount: p.receivingAccountId,
    internalNotes: p.internalNotes
  }
}

async function fetchPayments() {
  try {
    const { data } = await api.get('/admin/payments')
    payments.value = data.data.map(mapPayment)
  } catch (e) {
    console.error("Failed to fetch payments queue", e)
  }
}

// The list endpoint omits proofUrl (base64 image data, excluded there to
// keep the list payload small) -- fetch the single-payment detail route for
// the actual proof image once staff opens a specific row.
async function selectPayment(payment) {
  selectedPayment.value = payment
  showRecentDeposits.value = false
  loadingProof.value = true
  try {
    const { data } = await api.get(`/admin/payments/${payment.id}`)
    if (selectedPayment.value?.id === payment.id) {
      selectedPayment.value = mapPayment(data.data)
    }
  } catch (e) {
    console.error('Failed to fetch payment detail', e)
  } finally {
    if (selectedPayment.value?.id === payment.id) loadingProof.value = false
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

const paymentDetails = computed(() => {
  if (!selectedPayment.value) return []
  const list = [
    { label: 'Amount Claimed', value: `$${selectedPayment.value.amount}`,         color: 'text-primary' },
    { label: 'Method',         value: selectedPayment.value.method,               color: 'text-on-surface' },
  ]
  if (selectedPayment.value.senderTag) {
    list.push({ label: 'Sender Tag / Email', value: selectedPayment.value.senderTag, color: 'text-primary' })
  }
  if (selectedPayment.value.referenceNote) {
    list.push({ label: 'Reference Note', value: selectedPayment.value.referenceNote, color: 'text-on-surface-variant' })
  }
  if (selectedPayment.value.receivingAccount) {
    const acc = selectedPayment.value.receivingAccount
    list.push({ label: 'Target Account', value: `${acc.name} (${acc.tag})`, color: 'text-secondary' })
  }
  return list
})

async function processPayment(status) {
  if (!selectedPayment.value) return
  if (status === 'rejected' && !reviewNotes.value.trim()) {
    ui.warning('Please input review/rejection notes explaining why this deposit is declined.')
    return
  }
  if (status === 'approved' && (!overrideAmount.value || isNaN(Number(overrideAmount.value)) || Number(overrideAmount.value) <= 0)) {
    ui.warning('Please enter a valid amount received to approve.')
    return
  }

  const id = selectedPayment.value.id
  processingPayment.value = true
  try {
    const payload = { status, internalNotes: reviewNotes.value }
    if (status === 'approved') {
      payload.amount = Number(overrideAmount.value)
    }
    await api.patch(`/admin/payments/${id}`, payload)
    selectedPayment.value.status = status
    selectedPayment.value.internalNotes = reviewNotes.value
    if (status === 'approved') {
      selectedPayment.value.amount = Number(overrideAmount.value).toLocaleString('en-US', { minimumFractionDigits: 2 })
    }
    await fetchPayments()
    selectedPayment.value = null
    reviewNotes.value = ''
    ui.success(`Payment successfully ${status === 'approved' ? 'approved' : status === 'rejected' ? 'declined' : 'reviewed'}!`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to update payment')
  } finally {
    processingPayment.value = false
  }
}

// Configuration Gateway Accounts Operations
async function openGatewayModal() {
  showGatewayModal.value = true
  await fetchGateways()
}

async function fetchGateways() {
  loadingGateways.value = true
  try {
    const { data } = await api.get('/admin/receiving-accounts')
    gateways.value = data.data
  } catch (e) {
    console.error("Failed to load gateways", e)
  } finally {
    loadingGateways.value = false
  }
}

function triggerQrFileInput() {
  if (qrFileInput.value) {
    qrFileInput.value.click()
  }
}

function onQrFileSelected(event) {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 10 * 1024 * 1024) {
    ui.error('QR Image size must be less than 10MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => {
    gatewayForm.value.qrCodeUrl = e.target.result
  }
  reader.readAsDataURL(file)
}

async function createGateway() {
  if (!gatewayForm.value.name.trim() || !gatewayForm.value.tag.trim()) return
  submittingGateway.value = true
  try {
    await api.post('/admin/receiving-accounts', {
      type: gatewayForm.value.type,
      name: gatewayForm.value.name.trim(),
      tag: gatewayForm.value.tag.trim(),
      qrCodeUrl: gatewayForm.value.qrCodeUrl
    })
    
    gatewayForm.value.name = ''
    gatewayForm.value.tag = ''
    gatewayForm.value.qrCodeUrl = ''
    ui.success('Receiving account added successfully!')
    await fetchGateways()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to add receiving account')
  } finally {
    submittingGateway.value = false
  }
}

async function deleteGateway(id) {
  if (!confirm('Are you sure you want to delete this receiving account?')) return
  try {
    await api.delete(`/admin/receiving-accounts/${id}`)
    ui.success('Account deleted successfully!')
    await fetchGateways()
  } catch (e) {
    ui.error('Failed to delete account')
  }
}

function openLightbox(img) {
  lightboxImage.value = img
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.animate-scale-in {
  animation: scaleIn 0.3s ease-out;
}

@keyframes scaleIn {
  from {
    transform: scale(0.95);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

.glass-gold {
  background: rgba(30, 25, 45, 0.98);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 215, 0, 0.15);
}
</style>
