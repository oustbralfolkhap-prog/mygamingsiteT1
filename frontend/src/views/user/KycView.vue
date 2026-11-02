<template>
  <AppLayout>
    <div class="max-w-3xl mx-auto">
      <!-- Header -->
      <header class="text-center mb-xl">
        <span class="inline-flex items-center gap-xs border border-primary/30 bg-primary/10 text-primary rounded-full px-md py-1.5 text-[11px] font-bold uppercase tracking-widest">
          <span class="material-symbols-outlined text-sm">verified_user</span>
          Premium Experience &middot; Exclusive VIP
        </span>
        <h1 class="font-display font-bold text-4xl md:text-5xl text-gradient-gold mt-md">KYC Verification</h1>
        <p class="text-on-surface-variant text-sm md:text-base mt-sm max-w-xl mx-auto">
          Complete your elite identity verification to unlock unlimited VIP limits, instant withdrawals, and high-roller rewards.
        </p>
      </header>

      <div v-if="loading" class="flex flex-col items-center justify-center py-20">
        <LoadingSpinner size="lg" color="#ffd700" />
        <p class="text-on-surface-variant mt-md">Loading verification status...</p>
      </div>

      <template v-else>
        <!-- Stepper -->
        <div class="flex items-start justify-between mb-xl px-sm">
          <template v-for="(step, i) in stepperItems" :key="step.n">
            <div class="flex flex-col items-center gap-xs flex-1 min-w-0">
              <div class="w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-sm shrink-0 transition-all"
                :class="step.state === 'done' ? 'gold-gradient text-on-primary' : step.state === 'active' ? 'border-2 border-primary text-primary bg-primary/10' : 'border border-outline-variant text-on-surface-variant'">
                <span v-if="step.state === 'done'" class="material-symbols-outlined text-lg">check</span>
                <span v-else>{{ step.n }}</span>
              </div>
              <p class="text-[11px] font-bold uppercase tracking-wide text-center"
                :class="step.state === 'active' ? 'text-primary' : step.state === 'done' ? 'text-on-surface' : 'text-on-surface-variant'">{{ step.label }}</p>
              <p class="text-[9px] uppercase tracking-wider text-on-surface-variant/70 text-center">{{ step.sub }}</p>
            </div>
            <div v-if="i < stepperItems.length - 1" class="h-[2px] flex-1 mt-[18px] mx-1 rounded-full"
              :class="stepperItems[i + 1].state !== 'upcoming' ? 'bg-primary' : 'bg-outline-variant'"></div>
          </template>
        </div>

        <!-- Status banner (pending / approved / rejected) -->
        <section v-if="kycStatus !== 'not_submitted'" class="glass rounded-xl p-lg flex items-center gap-md mb-lg"
          :class="statusBannerClass">
          <span class="material-symbols-outlined text-3xl shrink-0">{{ statusIcon }}</span>
          <div class="min-w-0">
            <p class="font-display font-bold text-lg">{{ statusTitle }}</p>
            <p class="text-sm opacity-90 mt-0.5">{{ statusMessage }}</p>
          </div>
        </section>

        <!-- Form (not_submitted / rejected) -->
        <section v-if="(kycStatus === 'not_submitted' || kycStatus === 'rejected') && uiStep === 'form'"
          class="glass rounded-2xl p-lg md:p-xl space-y-xl">

          <!-- 1. Personal Information -->
          <div class="space-y-lg">
            <div class="flex items-center gap-sm">
              <span class="w-6 h-6 rounded-full gold-gradient text-on-primary text-xs font-bold flex items-center justify-center shrink-0">1</span>
              <h2 class="font-display font-bold text-lg text-on-surface uppercase tracking-wide">Personal Information</h2>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">First Name <span class="text-primary">*</span></label>
                <input v-model="form.legalFirstName" placeholder="Enter first name" class="input-field" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Middle Name <span class="normal-case font-normal">(optional)</span></label>
                <input v-model="form.legalMiddleName" placeholder="Enter middle name (optional)" class="input-field" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Last Name <span class="text-primary">*</span></label>
                <input v-model="form.legalLastName" placeholder="Enter last name" class="input-field" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Date of Birth <span class="text-primary">*</span></label>
                <input v-model="form.dateOfBirth" type="date" class="input-field" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Nationality <span class="text-primary">*</span></label>
                <select v-model="form.nationality" class="input-field bg-[#110e07]">
                  <option value="" disabled>Select nationality</option>
                  <option v-for="c in countries" :key="c" :value="c">{{ c }}</option>
                </select>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Gender <span class="normal-case font-normal">(optional)</span></label>
                <div class="grid grid-cols-3 gap-xs">
                  <button type="button" v-for="g in ['male', 'female', 'other']" :key="g" @click="form.gender = form.gender === g ? '' : g"
                    class="py-2.5 rounded-lg text-xs font-bold uppercase tracking-wide border transition-all capitalize"
                    :class="form.gender === g ? 'gold-gradient text-on-primary border-transparent' : 'border-outline-variant text-on-surface-variant hover:border-primary/40'">{{ g }}</button>
                </div>
              </div>
            </div>
          </div>

          <hr class="border-outline-variant/30" />

          <!-- 2. Address Information -->
          <div class="space-y-lg">
            <div class="flex items-center gap-sm">
              <span class="w-6 h-6 rounded-full gold-gradient text-on-primary text-xs font-bold flex items-center justify-center shrink-0">2</span>
              <h2 class="font-display font-bold text-lg text-on-surface uppercase tracking-wide">Address Information</h2>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Country <span class="text-primary">*</span></label>
                <select v-model="form.country" class="input-field bg-[#110e07]">
                  <option value="" disabled>Select country of residence</option>
                  <option v-for="c in countries" :key="c" :value="c">{{ c }}</option>
                </select>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">State / Province <span class="text-primary">*</span></label>
                <input v-model="form.state" placeholder="Enter state or province" class="input-field" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">City <span class="text-primary">*</span></label>
                <input v-model="form.city" placeholder="Enter city" class="input-field" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Zip Code <span class="text-primary">*</span></label>
                <input v-model="form.zip" placeholder="Enter ZIP code" class="input-field" />
              </div>
              <div class="space-y-xs sm:col-span-2">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Street Address <span class="text-primary">*</span></label>
                <input v-model="form.street" placeholder="Enter full street address, building & house number" class="input-field" />
              </div>
              <div class="space-y-xs sm:col-span-2">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Apartment / Suite / Unit <span class="normal-case font-normal">(optional)</span></label>
                <input v-model="form.apartmentUnit" placeholder="Enter apartment, suite, or unit number" class="input-field" />
              </div>
            </div>
          </div>

          <hr class="border-outline-variant/30" />

          <!-- 3. Proof of Identity -->
          <div class="space-y-lg">
            <div class="flex items-center justify-between gap-sm flex-wrap">
              <div class="flex items-center gap-sm">
                <span class="w-6 h-6 rounded-full gold-gradient text-on-primary text-xs font-bold flex items-center justify-center shrink-0">3</span>
                <h2 class="font-display font-bold text-lg text-on-surface uppercase tracking-wide">Proof of Identity</h2>
              </div>
              <span class="text-[10px] text-on-surface-variant uppercase tracking-wider">Government-issued document required</span>
            </div>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Select Document Type <span class="text-primary">*</span></label>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-sm">
                <button type="button" v-for="d in docTypes" :key="d.value" @click="form.idType = d.value"
                  class="text-left p-md rounded-xl border transition-all flex items-start gap-sm"
                  :class="form.idType === d.value ? 'border-primary bg-primary/10' : 'border-outline-variant hover:border-primary/40'">
                  <span class="material-symbols-outlined text-primary">{{ d.icon }}</span>
                  <span class="min-w-0">
                    <p class="font-bold text-sm text-on-surface">{{ d.label }}</p>
                    <p class="text-[10px] text-on-surface-variant">{{ d.sub }}</p>
                  </span>
                </button>
              </div>
            </div>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">ID Number <span class="text-primary">*</span></label>
              <input v-model="form.idNumber" placeholder="Enter the ID / document number" class="input-field" />
            </div>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Front of ID <span class="text-primary">*</span></label>
              <div @click="triggerFileInput('front')"
                @dragover.prevent="dragOver.front = true" @dragleave.prevent="dragOver.front = false"
                @drop.prevent="handleDrop($event, 'idFrontUrl', 'front')"
                class="cursor-pointer border-2 border-dashed rounded-xl p-lg text-center transition-colors relative overflow-hidden"
                :class="form.idFrontUrl ? 'border-primary/50' : dragOver.front ? 'border-primary bg-primary/5' : 'border-outline-variant hover:border-primary/40'">
                <img v-if="form.idFrontUrl" :src="form.idFrontUrl" class="w-full h-36 object-contain rounded-lg mx-auto" />
                <template v-else>
                  <span class="material-symbols-outlined text-3xl text-on-surface-variant block mb-xs">cloud_upload</span>
                  <p class="text-xs text-on-surface">Drag and drop your document here, or <span class="text-primary font-bold">browse files</span></p>
                  <p class="text-[10px] text-on-surface-variant mt-1">Supports high-resolution PNG, JPG, or PDF (Max 8MB)</p>
                </template>
              </div>
              <input type="file" ref="frontFileInput" class="hidden" accept="image/*" @change="e => handleFileInputChange(e, 'idFrontUrl')" />
            </div>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Back of ID <span class="normal-case font-normal">(if applicable)</span></label>
              <div @click="triggerFileInput('back')"
                @dragover.prevent="dragOver.back = true" @dragleave.prevent="dragOver.back = false"
                @drop.prevent="handleDrop($event, 'idBackUrl', 'back')"
                class="cursor-pointer border-2 border-dashed rounded-xl p-md text-center transition-colors relative overflow-hidden"
                :class="form.idBackUrl ? 'border-primary/50' : dragOver.back ? 'border-primary bg-primary/5' : 'border-outline-variant hover:border-primary/40'">
                <img v-if="form.idBackUrl" :src="form.idBackUrl" class="w-full h-24 object-contain rounded-lg mx-auto" />
                <p v-else class="text-xs text-on-surface-variant">Drag and drop, or <span class="text-primary font-bold">browse files</span></p>
              </div>
              <input type="file" ref="backFileInput" class="hidden" accept="image/*" @change="e => handleFileInputChange(e, 'idBackUrl')" />
            </div>
          </div>

          <!-- Actions -->
          <div class="flex flex-col-reverse sm:flex-row justify-between items-center gap-md pt-md">
            <button type="button" @click="saveDraft" class="btn-ghost w-full sm:w-auto">Save Draft</button>
            <button type="button" @click="continueToReview"
              class="btn-primary w-full sm:w-auto flex items-center justify-center gap-sm">
              Continue to Review &amp; Submit
              <span class="material-symbols-outlined text-lg">arrow_forward</span>
            </button>
          </div>
        </section>

        <!-- Review step -->
        <section v-else-if="(kycStatus === 'not_submitted' || kycStatus === 'rejected') && uiStep === 'review'"
          class="glass rounded-2xl p-lg md:p-xl space-y-lg">
          <div class="flex items-center gap-sm">
            <span class="material-symbols-outlined text-primary">fact_check</span>
            <h2 class="font-display font-bold text-xl text-on-surface">Review Your Information</h2>
          </div>
          <p class="text-xs text-on-surface-variant">Please confirm everything below is correct before submitting for VIP approval.</p>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-md text-sm bg-surface-container-low rounded-xl p-md">
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Legal Name</p>
              <p class="text-on-surface font-semibold">{{ form.legalFirstName }} {{ form.legalMiddleName }} {{ form.legalLastName }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Date of Birth</p>
              <p class="text-on-surface font-semibold">{{ formatDate(form.dateOfBirth) }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Nationality</p>
              <p class="text-on-surface font-semibold">{{ form.nationality }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Gender</p>
              <p class="text-on-surface font-semibold capitalize">{{ form.gender || 'Not specified' }}</p>
            </div>
            <div class="sm:col-span-2">
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Address</p>
              <p class="text-on-surface font-semibold">{{ form.street }}{{ form.apartmentUnit ? ', ' + form.apartmentUnit : '' }}, {{ form.city }}, {{ form.state }} {{ form.zip }}, {{ form.country }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">ID Type</p>
              <p class="text-on-surface font-semibold">{{ docTypes.find(d => d.value === form.idType)?.label }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">ID Number</p>
              <p class="text-on-surface font-semibold font-mono">{{ form.idNumber }}</p>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-md">
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold mb-xs">Front of ID</p>
              <img :src="form.idFrontUrl" class="w-full h-28 object-contain rounded-lg border border-outline-variant/30" />
            </div>
            <div v-if="form.idBackUrl">
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold mb-xs">Back of ID</p>
              <img :src="form.idBackUrl" class="w-full h-28 object-contain rounded-lg border border-outline-variant/30" />
            </div>
          </div>

          <p class="text-[10px] text-on-surface-variant leading-relaxed">
            Your information is used solely to verify your identity before processing withdrawals and is kept secure and confidential.
          </p>

          <div class="flex flex-col-reverse sm:flex-row justify-between items-center gap-md pt-sm">
            <button type="button" @click="uiStep = 'form'" class="btn-ghost w-full sm:w-auto flex items-center justify-center gap-sm">
              <span class="material-symbols-outlined text-lg">arrow_back</span> Back &amp; Edit
            </button>
            <button type="button" @click="submitKyc" :disabled="submitting"
              class="btn-primary w-full sm:w-auto flex items-center justify-center gap-sm disabled:opacity-50">
              <LoadingSpinner v-if="submitting" size="sm" color="#ffffff" />
              <span>{{ submitting ? 'Submitting...' : (kycStatus === 'rejected' ? 'Confirm & Resubmit' : 'Confirm & Submit') }}</span>
            </button>
          </div>
        </section>

        <!-- Submitted summary (pending or approved) -->
        <section v-else-if="submission" class="glass rounded-2xl p-lg md:p-xl space-y-md">
          <h2 class="font-display font-semibold text-xl text-on-surface">Submitted Information</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-md text-sm">
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Legal Name</p>
              <p class="text-on-surface font-semibold">{{ submission.legalFirstName }} {{ submission.legalMiddleName }} {{ submission.legalLastName }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Date of Birth</p>
              <p class="text-on-surface font-semibold">{{ formatDate(submission.dateOfBirth) }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Nationality</p>
              <p class="text-on-surface font-semibold">{{ submission.nationality || '—' }}</p>
            </div>
            <div class="sm:col-span-2">
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Address</p>
              <p class="text-on-surface font-semibold">{{ submission.address?.street }}{{ submission.address?.apartmentUnit ? ', ' + submission.address.apartmentUnit : '' }}, {{ submission.address?.city }}, {{ submission.address?.state }} {{ submission.address?.zip }}, {{ submission.address?.country }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">ID Type</p>
              <p class="text-on-surface font-semibold">{{ formatIdType(submission.idType) }}</p>
            </div>
            <div>
              <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Submitted</p>
              <p class="text-on-surface font-semibold">{{ formatDate(submission.createdAt) }}</p>
            </div>
          </div>
        </section>

        <!-- Trust badges -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-md mt-xl">
          <div class="glass rounded-xl p-md flex items-start gap-sm">
            <span class="material-symbols-outlined text-primary">encrypted</span>
            <div>
              <p class="font-bold text-xs text-on-surface">Bank-Grade Encryption</p>
              <p class="text-[10px] text-on-surface-variant mt-0.5">All data encrypted with TLS 1.3 &amp; AES-256 VIP standards.</p>
            </div>
          </div>
          <div class="glass rounded-xl p-md flex items-start gap-sm">
            <span class="material-symbols-outlined text-primary">bolt</span>
            <div>
              <p class="font-bold text-xs text-on-surface">Fast Review</p>
              <p class="text-[10px] text-on-surface-variant mt-0.5">VIP submissions are prioritized and reviewed quickly.</p>
            </div>
          </div>
          <div class="glass rounded-xl p-md flex items-start gap-sm">
            <span class="material-symbols-outlined text-primary">verified_user</span>
            <div>
              <p class="font-bold text-xs text-on-surface">GDPR &amp; VIP Privacy</p>
              <p class="text-[10px] text-on-surface-variant mt-0.5">Strict confidentiality guaranteed for all elite players.</p>
            </div>
          </div>
        </div>
      </template>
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
import { COUNTRIES } from '@/constants/countries'

const auth = useAuthStore()
const ui = useUiStore()
const countries = COUNTRIES

const DRAFT_KEY = 'uptownslots_kyc_draft'

const loading = ref(true)
const submitting = ref(false)
const kycStatus = ref('not_submitted')
const submission = ref(null)
const uiStep = ref('form') // 'form' | 'review'

const frontFileInput = ref(null)
const backFileInput = ref(null)
const dragOver = ref({ front: false, back: false })

const docTypes = [
  { value: 'passport', label: 'Passport', sub: 'Photo page clearly visible', icon: 'flight' },
  { value: 'national_id', label: 'National ID Card', sub: 'Front and back sides', icon: 'badge' },
  { value: 'drivers_license', label: "Driver's License", sub: 'Valid & unexpired copy', icon: 'directions_car' }
]

const form = ref({
  legalFirstName: '',
  legalMiddleName: '',
  legalLastName: '',
  dateOfBirth: '',
  nationality: '',
  gender: '',
  street: '',
  apartmentUnit: '',
  city: '',
  state: '',
  zip: '',
  country: 'United States',
  idType: 'passport',
  idNumber: '',
  idFrontUrl: '',
  idBackUrl: ''
})

const stepperItems = computed(() => {
  const inReview = (kycStatus.value === 'not_submitted' || kycStatus.value === 'rejected') && uiStep.value === 'review'
  const isPending = kycStatus.value === 'pending'
  const isApproved = kycStatus.value === 'approved'
  const atStep4 = inReview || isPending || isApproved

  return [
    { n: 1, label: 'Personal Info', sub: atStep4 ? 'Done' : 'In Progress', state: atStep4 ? 'done' : 'active' },
    { n: 2, label: 'Address', sub: atStep4 ? 'Done' : 'Next', state: atStep4 ? 'done' : 'upcoming' },
    { n: 3, label: 'Documents', sub: atStep4 ? 'Done' : 'Upload', state: atStep4 ? 'done' : 'upcoming' },
    { n: 4, label: 'Review', sub: isApproved ? 'Approved' : isPending ? 'In Review' : inReview ? 'Ready' : 'Approval', state: isApproved ? 'done' : atStep4 ? 'active' : 'upcoming' }
  ]
})

const statusIcon = computed(() => ({
  pending: 'hourglass_top',
  approved: 'verified',
  rejected: 'cancel'
}[kycStatus.value]))

const statusBannerClass = computed(() => ({
  pending: 'border border-secondary/30 bg-secondary/5 text-secondary',
  approved: 'border border-green-500/30 bg-green-500/5 text-green-400',
  rejected: 'border border-error/30 bg-error/5 text-error'
}[kycStatus.value]))

const statusTitle = computed(() => ({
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

onMounted(() => {
  fetchStatus().then(() => {
    if (kycStatus.value === 'not_submitted') loadDraft()
  })
})

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return
    const draft = JSON.parse(raw)
    form.value = { ...form.value, ...draft }
  } catch (e) { /* ignore corrupt draft */ }
}

function saveDraft() {
  const { idFrontUrl, idBackUrl, ...rest } = form.value
  localStorage.setItem(DRAFT_KEY, JSON.stringify(rest))
  ui.info('Draft saved on this device.')
}

function triggerFileInput(which) {
  if (which === 'front') frontFileInput.value?.click()
  else backFileInput.value?.click()
}

function processFile(file, field) {
  if (file.size > 8 * 1024 * 1024) {
    ui.error('Image must be less than 8MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => { form.value[field] = e.target.result }
  reader.readAsDataURL(file)
}

function handleFileInputChange(event, field) {
  const file = event.target.files[0]
  if (file) processFile(file, field)
}

function handleDrop(event, field, which) {
  dragOver.value[which] = false
  const file = event.dataTransfer.files[0]
  if (file) processFile(file, field)
}

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

function formatIdType(type) {
  return docTypes.find(d => d.value === type)?.label || type
}

function continueToReview() {
  const missing = []
  if (!form.value.legalFirstName.trim()) missing.push('First Name')
  if (!form.value.legalLastName.trim()) missing.push('Last Name')
  if (!form.value.dateOfBirth) missing.push('Date of Birth')
  if (!form.value.nationality) missing.push('Nationality')
  if (!form.value.street.trim()) missing.push('Street Address')
  if (!form.value.city.trim()) missing.push('City')
  if (!form.value.state.trim()) missing.push('State / Province')
  if (!form.value.zip.trim()) missing.push('Zip Code')
  if (!form.value.country) missing.push('Country')
  if (!form.value.idNumber.trim()) missing.push('ID Number')
  if (!form.value.idFrontUrl) missing.push('Front of ID photo')
  if (missing.length) {
    ui.warning(`Please complete: ${missing.join(', ')}.`)
    return
  }
  const dob = new Date(form.value.dateOfBirth)
  const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
  if (isNaN(dob.getTime()) || age < 18) {
    ui.warning('You must be at least 18 years old to verify your identity.')
    return
  }
  uiStep.value = 'review'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function submitKyc() {
  submitting.value = true
  try {
    await api.post('/kyc/submit', form.value)
    ui.success('Verification submitted! We\'ll review it shortly.')
    localStorage.removeItem(DRAFT_KEY)
    uiStep.value = 'form'
    await fetchStatus()
    await auth.fetchMe()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to submit verification.')
  } finally {
    submitting.value = false
  }
}
</script>
