<template>
  <AppLayout>
    <div class="space-y-6">
      <!-- Page Header -->
      <div>
        <h1 class="font-display font-bold text-4xl text-on-surface">IP Security</h1>
        <p class="text-on-surface-variant text-sm mt-1">Catch spin-bonus farming through duplicate signups, and see which players are online right now and from where.</p>
      </div>

      <!-- KPI Grid -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-lg">
        <div class="glass p-lg rounded-xl">
          <div class="flex justify-between items-start mb-md">
            <div class="p-sm rounded-lg bg-error/10"><span class="material-symbols-outlined text-error">report</span></div>
          </div>
          <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Flagged IPs</p>
          <h3 class="font-display font-semibold text-xl sm:text-2xl text-on-surface">{{ overview.flaggedIps }}</h3>
        </div>
        <div class="glass p-lg rounded-xl">
          <div class="flex justify-between items-start mb-md">
            <div class="p-sm rounded-lg bg-secondary/10"><span class="material-symbols-outlined text-secondary">group</span></div>
          </div>
          <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Accounts Involved</p>
          <h3 class="font-display font-semibold text-xl sm:text-2xl text-on-surface">{{ overview.accountsInvolved }}</h3>
        </div>
        <div class="glass p-lg rounded-xl">
          <div class="flex justify-between items-start mb-md">
            <div class="p-sm rounded-lg bg-tertiary/10"><span class="material-symbols-outlined text-tertiary">bolt</span></div>
          </div>
          <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Online Now</p>
          <h3 class="font-display font-semibold text-xl sm:text-2xl text-on-surface">{{ overview.onlineNow }}</h3>
        </div>
        <div class="glass p-lg rounded-xl">
          <div class="flex justify-between items-start mb-md">
            <div class="p-sm rounded-lg bg-primary/10"><span class="material-symbols-outlined text-primary">security</span></div>
          </div>
          <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Max Accounts / IP</p>
          <h3 class="font-display font-semibold text-xl sm:text-2xl text-on-surface">{{ overview.maxSignupsPerIp }}</h3>
        </div>
      </div>

      <!-- Settings -->
      <div class="bg-surface-container rounded-xl p-lg border border-outline-variant/30 shadow-md">
        <h4 class="font-display font-semibold text-lg text-on-surface mb-xs">Signup Limit</h4>
        <p class="text-on-surface-variant text-xs mb-md max-w-2xl">
          Once an IP address already has this many real accounts registered from it, any further signup attempt from that same IP is rejected outright. Accounts already registered keep working normally -- this only blocks new ones.
        </p>
        <div class="flex flex-wrap items-center gap-sm">
          <input v-model.number="maxSignupsPerIpInput" type="number" min="1" step="1"
            class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary transition-all text-sm w-28" />
          <button @click="saveSettings" :disabled="savingSettings || maxSignupsPerIpInput === overview.maxSignupsPerIp"
            class="bg-primary text-on-primary font-bold text-xs uppercase px-4 py-2 rounded-lg transition-all cursor-pointer disabled:opacity-40 flex items-center gap-2">
            <LoadingSpinner v-if="savingSettings" size="sm" color="#000" />
            Save
          </button>
        </div>
      </div>

      <!-- Flagged IP Clusters -->
      <div class="bg-surface-container rounded-xl border border-outline-variant/30 overflow-hidden shadow-lg">
        <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-md">
          <h4 class="font-display font-semibold text-xl text-on-surface">Flagged IP Clusters</h4>
          <div class="relative min-w-[240px]">
            <span class="material-symbols-outlined absolute left-3 top-2.5 text-on-surface-variant text-lg">search</span>
            <input v-model="clusterSearch" @input="debouncedClusterSearch" type="text" placeholder="Search by player name or username..."
              class="w-full bg-[#110e07] border border-outline-variant rounded-lg pl-9 pr-3 py-1.5 text-on-surface outline-none focus:border-primary transition-all text-sm" />
          </div>
        </div>

        <div v-if="clustersLoading" class="flex flex-col items-center justify-center py-20">
          <LoadingSpinner size="lg" color="#ffd700" />
          <p class="text-on-surface-variant mt-4 text-sm font-semibold">Scanning for shared IPs...</p>
        </div>

        <div v-else-if="clusters.length === 0" class="text-center py-20">
          <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-3 block">verified_user</span>
          <p class="text-on-surface-variant text-lg font-bold">No flagged IPs</p>
          <p class="text-on-surface-variant text-xs mt-1">No IP address currently has 2 or more accounts{{ clusterSearch ? ' matching that search' : '' }}.</p>
        </div>

        <div v-else class="divide-y divide-outline-variant/20">
          <div v-for="cluster in clusters" :key="cluster.ip" class="p-lg">
            <div class="flex items-center gap-sm mb-md">
              <span class="material-symbols-outlined text-error">report</span>
              <span class="font-mono text-sm text-on-surface font-bold">{{ cluster.ip }}</span>
              <span class="bg-error/10 text-error text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">{{ cluster.count }} accounts</span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full border-collapse text-left text-sm">
                <thead>
                  <tr class="bg-surface-container-high border-b border-outline-variant/50 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    <th class="p-3">Player</th>
                    <th class="p-3">Username</th>
                    <th class="p-3">Status</th>
                    <th class="p-3">Signed Up</th>
                    <th class="p-3">Last Seen</th>
                    <th class="p-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-outline-variant/20">
                  <tr v-for="acc in cluster.accounts" :key="acc._id" class="hover:bg-surface-container-high/50 transition-colors">
                    <td class="p-3 font-bold text-on-surface">{{ acc.name }}</td>
                    <td class="p-3 font-mono text-xs text-primary">@{{ acc.username }}</td>
                    <td class="p-3">
                      <span :class="getStatusClass(acc.status)" class="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider">{{ acc.status }}</span>
                    </td>
                    <td class="p-3 text-xs text-on-surface-variant">{{ formatDate(acc.createdAt) }}</td>
                    <td class="p-3 text-xs text-on-surface-variant">{{ acc.lastSeenAt ? formatDate(acc.lastSeenAt) : 'Never' }}</td>
                    <td class="p-3 text-center">
                      <router-link :to="'/players/' + acc._id" class="text-primary hover:text-white bg-primary/10 hover:bg-primary font-bold text-xs uppercase px-3 py-1.5 rounded-lg transition-all cursor-pointer">
                        View Player
                      </router-link>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div v-if="clusterPagination.total > 0" class="bg-surface-container-high p-4 border-t border-outline-variant/30 flex justify-between items-center text-xs">
          <p class="text-on-surface-variant">
            Showing {{ (clusterPagination.page - 1) * clusterPagination.limit + 1 }} - {{ Math.min(clusterPagination.page * clusterPagination.limit, clusterPagination.total) }} of {{ clusterPagination.total }} flagged IPs
          </p>
          <div class="flex items-center gap-2">
            <button :disabled="clusterPagination.page === 1" @click="changeClusterPage(clusterPagination.page - 1)"
              class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">PREVIOUS</button>
            <button :disabled="clusterPagination.page * clusterPagination.limit >= clusterPagination.total" @click="changeClusterPage(clusterPagination.page + 1)"
              class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">NEXT</button>
          </div>
        </div>
      </div>

      <!-- Currently Online -->
      <div class="bg-surface-container rounded-xl border border-outline-variant/30 overflow-hidden shadow-lg">
        <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-md">
          <h4 class="font-display font-semibold text-xl text-on-surface">Currently Online</h4>
          <div class="relative min-w-[240px]">
            <span class="material-symbols-outlined absolute left-3 top-2.5 text-on-surface-variant text-lg">search</span>
            <input v-model="onlineSearch" @input="debouncedOnlineSearch" type="text" placeholder="Search by player name or username..."
              class="w-full bg-[#110e07] border border-outline-variant rounded-lg pl-9 pr-3 py-1.5 text-on-surface outline-none focus:border-primary transition-all text-sm" />
          </div>
        </div>

        <div v-if="onlineLoading" class="flex flex-col items-center justify-center py-20">
          <LoadingSpinner size="lg" color="#ffd700" />
          <p class="text-on-surface-variant mt-4 text-sm font-semibold">Checking who's online...</p>
        </div>

        <div v-else-if="onlinePlayers.length === 0" class="text-center py-20">
          <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-3 block">bolt</span>
          <p class="text-on-surface-variant text-lg font-bold">No one online</p>
          <p class="text-on-surface-variant text-xs mt-1">No player has been active in the last 5 minutes{{ onlineSearch ? ' matching that search' : '' }}.</p>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full border-collapse text-left text-sm">
            <thead>
              <tr class="bg-surface-container-high border-b border-outline-variant/50 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                <th class="p-4">Player</th>
                <th class="p-4">Username</th>
                <th class="p-4">IP Address</th>
                <th class="p-4">Last Seen</th>
                <th class="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/20">
              <tr v-for="p in onlinePlayers" :key="p._id" class="hover:bg-surface-container-high/50 transition-colors">
                <td class="p-4 font-bold text-on-surface">
                  <span class="inline-flex items-center gap-xs">
                    <span class="w-2 h-2 rounded-full bg-green-400 animate-pulse shrink-0"></span>
                    {{ p.name }}
                  </span>
                </td>
                <td class="p-4 font-mono text-xs text-primary">@{{ p.username }}</td>
                <td class="p-4 font-mono text-xs text-on-surface-variant">{{ p.lastIp || '--' }}</td>
                <td class="p-4 text-xs text-on-surface-variant">{{ formatDate(p.lastSeenAt) }}</td>
                <td class="p-4 text-center">
                  <router-link :to="'/players/' + p._id" class="text-primary hover:text-white bg-primary/10 hover:bg-primary font-bold text-xs uppercase px-3 py-1.5 rounded-lg transition-all cursor-pointer">
                    View Player
                  </router-link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="onlinePagination.total > 0" class="bg-surface-container-high p-4 border-t border-outline-variant/30 flex justify-between items-center text-xs">
          <p class="text-on-surface-variant">
            Showing {{ (onlinePagination.page - 1) * onlinePagination.limit + 1 }} - {{ Math.min(onlinePagination.page * onlinePagination.limit, onlinePagination.total) }} of {{ onlinePagination.total }} online
          </p>
          <div class="flex items-center gap-2">
            <button :disabled="onlinePagination.page === 1" @click="changeOnlinePage(onlinePagination.page - 1)"
              class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">PREVIOUS</button>
            <button :disabled="onlinePagination.page * onlinePagination.limit >= onlinePagination.total" @click="changeOnlinePage(onlinePagination.page + 1)"
              class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">NEXT</button>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'

const ui = useUiStore()

const overview = ref({ maxSignupsPerIp: 2, flaggedIps: 0, accountsInvolved: 0, onlineNow: 0 })
const maxSignupsPerIpInput = ref(2)
const savingSettings = ref(false)

const clustersLoading = ref(false)
const clusters = ref([])
const clusterSearch = ref('')
const clusterPagination = ref({ page: 1, limit: 10, total: 0 })
let clusterSearchTimeout = null

const onlineLoading = ref(false)
const onlinePlayers = ref([])
const onlineSearch = ref('')
const onlinePagination = ref({ page: 1, limit: 20, total: 0 })
let onlineSearchTimeout = null

async function fetchOverview() {
  try {
    const { data } = await api.get('/admin/ip-security/overview')
    overview.value = data.data
    maxSignupsPerIpInput.value = data.data.maxSignupsPerIp
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to load IP security overview.')
  }
}

async function saveSettings() {
  savingSettings.value = true
  try {
    const { data } = await api.put('/admin/ip-security/settings', { maxSignupsPerIp: maxSignupsPerIpInput.value })
    overview.value.maxSignupsPerIp = data.data.maxSignupsPerIp
    ui.success('Signup limit updated.')
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to update signup limit.')
  } finally {
    savingSettings.value = false
  }
}

async function fetchClusters() {
  clustersLoading.value = true
  try {
    const { data } = await api.get('/admin/ip-security/clusters', {
      params: { search: clusterSearch.value, page: clusterPagination.value.page, limit: clusterPagination.value.limit }
    })
    clusters.value = data.data
    clusterPagination.value = data.pagination
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to load flagged IP clusters.')
  } finally {
    clustersLoading.value = false
  }
}

async function fetchOnline() {
  onlineLoading.value = true
  try {
    const { data } = await api.get('/admin/ip-security/online', {
      params: { search: onlineSearch.value, page: onlinePagination.value.page, limit: onlinePagination.value.limit }
    })
    onlinePlayers.value = data.data
    onlinePagination.value = data.pagination
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to load online players.')
  } finally {
    onlineLoading.value = false
  }
}

onMounted(() => {
  fetchOverview()
  fetchClusters()
  fetchOnline()
})

function debouncedClusterSearch() {
  clearTimeout(clusterSearchTimeout)
  clusterSearchTimeout = setTimeout(() => {
    clusterPagination.value.page = 1
    fetchClusters()
  }, 400)
}

function debouncedOnlineSearch() {
  clearTimeout(onlineSearchTimeout)
  onlineSearchTimeout = setTimeout(() => {
    onlinePagination.value.page = 1
    fetchOnline()
  }, 400)
}

function changeClusterPage(page) {
  clusterPagination.value.page = page
  fetchClusters()
}

function changeOnlinePage(page) {
  onlinePagination.value.page = page
  fetchOnline()
}

function getStatusClass(status) {
  if (status === 'active') return 'bg-success/20 text-success'
  if (status === 'suspended') return 'bg-warning/20 text-warning'
  return 'bg-error/20 text-error'
}

function formatDate(dateStr) {
  if (!dateStr) return '--'
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'
  })
}
</script>
