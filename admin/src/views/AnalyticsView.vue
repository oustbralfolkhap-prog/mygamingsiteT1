<template>
  <AppLayout>
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-md">
        <div>
          <h1 class="font-display font-bold text-4xl text-on-surface">Analytics</h1>
          <p class="text-on-surface-variant text-sm mt-1">
            {{ overview ? `Showing ${overview.range.label}` : 'Site traffic pulled straight from Vercel Web Analytics.' }}
          </p>
        </div>
      </div>

      <!-- Not configured yet -->
      <div v-if="overview && !overview.configured" class="glass rounded-xl p-lg flex items-start gap-md">
        <span class="material-symbols-outlined text-3xl text-primary">info</span>
        <div>
          <h4 class="font-display font-semibold text-on-surface mb-1">Not connected yet</h4>
          <p class="text-sm text-on-surface-variant">
            Set <code class="text-primary">VERCEL_API_TOKEN</code> and <code class="text-primary">VERCEL_PROJECT_ID</code>
            (and <code class="text-primary">VERCEL_TEAM_ID</code> if this project belongs to a team) in the backend's
            environment, then reload this page.
          </p>
        </div>
      </div>

      <template v-else>
        <!-- Filters -->
        <div class="bg-surface-container rounded-xl p-4 border border-outline-variant/30 flex flex-wrap gap-4 items-center shadow-md">
          <select v-model="period" @change="onPeriodChange"
            class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm min-w-[160px]">
            <option v-for="opt in periodOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </select>

          <template v-if="period === 'custom'">
            <input v-model="customFrom" @change="fetchOverview" type="date" :max="customTo || today"
              class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm" />
            <span class="text-on-surface-variant text-xs">to</span>
            <input v-model="customTo" @change="fetchOverview" type="date" :min="customFrom" :max="today"
              class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm" />
          </template>

          <button @click="fetchOverview" class="bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant p-2 rounded-lg text-on-surface transition-all flex items-center justify-center ml-auto" title="Refresh">
            <span class="material-symbols-outlined text-lg" :class="{ 'animate-spin': loading }">refresh</span>
          </button>
        </div>

        <!-- Loading (first load only) -->
        <div v-if="loading && !overview" class="flex flex-col items-center justify-center py-24">
          <LoadingSpinner size="lg" color="#ffd700" />
          <p class="text-on-surface-variant mt-4 text-sm font-semibold">Fetching from Vercel...</p>
        </div>

        <div v-else-if="loadError" class="text-center py-24">
          <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-3 block">error_outline</span>
          <p class="text-on-surface-variant text-lg font-bold">{{ loadError }}</p>
        </div>

        <div v-else-if="overview" class="space-y-6 transition-opacity duration-200" :class="{ 'opacity-50 pointer-events-none': loading }">
          <!-- KPI Grid -->
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-lg">
            <div class="glass p-lg rounded-xl transition-all hover:border-primary/40 hover:shadow-gold-sm">
              <div class="flex justify-between items-start mb-md">
                <div class="p-sm rounded-lg bg-secondary/10">
                  <span class="material-symbols-outlined text-secondary">group</span>
                </div>
              </div>
              <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Visitors</p>
              <h3 class="font-display font-semibold text-2xl text-on-surface">{{ overview.totals.visitors.toLocaleString() }}</h3>
            </div>
            <div class="glass p-lg rounded-xl transition-all hover:border-primary/40 hover:shadow-gold-sm">
              <div class="flex justify-between items-start mb-md">
                <div class="p-sm rounded-lg bg-tertiary/10">
                  <span class="material-symbols-outlined text-tertiary">person_add</span>
                </div>
              </div>
              <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Signups</p>
              <h3 class="font-display font-semibold text-2xl text-on-surface">{{ overview.totals.signups.toLocaleString() }}</h3>
            </div>
            <div class="glass p-lg rounded-xl transition-all hover:border-primary/40 hover:shadow-gold-sm">
              <div class="flex justify-between items-start mb-md">
                <div class="p-sm rounded-lg bg-primary/15">
                  <span class="material-symbols-outlined text-primary">visibility</span>
                </div>
              </div>
              <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Pageviews</p>
              <h3 class="font-display font-semibold text-2xl text-on-surface">{{ overview.totals.pageviews.toLocaleString() }}</h3>
            </div>
          </div>

          <!-- Traffic Breakdown -->
          <div class="glass rounded-xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-sm">
              <h4 class="font-display font-semibold text-sm text-on-surface flex items-center gap-xs">
                <span class="material-symbols-outlined text-base text-primary">analytics</span> Traffic Breakdown
              </h4>
              <div class="flex flex-wrap gap-xs">
                <button v-for="opt in breakdownOptions" :key="opt.value" @click="breakdownDim = opt.value"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide border transition-all cursor-pointer"
                  :class="breakdownDim === opt.value ? 'bg-primary/15 text-primary border-primary/40' : 'bg-surface-container border-outline-variant text-on-surface-variant hover:border-primary/30'">
                  {{ opt.label }}
                </button>
              </div>
            </div>
            <div class="overflow-x-auto overflow-y-auto" style="height: 440px">
              <table class="w-full text-left text-xs">
                <thead>
                  <tr class="bg-surface-container-high text-on-surface-variant uppercase tracking-wider">
                    <th class="p-3 font-bold whitespace-nowrap">{{ breakdownOptions.find(o => o.value === breakdownDim)?.label }}</th>
                    <th class="p-3 font-bold whitespace-nowrap">Visitors</th>
                    <th class="p-3 font-bold whitespace-nowrap">Pageviews</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="breakdownLoading">
                    <td colspan="3" class="py-lg">
                      <div class="flex justify-center"><LoadingSpinner size="sm" color="#ffd700" /></div>
                    </td>
                  </tr>
                  <tr v-else-if="breakdownRows.length === 0">
                    <td colspan="3" class="text-on-surface-variant text-xs text-center py-lg">No data for this period.</td>
                  </tr>
                  <template v-else>
                    <tr v-for="(row, i) in pagedBreakdownRows" :key="i" class="border-t border-outline-variant/20">
                      <td class="p-3 text-on-surface font-semibold whitespace-nowrap">{{ row.key }}</td>
                      <td class="p-3 text-on-surface-variant">{{ row.visitors.toLocaleString() }}</td>
                      <td class="p-3 text-on-surface-variant">{{ row.pageviews.toLocaleString() }}</td>
                    </tr>
                  </template>
                </tbody>
              </table>
            </div>

            <!-- Pagination (only once there's more than one page's worth) -->
            <div v-if="breakdownRows.length > BREAKDOWN_PAGE_SIZE" class="bg-surface-container-high p-4 border-t border-outline-variant/30 flex justify-between items-center text-xs">
              <p class="text-on-surface-variant">
                Showing {{ (breakdownPage - 1) * BREAKDOWN_PAGE_SIZE + 1 }} - {{ Math.min(breakdownPage * BREAKDOWN_PAGE_SIZE, breakdownRows.length) }} of {{ breakdownRows.length }}
              </p>
              <div class="flex items-center gap-2">
                <button :disabled="breakdownPage === 1" @click="breakdownPage--"
                  class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">
                  PREVIOUS
                </button>
                <button :disabled="breakdownPage * BREAKDOWN_PAGE_SIZE >= breakdownRows.length" @click="breakdownPage++"
                  class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">
                  NEXT
                </button>
              </div>
            </div>
          </div>

          <!-- Trend Chart -->
          <div class="glass p-lg rounded-xl">
            <h4 class="font-display font-semibold text-lg text-on-surface mb-md">Visitors, Signups & Pageviews</h4>
            <TrendLineChart :series="trendSeries" :labels="trendLabels" />
          </div>
        </div>
      </template>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import TrendLineChart from '@/components/charts/TrendLineChart.vue'
import api from '@/composables/useApi'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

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
const overview = ref(null)
const loading = ref(false)
const loadError = ref('')

function onPeriodChange() {
  fetchOverview()
}

async function fetchOverview() {
  if (period.value === 'custom' && (!customFrom.value || !customTo.value)) return
  loading.value = true
  loadError.value = ''
  try {
    const params = { period: period.value }
    if (period.value === 'custom') {
      params.from = customFrom.value
      params.to = customTo.value
    }
    const { data } = await api.get('/admin/analytics/overview', { params })
    overview.value = data.data
    fetchBreakdown()
  } catch (error) {
    loadError.value = error.response?.data?.message || 'Failed to load Vercel Analytics.'
  } finally {
    loading.value = false
  }
}

onMounted(fetchOverview)

// Same gold/blue pair as ReportsView.vue's money trend chart, reused here
// for visual consistency across every admin trend chart.
const trendSeries = computed(() => {
  if (!overview.value?.configured) return []
  return [
    { name: 'Visitors', color: '#338ced', points: overview.value.trend.map(d => ({ y: d.visitors })) },
    { name: 'Signups', color: '#d3bbff', points: overview.value.trend.map(d => ({ y: d.signups })) },
    { name: 'Pageviews', color: '#c08f2a', points: overview.value.trend.map(d => ({ y: d.pageviews })) }
  ]
})
const trendLabels = computed(() => {
  if (!overview.value?.configured) return []
  // Hour buckets (single-day ranges, e.g. Today/Yesterday) label as "HH:00";
  // day buckets (everything longer) label as "MM-DD" -- see backend's
  // pickGranularity, which switches the same way Vercel's own dashboard does.
  // Explicitly formatted in the fixed admin timezone (not the viewing
  // browser's local time via getHours()) -- every other date/time in this
  // admin panel is pinned to ADMIN_TIMEZONE so it reads the same for every
  // admin regardless of where they are; this chart shouldn't be the one
  // exception.
  if (overview.value.granularity === 'hour') {
    return overview.value.trend.map(d => {
      const hour = new Intl.DateTimeFormat('en-US', { hour: '2-digit', hour12: false, timeZone: ADMIN_TIMEZONE }).format(new Date(d.timestamp))
      return `${hour.replace('24', '00')}:00`
    })
  }
  return overview.value.trend.map(d => d.key.slice(5))
})

const breakdownOptions = [
  { value: 'requestPath', label: 'Pages' },
  { value: 'route', label: 'Routes' },
  { value: 'referrerHostname', label: 'Referrers' },
  { value: 'country', label: 'Countries' },
  { value: 'deviceType', label: 'Devices' },
  { value: 'browserName', label: 'Browsers' },
  { value: 'osName', label: 'Operating Systems' },
  { value: 'utmSource', label: 'UTM Source' },
  { value: 'utmMedium', label: 'UTM Medium' },
  { value: 'utmCampaign', label: 'UTM Campaign' },
  { value: 'utmContent', label: 'UTM Content' },
  { value: 'utmTerm', label: 'UTM Term' },
  { value: 'flags', label: 'Flags' }
]
const breakdownDim = ref('requestPath')
const breakdownRows = ref([])
const breakdownLoading = ref(false)
const BREAKDOWN_PAGE_SIZE = 10
const breakdownPage = ref(1)
const pagedBreakdownRows = computed(() => {
  const startIdx = (breakdownPage.value - 1) * BREAKDOWN_PAGE_SIZE
  return breakdownRows.value.slice(startIdx, startIdx + BREAKDOWN_PAGE_SIZE)
})

async function fetchBreakdown() {
  if (!overview.value?.configured) return
  if (period.value === 'custom' && (!customFrom.value || !customTo.value)) return
  breakdownLoading.value = true
  try {
    const params = { period: period.value, by: breakdownDim.value }
    if (period.value === 'custom') {
      params.from = customFrom.value
      params.to = customTo.value
    }
    const { data } = await api.get('/admin/analytics/breakdown', { params })
    breakdownRows.value = data.data.configured ? data.data.rows : []
    breakdownPage.value = 1
  } catch (error) {
    breakdownRows.value = []
  } finally {
    breakdownLoading.value = false
  }
}

watch(breakdownDim, fetchBreakdown)
</script>
