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
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-lg mb-xl">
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
        <h3 class="font-display font-semibold text-2xl text-on-surface">{{ kpi.value }}</h3>
      </div>
    </div>

    <!-- Main Grid -->
    <div class="grid grid-cols-12 gap-lg">
      <!-- Left: Queues -->
      <div class="col-span-12 lg:col-span-8 flex flex-col gap-lg">
        <!-- Support Queue -->
        <section class="glass rounded-xl overflow-hidden">
          <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center">
            <h4 class="font-display font-semibold text-xl text-on-surface">Support Ticket Queue</h4>
            <span class="bg-secondary text-on-secondary px-3 py-1 rounded-full text-xs font-bold">12 Active</span>
          </div>
          <div class="divide-y divide-outline-variant">
            <div v-for="ticket in supportTickets" :key="ticket.id"
              class="p-md flex flex-col sm:flex-row justify-between items-start sm:items-center gap-md hover:bg-surface-variant/30 transition-all group min-w-0">
              <div class="flex items-center gap-md min-w-0">
                <div class="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center flex-shrink-0">
                  <span class="material-symbols-outlined text-primary">person</span>
                </div>
                <div class="min-w-0">
                  <p class="font-bold text-on-surface truncate">{{ ticket.user }}</p>
                  <p class="text-sm text-on-surface-variant truncate" :title="ticket.message">{{ ticket.message }}</p>
                </div>
              </div>
              <div class="flex items-center gap-sm sm:gap-lg w-full sm:w-auto justify-between sm:justify-end flex-shrink-0">
                <span class="text-xs px-2 py-1 border rounded uppercase font-bold"
                  :class="ticket.priority === 'High Priority' ? 'text-error border-error' : 'text-on-surface-variant border-outline-variant'">
                  {{ ticket.priority }}
                </span>
                <router-link to="/support" class="btn-primary text-xs px-md py-sm sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  CLAIM
                </router-link>
              </div>
            </div>
          </div>
          <div class="p-md bg-surface-container-low text-center">
            <router-link to="/support" class="text-xs font-bold text-primary hover:underline">
              View All Tickets
            </router-link>
          </div>
        </section>

        <!-- Pending Payouts -->
        <section class="glass rounded-xl overflow-hidden">
          <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center">
            <h4 class="font-display font-semibold text-xl text-on-surface">Pending Payouts</h4>
            <span class="bg-primary text-on-primary px-3 py-1 rounded-full text-xs font-bold">$24,500.00</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left">
              <thead class="bg-surface-container-low text-xs uppercase text-on-surface-variant">
                <tr>
                  <th class="px-lg py-md">User</th>
                  <th class="px-lg py-md">Method</th>
                  <th class="px-lg py-md">Amount</th>
                  <th class="px-lg py-md">Time</th>
                  <th class="px-lg py-md">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-outline-variant">
                <tr v-for="p in pendingPayouts" :key="p.id" class="hover:bg-surface-variant/30 transition-all">
                  <td class="px-lg py-md text-sm text-on-surface">{{ p.user }}</td>
                  <td class="px-lg py-md text-sm text-on-surface-variant">{{ p.method }}</td>
                  <td class="px-lg py-md font-bold text-primary">${{ p.amount }}</td>
                  <td class="px-lg py-md text-sm text-on-surface-variant">{{ p.time }}</td>
                  <td class="px-lg py-md">
                    <div class="flex gap-2">
                      <router-link to="/payments" class="p-1 text-primary hover:bg-primary/20 rounded transition-all">
                        <span class="material-symbols-outlined">check_circle</span>
                      </router-link>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <!-- Right: Activity + Health -->
      <div class="col-span-12 lg:col-span-4 flex flex-col gap-lg">
        <section class="glass rounded-xl flex-grow overflow-hidden">
          <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex items-center justify-between">
            <h4 class="font-display font-semibold text-xl text-on-surface">Activity Log</h4>
          </div>
          <div class="p-lg space-y-lg relative">
            <div class="absolute left-10 top-lg bottom-lg w-px bg-outline-variant"></div>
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
                <p class="text-xs text-on-surface-variant" v-html="log.desc"></p>
              </div>
            </div>
          </div>
        </section>

        <section class="glass p-lg rounded-xl">
          <h4 class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-md">Server Health</h4>
          <div class="space-y-md">
            <div>
              <div class="flex justify-between text-xs mb-1">
                <span class="text-on-surface">API Latency</span>
                <span class="text-primary">{{ latency }}ms</span>
              </div>
              <div class="h-1.5 w-full bg-surface-container-highest rounded-full overflow-hidden">
                <div class="h-full bg-primary transition-all duration-1000" :style="`width: ${latency}%`"></div>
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
import { ref, onMounted, onUnmounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'

const latency = ref(12)
let interval

const kpis = ref([
  { label: 'GROSS REVENUE',  value: '$0.00', icon: 'payments', iconBg: 'bg-primary/10',   iconColor: 'text-primary',   trend: '+12.5%', trendColor: 'text-primary',   trendIcon: 'trending_up' },
  { label: 'ACTIVE PLAYERS', value: '0',     icon: 'group',    iconBg: 'bg-secondary/10', iconColor: 'text-secondary', trend: '+4.2%',  trendColor: 'text-secondary', trendIcon: 'trending_up' },
  { label: 'CHAT VOLUME',    value: '0/day', icon: 'forum',    iconBg: 'bg-tertiary/10',  iconColor: 'text-tertiary',  trend: 'Stable', trendColor: 'text-on-surface-variant', trendIcon: 'horizontal_rule' },
  { label: 'HOUSE EDGE %',   value: '2.41%',  icon: 'casino',   iconBg: 'bg-error/10',     iconColor: 'text-error',     trend: '-1.5%',  trendColor: 'text-error',     trendIcon: 'trending_down' },
])

const supportTickets = ref([])
const pendingPayouts = ref([])
const activityLogs = ref([])

onMounted(async () => {
  interval = setInterval(() => { latency.value = Math.floor(Math.random() * 20) + 5 }, 3000)

  try {
    const { data: dashRes } = await api.get('/admin/dashboard')
    if (dashRes.success) {
      kpis.value[0].value = `$${Number(dashRes.data.kpis.grossRevenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      kpis.value[1].value = Number(dashRes.data.kpis.activeUsers || 0).toLocaleString()
      kpis.value[2].value = `${Number(dashRes.data.kpis.chatVolume || 0)}/day`
      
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
          desc: `Actor: <span class="text-primary">${log.actorId?.name || 'System'}</span> - ${log.details || ''}`
        }
      })
    }
  } catch (err) {
    console.error('Error fetching admin dashboard statistics:', err)
  }

  try {
    const { data: supportRes } = await api.get('/support/threads')
    if (supportRes.success) {
      supportTickets.value = (supportRes.data || [])
        .filter(t => t.status === 'open' || t.status === 'assigned')
        .slice(0, 5)
        .map(t => ({
          id: t._id || t.id,
          user: t.userId?.name || 'Guest User',
          message: t.lastMessage || 'Awaiting support...',
          priority: t.priority === 'Urgent' ? 'Urgent' : t.priority === 'High' ? 'High Priority' : 'Standard'
        }))
    }
  } catch (err) {
    console.error('Error fetching pending support tickets:', err)
  }

  try {
    const { data: withdrawRes } = await api.get('/withdrawals/admin/requests')
    if (withdrawRes.success) {
      pendingPayouts.value = (withdrawRes.data || [])
        .filter(w => w.status === 'pending')
        .slice(0, 5)
        .map(w => ({
          id: w._id || w.id,
          user: w.userId?.name || 'Guest',
          method: w.method,
          amount: Number(w.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          time: formatTimeAgo(w.createdAt)
        }))
    }
  } catch (err) {
    console.error('Error fetching pending withdrawals:', err)
  }
})

onUnmounted(() => clearInterval(interval))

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
