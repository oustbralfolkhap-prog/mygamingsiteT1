<template>
  <AppLayout>
    <div class="mb-lg flex flex-col sm:flex-row justify-between items-start sm:items-end gap-md mb-lg">
      <div>
        <h2 class="font-display font-semibold text-2xl text-on-surface">System Overview</h2>
        <p class="text-sm text-on-surface-variant">Real-time performance analytics and operations.</p>
      </div>
      <button class="glass text-primary px-md py-sm rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-surface-variant transition-all cursor-pointer">
        <span class="material-symbols-outlined text-sm">download</span> Export Report
      </button>
    </div>

    <!-- KPI Grid -->
    <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-lg mb-xl">
      <div v-for="kpi in kpis" :key="kpi.label"
        class="glass p-lg rounded-xl transition-all hover:border-primary/40 hover:shadow-gold-sm group">
        <div class="flex justify-between items-start mb-md">
          <div class="p-sm rounded-lg" :class="kpi.iconBg">
            <span class="material-symbols-outlined" :class="kpi.iconColor">{{ kpi.icon }}</span>
          </div>
          <span class="text-xs font-bold flex items-center gap-1" :class="kpi.trendColor">
            {{ kpi.trend }}
            <span class="material-symbols-outlined text-sm">{{ kpi.trendIcon }}</span>
          </span>
        </div>
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">{{ kpi.label }}</p>
        <h3 class="font-display font-semibold text-xl sm:text-2xl text-on-surface">{{ kpi.value }}</h3>
      </div>
    </div>

    <!-- Main Grid -->
    <div class="grid grid-cols-12 gap-lg">
      <!-- Left: Activity Log -->
      <div class="col-span-12 lg:col-span-8 flex flex-col gap-lg">
        <section class="glass rounded-xl flex-grow overflow-hidden">
          <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex items-center justify-between">
            <h4 class="font-display font-semibold text-xl text-on-surface">Activity Log</h4>
          </div>
          
          <div v-if="logsLoading" class="p-xl flex flex-col items-center justify-center gap-sm min-h-[300px]">
            <LoadingSpinner size="lg" />
            <p class="text-on-surface-variant text-sm">Loading activity logs...</p>
          </div>
          <div v-else class="p-lg space-y-lg relative">
            <div v-if="activityLogs.length > 0" class="absolute left-10 top-lg bottom-lg w-px bg-outline-variant"></div>
            <div v-for="log in activityLogs" :key="log.id" class="relative flex items-start gap-md">
              <div class="z-10 w-8 h-8 rounded-full flex items-center justify-center shadow-lg flex-shrink-0"
                :class="log.bgClass">
                <span class="material-symbols-outlined text-sm" style="font-variation-settings:'FILL' 1">{{ log.icon }}</span>
              </div>
              <div class="pt-1">
                <div class="flex justify-between gap-lg">
                  <p class="font-bold text-sm text-on-surface">{{ log.title }}</p>
                  <span class="text-xs text-on-surface-variant whitespace-nowrap">{{ log.time }}</span>
                </div>
                <p class="text-xs text-on-surface-variant">Actor: <span class="text-primary">{{ log.actorName }}</span> - {{ log.details }}</p>
              </div>
            </div>
            <div v-if="activityLogs.length === 0" class="text-center py-xl">
              <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">info</span>
              <p class="text-on-surface-variant text-sm">No recent activity logs found</p>
            </div>
          </div>
        </section>
      </div>

      <!-- Right: Server Health -->
      <div class="col-span-12 lg:col-span-4 flex flex-col gap-lg">
        <section class="glass p-lg rounded-xl">
          <h4 class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-md">Server Health</h4>
          <div class="space-y-md">
            <div>
              <div class="flex justify-between text-xs mb-1">
                <span class="text-on-surface">API Latency</span>
                <span class="text-primary">{{ latency }}ms</span>
              </div>
              <div class="h-1.5 w-full bg-surface-container-highest rounded-full overflow-hidden">
                <div class="h-full bg-primary transition-all duration-1000" :style="`width: ${Math.min(100, latency)}%`"></div>
              </div>
            </div>
            <div>
              <div class="flex justify-between text-xs mb-1">
                <span class="text-on-surface">Storage Capacity</span>
                <span class="text-on-surface-variant">64%</span>
              </div>
              <div class="h-1.5 w-full bg-surface-container-highest rounded-full overflow-hidden">
                <div class="h-full bg-secondary w-[64%]"></div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>

  </AppLayout>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

const latency = ref(0)

const kpis = ref([
  { label: 'GROSS REVENUE',  value: '$0.00', icon: 'payments', iconBg: 'bg-primary/10',   iconColor: 'text-primary',   trend: '+12.5%', trendColor: 'text-primary',   trendIcon: 'trending_up' },
  { label: 'ACTIVE PLAYERS', value: '0',     icon: 'group',    iconBg: 'bg-secondary/10', iconColor: 'text-secondary', trend: '+4.2%',  trendColor: 'text-secondary', trendIcon: 'trending_up' },
  { label: 'DEPOSITS TODAY', value: '$0.00', icon: 'download', iconBg: 'bg-primary/10',   iconColor: 'text-primary',   trend: 'Today',  trendColor: 'text-primary',   trendIcon: 'trending_up' },
  { label: 'WITHDRAWALS TODAY', value: '$0.00', icon: 'upload', iconBg: 'bg-error/10',   iconColor: 'text-error',   trend: 'Today',  trendColor: 'text-error',   trendIcon: 'trending_down' },
  { label: 'CHAT VOLUME',    value: '0/day', icon: 'forum',    iconBg: 'bg-tertiary/10',  iconColor: 'text-tertiary',  trend: 'Stable', trendColor: 'text-on-surface-variant', trendIcon: 'horizontal_rule' },
])

const logsLoading = ref(false)
const activityLogs = ref([])

onMounted(async () => {
  logsLoading.value = true
  try {
    const startedAt = performance.now()
    const { data: dashRes } = await api.get('/admin/dashboard')
    // Real round-trip time of the dashboard request itself, instead of a fake
    // randomly-animated number with no relation to actual API performance.
    latency.value = Math.round(performance.now() - startedAt)

    if (dashRes.success) {
      kpis.value[0].value = `$${Number(dashRes.data.kpis.grossRevenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      kpis.value[1].value = Number(dashRes.data.kpis.activeUsers || 0).toLocaleString()
      kpis.value[2].value = `$${Number(dashRes.data.kpis.totalDepositsToday || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      kpis.value[3].value = `$${Number(dashRes.data.kpis.totalWithdrawalsToday || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      kpis.value[4].value = `${Number(dashRes.data.kpis.chatVolume || 0)}/day`
      
      activityLogs.value = (dashRes.data.recentActivity || []).map(log => {
        let icon = 'info'
        let bgClass = 'bg-surface-container-highest text-on-surface-variant'
        if (log.action.includes('login') || log.action.includes('auth')) {
          icon = 'security'
          bgClass = 'bg-secondary-container text-on-secondary-container'
        } else if (log.action.includes('payout') || log.action.includes('withdraw') || log.action.includes('approve') || log.action.includes('confirm')) {
          icon = 'payments'
          bgClass = 'bg-primary text-on-primary'
        } else if (log.action.includes('alert') || log.action.includes('fail') || log.action.includes('error') || log.action.includes('invalid')) {
          icon = 'warning'
          bgClass = 'bg-error/20 text-error'
        }
        return {
          id: log._id,
          title: log.action.toUpperCase().replace(/_/g, ' '),
          time: formatTimeAgo(log.createdAt),
          icon,
          bgClass,
          actorName: log.actorId?.name || 'System',
          details: log.details || ''
        }
      })
    }
  } catch (err) {
    console.error('Error fetching admin dashboard data:', err)
  } finally {
    logsLoading.value = false
  }
})

function formatTimeAgo(dateString) {
  const diff = Date.now() - new Date(dateString).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'JUST NOW'
  if (mins < 60) return `${mins} MIN AGO`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} HR AGO`
  return new Date(dateString).toLocaleDateString()
}
</script>
