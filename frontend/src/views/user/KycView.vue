<template>
  <AppLayout>
    <header class="mb-xl">
      <h1 class="font-display font-bold text-5xl text-on-surface">Identity Verification</h1>
      <p class="text-on-surface-variant text-lg mt-1">Verify your identity to unlock withdrawals. Deposits and gameplay are never affected.</p>
    </header>

    <div v-if="loading" class="flex flex-col items-center justify-center py-20">
      <LoadingSpinner size="lg" color="#ffd700" />
      <p class="text-on-surface-variant mt-md">Loading verification status...</p>
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-12 gap-lg">
      <div class="lg:col-span-8 space-y-lg">
        <!-- Status Banner -->
        <section class="glass rounded-xl p-lg flex items-center gap-md"
          :class="statusBannerClass">
          <span class="material-symbols-outlined text-3xl">{{ statusIcon }}</span>
          <div class="min-w-0">
            <p class="font-display font-bold text-lg">{{ statusTitle }}</p>
            <p class="text-sm opacity-90 mt-0.5">{{ statusMessage }}</p>
          </div>
        </section>

        <!-- Verification Form (not_submitted or rejected) -->
        <section v-if="kycStatus === 'not_submitted' || kycStatus === 'rejected'" class="glass rounded-xl p-lg">
          <div class="flex items-center gap-3 mb-lg">
            <span class="material-symbols-outlined text-primary">badge</span>
            <h2 class="font-display font-semibold text-2xl text-on-surface">Submit Your Information</h2>
          </div>

          <form @submit.prevent="submitKyc" class="space-y-lg">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Legal First Name</label>
                <input v-model="form.legalFirstName" required class="input-field" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Legal Last Name</label>
                <input v-model="form.legalLastName" required class="input-field" />
              </div>
            </div>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Date of Birth</label>
              <input v-model="form.dateOfBirth" type="date" required class="input-field" />
            </div>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Street Address</label>
              <input v-model="form.street" required class="input-field" />
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-md">
              <div class="space-y-xs sm:col-span-1">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">City</label>
                <input v-model="form.city" required class="input-field" />
              </div>
              <div class="space-y-xs sm:col-span-1">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">State</label>
                <input v-model="form.state" required class="input-field" />
              </div>
              <div class="space-y-xs sm:col-span-1">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">ZIP Code</label>
                <input v-model="form.zip" required class="input-field" />
              </div>
              <div class="space-y-xs sm:col-span-1">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Country</label>
                <input v-model="form.country" required class="input-field" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">ID Type</label>
                <select v-model="form.idType" required class="input-field bg-[#110e07]">
                  <option value="drivers_license">Driver's License</option>
                  <option value="state_id">State ID</option>
                  <option value="passport">Passport</option>
                </select>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">ID Number</label>
                <input v-model="form.idNumber" required class="input-field" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Front of ID</label>
                <div @click="triggerFileInput('front')"
                  class="cursor-pointer border-2 border-dashed border-outline-variant rounded-xl p-lg text-center hover:border-primary transition-colors relative overflow-hidden"
                  :class="form.idFrontUrl ? 'border-primary/50' : ''">
                  <img v-if="form.idFrontUrl" :src="form.idFrontUrl" class="w-full h-32 object-contain rounded-lg" />
                  <template v-else>
                    <span class="material-symbols-outlined text-3xl text-on-surface-variant block mb-xs">add_a_photo</span>
                    <p class="text-xs text-on-surface-variant">Click to upload</p>
                  </template>
                </div>
                <input type="file" ref="frontFileInput" class="hidden" accept="image/*" @change="e => onFileSelected(e, 'idFrontUrl')" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Back of ID <span class="text-on-surface-variant normal-case font-normal">(if applicable)</span></label>
                <div @click="triggerFileInput('back')"
                  class="cursor-pointer border-2 border-dashed border-outline-variant rounded-xl p-lg text-center hover:border-primary transition-colors relative overflow-hidden"
                  :class="form.idBackUrl ? 'border-primary/50' : ''">
                  <img v-if="form.idBackUrl" :src="form.idBackUrl" class="w-full h-32 object-contain rounded-lg" />
                  <template v-else>
                    <span class="material-symbols-outlined text-3xl text-on-surface-variant block mb-xs">add_a_photo</span>
                    <p class="text-xs text-on-surface-variant">Click to upload</p>
                  </template>
                </div>
                <input type="file" ref="backFileInput" class="hidden" accept="image/*" @change="e => onFileSelected(e, 'idBackUrl')" />
              </div>
            </div>

            <p class="text-[10px] text-on-surface-variant leading-relaxed">
              Your information is used solely to verify your identity before processing withdrawals and is kept secure and confidential.
            </p>

            <button type="submit" :disabled="submitting"
              class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
              <LoadingSpinner v-if="submitting" size="sm" color="#ffffff" />
              <span>{{ submitting ? 'Submitting...' : (kycStatus === 'rejected' ? 'Resubmit Verification' : 'Submit Verification') }}</span>
            </button>
          </form>
        </section>

        <!-- Submitted summary (pending or approved) -->
        <section v-else-if="submission" class="glass rounded-xl p-lg">
          <h2 class="font-display font-semibold text-xl text-on-surface mb-md">Submitted Information</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-md text-sm">
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Legal Name</p>
              <p class="text-on-surface font-semibold">{{ submission.legalFirstName }} {{ submission.legalLastName }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Date of Birth</p>
              <p class="text-on-surface font-semibold">{{ formatDate(submission.dateOfBirth) }}</p>
            </div>
            <div class="sm:col-span-2">
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Address</p>
              <p class="text-on-surface font-semibold">{{ submission.address?.street }}, {{ submission.address?.city }}, {{ submission.address?.state }} {{ submission.address?.zip }}, {{ submission.address?.country }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">ID Type</p>
              <p class="text-on-surface font-semibold capitalize">{{ submission.idType?.replace('_', ' ') }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Submitted</p>
              <p class="text-on-surface font-semibold">{{ formatDate(submission.createdAt) }}</p>
            </div>
          </div>
        </section>
      </div>

      <!-- Sidebar: Why verify -->
      <div class="lg:col-span-4">
        <section class="glass rounded-xl p-lg space-y-md sticky top-24">
          <h3 class="font-display font-semibold text-lg text-on-surface flex items-center gap-sm">
            <span class="material-symbols-outlined text-primary">info</span>
            Why Verify?
          </h3>
          <ul class="space-y-sm text-xs text-on-surface-variant leading-relaxed">
            <li class="flex gap-sm"><span class="material-symbols-outlined text-primary text-sm shrink-0">check_circle</span> Required once before your first withdrawal</li>
            <li class="flex gap-sm"><span class="material-symbols-outlined text-primary text-sm shrink-0">check_circle</span> Deposits and gameplay work without it</li>
            <li class="flex gap-sm"><span class="material-symbols-outlined text-primary text-sm shrink-0">check_circle</span> Usually reviewed within 24 hours</li>
            <li class="flex gap-sm"><span class="material-symbols-outlined text-primary text-sm shrink-0">check_circle</span> Protects your account from fraud</li>
          </ul>
        </section>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'

const auth = useAuthStore()
const ui = useUiStore()

const loading = ref(true)
const submitting = ref(false)
const kycStatus = ref('not_submitted')
const submission = ref(null)

const frontFileInput = ref(null)
const backFileInput = ref(null)

const form = ref({
  legalFirstName: '',
  legalLastName: '',
  dateOfBirth: '',
  street: '',
  city: '',
  state: '',
  zip: '',
  country: 'United States',
  idType: 'drivers_license',
  idNumber: '',
  idFrontUrl: '',
  idBackUrl: ''
})

const statusIcon = computed(() => ({
  not_submitted: 'badge',
  pending: 'hourglass_top',
  approved: 'verified',
  rejected: 'cancel'
}[kycStatus.value]))

const statusBannerClass = computed(() => ({
  not_submitted: 'border border-outline-variant/30 text-on-surface-variant',
  pending: 'border border-secondary/30 bg-secondary/5 text-secondary',
  approved: 'border border-green-500/30 bg-green-500/5 text-green-400',
  rejected: 'border border-error/30 bg-error/5 text-error'
}[kycStatus.value]))

const statusTitle = computed(() => ({
  not_submitted: 'Not Verified',
  pending: 'Under Review',
  approved: 'Verified',
  rejected: 'Verification Rejected'
}[kycStatus.value]))

const statusMessage = computed(() => {
  if (kycStatus.value === 'rejected') {
    return submission.value?.rejectionReason
      ? `Reason: ${submission.value.rejectionReason}. Please review and resubmit below.`
      : 'Please review and resubmit your information below.'
  }
  return {
    not_submitted: 'Complete the form below to verify your identity. You can still deposit and play without this.',
    pending: 'Your submission is being reviewed. This usually takes under 24 hours.',
    approved: 'Your identity is verified. You can now request withdrawals.'
  }[kycStatus.value]
})

async function fetchStatus() {
  loading.value = true
  try {
    const { data } = await api.get('/kyc/status')
    kycStatus.value = data.data.kycStatus
    submission.value = data.data.submission
  } catch (e) {
    console.error('Failed to load KYC status', e)
  } finally {
    loading.value = false
  }
}

onMounted(fetchStatus)

function triggerFileInput(which) {
  if (which === 'front') frontFileInput.value?.click()
  else backFileInput.value?.click()
}

function onFileSelected(event, field) {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 8 * 1024 * 1024) {
    ui.error('Image must be less than 8MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => { form.value[field] = e.target.result }
  reader.readAsDataURL(file)
}

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

async function submitKyc() {
  if (!form.value.idFrontUrl) {
    ui.warning('Please upload the front of your ID.')
    return
  }
  submitting.value = true
  try {
    await api.post('/kyc/submit', form.value)
    ui.success('Verification submitted! We\'ll review it shortly.')
    await fetchStatus()
    await auth.fetchMe()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to submit verification.')
  } finally {
    submitting.value = false
  }
}
</script>
