<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Suggestion Box</h1>
      <p class="text-on-surface-variant text-base md:text-lg mt-1">Review player suggestions and complaint/bug reports. Approving a Suggestion grants the player a free spin.</p>
    </div>

    <!-- Stats Bar -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-lg mb-xl">
      <div v-for="s in stats" :key="s.label" class="glass p-lg rounded-xl">
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">{{ s.label }}</p>
        <h3 class="font-display font-semibold text-2xl" :class="s.color">{{ s.value }}</h3>
      </div>
    </div>

    <div class="grid grid-cols-1 xl:grid-cols-12 gap-lg">
      <div class="xl:col-span-7">
        <div class="glass rounded-xl overflow-hidden bg-[#1e192d]/40">
          <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex flex-wrap gap-sm justify-between items-center">
            <h3 class="font-display font-semibold text-xl text-on-surface">Submissions</h3>
            <div class="flex flex-wrap gap-sm">
              <button v-for="f in ['All', 'Pending', 'Approved', 'Rejected']" :key="f"
                @click="statusFilter = f"
                :class="statusFilter === f ? 'bg-primary text-on-primary' : 'glass text-on-surface-variant'"
                class="px-md py-xs rounded-full text-xs font-bold uppercase transition-all cursor-pointer">{{ f }}</button>
            </div>
          </div>
          <div class="px-lg py-sm border-b border-outline-variant/30 flex gap-sm">
            <button v-for="t in ['All', 'Suggestion', 'Complaint/Bug']" :key="t"
              @click="typeFilter = t"
              :class="typeFilter === t ? 'bg-secondary text-on-secondary' : 'glass text-on-surface-variant'"
              class="px-md py-xs rounded-full text-[10px] font-bold uppercase transition-all cursor-pointer">{{ t }}</button>
          </div>
          <div class="divide-y divide-outline-variant/20 max-h-[70vh] overflow-y-auto">
            <div v-for="s in filteredSubmissions" :key="s._id"
              @click="selectedSubmission = s; rejectionReason = ''"
              class="p-md flex items-center justify-between gap-sm cursor-pointer transition-all border-b border-outline-variant/10 min-w-0"
              :class="selectedSubmission?._id === s._id ? 'bg-primary/5 border-l-2 border-primary' : 'hover:bg-surface-variant/20'">
              <div class="flex items-center gap-md min-w-0">
                <div class="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center flex-shrink-0">
                  <span class="material-symbols-outlined text-primary text-sm">{{ s.type === 'suggestion' ? 'redeem' : 'report' }}</span>
                </div>
                <div class="min-w-0">
                  <p class="font-bold text-on-surface truncate">{{ s.title || '(untitled)' }}</p>
                  <p class="text-xs text-on-surface-variant truncate">{{ s.userId?.name || 'Unknown' }} &middot; {{ s.message }}</p>
                </div>
              </div>
              <div class="flex flex-col items-end gap-1 shrink-0">
                <span class="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase inline-block"
                  :class="{
                    'bg-on-surface-variant/10 text-on-surface-variant': s.status === 'pending',
                    'bg-primary/10 text-primary': s.status === 'approved',
                    'bg-error/10 text-error': s.status === 'rejected',
                  }">{{ s.status }}</span>
                <span class="text-[10px] text-on-surface-variant">{{ formatDate(s.createdAt) }}</span>
              </div>
            </div>
            <div v-if="filteredSubmissions.length === 0" class="p-xl text-center">
              <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">report</span>
              <p class="text-on-surface-variant text-sm">No submissions match this filter</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Detail Panel -->
      <div class="xl:col-span-5">
        <div class="glass rounded-xl overflow-hidden sticky top-24 bg-[#1e192d]/40">
          <template v-if="selectedSubmission">
            <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex justify-between">
              <h3 class="font-display font-semibold text-xl text-on-surface">{{ selectedSubmission.type === 'suggestion' ? 'Suggestion' : 'Complaint/Bug Report' }}</h3>
              <span class="text-xs text-on-surface-variant font-mono">{{ selectedSubmission._id.slice(-8) }}</span>
            </div>
            <div class="p-lg space-y-lg max-h-[75vh] overflow-y-auto" style="scrollbar-width: thin;">
              <!-- User Card -->
              <div class="flex items-center gap-md p-md bg-surface-container rounded-xl border border-outline-variant/30">
                <div class="w-12 h-12 rounded-full bg-secondary-container flex items-center justify-center">
                  <span class="material-symbols-outlined text-on-secondary-container">person</span>
                </div>
                <div>
                  <p class="font-bold text-on-surface">{{ selectedSubmission.userId?.name }}</p>
                  <p class="text-xs text-on-surface-variant">@{{ selectedSubmission.userId?.username }} · {{ selectedSubmission.userId?.email }}</p>
                </div>
              </div>

              <!-- Title -->
              <div v-if="selectedSubmission.title">
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px] mb-xs">Title</p>
                <p class="text-sm font-bold text-on-surface">{{ selectedSubmission.title }}</p>
              </div>

              <!-- Message -->
              <div>
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px] mb-xs">Description</p>
                <p class="text-sm text-on-surface whitespace-pre-wrap bg-surface-container rounded-xl p-md border border-outline-variant/30">{{ selectedSubmission.message }}</p>
              </div>

              <!-- Screenshot -->
              <div v-if="selectedSubmission.imageUrl">
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px] mb-xs">Screenshot</p>
                <a :href="selectedSubmission.imageUrl" target="_blank" rel="noopener noreferrer">
                  <img :src="selectedSubmission.imageUrl" class="w-full max-h-72 object-contain rounded-xl border border-outline-variant/30 bg-surface-container" />
                </a>
              </div>

              <div v-if="selectedSubmission.status === 'rejected'" class="p-md bg-error/5 border border-error/20 rounded-xl">
                <p class="text-[10px] text-error uppercase tracking-wider font-bold">Rejection Reason</p>
                <p class="text-xs text-on-surface mt-1">{{ selectedSubmission.rejectionReason || 'No reason given.' }}</p>
              </div>

              <div v-if="selectedSubmission.status === 'approved' && selectedSubmission.rewardGranted" class="p-md bg-primary/5 border border-primary/20 rounded-xl flex items-center gap-sm">
                <span class="material-symbols-outlined text-primary text-sm">casino</span>
                <p class="text-xs text-primary font-bold">Free spin granted</p>
              </div>

              <!-- Review Actions -->
              <div v-if="selectedSubmission.status === 'pending'" class="space-y-md pt-md border-t border-outline-variant/20">
                <textarea v-model="rejectionReason" placeholder="Reason (optional, shown to the player)..."
                  class="input-field text-xs w-full bg-[#110e07]" rows="2"></textarea>
                <div class="flex gap-md">
                  <button @click="reviewSubmission('rejected')" :disabled="processing"
                    class="flex-1 bg-error text-white font-bold py-2.5 rounded-xl transition-all flex items-center justify-center gap-sm cursor-pointer disabled:opacity-50">
                    <span class="material-symbols-outlined text-sm">close</span>
                    {{ selectedSubmission.type === 'suggestion' ? 'Reject' : 'Dismiss' }}
                  </button>
                  <button @click="reviewSubmission('approved')" :disabled="processing"
                    class="flex-1 bg-primary text-on-primary font-bold py-2.5 rounded-xl transition-all flex items-center justify-center gap-sm cursor-pointer shadow-gold-sm disabled:opacity-50">
                    <span class="material-symbols-outlined text-sm">check</span>
                    {{ selectedSubmission.type === 'suggestion' ? 'Approve (Grants Spin)' : 'Mark Resolved' }}
                  </button>
                </div>
              </div>
              <div v-else class="pt-md border-t border-outline-variant/20 text-xs text-on-surface-variant">
                Reviewed by {{ selectedSubmission.reviewedBy?.name || 'N/A' }} on {{ formatDate(selectedSubmission.reviewedAt) }}
              </div>
            </div>
          </template>
          <div v-else class="p-xl text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-6xl block mb-md">report</span>
            <p class="text-on-surface-variant">Select a submission to review</p>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { connectAdminSocket, getAdminSocket } from '@/composables/useAdminSocket'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

const ui = useUiStore()

const submissions = ref([])
const selectedSubmission = ref(null)
const statusFilter = ref('Pending')
const typeFilter = ref('All')
const rejectionReason = ref('')
const processing = ref(false)

const stats = computed(() => {
  const pending = submissions.value.filter(s => s.status === 'pending').length
  const approved = submissions.value.filter(s => s.status === 'approved').length
  const rejected = submissions.value.filter(s => s.status === 'rejected').length
  return [
    { label: 'Pending Review', value: pending, color: 'text-secondary' },
    { label: 'Approved', value: approved, color: 'text-primary' },
    { label: 'Rejected', value: rejected, color: 'text-error' },
    { label: 'Total', value: submissions.value.length, color: 'text-on-surface' }
  ]
})

const filteredSubmissions = computed(() => {
  return submissions.value.filter(s => {
    if (statusFilter.value !== 'All' && s.status !== statusFilter.value.toLowerCase()) return false
    if (typeFilter.value === 'Suggestion' && s.type !== 'suggestion') return false
    if (typeFilter.value === 'Complaint/Bug' && s.type !== 'complaint_bug') return false
    return true
  })
})

async function fetchSubmissions() {
  ui.startLoading('Loading submissions...')
  try {
    await refreshSubmissions()
  } catch (e) {
    ui.error('Failed to load submissions')
  } finally {
    ui.stopLoading()
  }
}

async function refreshSubmissions() {
  const { data } = await api.get('/suggestions/admin')
  submissions.value = data.data
  if (selectedSubmission.value) {
    const stillThere = data.data.find(s => s._id === selectedSubmission.value._id)
    selectedSubmission.value = stillThere || null
  }
}

onMounted(() => {
  fetchSubmissions()
  connectSocket()
})

onUnmounted(disconnectSocket)

// The toast for a new submission lives in AppLayout.vue's global listener
// (fires on every admin page) -- this handler only needs to keep this
// page's own list live, not duplicate that alert.
function handleSuggestionSubmitted() {
  refreshSubmissions().catch(() => ui.error('Failed to refresh submissions'))
}
function handleSuggestionResolved() {
  refreshSubmissions().catch(() => ui.error('Failed to refresh submissions'))
}

function connectSocket() {
  const socket = connectAdminSocket()
  if (!socket) return
  socket.on('suggestion_submitted', handleSuggestionSubmitted)
  socket.on('suggestion_resolved', handleSuggestionResolved)
}

function disconnectSocket() {
  const socket = getAdminSocket()
  if (!socket) return
  socket.off('suggestion_submitted', handleSuggestionSubmitted)
  socket.off('suggestion_resolved', handleSuggestionResolved)
}

async function reviewSubmission(status) {
  if (!selectedSubmission.value) return
  processing.value = true
  try {
    const { data } = await api.patch(`/suggestions/admin/${selectedSubmission.value._id}`, {
      status,
      rejectionReason: rejectionReason.value
    })
    const idx = submissions.value.findIndex(s => s._id === data.data._id)
    if (idx !== -1) submissions.value[idx] = { ...submissions.value[idx], ...data.data }
    selectedSubmission.value = { ...selectedSubmission.value, ...data.data }
    ui.success(`Submission ${status}.`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to review submission')
  } finally {
    processing.value = false
  }
}

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: ADMIN_TIMEZONE })
}
</script>
