<template>
  <AppLayout>
    <div class="space-y-6">
      <!-- Page Header -->
      <div>
        <h1 class="font-display font-bold text-4xl text-on-surface">Signup Protection</h1>
        <p class="text-on-surface-variant text-sm mt-1">Cap how many accounts one device or network can create, and review every signup it has blocked -- stops the one-time signup free spin from being farmed with throwaway emails.</p>
      </div>

      <!-- Settings -->
      <div class="glass rounded-xl p-lg space-y-md">
        <div class="flex items-start gap-sm">
          <span class="material-symbols-outlined text-primary text-2xl">shield</span>
          <div>
            <h3 class="font-display font-semibold text-xl text-on-surface">Signup Caps</h3>
            <p class="text-xs text-on-surface-variant mt-0.5">A signup is blocked once the same browser (device) or the same network (IP) has already created this many real accounts.</p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-md">
          <div class="p-md rounded-xl border border-outline-variant/30 space-y-sm">
            <div class="flex items-center justify-between gap-sm">
              <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Max Signups Per Device</label>
              <button type="button" @click="limitForm.deviceLimitEnabled = !limitForm.deviceLimitEnabled"
                class="w-11 h-6 rounded-full transition-all shrink-0 relative"
                :class="limitForm.deviceLimitEnabled ? 'bg-primary' : 'bg-outline-variant'">
                <span class="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" :class="limitForm.deviceLimitEnabled ? 'left-[22px]' : 'left-0.5'"></span>
              </button>
            </div>
            <input v-model.number="limitForm.maxSignupsPerDevice" type="number" min="1" step="1" class="input-field w-full" :disabled="!limitForm.deviceLimitEnabled" />
          </div>
          <div class="p-md rounded-xl border border-outline-variant/30 space-y-sm">
            <div class="flex items-center justify-between gap-sm">
              <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Max Signups Per IP</label>
              <button type="button" @click="limitForm.ipLimitEnabled = !limitForm.ipLimitEnabled"
                class="w-11 h-6 rounded-full transition-all shrink-0 relative"
                :class="limitForm.ipLimitEnabled ? 'bg-primary' : 'bg-outline-variant'">
                <span class="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" :class="limitForm.ipLimitEnabled ? 'left-[22px]' : 'left-0.5'"></span>
              </button>
            </div>
            <input v-model.number="limitForm.maxSignupsPerIp" type="number" min="1" step="1" class="input-field w-full" :disabled="!limitForm.ipLimitEnabled" />
          </div>
        </div>

        <button type="button" @click="saveLimitSettings" :disabled="savingLimits || loadingLimits"
          class="btn-primary py-sm px-lg rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm disabled:opacity-50">
          {{ savingLimits ? 'Saving...' : 'Save Caps' }}
        </button>
      </div>

      <!-- Blocked Signups -->
      <div class="bg-surface-container rounded-xl border border-outline-variant/30 overflow-hidden shadow-lg">
        <div class="px-lg py-md border-b border-outline-variant/30 bg-surface-container-high flex justify-between items-center">
          <h3 class="font-display font-semibold text-lg text-on-surface">Blocked Signup Attempts</h3>
          <button @click="fetchBlocked" class="bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant p-2 rounded-lg text-on-surface transition-all flex items-center justify-center" title="Refresh">
            <span class="material-symbols-outlined text-lg">refresh</span>
          </button>
        </div>

        <div v-if="blockedLoading" class="flex flex-col items-center justify-center py-20">
          <LoadingSpinner size="lg" color="#ffd700" />
        </div>

        <div v-else-if="blocked.length === 0" class="text-center py-20">
          <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-3 block">verified_user</span>
          <p class="text-on-surface-variant text-lg font-bold">No blocked signups</p>
          <p class="text-on-surface-variant text-xs mt-1">Every signup rejected by the caps above will show up here.</p>
        </div>

        <template v-else>
          <div class="overflow-x-auto">
            <table class="w-full border-collapse text-left text-sm">
              <thead>
                <tr class="bg-surface-container-high border-b border-outline-variant/50 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  <th class="p-4">Time</th>
                  <th class="p-4">Attempted As</th>
                  <th class="p-4">Via</th>
                  <th class="p-4">Reason</th>
                  <th class="p-4">Device ID</th>
                  <th class="p-4">IP</th>
                  <th class="p-4 text-center">Details</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-outline-variant/20">
                <tr v-for="b in blocked" :key="b._id" class="hover:bg-surface-container-high/50 transition-colors">
                  <td class="p-4 text-xs text-on-surface-variant whitespace-nowrap">{{ formatDateTime(b.blockedAt) }}</td>
                  <td class="p-4">
                    <p class="font-bold text-on-surface text-xs">{{ b.attemptedUsername || b.attemptedName || 'Unknown' }}</p>
                    <p class="text-[10px] text-primary font-mono truncate max-w-[180px]">{{ b.attemptedEmail || '--' }}</p>
                  </td>
                  <td class="p-4 text-xs text-on-surface-variant capitalize">{{ b.authProvider }}</td>
                  <td class="p-4">
                    <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-error/10 text-error">
                      {{ b.reason === 'both' ? 'Device + IP' : b.reason === 'device' ? 'Device' : 'IP' }}
                    </span>
                    <p class="text-[10px] text-on-surface-variant mt-0.5">{{ b.deviceCount }} on device, {{ b.ipCount }} on IP</p>
                  </td>
                  <td class="p-4 text-[10px] font-mono text-on-surface-variant truncate max-w-[140px]">{{ b.deviceId || '--' }}</td>
                  <td class="p-4 text-xs font-mono text-on-surface-variant">{{ b.ip || '--' }}</td>
                  <td class="p-4 text-center">
                    <button @click="openDetails(b)" title="View Details"
                      class="inline-flex items-center justify-center w-8 h-8 rounded-lg text-primary hover:text-white bg-primary/10 hover:bg-primary transition-all cursor-pointer">
                      <span class="material-symbols-outlined text-lg">visibility</span>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-if="blockedPagination.total > blockedPagination.limit" class="bg-surface-container-high p-4 border-t border-outline-variant/30 flex justify-between items-center text-xs">
            <p class="text-on-surface-variant">
              Showing {{ (blockedPagination.page - 1) * blockedPagination.limit + 1 }} - {{ Math.min(blockedPagination.page * blockedPagination.limit, blockedPagination.total) }} of {{ blockedPagination.total }}
            </p>
            <div class="flex items-center gap-2">
              <button :disabled="blockedPagination.page === 1" @click="changeBlockedPage(blockedPagination.page - 1)"
                class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">
                PREVIOUS
              </button>
              <button :disabled="blockedPagination.page * blockedPagination.limit >= blockedPagination.total" @click="changeBlockedPage(blockedPagination.page + 1)"
                class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">
                NEXT
              </button>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- Blocked Attempt Details Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="detailsTarget" @click.self="closeDetails" class="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 backdrop-blur-md p-md">
          <div class="bg-surface w-full max-w-2xl rounded-2xl border border-outline-variant/30 overflow-hidden shadow-2xl">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-lg text-on-surface flex items-center gap-sm">
                <span class="material-symbols-outlined text-primary">visibility</span>
                <span>Device / IP Details</span>
              </h3>
              <button @click="closeDetails" class="cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>

            <div class="p-lg max-h-[75vh] overflow-y-auto space-y-lg" style="scrollbar-width: thin;">
              <div v-if="detailsLoading" class="flex justify-center py-xl">
                <LoadingSpinner size="lg" color="#ffd700" />
              </div>

              <template v-else-if="details">
                <!-- IP / Identity summary -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-sm text-xs">
                  <div class="p-sm rounded-lg bg-surface-container-high">
                    <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">Device ID</p>
                    <p class="font-mono text-on-surface break-all mt-0.5">{{ detailsTarget.deviceId || '--' }}</p>
                  </div>
                  <div class="p-sm rounded-lg bg-surface-container-high">
                    <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">IP Address</p>
                    <p class="font-mono text-on-surface mt-0.5">{{ detailsTarget.ip || '--' }}</p>
                  </div>
                </div>

                <!-- Location -->
                <div>
                  <h4 class="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-sm flex items-center gap-xs">
                    <span class="material-symbols-outlined text-sm">language</span>
                    IP Location
                  </h4>
                  <div v-if="!details.location" class="text-xs text-on-surface-variant">No IP on this attempt to locate.</div>
                  <div v-else-if="details.location.error" class="text-xs text-on-surface-variant">{{ details.location.error }}</div>
                  <div v-else class="grid grid-cols-2 sm:grid-cols-4 gap-sm text-xs">
                    <div><p class="text-on-surface-variant text-[10px] uppercase">City</p><p class="text-on-surface font-semibold">{{ details.location.city || '--' }}</p></div>
                    <div><p class="text-on-surface-variant text-[10px] uppercase">Region</p><p class="text-on-surface font-semibold">{{ details.location.region || '--' }}</p></div>
                    <div><p class="text-on-surface-variant text-[10px] uppercase">Country</p><p class="text-on-surface font-semibold">{{ details.location.country || '--' }}</p></div>
                    <div><p class="text-on-surface-variant text-[10px] uppercase">ISP</p><p class="text-on-surface font-semibold truncate" :title="details.location.isp">{{ details.location.isp || '--' }}</p></div>
                  </div>
                </div>

                <!-- Accounts already signed up on this device/IP -->
                <div>
                  <h4 class="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-sm flex items-center gap-xs">
                    <span class="material-symbols-outlined text-sm">group</span>
                    Accounts Already Signed Up Here ({{ details.accounts.length }})
                  </h4>
                  <div v-if="details.accounts.length === 0" class="text-xs text-on-surface-variant">None.</div>
                  <div v-else class="rounded-lg border border-outline-variant/30 divide-y divide-outline-variant/20 overflow-hidden">
                    <div v-for="a in details.accounts" :key="a._id" class="p-sm flex items-center justify-between gap-sm">
                      <div class="min-w-0">
                        <p class="text-xs font-bold text-on-surface truncate">{{ a.email }}</p>
                        <p class="text-[10px] text-primary font-mono truncate">@{{ a.username }}</p>
                      </div>
                      <div class="text-right shrink-0">
                        <p class="text-[10px] text-on-surface-variant">{{ formatDateTime(a.createdAt) }}</p>
                        <router-link :to="'/players/' + a._id" class="text-[10px] font-bold uppercase text-primary hover:underline">View</router-link>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Every other blocked attempt from this device/IP -->
                <div>
                  <h4 class="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-sm flex items-center gap-xs">
                    <span class="material-symbols-outlined text-sm">gpp_bad</span>
                    Blocked Emails From This Device/IP ({{ details.blockedAttempts.length }})
                  </h4>
                  <div v-if="details.blockedAttempts.length === 0" class="text-xs text-on-surface-variant">None.</div>
                  <div v-else class="rounded-lg border border-outline-variant/30 divide-y divide-outline-variant/20 overflow-hidden">
                    <div v-for="ba in details.blockedAttempts" :key="ba._id" class="p-sm flex items-center justify-between gap-sm">
                      <div class="min-w-0">
                        <p class="text-xs font-bold text-on-surface truncate">{{ ba.attemptedEmail || ba.attemptedUsername || 'Unknown' }}</p>
                        <p class="text-[10px] text-on-surface-variant capitalize">{{ ba.authProvider }} · {{ ba.reason === 'both' ? 'Device + IP' : ba.reason === 'device' ? 'Device' : 'IP' }}</p>
                      </div>
                      <p class="text-[10px] text-on-surface-variant shrink-0">{{ formatDateTime(ba.blockedAt) }}</p>
                    </div>
                  </div>
                </div>
              </template>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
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

// ─── Caps ───────────────────────────────────────────────────────────────────
const loadingLimits = ref(false)
const savingLimits = ref(false)
const limitForm = ref({ maxSignupsPerDevice: 3, maxSignupsPerIp: 3, deviceLimitEnabled: true, ipLimitEnabled: true })

async function fetchLimitSettings() {
  loadingLimits.value = true
  try {
    const { data } = await api.get('/admin/signup-limit/settings')
    limitForm.value = {
      maxSignupsPerDevice: data.data.maxSignupsPerDevice,
      maxSignupsPerIp: data.data.maxSignupsPerIp,
      deviceLimitEnabled: data.data.deviceLimitEnabled !== false,
      ipLimitEnabled: data.data.ipLimitEnabled !== false
    }
  } catch (e) {
    ui.error('Failed to load signup caps')
  } finally {
    loadingLimits.value = false
  }
}

async function saveLimitSettings() {
  savingLimits.value = true
  try {
    const { data } = await api.patch('/admin/signup-limit/settings', limitForm.value)
    limitForm.value = {
      maxSignupsPerDevice: data.data.maxSignupsPerDevice,
      maxSignupsPerIp: data.data.maxSignupsPerIp,
      deviceLimitEnabled: data.data.deviceLimitEnabled !== false,
      ipLimitEnabled: data.data.ipLimitEnabled !== false
    }
    ui.success('Signup caps saved')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to save signup caps')
  } finally {
    savingLimits.value = false
  }
}

// ─── Blocked attempts ───────────────────────────────────────────────────────
const blocked = ref([])
const blockedLoading = ref(false)
const blockedPagination = ref({ page: 1, limit: 20, total: 0 })

async function fetchBlocked() {
  blockedLoading.value = true
  try {
    const { data } = await api.get('/admin/signup-limit/blocked', {
      params: { page: blockedPagination.value.page, limit: blockedPagination.value.limit }
    })
    blocked.value = data.data.blocked
    blockedPagination.value = data.pagination
  } catch (e) {
    ui.error('Failed to load blocked signups')
  } finally {
    blockedLoading.value = false
  }
}

function changeBlockedPage(page) {
  blockedPagination.value.page = page
  fetchBlocked()
}

// ─── Details modal ──────────────────────────────────────────────────────────
const detailsTarget = ref(null)
const details = ref(null)
const detailsLoading = ref(false)

async function openDetails(b) {
  detailsTarget.value = b
  details.value = null
  detailsLoading.value = true
  try {
    const { data } = await api.get('/admin/signup-limit/details', {
      params: { deviceId: b.deviceId || undefined, ip: b.ip || undefined }
    })
    details.value = data.data
  } catch (e) {
    ui.error('Failed to load details')
    detailsTarget.value = null
  } finally {
    detailsLoading.value = false
  }
}

function closeDetails() {
  detailsTarget.value = null
  details.value = null
}

function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A'
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
    timeZone: ADMIN_TIMEZONE
  })
}

onMounted(() => {
  fetchLimitSettings()
  fetchBlocked()
})
</script>
