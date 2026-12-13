<template>
  <AppLayout>
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex justify-between items-center">
        <div>
          <h1 class="font-display font-bold text-4xl text-on-surface">Registered Users</h1>
          <p class="text-on-surface-variant text-sm mt-1">Search, manage and audit player profiles, wallets and game account credentials.</p>
        </div>
      </div>

      <!-- Search & Filters -->
      <div class="bg-surface-container rounded-xl p-4 border border-outline-variant/30 flex flex-wrap gap-4 items-center justify-between shadow-md">
        <div class="relative flex-1 min-w-[280px]">
          <span class="material-symbols-outlined absolute left-3 top-2.5 text-on-surface-variant text-xl">search</span>
          <input
            v-model="searchQuery"
            @input="debouncedSearch"
            type="text"
            placeholder="Search players by username, display name..."
            class="w-full bg-[#110e07] border border-outline-variant rounded-lg pl-10 pr-4 py-2 text-on-surface outline-none focus:border-primary transition-all text-sm"
          />
        </div>
        <div class="flex gap-2">
          <button @click="fetchPlayers" class="bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant p-2 rounded-lg text-on-surface transition-all flex items-center justify-center" title="Refresh">
            <span class="material-symbols-outlined text-lg">refresh</span>
          </button>
        </div>
      </div>

      <!-- Players List Table -->
      <div class="bg-surface-container rounded-xl border border-outline-variant/30 overflow-hidden shadow-lg">
        <div v-if="loading" class="flex flex-col items-center justify-center py-20">
          <LoadingSpinner size="lg" color="#ffd700" />
          <p class="text-on-surface-variant mt-4 text-sm font-semibold">Retrieving player records...</p>
        </div>

        <div v-else-if="players.length === 0" class="text-center py-20">
          <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-3 block">group</span>
          <p class="text-on-surface-variant text-lg font-bold">No players found</p>
          <p class="text-on-surface-variant text-xs mt-1">Try refining your search query.</p>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full border-collapse text-left text-sm">
            <thead>
              <tr class="bg-surface-container-high border-b border-outline-variant/50 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                <th class="p-4">Display Name</th>
                <th class="p-4">Username</th>
                <th class="p-4">Tier</th>
                <th class="p-4 text-right">Cash Balance</th>
                <th class="p-4 text-right">Bonus Balance</th>
                <th class="p-4">Status</th>
                <th class="p-4">Joined</th>
                <th class="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/20">
              <tr v-for="p in players" :key="p._id" class="hover:bg-surface-container-high/50 transition-colors">
                <td class="p-4 font-bold text-on-surface">
                  <span class="inline-flex items-center gap-xs">
                    {{ p.name }}
                    <span v-if="!p.isEmailVerified" class="relative group/tooltip inline-flex">
                      <span class="material-symbols-outlined text-error text-sm cursor-help">warning</span>
                      <span class="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 whitespace-nowrap bg-surface-container-highest border border-outline-variant text-on-surface text-[10px] font-semibold px-2 py-1 rounded-lg opacity-0 group-hover/tooltip:opacity-100 transition-opacity z-20 shadow-lg">
                        Email not verified
                      </span>
                    </span>
                  </span>
                </td>
                <td class="p-4 font-mono text-xs text-primary">@{{ p.username }}</td>
                <td class="p-4">
                  <span class="badge-vip uppercase text-[10px]">{{ p.vipTier }}</span>
                </td>
                <td class="p-4 text-right font-semibold text-primary">${{ fmtMoney(p.depositBalance) }}</td>
                <td class="p-4 text-right font-semibold text-secondary">${{ fmtMoney(p.bonusBalance) }}</td>
                <td class="p-4">
                  <span :class="getStatusClass(p.status)" class="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider">
                    {{ p.status }}
                  </span>
                </td>
                <td class="p-4 text-xs text-on-surface-variant">{{ formatDateShort(p.createdAt) }}</td>
                <td class="p-4 text-center">
                  <router-link :to="'/players/' + p._id" class="text-primary hover:text-white bg-primary/10 hover:bg-primary font-bold text-xs uppercase px-3 py-1.5 rounded-lg transition-all cursor-pointer">
                    Manage Dossier
                  </router-link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div v-if="pagination.total > 0" class="bg-surface-container-high p-4 border-t border-outline-variant/30 flex justify-between items-center text-xs">
          <p class="text-on-surface-variant">
            Showing {{ (pagination.page - 1) * pagination.limit + 1 }} - {{ Math.min(pagination.page * pagination.limit, pagination.total) }} of {{ pagination.total }} players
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
import { ref, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

const ui = useUiStore()

// State
const loading = ref(false)
const players = ref([])
const searchQuery = ref('')
let searchTimeout = null

const pagination = ref({
  page: 1,
  limit: 20,
  total: 0
})

// Methods
async function fetchPlayers() {
  loading.value = true
  try {
    const { data } = await api.get('/admin/players', {
      params: {
        search: searchQuery.value,
        page: pagination.value.page,
        limit: pagination.value.limit
      }
    })
    players.value = data.data
    pagination.value = data.pagination
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to retrieve player list.')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchPlayers()
})

function debouncedSearch() {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    pagination.value.page = 1
    fetchPlayers()
  }, 400)
}

function changePage(page) {
  pagination.value.page = page
  fetchPlayers()
}

// Helpers
function getStatusClass(status) {
  if (status === 'active' || status === 'approved') return 'bg-success/20 text-success'
  if (status === 'pending') return 'bg-warning/20 text-warning'
  return 'bg-error/20 text-error'
}

function fmtMoney(v = 0) {
  return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatDateShort(dateStr) {
  if (!dateStr) return 'N/A'
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: ADMIN_TIMEZONE
  })
}
</script>

<style scoped>
</style>
