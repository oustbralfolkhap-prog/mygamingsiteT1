<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">KYC Verification</h1>
      <p class="text-on-surface-variant text-base md:text-lg mt-1">Review player identity verification submissions.</p>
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
          <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
            <h3 class="font-display font-semibold text-xl text-on-surface">Submissions</h3>
            <div class="flex gap-sm">
              <button v-for="f in ['All', 'Pending', 'Approved', 'Rejected']" :key="f"
                @click="filter = f"
                :class="filter === f ? 'bg-primary text-on-primary' : 'glass text-on-surface-variant'"
                class="px-md py-xs rounded-full text-xs font-bold uppercase transition-all">{{ f }}</button>
            </div>
          </div>
          <div class="divide-y divide-outline-variant/20 max-h-[70vh] overflow-y-auto">
            <div v-for="s in filteredSubmissions" :key="s._id"
              @click="selectSubmission(s)"
              class="p-md flex items-center justify-between gap-sm cursor-pointer transition-all border-b border-outline-variant/10 min-w-0"
              :class="selectedSubmission?._id === s._id ? 'bg-primary/5 border-l-2 border-primary' : 'hover:bg-surface-variant/20'">
              <div class="flex items-center gap-md min-w-0">
                <div class="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center flex-shrink-0">
                  <span class="material-symbols-outlined text-primary text-sm">badge</span>
                </div>
                <div class="min-w-0">
                  <p class="font-bold text-on-surface truncate flex items-center gap-1">
                    {{ s.userId?.name || 'Unknown' }}
                    <span v-if="s.hasDuplicateId" title="This ID number also appears on another account" class="material-symbols-outlined text-error text-sm shrink-0">report</span>
                  </p>
                  <p class="text-xs text-on-surface-variant truncate">{{ s.legalFirstName }} {{ s.legalLastName }} · {{ formatDate(s.createdAt) }}</p>
                </div>
              </div>
              <span class="text-xs px-2 py-0.5 rounded-full font-bold uppercase inline-block flex-shrink-0"
                :class="{
                  'bg-on-surface-variant/10 text-on-surface-variant': s.status === 'pending',
                  'bg-primary/10 text-primary': s.status === 'approved',
                  'bg-error/10 text-error': s.status === 'rejected',
                }">{{ s.status }}</span>
            </div>
            <div v-if="filteredSubmissions.length === 0" class="p-xl text-center">
              <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">badge</span>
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
              <h3 class="font-display font-semibold text-xl text-on-surface">Verification Detail</h3>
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
                  <span class="badge-vip uppercase">{{ selectedSubmission.userId?.vipTier }}</span>
                </div>
              </div>

              <!-- Duplicate ID warning -->
              <div v-if="selectedSubmission.duplicates?.length" class="p-md rounded-xl border space-y-sm"
                :class="hasApprovedDuplicate ? 'border-error/40 bg-error/10' : 'border-secondary/40 bg-secondary/10'">
                <p class="text-xs font-bold uppercase tracking-wider flex items-center gap-xs"
                  :class="hasApprovedDuplicate ? 'text-error' : 'text-secondary'">
                  <span class="material-symbols-outlined text-sm">report</span>
                  {{ hasApprovedDuplicate ? 'ID Already Verified On Another Account' : 'Same ID Number On Another Account' }}
                </p>
                <div v-for="d in selectedSubmission.duplicates" :key="d._id" class="text-xs bg-surface-container/60 rounded-lg p-sm flex items-center justify-between gap-sm">
                  <div class="min-w-0">
                    <p class="font-bold text-on-surface truncate">{{ d.user?.name || 'Unknown' }} <span class="text-on-surface-variant font-normal">@{{ d.user?.username }}</span></p>
                    <p class="text-on-surface-variant truncate">{{ d.user?.email }} · {{ formatDate(d.createdAt) }}</p>
                  </div>
                  <span class="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase shrink-0"
                    :class="{
                      'bg-on-surface-variant/10 text-on-surface-variant': d.status === 'pending',
                      'bg-primary/10 text-primary': d.status === 'approved',
                      'bg-error/10 text-error': d.status === 'rejected',
                    }">{{ d.status }}</span>
                </div>
              </div>

              <!-- Previous submission (resubmission after a rejection) -->
              <div v-if="selectedSubmission.previousSubmission" class="p-md rounded-xl border border-outline-variant/40 bg-surface-container space-y-sm">
                <p class="text-xs font-bold uppercase tracking-wider flex items-center gap-xs text-on-surface-variant">
                  <span class="material-symbols-outlined text-sm">history</span>
                  Previously Submitted {{ formatDate(selectedSubmission.previousSubmission.createdAt) }}
                </p>
                <div v-if="selectedSubmission.previousSubmission.rejectionReason" class="p-sm bg-error/5 border border-error/20 rounded-lg">
                  <p class="text-[10px] text-error uppercase tracking-wider font-bold">Rejected Because</p>
                  <p class="text-xs text-on-surface mt-1">{{ selectedSubmission.previousSubmission.rejectionReason }}</p>
                </div>
                <div v-if="changedFields.length || selectedSubmission.previousSubmission.idImagesChanged" class="space-y-1">
                  <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">What Changed</p>
                  <div v-for="f in changedFields" :key="f.label" class="text-xs flex flex-wrap items-center gap-xs">
                    <span class="text-on-surface-variant">{{ f.label }}:</span>
                    <span class="text-error/80 line-through">{{ f.before }}</span>
                    <span class="material-symbols-outlined text-[12px] text-on-surface-variant">arrow_forward</span>
                    <span class="text-primary font-semibold">{{ f.after }}</span>
                  </div>
                  <p v-if="selectedSubmission.previousSubmission.idImagesChanged" class="text-xs text-on-surface-variant">
                    ID photo(s) re-uploaded
                  </p>
                </div>
                <p v-else class="text-xs text-on-surface-variant">No submitted details changed since the last attempt.</p>
              </div>

              <!-- Submitted Info -->
              <div class="grid grid-cols-2 gap-md text-xs">
                <div>
                  <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">Legal Name</p>
                  <p class="text-on-surface font-semibold mt-0.5">{{ selectedSubmission.legalFirstName }} {{ selectedSubmission.legalMiddleName }} {{ selectedSubmission.legalLastName }}</p>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">Date of Birth</p>
                  <p class="text-on-surface font-semibold mt-0.5">{{ formatDate(selectedSubmission.dateOfBirth) }}</p>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">Nationality</p>
                  <p class="text-on-surface font-semibold mt-0.5">{{ selectedSubmission.nationality || '—' }}</p>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">Gender</p>
                  <p class="text-on-surface font-semibold mt-0.5 capitalize">{{ selectedSubmission.gender || 'Not specified' }}</p>
                </div>
                <div class="col-span-2">
                  <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">Address</p>
                  <p class="text-on-surface font-semibold mt-0.5">{{ selectedSubmission.address?.street }}{{ selectedSubmission.address?.apartmentUnit ? ', ' + selectedSubmission.address.apartmentUnit : '' }}, {{ selectedSubmission.address?.city }}, {{ selectedSubmission.address?.state }} {{ selectedSubmission.address?.zip }}, {{ selectedSubmission.address?.country }}</p>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">ID Type</p>
                  <p class="text-on-surface font-semibold mt-0.5">{{ formatIdType(selectedSubmission.idType) }}</p>
                </div>
                <div>
                  <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">ID Number</p>
                  <p class="text-on-surface font-semibold mt-0.5 font-mono">{{ selectedSubmission.idNumber }}</p>
                </div>
              </div>

              <!-- ID Images -->
              <div class="grid grid-cols-2 gap-md">
                <div>
                  <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px] mb-xs">Front of ID</p>
                  <img v-if="selectedSubmission.idFrontUrl" :src="selectedSubmission.idFrontUrl" class="w-full h-32 object-cover rounded-xl border border-outline-variant/30 cursor-pointer hover:opacity-90"
                    @click="openLightbox(selectedSubmission.idFrontUrl)" />
                  <div v-else class="w-full h-32 rounded-xl border border-outline-variant/30 bg-surface-container flex items-center justify-center">
                    <span class="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                  </div>
                </div>
                <div v-if="selectedSubmission.idBackUrl || loadingDetail">
                  <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px] mb-xs">Back of ID</p>
                  <img v-if="selectedSubmission.idBackUrl" :src="selectedSubmission.idBackUrl" class="w-full h-32 object-cover rounded-xl border border-outline-variant/30 cursor-pointer hover:opacity-90"
                    @click="openLightbox(selectedSubmission.idBackUrl)" />
                  <div v-else class="w-full h-32 rounded-xl border border-outline-variant/30 bg-surface-container flex items-center justify-center">
                    <span class="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                  </div>
                </div>
              </div>

              <div v-if="selectedSubmission.status === 'rejected'" class="p-md bg-error/5 border border-error/20 rounded-xl">
                <p class="text-[10px] text-error uppercase tracking-wider font-bold">Rejection Reason</p>
                <p class="text-xs text-on-surface mt-1">{{ selectedSubmission.rejectionReason }}</p>
              </div>

              <!-- Review Actions -->
              <div v-if="selectedSubmission.status === 'pending'" class="space-y-md pt-md border-t border-outline-variant/20">
                <textarea v-model="rejectionReason" placeholder="Reason for rejection (required if rejecting)..."
                  class="input-field text-xs w-full bg-[#110e07]" rows="2"></textarea>
                <div class="flex gap-md">
                  <button @click="reviewSubmission('rejected')" :disabled="processing"
                    class="flex-1 bg-error text-white font-bold py-2.5 rounded-xl transition-all flex items-center justify-center gap-sm cursor-pointer disabled:opacity-50">
                    <span class="material-symbols-outlined text-sm">close</span> Reject
                  </button>
                  <button @click="reviewSubmission('approved')" :disabled="processing"
                    class="flex-1 bg-primary text-on-primary font-bold py-2.5 rounded-xl transition-all flex items-center justify-center gap-sm cursor-pointer shadow-gold-sm disabled:opacity-50">
                    <span class="material-symbols-outlined text-sm">check</span> Approve
                  </button>
                </div>
              </div>
              <div v-else class="pt-md border-t border-outline-variant/20 text-xs text-on-surface-variant">
                Reviewed by {{ selectedSubmission.reviewedBy?.name || 'N/A' }} on {{ formatDate(selectedSubmission.reviewedAt) }}
              </div>
            </div>
          </template>
          <div v-else class="p-xl text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-6xl block mb-md">badge</span>
            <p class="text-on-surface-variant">Select a submission to review</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Lightbox -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="lightboxImage" class="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-lg" @click="lightboxImage = null">
          <button class="absolute top-6 right-6 text-white/80 hover:text-white transition-colors cursor-pointer bg-white/10 hover:bg-white/20 p-2 rounded-full flex items-center justify-center">
            <span class="material-symbols-outlined text-lg">close</span>
          </button>
          <img :src="lightboxImage" class="max-h-[85vh] max-w-[90vw] object-contain rounded-lg shadow-2xl border border-white/10" />
        </div>
      </Transition>
    </Teleport>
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
const filter = ref('Pending')
const rejectionReason = ref('')
const processing = ref(false)
const loadingDetail = ref(false)

const hasApprovedDuplicate = computed(() => selectedSubmission.value?.duplicates?.some(d => d.status === 'approved'))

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
  if (filter.value === 'All') return submissions.value
  return submissions.value.filter(s => s.status === filter.value.toLowerCase())
})

async function fetchSubmissions() {
  ui.startLoading('Loading KYC submissions...')
  try {
    await refreshSubmissions()
  } catch (e) {
    ui.error('Failed to load KYC submissions')
  } finally {
    ui.stopLoading()
  }
}

// Re-pulls the full list from the server -- used both on initial load and
// whenever a live 'kyc_submitted' push comes in. A full refetch (rather than
// patching the array in place) is what actually fixes the stale-view bug: a
// resubmission after a rejection creates a brand new KycSubmission document,
// so the admin's open page needs the server's current list, not a merge of
// what it already had.
async function refreshSubmissions() {
  const { data } = await api.get('/kyc/admin/submissions')
  submissions.value = data.data
  if (selectedSubmission.value) {
    const stillThere = data.data.find(s => s._id === selectedSubmission.value._id)
    if (stillThere) {
      // Re-select through the detail endpoint rather than swapping in the
      // thinner list row directly -- the list doesn't carry the duplicate-ID
      // detail, so a plain assignment here would silently drop that warning
      // off an already-open submission the next time a live refresh fires.
      selectSubmission(stillThere)
    } else {
      // The submission we had open was superseded (e.g. the player just
      // resubmitted) -- showing it would be exactly the stale/mismatched
      // view this refresh exists to prevent, so clear the selection instead.
      selectedSubmission.value = null
    }
  }
}

onMounted(() => {
  fetchSubmissions()
  connectSocket()
})

onUnmounted(disconnectSocket)

// A player just submitted (or resubmitted after a rejection) -- refresh
// the list live instead of leaving this page showing stale data until a
// manual reload. The toast for this now lives in AppLayout.vue's global
// listener (fires on every admin page, this one included), so this handler
// only needs to keep the in-page list itself live, not duplicate that alert.
function handleKycSubmitted() {
  refreshSubmissions().catch(() => ui.error('Failed to refresh KYC submissions'))
}

// This page used to open its own socket.io connection; it now attaches its
// own listener to the single shared connection every admin page uses (see
// useAdminSocket.js) and detaches just that listener on unmount, leaving
// the connection itself open for the rest of the panel.
function connectSocket() {
  const socket = connectAdminSocket()
  if (!socket) return
  socket.on('kyc_submitted', handleKycSubmitted)
}

function disconnectSocket() {
  const socket = getAdminSocket()
  if (!socket) return
  socket.off('kyc_submitted', handleKycSubmitted)
}

async function selectSubmission(s) {
  // Show the list row immediately (instant feedback), then replace it with
  // the full detail -- including the duplicate-ID check, which scans the
  // whole collection and isn't worth doing for every row in the list.
  selectedSubmission.value = s
  rejectionReason.value = ''
  loadingDetail.value = true
  try {
    const { data } = await api.get(`/kyc/admin/submissions/${s._id}`)
    // Guard against a stale response landing after the admin already
    // clicked a different submission.
    if (selectedSubmission.value?._id === s._id) selectedSubmission.value = data.data
  } catch (e) {
    ui.error('Failed to load submission detail')
  } finally {
    loadingDetail.value = false
  }
}

async function reviewSubmission(status) {
  if (!selectedSubmission.value) return
  if (status === 'rejected' && !rejectionReason.value.trim()) {
    ui.warning('Please explain why this submission is being rejected.')
    return
  }
  processing.value = true
  try {
    const { data } = await api.patch(`/kyc/admin/submissions/${selectedSubmission.value._id}`, {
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

function openLightbox(img) {
  lightboxImage.value = img
}
const lightboxImage = ref(null)

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: ADMIN_TIMEZONE })
}

const ID_TYPE_LABELS = { passport: 'Passport', national_id: 'National ID', drivers_license: "Driver's License" }
function formatIdType(type) {
  return ID_TYPE_LABELS[type] || type
}

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj)
}

const DIFF_FIELDS = [
  { key: 'legalFirstName', label: 'First Name' },
  { key: 'legalMiddleName', label: 'Middle Name' },
  { key: 'legalLastName', label: 'Last Name' },
  { key: 'dateOfBirth', label: 'Date of Birth', format: formatDate },
  { key: 'nationality', label: 'Nationality' },
  { key: 'gender', label: 'Gender' },
  { key: 'address.street', label: 'Street' },
  { key: 'address.apartmentUnit', label: 'Apt/Unit' },
  { key: 'address.city', label: 'City' },
  { key: 'address.state', label: 'State' },
  { key: 'address.zip', label: 'ZIP' },
  { key: 'address.country', label: 'Country' },
  { key: 'idType', label: 'ID Type', format: formatIdType },
  { key: 'idNumber', label: 'ID Number' }
]

// Only the fields that actually changed from the player's previous
// (rejected) submission -- the whole point is a quick "what did they fix"
// view, not a full re-listing of every field.
const changedFields = computed(() => {
  const prev = selectedSubmission.value?.previousSubmission
  if (!prev) return []
  const current = selectedSubmission.value
  return DIFF_FIELDS
    .map(f => {
      const before = getPath(prev, f.key)
      const after = getPath(current, f.key)
      if ((before || '') === (after || '')) return null
      const fmt = f.format || (v => v || '—')
      return { label: f.label, before: fmt(before), after: fmt(after) }
    })
    .filter(Boolean)
})
</script>
