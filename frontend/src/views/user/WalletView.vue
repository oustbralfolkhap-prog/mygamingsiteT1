<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-5xl text-on-surface">Wallet</h1>
      <p class="text-on-surface-variant text-lg mt-1">Securely manage your funds and track all transactions.</p>
    </div>

    <!-- Balance Row -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-lg mb-xl">
      <div class="glass rounded-2xl p-lg relative overflow-hidden">
        <div class="absolute -right-8 -top-8 w-32 h-32 bg-primary/10 rounded-full blur-2xl"></div>
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Deposit Balance</p>
        <h3 class="font-display font-bold text-4xl text-primary">${{ fmtMoney(auth.user?.depositBalance) }}</h3>
        <p class="text-xs text-on-surface-variant mt-1">Available for games</p>
      </div>
      <div class="glass rounded-2xl p-lg relative overflow-hidden">
        <div class="absolute -right-8 -top-8 w-32 h-32 bg-secondary/10 rounded-full blur-2xl"></div>
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Freeplay Balance</p>
        <h3 class="font-display font-bold text-4xl text-secondary">${{ fmtMoney(auth.user?.freeplayBalance) }}</h3>
        <p class="text-xs text-on-surface-variant mt-1">From spins & bonuses</p>
      </div>
      <div class="glass rounded-2xl p-lg relative overflow-hidden">
        <div class="absolute -right-8 -top-8 w-32 h-32 bg-tertiary/10 rounded-full blur-2xl"></div>
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Total Balance</p>
        <h3 class="font-display font-bold text-4xl text-tertiary">
          ${{ fmtMoney((auth.user?.depositBalance || 0) + (auth.user?.freeplayBalance || 0)) }}
        </h3>
        <p class="text-xs text-on-surface-variant mt-1">Combined</p>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-xl">
      <!-- Deposit Methods Panel -->
      <div class="lg:col-span-7 glass rounded-2xl p-lg">
        <h3 class="font-display font-semibold text-2xl text-on-surface mb-lg flex items-center gap-sm">
          <span class="material-symbols-outlined text-primary" style="font-variation-settings:'FILL' 1">add_circle</span>
          Deposit Funds
        </h3>

        <!-- Deposit Methods Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-lg mb-md">
          <!-- Chime Card -->
          <div @click="openDepositModal('chime')"
            class="glass border border-primary/20 hover:border-primary/50 rounded-2xl p-lg flex flex-col items-center text-center cursor-pointer transition-all duration-300 hover:shadow-gold group active:scale-98">
            <div class="w-16 h-16 rounded-full bg-[#112419] border border-green-500/20 flex items-center justify-center mb-md group-hover:scale-110 transition-transform duration-300">
              <span class="material-symbols-outlined text-green-400 text-3xl">payments</span>
            </div>
            <h4 class="font-display font-bold text-lg text-on-surface">Deposit via Chime</h4>
            <p class="text-xs text-on-surface-variant mt-sm leading-relaxed">Instant manual credit using secure Chime tags and QR transfers.</p>
            <span class="mt-md text-xs font-bold text-primary flex items-center gap-xs uppercase tracking-wider group-hover:text-white transition-colors">
              SELECT METHOD
              <span class="material-symbols-outlined text-xs">arrow_forward</span>
            </span>
          </div>

          <!-- PayPal Card -->
          <div @click="openDepositModal('paypal')"
            class="glass border border-secondary/20 hover:border-secondary/50 rounded-2xl p-lg flex flex-col items-center text-center cursor-pointer transition-all duration-300 hover:shadow-purple group active:scale-98">
            <div class="w-16 h-16 rounded-full bg-[#0a152e] border border-blue-500/20 flex items-center justify-center mb-md group-hover:scale-110 transition-transform duration-300">
              <span class="material-symbols-outlined text-blue-400 text-3xl">credit_card</span>
            </div>
            <h4 class="font-display font-bold text-lg text-on-surface">Deposit via PayPal</h4>
            <p class="text-xs text-on-surface-variant mt-sm leading-relaxed">Fast manual credit via PayPal tags and secure link transfers.</p>
            <span class="mt-md text-xs font-bold text-secondary flex items-center gap-xs uppercase tracking-wider group-hover:text-white transition-colors">
              SELECT METHOD
              <span class="material-symbols-outlined text-xs">arrow_forward</span>
            </span>
          </div>
        </div>
      </div>

      <!-- Transaction History -->
      <div class="lg:col-span-5 glass rounded-2xl overflow-hidden flex flex-col">
        <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center">
          <h3 class="font-display font-semibold text-xl text-on-surface">Transaction History</h3>
          <div class="flex gap-xs">
            <button v-for="f in txFilters" :key="f"
              @click="txFilter = f"
              :class="txFilter === f ? 'bg-primary text-on-primary' : 'glass text-on-surface-variant'"
              class="px-md py-xs rounded-full text-xs font-bold uppercase transition-all">{{ f }}</button>
          </div>
        </div>
        <div class="flex-1 overflow-y-auto max-h-[500px]" style="scrollbar-width: thin;">
          <div v-if="payments.length === 0" class="p-xl text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">receipt_long</span>
            <p class="text-on-surface-variant">No transactions yet</p>
          </div>
          <div v-for="tx in filteredPayments" :key="tx._id || tx.id"
            class="flex items-center justify-between p-md border-b border-outline-variant/20 hover:bg-surface-variant/20 transition-all">
            <div class="flex items-center gap-md">
              <div class="w-10 h-10 rounded-lg flex items-center justify-center"
                :class="tx.status === 'approved' ? 'bg-primary/10 text-primary' : tx.status === 'rejected' ? 'bg-error/10 text-error' : 'bg-on-surface-variant/10 text-on-surface-variant'">
                <span class="material-symbols-outlined text-sm">{{ tx.status === 'approved' ? 'check_circle' : tx.status === 'rejected' ? 'cancel' : 'schedule' }}</span>
              </div>
              <div>
                <p class="font-bold text-on-surface capitalize">{{ tx.method?.replace('_', ' ') || 'Deposit' }}</p>
                <p class="text-xs text-on-surface-variant">{{ tx.ticketId }} · {{ formatDate(tx.createdAt) }}</p>
                <p v-if="tx.internalNotes" class="text-[10px] text-error/90 italic mt-1 leading-normal max-w-[200px] sm:max-w-[300px] truncate" :title="tx.internalNotes">
                  Feedback: "{{ tx.internalNotes }}"
                </p>
              </div>
            </div>
            <div class="text-right">
              <p class="font-bold text-primary">+${{ fmtMoney(tx.amount) }}</p>
              <span class="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase"
                :class="{
                  'bg-on-surface-variant/10 text-on-surface-variant': tx.status === 'pending',
                  'bg-primary/10 text-primary': tx.status === 'approved',
                  'bg-error/10 text-error': tx.status === 'rejected',
                  'bg-secondary/10 text-secondary': tx.status === 'under_review',
                }">{{ tx.status }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Deposit Popup Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showDepositModal" @click.self="closeDepositModal"
          class="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-md overflow-y-auto">
          <div class="glass-gold w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-primary/20 text-on-surface my-auto">
            <!-- Modal Header -->
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-primary flex items-center gap-sm capitalize">
                <span class="material-symbols-outlined">{{ depositMethod === 'chime' ? 'payments' : 'credit_card' }}</span>
                Deposit via {{ depositMethod }}
              </h3>
              <button @click="closeDepositModal" class="cursor-pointer text-on-surface-variant hover:text-error transition-colors">
                <span class="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <!-- Loading state if fetching accounts -->
            <div v-if="loadingAccounts" class="p-xl text-center flex flex-col items-center justify-center space-y-sm bg-background/90">
              <div class="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
              <p class="text-xs text-on-surface-variant">Loading accounts...</p>
            </div>

            <!-- Main form when loaded -->
            <div v-else-if="receivingAccounts.length > 0" class="p-lg space-y-lg max-h-[75vh] overflow-y-auto bg-background/90" style="scrollbar-width: thin;">
              <!-- Select target receiving account -->
              <div class="space-y-xs">
                <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Select Receiving {{ depositMethod }} Account</label>
                <select v-model="selectedAccountId"
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-primary outline-none transition-all text-sm">
                  <option v-for="acc in filteredAccounts" :key="acc._id" :value="acc._id">
                    {{ acc.name }} ({{ acc.tag }})
                  </option>
                </select>
              </div>

              <!-- Display Chosen Account Details -->
              <div v-if="activeReceivingAccount" class="bg-surface-container-low rounded-2xl p-lg border border-outline-variant/30 space-y-md">
                <p class="text-xs font-bold uppercase tracking-wider text-primary">Receiving Account Details</p>
                
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  <div class="space-y-sm">
                    <div>
                      <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Account Name</p>
                      <p class="font-bold text-sm text-on-surface mt-0.5">{{ activeReceivingAccount.name }}</p>
                    </div>
                    <div>
                      <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Account Tag</p>
                      <div class="flex items-center gap-xs mt-1 bg-[#0F0A1A] px-sm py-1.5 rounded-lg border border-outline-variant/30">
                        <span class="font-mono text-xs text-primary truncate">{{ activeReceivingAccount.tag }}</span>
                        <button @click="copy(activeReceivingAccount.tag)" class="text-primary hover:text-white transition-colors cursor-pointer flex items-center p-0.5">
                          <span class="material-symbols-outlined text-xs">content_copy</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <!-- QR Code Display -->
                  <div v-if="activeReceivingAccount.qrCodeUrl" class="flex flex-col items-center justify-center p-sm bg-[#0F0A1A] rounded-xl border border-outline-variant/30">
                    <img :src="activeReceivingAccount.qrCodeUrl" class="w-24 h-24 object-contain rounded border border-white/10" />
                    <button @click="downloadQrCode(activeReceivingAccount.qrCodeUrl, activeReceivingAccount.name)" 
                      class="mt-xs text-[10px] text-primary font-bold flex items-center gap-xs hover:text-white transition-colors cursor-pointer">
                      <span class="material-symbols-outlined text-xs">download</span> Download QR
                    </button>
                  </div>
                </div>
                <div class="text-[10px] text-on-surface-variant/80 border-t border-outline-variant/20 pt-sm leading-relaxed">
                  📢 Please copy the tag or scan the QR code above to complete your transaction on the external {{ depositMethod === 'chime' ? 'Chime' : 'PayPal' }} app before submitting below.
                </div>
              </div>

              <!-- User Sender Info Form -->
              <div class="border-t border-outline-variant/30 pt-md space-y-md">
                <p class="text-xs font-bold uppercase tracking-wider text-on-surface">Submit Payment Confirmation</p>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  <div class="space-y-xs">
                    <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Your {{ depositMethod === 'chime' ? 'Chime Tag' : 'PayPal Email/Name' }}</label>
                    <input v-model="senderTag" :placeholder="depositMethod === 'chime' ? 'e.g. $yourtag' : 'e.g. yourpayal@email.com'"
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-sm text-on-surface focus:border-primary outline-none" />
                  </div>
                  <div class="space-y-xs">
                    <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Amount Sent (USD)</label>
                    <div class="relative">
                      <span class="absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant font-bold">$</span>
                      <input v-model="depositAmount" type="number" placeholder="0.00"
                        class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-8 text-sm text-on-surface focus:border-primary outline-none font-bold" />
                    </div>
                    <p class="text-[10px] text-primary/95 leading-normal mt-1 flex items-center gap-xs">
                      <span class="material-symbols-outlined text-xs text-primary">info</span>
                      Deposits under $5.00 are considered promo/free and credited as Freeplay instead of Cash upon approval.
                    </p>
                  </div>
                </div>

                <!-- Upload Screenshot Proof -->
                <div class="space-y-xs">
                  <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Upload Payment Screenshot Proof</label>
                  <div class="flex gap-md items-center">
                    <div v-if="proofPreview" class="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-primary/30 shadow">
                      <img :src="proofPreview" class="w-full h-full object-cover" />
                      <button @click="clearProof" class="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity text-error cursor-pointer">
                        <span class="material-symbols-outlined text-sm font-bold">delete</span>
                      </button>
                    </div>
                    <button @click="triggerFileInput" class="btn-secondary text-xs px-md py-sm flex items-center gap-xs cursor-pointer">
                      <span class="material-symbols-outlined text-sm">photo_camera</span>
                      {{ proofPreview ? 'Change Screenshot' : 'Choose File' }}
                    </button>
                    <input type="file" ref="fileInput" class="hidden" accept="image/*" @change="onFileSelected" />
                  </div>
                </div>
              </div>

              <!-- Submit Button -->
              <button @click="submitDeposit" :disabled="submittingDeposit || !senderTag.trim() || !depositAmount || !proofPreview"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="submittingDeposit" size="sm" color="#ffffff" />
                <span>{{ submittingDeposit ? 'Submitting Deposit...' : 'Submit Deposit Confirmation' }}</span>
              </button>
            </div>

            <div v-else class="p-xl text-center space-y-sm bg-background/90">
              <span class="material-symbols-outlined text-on-surface-variant text-5xl">warning</span>
              <p class="text-on-surface-variant text-sm font-semibold">No active receiving accounts found for {{ depositMethod }}.</p>
              <p class="text-xs text-on-surface-variant">Please contact support to complete your deposit.</p>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'

const auth               = useAuthStore()
const ui                 = useUiStore()

const depositAmount      = ref('')
const senderTag          = ref('')
const payments           = ref([])
const txFilter           = ref('All')
const txFilters          = ['All', 'Pending', 'Approved']
const submittingDeposit  = ref(false)

const showDepositModal   = ref(false)
const depositMethod      = ref('chime') // 'chime' or 'paypal'
const loadingAccounts    = ref(false)
const receivingAccounts  = ref([])
const selectedAccountId  = ref('')
const proofPreview       = ref(null)
const fileInput          = ref(null)

const filteredAccounts = computed(() => {
  return receivingAccounts.value.filter(acc => acc.type === depositMethod.value)
})

const activeReceivingAccount = computed(() => {
  return receivingAccounts.value.find(acc => acc._id === selectedAccountId.value)
})

const filteredPayments = computed(() => {
  if (txFilter.value === 'All') return payments.value
  return payments.value.filter(p => p.status === txFilter.value.toLowerCase())
})

const pollingInterval = ref(null)

async function fetchMyPayments(silent = false) {
  if (!silent) ui.startLoading('Loading history...')
  try {
    const { data } = await api.get('/payments/my')
    payments.value = data.data
    await auth.fetchMe()
  } catch {}
  finally {
    if (!silent) ui.stopLoading()
  }
}

onMounted(async () => {
  await fetchMyPayments(false)
  // Poll every 6 seconds to update payment statuses dynamically
  pollingInterval.value = setInterval(() => {
    fetchMyPayments(true)
  }, 6000)
})

onUnmounted(() => {
  if (pollingInterval.value) {
    clearInterval(pollingInterval.value)
  }
})

async function openDepositModal(method) {
  depositMethod.value = method
  showDepositModal.value = true
  loadingAccounts.value = true
  senderTag.value = ''
  depositAmount.value = ''
  proofPreview.value = null
  selectedAccountId.value = ''
  
  try {
    const { data } = await api.get('/payments/receiving-accounts')
    receivingAccounts.value = data.data
    const matching = data.data.find(acc => acc.type === method)
    if (matching) {
      selectedAccountId.value = matching._id
    }
  } catch (e) {
    console.error("Failed to load receiving accounts", e)
  } finally {
    loadingAccounts.value = false
  }
}

function closeDepositModal() {
  showDepositModal.value = false
}

function triggerFileInput() {
  if (fileInput.value) {
    fileInput.value.click()
  }
}

function onFileSelected(event) {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    ui.error('Image size must be less than 5MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => {
    proofPreview.value = e.target.result
  }
  reader.readAsDataURL(file)
}

function clearProof() {
  proofPreview.value = null
  if (fileInput.value) {
    fileInput.value.value = ''
  }
}

function downloadQrCode(url, name) {
  const a = document.createElement('a')
  a.href = url
  a.download = `${depositMethod.value}_qr_${name.toLowerCase().replace(/ /g, '_')}.png`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  ui.success('QR Code download started!')
}

async function submitDeposit() {
  if (!depositAmount.value || Number(depositAmount.value) <= 0) {
    ui.warning('Please enter a valid amount.'); return
  }
  if (!senderTag.value.trim()) {
    ui.warning('Please enter your sender tag.'); return
  }
  if (!proofPreview.value) {
    ui.warning('Please select a payment proof screenshot.'); return
  }

  submittingDeposit.value = true
  try {
    const { data } = await api.post('/payments/submit', {
      amount: depositAmount.value,
      method: depositMethod.value,
      proofUrl: proofPreview.value,
      senderTag: senderTag.value.trim(),
      receivingAccountId: selectedAccountId.value
    })
    payments.value.unshift(data.data)
    showDepositModal.value = false
    depositAmount.value = ''
    senderTag.value = ''
    proofPreview.value = null
    ui.success(`Deposit submitted successfully! Ticket ID: ${data.data.ticketId}`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to submit deposit confirmation')
  } finally {
    submittingDeposit.value = false
  }
}

function copy(text) { navigator.clipboard.writeText(text).then(() => ui.success('Copied to clipboard!', 2000)) }
function fmtMoney(v = 0) { return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
function formatDate(d) { return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) }
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.glass-gold {
  background: rgba(30, 25, 45, 0.95);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 215, 0, 0.15);
}
</style>
