<template>
  <AppLayout>
    <div class="space-y-xl">
      <!-- Welcome -->
      <div>
        <h2 class="font-display font-bold text-5xl text-on-surface">
          Welcome back, <span class="text-primary">{{ auth.user?.name?.split(' ')[0] }}</span>
        </h2>
        <p class="text-on-surface-variant text-lg mt-1">The tables are hot tonight. Ready for the next win?</p>
      </div>

      <!-- Bento Grid: Wallet + VIP -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-lg">
        <!-- Wallet -->
        <div class="lg:col-span-8 glass rounded-xl p-lg relative overflow-hidden min-h-[200px] flex flex-col justify-between">
          <div class="absolute top-0 right-0 p-lg opacity-10">
            <span class="material-symbols-outlined text-[120px]">payments</span>
          </div>
          <div>
            <span class="text-xs font-bold uppercase tracking-widest text-on-surface-variant">AVAILABLE BALANCE</span>
            <div class="flex items-baseline gap-sm mt-1">
              <span class="font-display font-bold text-6xl text-primary">${{ fmtMoney(auth.user?.depositBalance) }}</span>
            </div>
          </div>
          <div class="flex flex-wrap gap-md mt-lg">
            <router-link to="/wallet" class="btn-primary text-sm">DEPOSIT</router-link>
            <router-link to="/wallet" class="btn-ghost text-sm">WITHDRAW</router-link>
          </div>
        </div>

        <!-- VIP -->
        <div class="lg:col-span-4 glass rounded-xl p-lg flex flex-col items-center justify-center text-center relative overflow-hidden">
          <div class="animate-shimmer absolute inset-0 opacity-20 pointer-events-none"></div>
          <div class="w-20 h-20 gold-gradient rounded-full flex items-center justify-center mb-md shadow-gold">
            <span class="material-symbols-outlined text-on-primary text-4xl" style="font-variation-settings:'FILL' 1">workspace_premium</span>
          </div>
          <h3 class="font-display font-bold text-2xl text-primary uppercase">{{ auth.user?.vipTier?.replace('_',' ') }}</h3>
          <p class="text-sm text-on-surface-variant mt-1">{{ 3450 }} points to next tier</p>
          <div class="w-full bg-surface-container-highest h-2 rounded-full mt-lg border border-outline-variant overflow-hidden">
            <div class="bg-primary h-full w-2/3 shadow-gold"></div>
          </div>
        </div>
      </div>

      <!-- Active Games + Recent Activity -->
      <div class="grid grid-cols-1 xl:grid-cols-3 gap-lg">
        <div class="xl:col-span-2 space-y-lg">
          <div class="flex justify-between items-center">
            <h3 class="font-display font-semibold text-2xl">Active Game Accounts</h3>
            <router-link to="/account" class="text-primary text-xs font-bold uppercase hover:underline">VIEW ALL</router-link>
          </div>
          <div v-if="gameAccounts.length === 0" class="glass rounded-xl p-xl text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-md block">sports_esports</span>
            <p class="text-on-surface-variant mb-md">No game accounts yet</p>
            <router-link to="/games" class="btn-primary text-sm">Browse Games</router-link>
          </div>
          <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-lg">
            <div v-for="acc in gameAccounts.slice(0,4)" :key="acc._id"
              class="glass rounded-xl overflow-hidden group cursor-pointer"
              @click="$router.push('/account')">
              <div class="h-24 relative bg-gradient-to-br from-surface-container to-[#1a0a2e]">
                <div class="absolute inset-0 flex items-center justify-center">
                  <span class="material-symbols-outlined text-primary text-5xl opacity-40">casino</span>
                </div>
              </div>
              <div class="p-lg">
                <h4 class="font-display font-semibold text-lg text-on-surface">{{ acc.gameDisplayName }}</h4>
                <div class="flex justify-between items-center mt-md">
                  <div>
                    <p class="text-xs uppercase text-on-surface-variant">Balance</p>
                    <p class="font-bold text-primary">${{ fmtMoney(acc.balance) }}</p>
                  </div>
                  <button class="btn-secondary text-xs px-md py-sm">PLAY NOW</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Recent Activity -->
        <div class="glass rounded-xl p-lg flex flex-col h-full">
          <h3 class="font-display font-semibold text-2xl mb-lg">Recent Activity</h3>
          <div class="space-y-md flex-grow overflow-y-auto pr-sm max-h-[400px]">
            <div v-if="transactions.length === 0" class="text-center text-on-surface-variant text-sm py-lg">
              No recent activity
            </div>
            <div v-for="tx in transactions" :key="tx._id"
              class="flex items-center gap-md p-md rounded-lg bg-surface-container-low border border-outline-variant/30">
              <div class="w-10 h-10 rounded-full flex items-center justify-center"
                :class="tx.type === 'withdrawal' || tx.type === 'loss' ? 'bg-error/20 text-error' : 'bg-primary/20 text-primary'">
                <span class="material-symbols-outlined">
                  {{ tx.type === 'win' ? 'trending_up' : tx.type === 'withdrawal' ? 'trending_down' : 'casino' }}
                </span>
              </div>
              <div class="flex-grow">
                <p class="font-medium text-on-surface capitalize">{{ tx.type }}</p>
                <p class="text-xs text-on-surface-variant">{{ formatDate(tx.createdAt) }}</p>
              </div>
              <span class="font-bold" :class="['win','deposit','bonus'].includes(tx.type) ? 'text-primary' : 'text-on-surface-variant'">
                {{ ['win','deposit','bonus'].includes(tx.type) ? '+' : '-' }}${{ fmtMoney(tx.amount) }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Spin History Table -->
      <section>
        <div class="flex justify-between items-center mb-lg">
          <h3 class="font-display font-semibold text-2xl">Spin History</h3>
        </div>
        <div class="glass rounded-xl overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-surface-container-highest/50 border-b border-outline-variant">
                <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">GAME</th>
                <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">TIMESTAMP</th>
                <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">BET</th>
                <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">MULTIPLIER</th>
                <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant text-right">PAYOUT</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/20">
              <tr v-for="row in spinHistory" :key="row.id" class="hover:bg-white/5 transition-colors">
                <td class="px-lg py-md">
                  <div class="flex items-center gap-sm">
                    <span class="material-symbols-outlined text-primary">casino</span>
                    <span>{{ row.game }}</span>
                  </div>
                </td>
                <td class="px-lg py-md text-on-surface-variant text-sm">{{ row.time }}</td>
                <td class="px-lg py-md">${{ row.bet }}</td>
                <td class="px-lg py-md">x{{ row.mult }}</td>
                <td class="px-lg py-md text-right font-bold"
                  :class="row.payout > 0 ? 'text-primary' : 'text-error'">
                  ${{ fmtMoney(row.payout) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'

const auth         = useAuthStore()
const ui           = useUiStore()
const gameAccounts = ref([])
const transactions = ref([])

const spinHistory = [
  { id: 1, game: 'Crown Jewels Deluxe', time: 'Oct 24, 2024 - 14:20', bet: '50.00', mult: 20,  payout: 1000 },
  { id: 2, game: 'Midnight Heist',      time: 'Oct 24, 2024 - 14:15', bet: '25.00', mult: 0,   payout: 0    },
  { id: 3, game: 'Golden Dragon 7s',    time: 'Oct 24, 2024 - 14:02', bet: '100.00',mult: 5,   payout: 500  },
]

onMounted(async () => {
  ui.startLoading('Loading Dashboard Data...')
  try {
    const [accRes, txRes] = await Promise.all([
      api.get('/games/accounts/my'),
      api.get('/users/transactions?limit=10')
    ])
    gameAccounts.value = accRes.data.data
    transactions.value = txRes.data.data
  } catch {}
  finally {
    ui.stopLoading()
  }
})

function fmtMoney(v = 0) {
  return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function formatDate(d) {
  return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
</script>
