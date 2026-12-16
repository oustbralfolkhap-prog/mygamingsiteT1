<template>
  <AppLayout>
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-md">
        <div>
          <h1 class="font-display font-bold text-4xl text-on-surface">Analytics</h1>
          <p class="text-on-surface-variant text-sm mt-1">
            {{ overview ? `Showing ${overview.range.label}` : 'Traffic, ad attribution, and signup/deposit conversion.' }}
          </p>
        </div>
      </div>

      <!-- Filters -->
      <div class="bg-surface-container rounded-xl p-4 border border-outline-variant/30 flex flex-wrap gap-4 items-center shadow-md">
        <select v-model="period" @change="fetchAll"
          class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm min-w-[160px]">
          <option v-for="opt in periodOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>

        <template v-if="period === 'custom'">
          <input v-model="customFrom" @change="fetchAll" type="date" :max="customTo || today"
            class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm" />
          <span class="text-on-surface-variant text-xs">to</span>
          <input v-model="customTo" @change="fetchAll" type="date" :min="customFrom" :max="today"
            class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm" />
        </template>

        <button @click="fetchAll" class="bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant p-2 rounded-lg text-on-surface transition-all flex items-center justify-center ml-auto" title="Refresh">
          <span class="material-symbols-outlined text-lg" :class="{ 'animate-spin': loading }">refresh</span>
        </button>
      </div>

      <div v-if="loading && !overview" class="flex flex-col items-center justify-center py-24">
        <LoadingSpinner size="lg" color="#ffd700" />
        <p class="text-on-surface-variant mt-4 text-sm font-semibold">Crunching the numbers...</p>
      </div>

      <div v-else-if="!overview" class="text-center py-24">
        <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-3 block">error_outline</span>
        <p class="text-on-surface-variant text-lg font-bold">Couldn't load analytics</p>
      </div>

      <div v-else class="space-y-6 transition-opacity duration-200" :class="{ 'opacity-50 pointer-events-none': loading }">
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
        <p class="text-[11px] text-on-surface-variant -mt-2">
          Funnel figures above count activity independently within the selected period (same convention as Reports) --
          for lifetime value tied to exactly who a campaign brought in, see the campaign table below.
        </p>

        <!-- Trend Chart -->
        <div class="glass p-lg rounded-xl">
          <h4 class="font-display font-semibold text-lg text-on-surface mb-md">Visitors vs Signups</h4>
          <TrendLineChart v-if="trendLabels.length" :series="trendSeries" :labels="trendLabels" />
          <p v-else class="text-on-surface-variant text-xs text-center py-lg">No data for this period.</p>
        </div>

        <!-- Campaign Attribution -->
        <div class="glass rounded-xl overflow-hidden">
          <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex items-center gap-xs">
            <span class="material-symbols-outlined text-base text-primary">link</span>
            <h4 class="font-display font-semibold text-sm text-on-surface">Traffic Source & Campaign Attribution</h4>
          </div>
          <p class="px-lg pt-md text-[11px] text-on-surface-variant">
            Visitors/signups are from this period's first-time visitors; Deposits is their lifetime total, not limited to this period.
          </p>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="bg-surface-container-high text-on-surface-variant uppercase tracking-wider">
                  <th class="p-3 font-bold whitespace-nowrap">Source</th>
                  <th class="p-3 font-bold whitespace-nowrap">Medium</th>
                  <th class="p-3 font-bold whitespace-nowrap">Campaign</th>
                  <th class="p-3 font-bold whitespace-nowrap">Visitors</th>
                  <th class="p-3 font-bold whitespace-nowrap">Signups</th>
                  <th class="p-3 font-bold whitespace-nowrap">Signup Rate</th>
                  <th class="p-3 font-bold whitespace-nowrap">Depositing Users</th>
                  <th class="p-3 font-bold whitespace-nowrap">Deposits</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="campaigns.length === 0">
                  <td colspan="8" class="text-on-surface-variant text-xs text-center py-lg">No data for this period.</td>
                </tr>
                <tr v-for="(row, i) in campaigns" :key="i" class="border-t border-outline-variant/20">
                  <td class="p-3 text-on-surface font-semibold whitespace-nowrap">{{ row.source === '(none)' ? 'Direct / Organic' : row.source }}</td>
                  <td class="p-3 text-on-surface-variant whitespace-nowrap">{{ row.medium }}</td>
                  <td class="p-3 text-on-surface-variant whitespace-nowrap">{{ row.campaign }}</td>
                  <td class="p-3 text-on-surface-variant">{{ row.visitors }}</td>
                  <td class="p-3 text-on-surface-variant">{{ row.signups }}</td>
                  <td class="p-3 text-on-surface-variant">{{ row.visitors ? ((row.signups / row.visitors) * 100).toFixed(1) : '0.0' }}%</td>
                  <td class="p-3 text-on-surface-variant">{{ row.depositingUsers }}</td>
                  <td class="p-3 text-primary font-bold">${{ fmtMoney(row.depositAmount) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Top Pages & Locations -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-lg">
          <div class="glass rounded-xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex items-center gap-xs">
              <span class="material-symbols-outlined text-base text-primary">format_list_bulleted</span>
              <h4 class="font-display font-semibold text-sm text-on-surface">Top Pages</h4>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead>
                  <tr class="bg-surface-container-high text-on-surface-variant uppercase tracking-wider">
                    <th class="p-3 font-bold whitespace-nowrap">Page</th>
                    <th class="p-3 font-bold whitespace-nowrap">Views</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="pages.length === 0">
                    <td colspan="2" class="text-on-surface-variant text-xs text-center py-lg">No data for this period.</td>
                  </tr>
                  <tr v-for="(row, i) in pages" :key="i" class="border-t border-outline-variant/20">
                    <td class="p-3 text-on-surface font-semibold whitespace-nowrap">{{ row.path }}</td>
                    <td class="p-3 text-on-surface-variant">{{ row.views }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="glass rounded-xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex items-center gap-xs">
              <span class="material-symbols-outlined text-base text-primary">language</span>
              <h4 class="font-display font-semibold text-sm text-on-surface">New Visitors by Location</h4>
            </div>
            <p v-if="locations.length === 0 && !geoAvailable" class="text-on-surface-variant text-xs text-center py-lg px-lg">
              Location lookup isn't installed on the server yet -- ask your developer to enable it.
            </p>
            <div v-else class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead>
                  <tr class="bg-surface-container-high text-on-surface-variant uppercase tracking-wider">
                    <th class="p-3 font-bold whitespace-nowrap">Country</th>
                    <th class="p-3 font-bold whitespace-nowrap">Region</th>
                    <th class="p-3 font-bold whitespace-nowrap">City</th>
                    <th class="p-3 font-bold whitespace-nowrap">Visitors</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="locations.length === 0">
                    <td colspan="4" class="text-on-surface-variant text-xs text-center py-lg">No data for this period.</td>
                  </tr>
                  <tr v-for="(row, i) in locations" :key="i" class="border-t border-outline-variant/20">
                    <td class="p-3 text-on-surface font-semibold whitespace-nowrap">{{ row.country }}</td>
                    <td class="p-3 text-on-surface-variant whitespace-nowrap">{{ row.region }}</td>
                    <td class="p-3 text-on-surface-variant whitespace-nowrap">{{ row.city }}</td>
                    <td class="p-3 text-on-surface-variant">{{ row.visitors }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- Device Split -->
        <div class="glass p-lg rounded-xl">
          <h4 class="font-display font-semibold text-sm text-on-surface mb-md flex items-center gap-xs">
            <span class="material-symbols-outlined text-base text-primary">phone_iphone</span> New Visitors by Device
          </h4>
          <TrendBarChart v-if="deviceValues.some(v => v > 0)" :values="deviceValues" :labels="deviceLabels" color="#9887ef" />
          <p v-else class="text-on-surface-variant text-xs text-center py-lg">No data for this period.</p>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import TrendLineChart from '@/components/charts/TrendLineChart.vue'
import TrendBarChart from '@/components/charts/TrendBarChart.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import { useFormatters } from '@/composables/useFormatters'

const ui = useUiStore()
const { fmtMoney } = useFormatters()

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
const loading = ref(false)

const overview = ref(null)
const dailyTrend = ref([])
const campaigns = ref([])
const pages = ref([])
const devices = ref({ mobile: 0, tablet: 0, desktop: 0 })
const locations = ref([])
const geoAvailable = ref(true)

// Guards against an older, slower request resolving AFTER a newer one and
// silently overwriting the screen with stale data -- e.g. the initial
// "Today" fetch on mount landing after a quick switch to "This Month"
// already rendered its (correct) numbers. Only the response matching the
// most recently fired request is ever applied.
let requestToken = 0

async function fetchAll() {
  if (period.value === 'custom' && (!customFrom.value || !customTo.value)) return
  const myToken = ++requestToken
  loading.value = true
  try {
    const params = { period: period.value }
    if (period.value === 'custom') {
      params.from = customFrom.value
      params.to = customTo.value
    }
    const [ov, tr, camp, pg, dv, loc] = await Promise.all([
      api.get('/analytics/admin/overview', { params }),
      api.get('/analytics/admin/trend', { params }),
      api.get('/analytics/admin/campaigns', { params }),
      api.get('/analytics/admin/pages', { params }),
      api.get('/analytics/admin/devices', { params }),
      api.get('/analytics/admin/locations', { params })
    ])
    if (myToken !== requestToken) return
    overview.value = ov.data.data
    dailyTrend.value = tr.data.data.dailyTrend
    campaigns.value = camp.data.data.rows
    pages.value = pg.data.data.rows
    devices.value = dv.data.data
    locations.value = loc.data.data.rows
    geoAvailable.value = loc.data.data.geoAvailable
  } catch (error) {
    if (myToken === requestToken) ui.error(error.response?.data?.message || 'Failed to load analytics.')
  } finally {
    if (myToken === requestToken) loading.value = false
  }
}

onMounted(fetchAll)

const kpis = computed(() => {
  if (!overview.value) return []
  const o = overview.value
  return [
    { label: 'New Visitors', value: o.newVisitors.toLocaleString(), icon: 'group_add', iconBg: 'bg-secondary/10', iconColor: 'text-secondary' },
    { label: 'Page Views', value: o.pageViews.toLocaleString(), sub: `${o.activeVisitors.toLocaleString()} active visitors`, icon: 'zoom_in', iconBg: 'bg-tertiary/10', iconColor: 'text-tertiary' },
    { label: 'Signups', value: o.signups.toLocaleString(), sub: `${(o.signupRate * 100).toFixed(1)}% of new visitors`, icon: 'person_add', iconBg: 'bg-primary/10', iconColor: 'text-primary' },
    { label: 'KYC Approved', value: o.kycApproved.toLocaleString(), icon: 'badge', iconBg: 'bg-secondary/10', iconColor: 'text-secondary' },
    { label: 'Depositing Users', value: o.depositingUsers.toLocaleString(), sub: `${(o.depositRate * 100).toFixed(1)}% of signups · $${fmtMoney(o.depositAmount)}`, icon: 'payments', iconBg: 'bg-primary/10', iconColor: 'text-primary' }
  ]
})

const trendLabels = computed(() => {
  return dailyTrend.value.map(d => {
    const [, m, day] = d.date.split('-')
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return `${months[Number(m) - 1]} ${Number(day)}`
  })
})

const trendSeries = computed(() => [
  { name: 'Visitors', color: '#c08f2a', points: dailyTrend.value.map(d => ({ y: d.visitors })) },
  { name: 'Signups', color: '#338ced', points: dailyTrend.value.map(d => ({ y: d.signups })) }
])

const deviceLabels = ['Mobile', 'Tablet', 'Desktop']
const deviceValues = computed(() => [devices.value.mobile, devices.value.tablet, devices.value.desktop])
</script>
