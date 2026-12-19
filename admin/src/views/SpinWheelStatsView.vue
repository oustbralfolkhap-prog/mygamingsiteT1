<template>
  <AppLayout>
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col sm:flex-row justify-between sm:items-end gap-md">
        <div>
          <h1 class="font-display font-bold text-4xl text-on-surface">Spin Wheel</h1>
          <p class="text-on-surface-variant text-sm mt-1">Daily performance of the Daily Spin Wheel -- volume, payout, and every player's result.</p>
        </div>
        <div class="flex items-center gap-2">
          <button @click="shiftDay(-1)" class="bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant p-2 rounded-lg text-on-surface transition-all flex items-center justify-center" title="Previous day">
            <span class="material-symbols-outlined text-lg">chevron_left</span>
          </button>
          <div class="relative">
            <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">calendar_month</span>
            <input v-model="selectedDate" @change="onDateChange" type="date" :max="today"
              class="bg-[#110e07] border border-outline-variant rounded-lg pl-10 pr-3 py-2 text-on-surface outline-none focus:border-primary transition-all text-sm" />
          </div>
          <button @click="shiftDay(1)" :disabled="selectedDate >= today" class="bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant p-2 rounded-lg text-on-surface transition-all flex items-center justify-center disabled:opacity-40" title="Next day">
            <span class="material-symbols-outlined text-lg">chevron_right</span>
          </button>
          <button v-if="selectedDate !== today" @click="goToToday" class="text-primary hover:text-white bg-primary/10 hover:bg-primary font-bold text-xs uppercase px-3 py-2 rounded-lg transition-all cursor-pointer whitespace-nowrap">
            Today
          </button>
        </div>
      </div>

      <!-- KPI Grid -->
      <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-lg">
        <div v-for="kpi in kpis" :key="kpi.label"
          class="glass p-lg rounded-xl transition-all hover:border-primary/40 hover:shadow-gold-sm">
          <div class="flex justify-between items-start mb-md">
            <div class="p-sm rounded-lg" :class="kpi.iconBg">
              <span class="material-symbols-outlined" :class="kpi.iconColor">{{ kpi.icon }}</span>
            </div>
          </div>
          <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">{{ kpi.label }}</p>
          <h3 class="font-display font-semibold text-xl sm:text-2xl text-on-surface">{{ kpi.value }}</h3>
          <p v-if="kpi.sub" class="text-[11px] text-on-surface-variant mt-1 truncate">{{ kpi.sub }}</p>
        </div>
      </div>

      <!-- Search -->
      <div class="bg-surface-container rounded-xl p-4 border border-outline-variant/30 flex flex-wrap gap-4 items-center justify-between shadow-md">
        <div class="relative flex-1 min-w-[280px]">
          <span class="material-symbols-outlined absolute left-3 top-2.5 text-on-surface-variant text-xl">search</span>
          <input
            v-model="searchQuery"
            @input="debouncedSearch"
            type="text"
            placeholder="Search by player name or username..."
            class="w-full bg-[#110e07] border border-outline-variant rounded-lg pl-10 pr-4 py-2 text-on-surface outline-none focus:border-primary transition-all text-sm"
          />
        </div>
        <button @click="fetchStats" class="bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant p-2 rounded-lg text-on-surface transition-all flex items-center justify-center" title="Refresh">
          <span class="material-symbols-outlined text-lg">refresh</span>
        </button>
      </div>

      <!-- Spins Table -->
      <div class="bg-surface-container rounded-xl border border-outline-variant/30 overflow-hidden shadow-lg">
        <div v-if="loading" class="flex flex-col items-center justify-center py-20">
          <LoadingSpinner size="lg" color="#ffd700" />
          <p class="text-on-surface-variant mt-4 text-sm font-semibold">Retrieving spin records...</p>
        </div>

        <div v-else-if="spins.length === 0" class="text-center py-20">
          <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-3 block">casino</span>
          <p class="text-on-surface-variant text-lg font-bold">No spins recorded</p>
          <p class="text-on-surface-variant text-xs mt-1">No one has spun the wheel on this day{{ searchQuery ? ' matching that search' : '' }}.</p>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full border-collapse text-left text-sm">
            <thead>
              <tr class="bg-surface-container-high border-b border-outline-variant/50 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                <th class="p-4">Player</th>
                <th class="p-4">Username</th>
                <th class="p-4">Prize</th>
                <th class="p-4 text-right">Amount</th>
                <th class="p-4">Time</th>
                <th class="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/20">
              <tr v-for="s in spins" :key="s._id" class="hover:bg-surface-container-high/50 transition-colors">
                <td class="p-4 font-bold text-on-surface">{{ s.playerName }}</td>
                <td class="p-4 font-mono text-xs text-primary">{{ s.playerUsername ? '@' + s.playerUsername : '--' }}</td>
                <td class="p-4 text-on-surface">{{ s.label }}</td>
                <td class="p-4 text-right font-semibold text-primary">${{ fmtMoney(s.amount) }}</td>
                <td class="p-4 text-xs text-on-surface-variant">{{ formatTime(s.spinDate) }}</td>
                <td class="p-4 text-center">
                  <router-link v-if="s.playerId" :to="'/players/' + s.playerId" class="text-primary hover:text-white bg-primary/10 hover:bg-primary font-bold text-xs uppercase px-3 py-1.5 rounded-lg transition-all cursor-pointer">
                    View Player
                  </router-link>
                  <span v-else class="text-on-surface-variant text-xs">--</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div v-if="pagination.total > 0" class="bg-surface-container-high p-4 border-t border-outline-variant/30 flex justify-between items-center text-xs">
          <p class="text-on-surface-variant">
            Showing {{ (pagination.page - 1) * pagination.limit + 1 }} - {{ Math.min(pagination.page * pagination.limit, pagination.total) }} of {{ pagination.total }} spins
          </p>
          <div class="flex items-center gap-2">
            <button
              :disabled="pagination.page === 1"
              @click="changePage(pagination.page - 1)"
              class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer"
            >
              PREVIOUS
            </button>
            <button
              :disabled="pagination.page * pagination.limit >= pagination.total"
              @click="changePage(pagination.page + 1)"
              class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer"
            >
              NEXT
            </button>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

const ui = useUiStore()

// "Today" is pinned to Asia/Karachi (see utils/timezone.js), not the
// admin's own device timezone -- a device set to a different zone was
// computing a different "today" than the business's actual Karachi-local
// calendar day, so a spin made moments ago near Karachi midnight could be
// missing from "today" and only show up under "yesterday".
function todayInKarachi() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ADMIN_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

// Shifts a YYYY-MM-DD string by `delta` days as plain calendar-date
// arithmetic (anchored to UTC purely as a neutral vehicle, not a real
// moment in time) -- immune to the admin's own device timezone, unlike
// doing the math on a real Date constructed in local time.
function shiftDateString(s, delta) {
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() + delta)
  return dt.toISOString().slice(0, 10)
}

const today = todayInKarachi()
const selectedDate = ref(today)

const loading = ref(false)
const searchQuery = ref('')
let searchTimeout = null

const summary = ref({
  totalSpins: 0,
  totalWon: 0,
  uniquePlayers: 0,
  averageWin: 0,
  biggestWin: null
})
const spins = ref([])
const pagination = ref({ page: 1, limit: 20, total: 0 })

const kpis = computed(() => [
  {
    label: 'Total Spins',
    value: Number(summary.value.totalSpins).toLocaleString(),
    icon: 'casino',
    iconBg: 'bg-primary/10',
    iconColor: 'text-primary'
  },
  {
    label: 'Total Won',
    value: `$${fmtMoney(summary.value.totalWon)}`,
    icon: 'payments',
    iconBg: 'bg-secondary/10',
    iconColor: 'text-secondary'
  },
  {
    label: 'Unique Players',
    value: Number(summary.value.uniquePlayers).toLocaleString(),
    icon: 'group',
    iconBg: 'bg-tertiary/10',
    iconColor: 'text-tertiary'
  },
  {
    label: 'Average Win',
    value: `$${fmtMoney(summary.value.averageWin)}`,
    icon: 'equalizer',
    iconBg: 'bg-primary/10',
    iconColor: 'text-primary'
  },
  {
    label: 'Biggest Win',
    value: summary.value.biggestWin ? `$${fmtMoney(summary.value.biggestWin.amount)}` : '$0.00',
    icon: 'emoji_events',
    iconBg: 'bg-error/10',
    iconColor: 'text-error',
    sub: summary.value.biggestWin
      ? `${summary.value.biggestWin.playerName}${summary.value.biggestWin.playerUsername ? ' (@' + summary.value.biggestWin.playerUsername + ')' : ''}`
      : 'No spins yet'
  }
])

async function fetchStats() {
  loading.value = true
  try {
    const { data } = await api.get('/admin/spin-stats', {
      params: {
        date: selectedDate.value,
        search: searchQuery.value,
        page: pagination.value.page,
        limit: pagination.value.limit
      }
    })
    summary.value = data.data.summary
    spins.value = data.data.spins
    pagination.value = data.data.pagination
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to retrieve spin wheel stats.')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchStats()
})

function debouncedSearch() {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    pagination.value.page = 1
    fetchStats()
  }, 400)
}

function changePage(page) {
  pagination.value.page = page
  fetchStats()
}

function onDateChange() {
  pagination.value.page = 1
  fetchStats()
}

function shiftDay(delta) {
  const next = shiftDateString(selectedDate.value, delta)
  if (next > today) return
  selectedDate.value = next
  onDateChange()
}

function goToToday() {
  selectedDate.value = today
  onDateChange()
}

function fmtMoney(v = 0) {
  return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatTime(dateStr) {
  if (!dateStr) return '--'
  return new Date(dateStr).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: ADMIN_TIMEZONE })
}
</script>
