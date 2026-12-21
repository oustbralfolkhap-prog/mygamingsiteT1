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
          <span v-if="kpi.trend" class="text-xs font-bold flex items-center gap-1" :class="kpi.trendColor">
            {{ kpi.trend }}
            <span v-if="kpi.trendIcon" class="material-symbols-outlined text-sm">{{ kpi.trendIcon }}</span>
          </span>
        </div>
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">{{ kpi.label }}</p>
        <h3 class="font-display font-semibold text-xl sm:text-2xl text-on-surface">{{ kpi.value }}</h3>
      </div>
    </div>

    <!-- Main Grid -->
    <div class="grid grid-cols-12 gap-lg">
      <!-- Left: Needs Attention -->
      <div class="col-span-12 lg:col-span-8 flex flex-col gap-lg">
        <section class="glass rounded-xl flex-grow overflow-hidden">
          <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex items-center justify-between">
            <h4 class="font-display font-semibold text-xl text-on-surface">Needs Attention</h4>
          </div>

          <div class="p-lg grid grid-cols-1 sm:grid-cols-2 gap-md">
            <router-link v-for="item in attentionItems" :key="item.key" :to="item.to"
              class="glass p-lg rounded-xl flex items-center gap-md transition-all hover:border-primary/40 hover:shadow-gold-sm cursor-pointer">
              <div class="p-sm rounded-lg flex-shrink-0" :class="item.count > 0 ? 'bg-error/10' : 'bg-primary/10'">
                <span class="material-symbols-outlined" :class="item.count > 0 ? 'text-error' : 'text-primary'">{{ item.icon }}</span>
              </div>
              <div class="min-w-0">
                <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant">{{ item.label }}</p>
                <h3 class="font-display font-semibold text-2xl" :class="item.count > 0 ? 'text-error' : 'text-on-surface'">{{ item.count }}</h3>
                <p class="text-[10px] text-on-surface-variant">{{ item.count > 0 ? 'Needs review' : 'All caught up' }}</p>
              </div>
            </router-link>
            <div v-if="attentionItems.length === 0" class="col-span-2 text-center py-xl">
              <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">info</span>
              <p class="text-on-surface-variant text-sm">No queues you have access to.</p>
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
          </div>
        </section>
      </div>
    </div>

  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useNotificationsStore } from '@/store/notifications'
import { useAuthStore } from '@/store/auth'

const notifications = useNotificationsStore()
const auth = useAuthStore()

const latency = ref(0)

// Reuses the same pending counts SideNav.vue's badges show, kept fresh by
// AppLayout.vue's global socket listeners/resync -- no separate fetch
// needed here. Filtered by permission (not just "count present") so an
// admin who can't see a queue at all never gets a stale/misleading 0 for
// it instead of the card simply not showing.
const ATTENTION_DEFS = [
  { key: 'payments',    label: 'Pending Payments',    icon: 'payments',               to: '/payments' },
  { key: 'withdrawals', label: 'Pending Withdrawals', icon: 'account_balance_wallet', to: '/withdrawals' },
  { key: 'kyc',         label: 'Pending KYC',         icon: 'badge',                  to: '/kyc' },
  { key: 'chat',        label: 'Open Chats',          icon: 'headset_mic',           to: '/support' },
]
const attentionItems = computed(() =>
  ATTENTION_DEFS
    .filter(d => auth.hasPermission(d.key))
    .map(d => ({ ...d, count: notifications.pendingCounts[d.key] || 0 }))
)

const kpis = ref([
  { label: 'GROSS REVENUE',  value: '$0.00', icon: 'payments', iconBg: 'bg-primary/10',   iconColor: 'text-primary',   trend: '', trendColor: 'text-primary',   trendIcon: '' },
  { label: 'ACTIVE PLAYERS', value: '0',     icon: 'group',    iconBg: 'bg-secondary/10', iconColor: 'text-secondary', trend: '',  trendColor: 'text-secondary', trendIcon: '' },
  { label: 'DEPOSITS TODAY', value: '$0.00', icon: 'download', iconBg: 'bg-primary/10',   iconColor: 'text-primary',   trend: 'Today',  trendColor: 'text-primary',   trendIcon: 'trending_up' },
  { label: 'WITHDRAWALS TODAY', value: '$0.00', icon: 'upload', iconBg: 'bg-error/10',   iconColor: 'text-error',   trend: 'Today',  trendColor: 'text-error',   trendIcon: 'trending_down' },
  { label: 'CHAT VOLUME',    value: '0/day', icon: 'forum',    iconBg: 'bg-tertiary/10',  iconColor: 'text-tertiary',  trend: 'Stable', trendColor: 'text-on-surface-variant', trendIcon: '' },
])

onMounted(async () => {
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
    }
  } catch (err) {
    console.error('Error fetching admin dashboard data:', err)
  }
})
</script>
