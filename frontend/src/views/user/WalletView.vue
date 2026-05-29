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

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-xl">
      <!-- Deposit Form -->
      <div class="glass rounded-2xl p-lg">
        <h3 class="font-display font-semibold text-2xl text-on-surface mb-lg flex items-center gap-sm">
          <span class="material-symbols-outlined text-primary" style="font-variation-settings:'FILL' 1">add_circle</span>
          Deposit Funds
        </h3>

        <!-- Method Tabs -->
        <div class="grid grid-cols-3 gap-sm mb-lg">
          <button v-for="m in paymentMethods" :key="m.id"
            @click="selectedMethod = m.id"
            :class="selectedMethod === m.id ? 'border-primary/50 bg-primary/5 text-primary' : 'border-outline-variant text-on-surface-variant hover:border-primary/20'"
            class="p-sm rounded-xl border transition-all text-center">
            <span class="material-symbols-outlined block mx-auto mb-1">{{ m.icon }}</span>
            <span class="text-xs font-bold">{{ m.label }}</span>
          </button>
        </div>

        <!-- Amount Input -->
        <div class="mb-lg">
          <label class="text-xs font-bold uppercase tracking-widest text-on-surface-variant block mb-xs">Deposit Amount (USD)</label>
          <div class="relative">
            <span class="absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant font-bold">$</span>
            <input v-model="depositAmount" type="number" placeholder="0.00"
              class="input-field pl-8 text-2xl font-bold" />
          </div>
          <div class="flex flex-wrap gap-sm mt-md">
            <button v-for="q in quickAmounts" :key="q"
              @click="depositAmount = q"
              class="px-md py-xs glass rounded-full text-xs font-bold text-primary border border-primary/20 hover:bg-primary/10 transition-all">
              ${{ q }}
            </button>
          </div>
        </div>

        <!-- Payment Details -->
        <div v-if="selectedMethodDetails" class="bg-surface-container-low rounded-xl p-lg mb-lg border border-outline-variant/30">
          <p class="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-md">Send Payment To:</p>
          <div class="flex items-center gap-sm bg-surface-container rounded-lg p-md">
            <p class="font-mono text-sm text-on-surface flex-grow break-all">{{ selectedMethodDetails.address }}</p>
            <button @click="copy(selectedMethodDetails.address)" class="text-primary flex-shrink-0">
              <span class="material-symbols-outlined text-sm">content_copy</span>
            </button>
          </div>
          <p class="text-xs text-on-surface-variant mt-sm">{{ selectedMethodDetails.note }}</p>
        </div>

        <!-- Proof Upload -->
        <div class="mb-lg">
          <label class="text-xs font-bold uppercase tracking-widest text-on-surface-variant block mb-xs">Payment Proof URL</label>
          <input v-model="proofUrl" placeholder="https://imgur.com/your-screenshot" class="input-field" />
        </div>

        <button
          @click="submitDeposit"
          :disabled="submittingDeposit"
          class="w-full btn-primary text-base py-4 flex items-center justify-center gap-2"
        >
          <LoadingSpinner v-if="submittingDeposit" size="sm" color="#ffffff" />
          <span>{{ submittingDeposit ? 'SUBMITTING...' : 'SUBMIT FOR REVIEW' }}</span>
        </button>
      </div>

      <!-- Transaction History -->
      <div class="glass rounded-2xl overflow-hidden flex flex-col">
        <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center">
          <h3 class="font-display font-semibold text-xl text-on-surface">Transaction History</h3>
          <div class="flex gap-xs">
            <button v-for="f in txFilters" :key="f"
              @click="txFilter = f"
              :class="txFilter === f ? 'bg-primary text-on-primary' : 'glass text-on-surface-variant'"
              class="px-md py-xs rounded-full text-xs font-bold uppercase transition-all">{{ f }}</button>
          </div>
        </div>
        <div class="flex-1 overflow-y-auto max-h-[500px]">
          <div v-if="payments.length === 0" class="p-xl text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">receipt_long</span>
            <p class="text-on-surface-variant">No transactions yet</p>
          </div>
          <div v-for="tx in filteredPayments" :key="tx._id"
            class="flex items-center justify-between p-md border-b border-outline-variant/20 hover:bg-surface-variant/20 transition-all">
            <div class="flex items-center gap-md">
              <div class="w-10 h-10 rounded-lg flex items-center justify-center"
                :class="tx.status === 'approved' ? 'bg-primary/10 text-primary' : tx.status === 'rejected' ? 'bg-error/10 text-error' : 'bg-on-surface-variant/10 text-on-surface-variant'">
                <span class="material-symbols-outlined text-sm">{{ tx.status === 'approved' ? 'check_circle' : tx.status === 'rejected' ? 'cancel' : 'schedule' }}</span>
              </div>
              <div>
                <p class="font-bold text-on-surface capitalize">{{ tx.method?.replace('_', ' ') || 'Deposit' }}</p>
                <p class="text-xs text-on-surface-variant">{{ tx.ticketId }} · {{ formatDate(tx.createdAt) }}</p>
              </div>
            </div>
            <div class="text-right">
              <p class="font-bold text-primary">+${{ fmtMoney(tx.amount) }}</p>
              <span class="text-xs px-2 py-0.5 rounded-full font-bold uppercase"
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
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'

const auth         = useAuthStore()
const ui           = useUiStore()
const depositAmount = ref('')
const proofUrl     = ref('')
const selectedMethod = ref('usdt_erc20')
const txFilter     = ref('All')
const payments     = ref([])
const submittingDeposit = ref(false)
const txFilters    = ['All', 'Pending', 'Approved']
const quickAmounts = [50, 100, 250, 500, 1000, 5000]

const paymentMethods = [
  { id: 'usdt_erc20', label: 'USDT ERC20', icon: 'currency_bitcoin' },
  { id: 'usdt_trc20', label: 'USDT TRC20', icon: 'currency_bitcoin' },
  { id: 'bitcoin',    label: 'Bitcoin',    icon: 'currency_bitcoin' },
  { id: 'mastercard', label: 'Mastercard', icon: 'credit_card' },
  { id: 'visa',       label: 'Visa',       icon: 'credit_card' },
  { id: 'bank_transfer', label: 'Bank',    icon: 'account_balance' },
]

const methodAddresses = {
  usdt_erc20:    { address: '0x1A2B3C4D5E6F7890ABCDEF1234567890ABCDEF12', note: 'Send USDT on ERC-20 network only' },
  usdt_trc20:    { address: 'TXyz1234ABCDEF5678TRON9012WALLET3456', note: 'Send USDT on TRC-20 network only' },
  bitcoin:       { address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', note: 'Send BTC (min 0.001 BTC)' },
  mastercard:    { address: '4111 1111 1111 1111', note: 'Contact support for card deposit processing' },
  visa:          { address: '4111 1111 1111 1111', note: 'Contact support for card deposit processing' },
  bank_transfer: { address: 'Routing: 021000021 · Account: 98765432100', note: 'Standard bank wire transfer' },
}

const selectedMethodDetails = computed(() => methodAddresses[selectedMethod.value])

const filteredPayments = computed(() => {
  if (txFilter.value === 'All') return payments.value
  return payments.value.filter(p => p.status === txFilter.value.toLowerCase())
})

onMounted(async () => {
  ui.startLoading('Loading history...')
  try {
    const { data } = await api.get('/payments/my')
    payments.value = data.data
  } catch {}
  finally {
    ui.stopLoading()
  }
})

async function submitDeposit() {
  if (!depositAmount.value || Number(depositAmount.value) <= 0) {
    ui.warning('Please enter a valid amount.'); return
  }
  submittingDeposit.value = true
  try {
    const { data } = await api.post('/payments/submit', {
      amount: depositAmount.value,
      method: selectedMethod.value,
      proofUrl: proofUrl.value
    })
    payments.value.unshift(data.data)
    depositAmount.value = ''
    proofUrl.value = ''
    ui.success(`Deposit submitted! Ticket: ${data.data.ticketId}`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to submit deposit')
  } finally {
    submittingDeposit.value = false
  }
}

function copy(text) { navigator.clipboard.writeText(text).then(() => ui.success('Copied!', 2000)) }
function fmtMoney(v = 0) { return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
function formatDate(d) { return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) }
</script>
