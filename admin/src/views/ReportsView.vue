<template>
  <AppLayout>
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-md">
        <div>
          <h1 class="font-display font-bold text-4xl text-on-surface">Reports</h1>
          <p class="text-on-surface-variant text-sm mt-1">
            {{ report ? `Showing ${report.range.label}` : 'Daily, weekly, and monthly business performance.' }}
          </p>
        </div>
        <div class="flex gap-sm no-print">
          <button @click="exportCsv" :disabled="!report"
            class="glass text-primary px-md py-sm rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-surface-variant transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
            <span class="material-symbols-outlined text-sm">download</span> Download CSV
          </button>
          <button @click="printReport" :disabled="!report"
            class="glass text-on-surface px-md py-sm rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-surface-variant transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
            <span class="material-symbols-outlined text-sm">ios_share</span> Print / Save as PDF
          </button>
        </div>
      </div>

      <!-- Filters -->
      <div class="bg-surface-container rounded-xl p-4 border border-outline-variant/30 flex flex-wrap gap-4 items-center shadow-md no-print">
        <select v-model="period" @change="onPeriodChange"
          class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm min-w-[160px]">
          <option v-for="opt in periodOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>

        <template v-if="period === 'custom'">
          <input v-model="customFrom" @change="fetchReport" type="date" :max="customTo || today"
            class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm" />
          <span class="text-on-surface-variant text-xs">to</span>
          <input v-model="customTo" @change="fetchReport" type="date" :min="customFrom" :max="today"
            class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm" />
        </template>

        <button @click="fetchReport" class="bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant p-2 rounded-lg text-on-surface transition-all flex items-center justify-center ml-auto" title="Refresh">
          <span class="material-symbols-outlined text-lg" :class="{ 'animate-spin': loading }">refresh</span>
        </button>
      </div>

      <!-- Loading (first load only -- refetches keep the previous render, per dataviz guidance) -->
      <div v-if="loading && !report" class="flex flex-col items-center justify-center py-24">
        <LoadingSpinner size="lg" color="#ffd700" />
        <p class="text-on-surface-variant mt-4 text-sm font-semibold">Crunching the numbers...</p>
      </div>

      <div v-else-if="!report" class="text-center py-24">
        <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-3 block">error_outline</span>
        <p class="text-on-surface-variant text-lg font-bold">Couldn't load this report</p>
      </div>

      <div v-else id="report-print-area" class="space-y-6 transition-opacity duration-200" :class="{ 'opacity-50 pointer-events-none': loading }">
        <!-- Overview KPI Grid -->
        <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-lg">
          <div v-for="kpi in kpis" :key="kpi.label" class="glass p-lg rounded-xl transition-all hover:border-primary/40 hover:shadow-gold-sm">
            <div class="flex justify-between items-start mb-md">
              <div class="p-sm rounded-lg" :class="kpi.iconBg">
                <span class="material-symbols-outlined" :class="kpi.iconColor">{{ kpi.icon }}</span>
              </div>
            </div>
            <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">{{ kpi.label }}</p>
            <h3 class="font-display font-semibold text-xl sm:text-2xl text-on-surface">{{ kpi.value }}</h3>
            <p v-if="kpi.sub" class="text-[11px] text-on-surface-variant mt-1">{{ kpi.sub }}</p>
          </div>
        </div>

        <!-- Score / Deposits / Withdrawals Breakdown -->
        <div class="glass rounded-xl overflow-hidden">
          <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-sm">
            <h4 class="font-display font-semibold text-sm text-on-surface flex items-center gap-xs">
              <span class="material-symbols-outlined text-base text-primary">{{ breakdownMeta.icon }}</span> {{ breakdownMeta.title }}
            </h4>
            <div class="flex flex-wrap gap-xs no-print">
              <button v-for="opt in breakdownOptions" :key="opt.value" @click="breakdownView = opt.value"
                class="px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide border transition-all cursor-pointer"
                :class="breakdownView === opt.value ? 'bg-primary/15 text-primary border-primary/40' : 'bg-surface-container border-outline-variant text-on-surface-variant hover:border-primary/30'">
                {{ opt.label }}
              </button>
            </div>
          </div>
          <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead>
              <tr class="bg-surface-container-high text-on-surface-variant uppercase tracking-wider">
                <th v-for="col in breakdownMeta.columns" :key="col" class="p-3 font-bold whitespace-nowrap">{{ col }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="breakdownRows.length === 0">
                <td :colspan="breakdownMeta.columns.length" class="text-on-surface-variant text-xs text-center py-lg">No data for this period.</td>
              </tr>
              <tr v-for="(row, i) in breakdownRows" :key="i" class="border-t border-outline-variant/20">
                <td v-for="(cell, j) in row" :key="j" :class="j === 0 ? 'p-3 text-on-surface font-semibold' : 'p-3 text-on-surface-variant'">{{ cell }}</td>
              </tr>
            </tbody>
            <tfoot v-if="breakdownRows.length">
              <tr class="border-t-2 border-primary/30 bg-surface-container-high/50">
                <td v-for="(cell, j) in breakdownTotalRow" :key="j" class="p-3 font-bold" :class="j === 0 ? 'text-on-surface' : 'text-primary'">{{ cell }}</td>
              </tr>
            </tfoot>
          </table>
          </div>
        </div>

        <!-- Trend Charts -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-lg">
          <div class="glass p-lg rounded-xl">
            <h4 class="font-display font-semibold text-lg text-on-surface mb-md">Deposits vs Withdrawals</h4>
            <TrendLineChart :series="moneySeries" :labels="trendLabels" />
          </div>
          <div class="glass p-lg rounded-xl">
            <h4 class="font-display font-semibold text-lg text-on-surface mb-md">New Players</h4>
            <TrendBarChart :values="newPlayersValues" :labels="trendLabels" />
          </div>
        </div>

        <!-- Method Breakdown -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-lg">
          <BreakdownTable title="Deposits by Method" icon="payments"
            :columns="['Method', 'Count', 'Amount']"
            :rows="report.depositsByMethod.map(m => [methodLabel(m.method), m.count, '$' + fmtMoney(m.amount)])" />
          <BreakdownTable title="Withdrawals by Method" icon="account_balance_wallet"
            :columns="['Method', 'Count', 'Paid Out', 'Fees']"
            :rows="report.withdrawalsByMethod.map(m => [methodLabel(m.method), m.count, '$' + fmtMoney(m.amount - m.feeAmount), '$' + fmtMoney(m.feeAmount)])" />
        </div>

        <!-- Games & Depositors -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-lg">
          <BreakdownTable title="Top Games" icon="sports_esports"
            :columns="['Game', 'Loaded', 'Redeemed']"
            :rows="report.topGames.slice(0, 10).map(g => [g.gameDisplayName, '$' + fmtMoney(g.loaded), '$' + fmtMoney(g.redeemed)])" />
          <BreakdownTable title="Top Depositors" icon="emoji_events"
            :columns="['Player', 'Deposits', 'Amount']"
            :rows="report.topDepositors.map(d => [d.name, d.count, '$' + fmtMoney(d.amount)])" />
        </div>

        <!-- Bonuses, KYC, Chat, VIP -->
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-lg">
          <div class="glass p-lg rounded-xl">
            <h4 class="font-display font-semibold text-sm text-on-surface mb-md flex items-center gap-xs">
              <span class="material-symbols-outlined text-base text-primary">redeem</span> Bonuses & Promotions
            </h4>
            <dl class="space-y-sm text-sm">
              <div class="flex justify-between"><dt class="text-on-surface-variant">Deposit Bonuses</dt><dd class="font-bold text-on-surface">${{ fmtMoney(report.bonuses.depositBonus.total) }}</dd></div>
              <div class="flex justify-between"><dt class="text-on-surface-variant">Referral Bonuses</dt><dd class="font-bold text-on-surface">${{ fmtMoney(report.bonuses.referralBonus.total) }}</dd></div>
              <div class="flex justify-between"><dt class="text-on-surface-variant">Spin Rewards Paid</dt><dd class="font-bold text-on-surface">${{ fmtMoney(report.bonuses.spinRewards.total) }}</dd></div>
              <div class="flex justify-between"><dt class="text-on-surface-variant">Spins Granted</dt><dd class="font-bold text-on-surface">{{ report.bonuses.spinsGranted }}</dd></div>
            </dl>
          </div>
          <div class="glass p-lg rounded-xl">
            <h4 class="font-display font-semibold text-sm text-on-surface mb-md flex items-center gap-xs">
              <span class="material-symbols-outlined text-base text-primary">badge</span> KYC Outcomes
            </h4>
            <dl class="space-y-sm text-sm">
              <div class="flex justify-between"><dt class="text-on-surface-variant">Approved</dt><dd class="font-bold text-on-surface">{{ report.kyc.approved }}</dd></div>
              <div class="flex justify-between"><dt class="text-on-surface-variant">Rejected</dt><dd class="font-bold text-on-surface">{{ report.kyc.rejected }}</dd></div>
              <div class="flex justify-between"><dt class="text-on-surface-variant">Pending</dt><dd class="font-bold text-on-surface">{{ report.kyc.pending }}</dd></div>
            </dl>
          </div>
          <div class="glass p-lg rounded-xl">
            <h4 class="font-display font-semibold text-sm text-on-surface mb-md flex items-center gap-xs">
              <span class="material-symbols-outlined text-base text-primary">headset_mic</span> Support
            </h4>
            <dl class="space-y-sm text-sm">
              <div class="flex justify-between"><dt class="text-on-surface-variant">New Chat Threads</dt><dd class="font-bold text-on-surface">{{ report.chat.newThreads }}</dd></div>
              <div class="flex justify-between"><dt class="text-on-surface-variant">Messages Sent</dt><dd class="font-bold text-on-surface">{{ report.chat.messages }}</dd></div>
            </dl>
          </div>
          <div class="glass p-lg rounded-xl">
            <h4 class="font-display font-semibold text-sm text-on-surface mb-md flex items-center gap-xs">
              <span class="material-symbols-outlined text-base text-primary">workspace_premium</span> VIP Tiers (All-Time)
            </h4>
            <dl class="space-y-xs text-sm">
              <div v-for="t in report.vipDistribution" :key="t.tier" class="flex justify-between">
                <dt class="text-on-surface-variant capitalize">{{ t.tier }}</dt><dd class="font-bold text-on-surface">{{ t.count }}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted, h } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import TrendLineChart from '@/components/charts/TrendLineChart.vue'
import TrendBarChart from '@/components/charts/TrendBarChart.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import { useFormatters } from '@/composables/useFormatters'
import { downloadCsv } from '@/utils/csvExport'

const ui = useUiStore()
const { fmtMoney } = useFormatters()

// Small local component for the repeated "titled table card" shape used by
// every breakdown section below -- not worth a separate file for one view.
const BreakdownTable = {
  props: { title: String, icon: String, columns: Array, rows: Array },
  setup(props) {
    return () => h('div', { class: 'glass rounded-xl overflow-hidden' }, [
      h('div', { class: 'px-lg py-md border-b border-outline-variant bg-surface-container-low flex items-center gap-xs' }, [
        h('span', { class: 'material-symbols-outlined text-base text-primary' }, props.icon),
        h('h4', { class: 'font-display font-semibold text-sm text-on-surface' }, props.title)
      ]),
      props.rows.length === 0
        ? h('p', { class: 'text-on-surface-variant text-xs text-center py-lg' }, 'No data for this period.')
        : h('div', { class: 'overflow-x-auto' }, h('table', { class: 'w-full text-left text-xs' }, [
            h('thead', {}, h('tr', { class: 'bg-surface-container-high text-on-surface-variant uppercase tracking-wider' },
              props.columns.map(c => h('th', { class: 'p-3 font-bold whitespace-nowrap' }, c)))),
            h('tbody', {}, props.rows.map((row, i) => h('tr', { key: i, class: 'border-t border-outline-variant/20' },
              row.map((cell, j) => h('td', { class: (j === 0 ? 'p-3 text-on-surface font-semibold' : 'p-3 text-on-surface-variant') + ' whitespace-nowrap' }, String(cell))))))
          ]))
    ])
  }
}

const periodOptions = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'last_week', label: 'Last Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'custom', label: 'Custom Range' }
]

const today = new Date().toISOString().slice(0, 10)
const period = ref('today')
const customFrom = ref(today)
const customTo = ref(today)
const report = ref(null)
const loading = ref(false)

function onPeriodChange() {
  fetchReport()
}

async function fetchReport() {
  if (period.value === 'custom' && (!customFrom.value || !customTo.value)) return
  loading.value = true
  try {
    const params = { period: period.value }
    if (period.value === 'custom') {
      params.from = customFrom.value
      params.to = customTo.value
    }
    const { data } = await api.get('/admin/reports', { params })
    report.value = data.data
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to load report.')
  } finally {
    loading.value = false
  }
}

onMounted(fetchReport)

const METHOD_LABELS = {
  chime: 'Chime', paypal: 'PayPal', usdt_erc20: 'USDT (ERC20)', usdt_trc20: 'USDT (TRC20)',
  bitcoin: 'Bitcoin', mastercard: 'Mastercard', visa: 'Visa', bank_transfer: 'Bank Transfer',
  clover: 'Card (Clover)', card: 'Card', google_pay: 'Google Pay', apple_pay: 'Apple Pay'
}
function methodLabel(m) {
  return METHOD_LABELS[m] || m
}

const breakdownOptions = [
  { value: 'score', label: 'Score' },
  { value: 'deposits', label: 'Deposits' },
  { value: 'withdrawals', label: 'Withdrawals' }
]
const breakdownView = ref('score')

const BREAKDOWN_META = {
  score: { title: 'Score Used by Game', icon: 'sports_esports', columns: ['Game', 'Times Added', 'Score Used'] },
  deposits: { title: 'Deposits by Method', icon: 'payments', columns: ['Method', 'Count', 'Amount'] },
  withdrawals: { title: 'Withdrawals by Method', icon: 'account_balance_wallet', columns: ['Method', 'Count', 'Paid Out', 'Fees'] }
}
const breakdownMeta = computed(() => BREAKDOWN_META[breakdownView.value])

const breakdownRows = computed(() => {
  if (!report.value) return []
  if (breakdownView.value === 'score') {
    return report.value.topGames
      .filter(g => g.loaded > 0)
      .sort((a, b) => b.loaded - a.loaded)
      .map(g => [g.gameDisplayName, g.loadedCount, `$${fmtMoney(g.loaded)}`])
  }
  if (breakdownView.value === 'deposits') {
    return report.value.depositsByMethod.map(m => [methodLabel(m.method), m.count, `$${fmtMoney(m.amount)}`])
  }
  return report.value.withdrawalsByMethod.map(m => [methodLabel(m.method), m.count, `$${fmtMoney(m.amount - m.feeAmount)}`, `$${fmtMoney(m.feeAmount)}`])
})

const breakdownTotalRow = computed(() => {
  if (!report.value) return []
  if (breakdownView.value === 'score') {
    const games = report.value.topGames.filter(g => g.loaded > 0)
    return ['Total', games.reduce((s, g) => s + g.loadedCount, 0), `$${fmtMoney(games.reduce((s, g) => s + g.loaded, 0))}`]
  }
  if (breakdownView.value === 'deposits') {
    const rows = report.value.depositsByMethod
    return ['Total', rows.reduce((s, m) => s + m.count, 0), `$${fmtMoney(rows.reduce((s, m) => s + m.amount, 0))}`]
  }
  const rows = report.value.withdrawalsByMethod
  return [
    'Total',
    rows.reduce((s, m) => s + m.count, 0),
    `$${fmtMoney(rows.reduce((s, m) => s + (m.amount - m.feeAmount), 0))}`,
    `$${fmtMoney(rows.reduce((s, m) => s + m.feeAmount, 0))}`
  ]
})

const kpis = computed(() => {
  if (!report.value) return []
  const o = report.value.overview
  const approvedDeposits = o.deposits.approved || { count: 0, amount: 0 }
  const approvedWithdrawals = o.withdrawals.approved || { count: 0, amount: 0 }
  return [
    { label: 'New Players', value: o.newPlayers, icon: 'group', iconBg: 'bg-secondary/10', iconColor: 'text-secondary' },
    { label: 'Active Players', value: o.activePlayers, icon: 'person', iconBg: 'bg-tertiary/10', iconColor: 'text-tertiary' },
    { label: 'Deposits', value: `$${fmtMoney(approvedDeposits.amount)}`, sub: `${approvedDeposits.count} approved`, icon: 'payments', iconBg: 'bg-primary/10', iconColor: 'text-primary' },
    { label: 'Withdrawals Paid', value: `$${fmtMoney(o.approvedWithdrawalsPayout)}`, sub: `${approvedWithdrawals.count} approved`, icon: 'account_balance_wallet', iconBg: 'bg-error/10', iconColor: 'text-error' },
    { label: 'Net Revenue', value: `$${fmtMoney(o.netRevenue)}`, sub: `+$${fmtMoney(o.approvedWithdrawalsFees)} in fees`, icon: 'trending_up', iconBg: 'bg-primary/10', iconColor: 'text-primary' }
  ]
})

const trendLabels = computed(() => {
  if (!report.value) return []
  return report.value.dailyTrend.map(d => {
    const [, m, day] = d.date.split('-')
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
    return `${months[Number(m) - 1]} ${Number(day)}`
  })
})

const moneySeries = computed(() => {
  if (!report.value) return []
  return [
    { name: 'Deposits', color: '#c08f2a', points: report.value.dailyTrend.map(d => ({ y: d.deposits })), format: v => `$${fmtMoney(v)}` },
    { name: 'Withdrawals', color: '#338ced', points: report.value.dailyTrend.map(d => ({ y: d.withdrawals })), format: v => `$${fmtMoney(v)}` }
  ]
})

const newPlayersValues = computed(() => report.value ? report.value.dailyTrend.map(d => d.newPlayers) : [])

function printReport() {
  window.print()
}

function exportCsv() {
  if (!report.value) return
  const r = report.value
  const sections = [
    { title: `Fortune Palace Report -- ${r.range.label}`, rows: [] },
    { title: 'Overview', rows: [
      ['Metric', 'Value'],
      ['New Players', r.overview.newPlayers],
      ['Active Players', r.overview.activePlayers],
      ['Approved Deposits ($)', fmtMoney(r.overview.deposits.approved?.amount || 0)],
      ['Approved Deposits (count)', r.overview.deposits.approved?.count || 0],
      ['Approved Withdrawals Paid Out ($)', fmtMoney(r.overview.approvedWithdrawalsPayout)],
      ['Withdrawal Fees Collected ($)', fmtMoney(r.overview.approvedWithdrawalsFees)],
      ['Net Revenue ($)', fmtMoney(r.overview.netRevenue)]
    ] },
    { title: 'Deposits by Method', rows: [['Method', 'Count', 'Amount'], ...r.depositsByMethod.map(m => [methodLabel(m.method), m.count, fmtMoney(m.amount)])] },
    { title: 'Withdrawals by Method', rows: [['Method', 'Count', 'Paid Out', 'Fees'], ...r.withdrawalsByMethod.map(m => [methodLabel(m.method), m.count, fmtMoney(m.amount - m.feeAmount), fmtMoney(m.feeAmount)])] },
    { title: 'Daily Trend', rows: [['Date', 'Deposits', 'Withdrawals', 'New Players'], ...r.dailyTrend.map(d => [d.date, fmtMoney(d.deposits), fmtMoney(d.withdrawals), d.newPlayers])] },
    { title: 'Top Games', rows: [['Game', 'Loaded', 'Redeemed'], ...r.topGames.map(g => [g.gameDisplayName, fmtMoney(g.loaded), fmtMoney(g.redeemed)])] },
    { title: 'Top Depositors', rows: [['Player', 'Email', 'Deposits', 'Amount'], ...r.topDepositors.map(d => [d.name, d.email, d.count, fmtMoney(d.amount)])] },
    { title: 'Bonuses & Promotions', rows: [
      ['Type', 'Amount', 'Count'],
      ['Deposit Bonuses', fmtMoney(r.bonuses.depositBonus.total), r.bonuses.depositBonus.count],
      ['Referral Bonuses', fmtMoney(r.bonuses.referralBonus.total), r.bonuses.referralBonus.count],
      ['Spin Rewards', fmtMoney(r.bonuses.spinRewards.total), r.bonuses.spinRewards.count],
      ['Spins Granted', r.bonuses.spinsGranted, '']
    ] },
    { title: 'KYC Outcomes', rows: [['Status', 'Count'], ['Approved', r.kyc.approved], ['Rejected', r.kyc.rejected], ['Pending', r.kyc.pending]] },
    { title: 'Support', rows: [['Metric', 'Count'], ['New Chat Threads', r.chat.newThreads], ['Messages Sent', r.chat.messages]] },
    { title: 'VIP Tier Distribution (All-Time)', rows: [['Tier', 'Players'], ...r.vipDistribution.map(t => [t.tier, t.count])] }
  ]
  downloadCsv(`fortune-palace-report_${r.range.label.replace(/\s+/g, '-')}.csv`, sections)
}
</script>
