<template>
  <AppLayout>
    <div class="space-y-6">
      <!-- Page Header -->
      <div>
        <h1 class="font-display font-bold text-4xl text-on-surface">Audit Log</h1>
        <p class="text-on-surface-variant text-sm mt-1">Every staff/superadmin action taken on the platform -- search, filter, and inspect the full detail of any entry.</p>
      </div>

      <!-- Search & Filters -->
      <div class="bg-surface-container rounded-xl p-4 border border-outline-variant/30 flex flex-wrap gap-4 items-center shadow-md">
        <div class="relative flex-1 min-w-[240px]">
          <span class="material-symbols-outlined absolute left-3 top-2.5 text-on-surface-variant text-xl">search</span>
          <input
            v-model="filters.search"
            @input="debouncedSearch"
            type="text"
            placeholder="Search by actor email, action, or entity type..."
            class="w-full bg-[#110e07] border border-outline-variant rounded-lg pl-10 pr-4 py-2 text-on-surface outline-none focus:border-primary transition-all text-sm"
          />
        </div>

        <select v-model="filters.action" @change="applyFilters"
          class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm min-w-[160px]">
          <option value="">All Actions</option>
          <option v-for="a in availableActions" :key="a" :value="a">{{ a }}</option>
        </select>

        <select v-model="filters.status" @change="applyFilters"
          class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm">
          <option value="">All Statuses</option>
          <option value="success">Success</option>
          <option value="failure">Failure</option>
        </select>

        <input v-model="filters.from" @change="applyFilters" type="date"
          class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm" />
        <span class="text-on-surface-variant text-xs">to</span>
        <input v-model="filters.to" @change="applyFilters" type="date"
          class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-sm" />

        <button @click="resetFilters" v-if="hasActiveFilters"
          class="text-on-surface-variant hover:text-error text-xs font-bold uppercase px-2 cursor-pointer">
          Clear
        </button>

        <button @click="fetchLogs" class="bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant p-2 rounded-lg text-on-surface transition-all flex items-center justify-center ml-auto" title="Refresh">
          <span class="material-symbols-outlined text-lg">refresh</span>
        </button>
      </div>

      <!-- Logs Table -->
      <div class="bg-surface-container rounded-xl border border-outline-variant/30 overflow-hidden shadow-lg">
        <div v-if="loading" class="flex flex-col items-center justify-center py-20">
          <LoadingSpinner size="lg" color="#ffd700" />
          <p class="text-on-surface-variant mt-4 text-sm font-semibold">Retrieving audit trail...</p>
        </div>

        <div v-else-if="logs.length === 0" class="text-center py-20">
          <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-3 block">history</span>
          <p class="text-on-surface-variant text-lg font-bold">No matching log entries</p>
          <p class="text-on-surface-variant text-xs mt-1">Try widening your search or filters.</p>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full border-collapse text-left text-sm">
            <thead>
              <tr class="bg-surface-container-high border-b border-outline-variant/50 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                <th class="p-4">Time</th>
                <th class="p-4">Actor</th>
                <th class="p-4">Action</th>
                <th class="p-4">Entity</th>
                <th class="p-4">IP Address</th>
                <th class="p-4">Status</th>
                <th class="p-4 text-center">Detail</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/20">
              <tr v-for="log in logs" :key="log._id" class="hover:bg-surface-container-high/50 transition-colors">
                <td class="p-4 text-xs text-on-surface-variant whitespace-nowrap">{{ formatDateTime(log.createdAt) }}</td>
                <td class="p-4">
                  <p class="font-bold text-on-surface text-xs truncate max-w-[180px]">{{ log.actorId?.name || 'System' }}</p>
                  <p class="text-[10px] text-primary font-mono truncate max-w-[180px]">{{ log.actorEmail || log.actorId?.email || '--' }}</p>
                </td>
                <td class="p-4">
                  <span class="font-mono text-[11px] font-bold text-secondary">{{ log.action }}</span>
                </td>
                <td class="p-4 text-xs text-on-surface-variant">{{ log.entityType || '--' }}</td>
                <td class="p-4 text-xs font-mono text-on-surface-variant">{{ log.ipAddress || '--' }}</td>
                <td class="p-4">
                  <span :class="log.status === 'success' ? 'bg-success/20 text-success' : 'bg-error/20 text-error'" class="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider">
                    {{ log.status }}
                  </span>
                </td>
                <td class="p-4 text-center">
                  <button @click="selectedLog = log" class="text-primary hover:text-white bg-primary/10 hover:bg-primary font-bold text-xs uppercase px-3 py-1.5 rounded-lg transition-all cursor-pointer">
                    View
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div v-if="pagination.total > 0" class="bg-surface-container-high p-4 border-t border-outline-variant/30 flex justify-between items-center text-xs">
          <p class="text-on-surface-variant">
            Showing {{ (pagination.page - 1) * pagination.limit + 1 }} - {{ Math.min(pagination.page * pagination.limit, pagination.total) }} of {{ pagination.total }} entries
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

    <!-- Log Detail Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="selectedLog" @click.self="selectedLog = null" class="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-md p-md">
          <div class="bg-surface w-full max-w-lg rounded-2xl border border-outline-variant/30 overflow-hidden shadow-2xl">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-lg text-primary flex items-center gap-sm">
                <span class="material-symbols-outlined">fact_check</span>
                <span>Log Entry Detail</span>
              </h3>
              <button @click="selectedLog = null" class="cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <div class="p-lg space-y-md max-h-[75vh] overflow-y-auto" style="scrollbar-width: thin;">
              <div class="grid grid-cols-2 gap-sm text-xs">
                <div>
                  <p class="text-on-surface-variant uppercase font-bold tracking-wider text-[10px] mb-0.5">Timestamp</p>
                  <p class="text-on-surface">{{ formatDateTime(selectedLog.createdAt) }}</p>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase font-bold tracking-wider text-[10px] mb-0.5">Status</p>
                  <span :class="selectedLog.status === 'success' ? 'bg-success/20 text-success' : 'bg-error/20 text-error'" class="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold">{{ selectedLog.status }}</span>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase font-bold tracking-wider text-[10px] mb-0.5">Actor</p>
                  <p class="text-on-surface">{{ selectedLog.actorId?.name || 'System' }}</p>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase font-bold tracking-wider text-[10px] mb-0.5">Actor Email</p>
                  <p class="text-primary font-mono truncate">{{ selectedLog.actorEmail || selectedLog.actorId?.email || '--' }}</p>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase font-bold tracking-wider text-[10px] mb-0.5">Action</p>
                  <p class="text-secondary font-mono font-bold">{{ selectedLog.action }}</p>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase font-bold tracking-wider text-[10px] mb-0.5">Entity</p>
                  <p class="text-on-surface">{{ selectedLog.entityType || '--' }}<span v-if="selectedLog.entityId" class="text-on-surface-variant font-mono text-[10px]"> / {{ selectedLog.entityId }}</span></p>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase font-bold tracking-wider text-[10px] mb-0.5">IP Address</p>
                  <p class="text-on-surface font-mono">{{ selectedLog.ipAddress || 'Not recorded' }}</p>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase font-bold tracking-wider text-[10px] mb-0.5">User Agent</p>
                  <p class="text-on-surface-variant text-[10px] break-all">{{ selectedLog.userAgent || 'Not recorded' }}</p>
                </div>
              </div>

              <div v-if="selectedLog.metadata && Object.keys(selectedLog.metadata).length > 0">
                <p class="text-on-surface-variant uppercase font-bold tracking-wider text-[10px] mb-xs">Metadata</p>
                <pre class="bg-surface-container-low border border-outline-variant/20 rounded-lg p-sm text-[11px] text-on-surface font-mono overflow-x-auto whitespace-pre-wrap break-all">{{ JSON.stringify(selectedLog.metadata, null, 2) }}</pre>
              </div>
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
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

const ui = useUiStore()

const loading = ref(false)
const logs = ref([])
const availableActions = ref([])
const selectedLog = ref(null)
let searchTimeout = null

const filters = ref({
  search: '',
  action: '',
  status: '',
  from: '',
  to: ''
})

const pagination = ref({
  page: 1,
  limit: 50,
  total: 0
})

const hasActiveFilters = computed(() =>
  !!(filters.value.search || filters.value.action || filters.value.status || filters.value.from || filters.value.to)
)

async function fetchLogs() {
  loading.value = true
  try {
    const { data } = await api.get('/admin/logs', {
      params: {
        page: pagination.value.page,
        limit: pagination.value.limit,
        search: filters.value.search || undefined,
        action: filters.value.action || undefined,
        status: filters.value.status || undefined,
        from: filters.value.from || undefined,
        to: filters.value.to || undefined
      }
    })
    logs.value = data.data
    pagination.value = data.pagination
    if (data.actions) availableActions.value = data.actions
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to retrieve audit log.')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchLogs()
})

function debouncedSearch() {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(applyFilters, 400)
}

function applyFilters() {
  pagination.value.page = 1
  fetchLogs()
}

function resetFilters() {
  filters.value = { search: '', action: '', status: '', from: '', to: '' }
  applyFilters()
}

function changePage(page) {
  pagination.value.page = page
  fetchLogs()
}

function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A'
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
    timeZone: ADMIN_TIMEZONE
  })
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
