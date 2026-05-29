<template>
  <AppLayout>
    <header class="mb-xl">
      <h1 class="font-display font-bold text-5xl text-on-surface">Account Settings</h1>
      <p class="text-on-surface-variant text-lg mt-1">Manage your elite gaming credentials and track your winning history.</p>
    </header>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-lg">
      <!-- Credentials Bento Card -->
      <div class="lg:col-span-7 flex flex-col gap-lg">
        <section class="glass rounded-xl p-lg shadow-2xl relative overflow-hidden">
          <div class="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 blur-[100px] rounded-full pointer-events-none"></div>
          <div class="flex items-center gap-3 mb-lg">
            <span class="material-symbols-outlined text-primary">security</span>
            <h2 class="font-display font-semibold text-2xl text-on-surface">Secure Credentials</h2>
          </div>

          <!-- Game selector if multiple -->
          <div class="mb-lg" v-if="accounts.length > 0">
            <label class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs block">SELECT GAME ACCOUNT</label>
            <select v-model="selectedAccountId" @change="loadAccount"
              class="w-full bg-surface-container-low border border-outline-variant rounded-lg p-md text-on-surface outline-none focus:border-primary transition-all">
              <option v-for="a in accounts" :key="a._id" :value="a._id">{{ a.gameDisplayName }}</option>
            </select>
          </div>

          <div v-if="!selectedAccount && accounts.length === 0" class="text-center py-xl">
            <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-md">lock</span>
            <p class="text-on-surface-variant mb-md">No game accounts yet.</p>
            <router-link to="/games" class="btn-primary text-sm inline-block">Create Game Account</router-link>
          </div>

          <div v-if="selectedAccount" class="space-y-lg">
            <!-- Username -->
            <div class="group">
              <label class="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">USERNAME</label>
              <div class="flex items-center gap-md bg-surface-container-low border border-outline-variant rounded-lg p-md">
                <span class="material-symbols-outlined text-on-surface-variant">person</span>
                <input :value="selectedAccount.username" readonly
                  class="bg-transparent border-none flex-1 text-on-surface outline-none" />
                <button @click="copy(selectedAccount.username)" class="text-on-surface-variant hover:text-primary transition-colors">
                  <span class="material-symbols-outlined">content_copy</span>
                </button>
              </div>
            </div>

            <!-- Nickname -->
            <div class="group">
              <label class="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">NICKNAME</label>
              <div class="flex items-center gap-md bg-surface-container-low border border-outline-variant rounded-lg p-md">
                <span class="material-symbols-outlined text-on-surface-variant">badge</span>
                <input v-model="editNickname" class="bg-transparent border-none flex-1 text-on-surface outline-none" />
              </div>
            </div>

            <!-- Password -->
            <div class="group">
              <label class="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">PASSWORD</label>
              <div class="flex items-center gap-md bg-surface-container-low border border-outline-variant rounded-lg p-md">
                <span class="material-symbols-outlined text-on-surface-variant">lock</span>
                <input :type="showPass ? 'text' : 'password'" :value="selectedAccount.password" readonly
                  class="bg-transparent border-none flex-1 text-on-surface outline-none" />
                <button @click="showPass = !showPass" class="text-on-surface-variant hover:text-primary transition-colors">
                  <span class="material-symbols-outlined">{{ showPass ? 'visibility_off' : 'visibility' }}</span>
                </button>
                <button @click="copy(selectedAccount.password)" class="text-on-surface-variant hover:text-primary transition-colors">
                  <span class="material-symbols-outlined">content_copy</span>
                </button>
              </div>
            </div>

            <!-- Actions -->
            <div class="flex flex-wrap gap-md mt-xl">
              <button @click="showResetModal = true"
                class="flex-1 bg-secondary-container text-on-secondary-container font-bold py-md px-lg rounded-xl
                       transition-all active:scale-95 flex items-center justify-center gap-2 text-xs uppercase tracking-wider">
                <span class="material-symbols-outlined">refresh</span> RESET PASSWORD
              </button>
              <button @click="showScoreModal = true"
                class="flex-1 btn-primary flex items-center justify-center gap-2 text-xs uppercase tracking-wider">
                <span class="material-symbols-outlined">add_circle</span> ADD SCORE
              </button>
              <button @click="showWithdrawModal = true"
                class="flex-1 btn-ghost flex items-center justify-center gap-2 text-xs uppercase tracking-wider border border-outline-variant hover:border-error/50">
                <span class="material-symbols-outlined">remove_circle</span> WITHDRAW SCORE
              </button>
            </div>
          </div>
        </section>

        <!-- Security note -->
        <div class="bg-surface-container-high rounded-xl p-lg border border-outline-variant/30">
          <div class="flex items-start gap-md">
            <div class="p-2 bg-error-container text-on-error-container rounded-lg">
              <span class="material-symbols-outlined">verified_user</span>
            </div>
            <div>
              <h3 class="font-display font-semibold text-lg text-on-surface mb-xs">Security Status: High</h3>
              <p class="text-on-surface-variant text-sm">
                Your account is protected. Keep your credentials secret to maintain VIP status.
              </p>
            </div>
          </div>
        </div>
      </div>

      <!-- Transaction History -->
      <div class="lg:col-span-5">
        <section class="glass rounded-xl h-full flex flex-col shadow-2xl overflow-hidden">
          <div class="p-lg border-b border-outline-variant flex justify-between items-center">
            <h2 class="font-display font-semibold text-xl text-on-surface">Game Transaction History</h2>
            <button class="text-primary text-xs font-bold hover:underline">VIEW ALL</button>
          </div>
          <div class="flex-1 overflow-y-auto p-lg space-y-md">
            <div v-if="accountTransactions.length === 0" class="text-center text-on-surface-variant text-sm py-xl">
              No transactions yet
            </div>
            <div v-for="tx in accountTransactions" :key="tx._id"
              class="flex items-center justify-between p-md bg-surface-container-low rounded-xl border border-outline-variant/20
                     hover:border-primary/30 transition-all cursor-pointer">
              <div class="flex items-center gap-md">
                <div class="w-12 h-12 rounded-lg flex items-center justify-center"
                  :class="tx.type === 'win' ? 'bg-primary/20 text-primary' : 'bg-secondary-container/20 text-secondary'">
                  <span class="material-symbols-outlined" style="font-variation-settings:'FILL' 1">casino</span>
                </div>
                <div>
                  <h4 class="font-bold text-base text-on-surface capitalize">{{ tx.gameName || tx.type }}</h4>
                  <p class="text-xs text-on-surface-variant uppercase tracking-wider">{{ formatDate(tx.createdAt) }}</p>
                </div>
              </div>
              <div class="text-right">
                <span class="font-bold" :class="['win','deposit'].includes(tx.type) ? 'text-primary' : 'text-error'">
                  {{ ['win','deposit'].includes(tx.type) ? '+' : '-' }}${{ fmtMoney(tx.amount) }}
                </span>
                <p class="text-xs uppercase tracking-wider text-on-surface-variant">{{ tx.type }}</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>

    <!-- Reset Password Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showResetModal" @click.self="showResetModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-md rounded-2xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between">
              <h3 class="font-display font-semibold text-xl text-on-surface">Reset Password</h3>
              <button @click="showResetModal = false"><span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span></button>
            </div>
            <div class="p-lg space-y-lg">
              <input v-model="newPassword" type="text" placeholder="New password"
                class="input-field" />
              <button
                @click="resetPassword"
                :disabled="actionLoading"
                class="w-full btn-primary flex items-center justify-center gap-2"
              >
                <LoadingSpinner v-if="actionLoading" size="sm" color="#ffffff" />
                <span>{{ actionLoading ? 'RESETTING...' : 'RESET PASSWORD' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Add Score Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showScoreModal" @click.self="showScoreModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-md rounded-2xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between">
              <h3 class="font-display font-semibold text-xl text-on-surface">Add Score</h3>
              <button @click="showScoreModal = false"><span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span></button>
            </div>
            <div class="p-lg space-y-lg">
              <input v-model="scoreAmount" type="number" placeholder="Amount (e.g. 100)"
                class="input-field" />
              <button
                @click="addScore"
                :disabled="actionLoading"
                class="w-full btn-primary flex items-center justify-center gap-2"
              >
                <LoadingSpinner v-if="actionLoading" size="sm" color="#ffffff" />
                <span>{{ actionLoading ? 'ADDING...' : 'ADD SCORE' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Withdraw Score Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showWithdrawModal" @click.self="showWithdrawModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-md rounded-2xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between">
              <h3 class="font-display font-semibold text-xl text-on-surface">Withdraw Score</h3>
              <button @click="showWithdrawModal = false"><span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span></button>
            </div>
            <div class="p-lg space-y-lg">
              <input v-model="withdrawAmount" type="number" placeholder="Amount (e.g. 100)"
                class="input-field" />
              <button
                @click="withdrawScore"
                :disabled="actionLoading"
                class="w-full btn-primary bg-error-container text-on-error-container flex items-center justify-center gap-2"
              >
                <LoadingSpinner v-if="actionLoading" size="sm" color="#ffffff" />
                <span>{{ actionLoading ? 'WITHDRAWING...' : 'WITHDRAW SCORE' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'

const auth                 = useAuthStore()
const ui                   = useUiStore()
const accounts             = ref([])
const selectedAccountId    = ref(null)
const accountTransactions  = ref([])
const showPass             = ref(false)
const showResetModal       = ref(false)
const showScoreModal       = ref(false)
const showWithdrawModal    = ref(false)
const newPassword          = ref('')
const scoreAmount          = ref('')
const withdrawAmount       = ref('')
const editNickname         = ref('')
const actionLoading        = ref(false)

const selectedAccount = computed(() =>
  accounts.value.find(a => a._id === selectedAccountId.value) || accounts.value[0]
)

onMounted(async () => {
  ui.startLoading('Loading Game Accounts...')
  try {
    const { data } = await api.get('/games/accounts/my')
    accounts.value = data.data
    if (accounts.value.length > 0) {
      selectedAccountId.value = accounts.value[0]._id
      editNickname.value = accounts.value[0].nickname
      await loadTransactions()
    }
  } catch {}
  finally {
    ui.stopLoading()
  }
})

async function loadAccount() {
  const acc = accounts.value.find(a => a._id === selectedAccountId.value)
  if (acc) editNickname.value = acc.nickname
  await loadTransactions()
}

async function loadTransactions() {
  if (!selectedAccountId.value) return
  try {
    const { data } = await api.get(`/games/accounts/${selectedAccountId.value}`)
    accountTransactions.value = data.data.transactions
  } catch {}
}

async function resetPassword() {
  if (!newPassword.value) return
  actionLoading.value = true
  try {
    await api.post(`/games/accounts/${selectedAccountId.value}/reset-password`, { newPassword: newPassword.value })
    const acc = accounts.value.find(a => a._id === selectedAccountId.value)
    if (acc) acc.password = newPassword.value
    showResetModal.value = false
    newPassword.value = ''
    ui.success('Password updated!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to reset password')
  } finally {
    actionLoading.value = false
  }
}

async function addScore() {
  if (!scoreAmount.value) return
  actionLoading.value = true
  try {
    const { data } = await api.post(`/games/accounts/${selectedAccountId.value}/add-score`, { amount: scoreAmount.value })
    const acc = accounts.value.find(a => a._id === selectedAccountId.value)
    if (acc) acc.balance = data.data.account.balance
    showScoreModal.value = false
    scoreAmount.value = ''
    await Promise.all([
      loadTransactions(),
      auth.fetchMe()
    ])
    ui.success('Score added successfully!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to add score')
  } finally {
    actionLoading.value = false
  }
}

async function withdrawScore() {
  if (!withdrawAmount.value) return
  actionLoading.value = true
  try {
    const { data } = await api.post(`/games/accounts/${selectedAccountId.value}/withdraw`, { amount: withdrawAmount.value })
    const acc = accounts.value.find(a => a._id === selectedAccountId.value)
    if (acc) acc.balance = data.data.account.balance
    showWithdrawModal.value = false
    withdrawAmount.value = ''
    await Promise.all([
      loadTransactions(),
      auth.fetchMe()
    ])
    ui.success('Score withdrawn successfully!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to withdraw score')
  } finally {
    actionLoading.value = false
  }
}

function copy(text) {
  navigator.clipboard.writeText(text).then(() => ui.success('Copied!', 2000))
}

function fmtMoney(v = 0) {
  return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function formatDate(d) {
  return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
