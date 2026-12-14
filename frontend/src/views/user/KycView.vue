<template>
  <AppLayout>
    <div class="max-w-3xl mx-auto">
      <!-- Header -->
      <header class="text-center mb-xl">
        <h1 class="font-display font-bold text-4xl md:text-5xl text-gradient-gold">KYC Verification</h1>
        <p class="text-on-surface-variant text-sm md:text-base mt-sm max-w-xl mx-auto">
          Complete your identity verification to unlock full access.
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
        <!-- Hidden on the review step: once a rejected player has edited and
             moved on to Review & Submit, this still-visible "Rejected" banner
             reads as if the brand-new submission they're about to send was
             already rejected, not the old one they're replacing. -->
        <section v-if="kycStatus !== 'not_submitted' && uiStep !== 'review'" class="glass rounded-xl p-lg flex items-center gap-md mb-lg"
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
                <input v-model="form.legalFirstName" @input="errors.legalFirstName = ''" :ref="el => fieldRefs.legalFirstName = el"
                  placeholder="Enter first name" class="input-field" :class="errors.legalFirstName ? '!border-error' : ''" />
                <p v-if="errors.legalFirstName" class="text-error text-xs mt-1">{{ errors.legalFirstName }}</p>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Middle Name <span class="normal-case font-normal">(optional)</span></label>
                <input v-model="form.legalMiddleName" @input="errors.legalMiddleName = ''" :ref="el => fieldRefs.legalMiddleName = el"
                  placeholder="Enter middle name (optional)" class="input-field" :class="errors.legalMiddleName ? '!border-error' : ''" />
                <p v-if="errors.legalMiddleName" class="text-error text-xs mt-1">{{ errors.legalMiddleName }}</p>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Last Name <span class="text-primary">*</span></label>
                <input v-model="form.legalLastName" @input="errors.legalLastName = ''" :ref="el => fieldRefs.legalLastName = el"
                  placeholder="Enter last name" class="input-field" :class="errors.legalLastName ? '!border-error' : ''" />
                <p v-if="errors.legalLastName" class="text-error text-xs mt-1">{{ errors.legalLastName }}</p>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Date of Birth <span class="text-primary">*</span></label>
                <input v-model="form.dateOfBirth" @input="errors.dateOfBirth = ''" :ref="el => fieldRefs.dateOfBirth = el"
                  type="date" class="input-field" :class="errors.dateOfBirth ? '!border-error' : ''" />
                <p v-if="errors.dateOfBirth" class="text-error text-xs mt-1">{{ errors.dateOfBirth }}</p>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Nationality <span class="text-primary">*</span></label>
                <div class="relative">
                  <select v-model="form.nationality" @change="errors.nationality = ''"
                    :ref="el => fieldRefs.nationality = el"
                    class="input-field appearance-none pr-10" :class="errors.nationality ? '!border-error' : ''">
                    <option value="" disabled>Select nationality</option>
                    <option v-for="c in countries" :key="c" :value="c">{{ c }}</option>
                  </select>
                  <span class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant text-lg">expand_more</span>
                </div>
                <p v-if="errors.nationality" class="text-error text-xs mt-1">{{ errors.nationality }}</p>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Gender <span class="normal-case font-normal">(optional)</span></label>
                <div class="relative">
                  <select v-model="form.gender" class="input-field appearance-none pr-10">
                    <option value="">Select gender</option>
                    <option v-for="g in ['male', 'female', 'other']" :key="g" :value="g" class="capitalize">{{ g.charAt(0).toUpperCase() + g.slice(1) }}</option>
                  </select>
                  <span class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant text-lg">expand_more</span>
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
                <div class="relative">
                  <select v-model="form.country" @change="errors.country = ''" :ref="el => fieldRefs.country = el"
                    class="input-field appearance-none pr-10" :class="errors.country ? '!border-error' : ''">
                    <option value="" disabled>Select country of residence</option>
                    <option v-for="c in countries" :key="c" :value="c">{{ c }}</option>
                  </select>
                  <span class="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant text-lg">expand_more</span>
                </div>
                <p v-if="errors.country" class="text-error text-xs mt-1">{{ errors.country }}</p>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">State / Province <span class="text-primary">*</span></label>
                <input v-model="form.state" @input="errors.state = ''" :ref="el => fieldRefs.state = el"
                  placeholder="Enter state or province" class="input-field" :class="errors.state ? '!border-error' : ''" />
                <p v-if="errors.state" class="text-error text-xs mt-1">{{ errors.state }}</p>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">City <span class="text-primary">*</span></label>
                <input v-model="form.city" @input="errors.city = ''" :ref="el => fieldRefs.city = el"
                  placeholder="Enter city" class="input-field" :class="errors.city ? '!border-error' : ''" />
                <p v-if="errors.city" class="text-error text-xs mt-1">{{ errors.city }}</p>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Zip Code <span class="text-primary">*</span></label>
                <input v-model="form.zip" @input="errors.zip = ''" :ref="el => fieldRefs.zip = el"
                  placeholder="Enter ZIP code" class="input-field" :class="errors.zip ? '!border-error' : ''" />
                <p v-if="errors.zip" class="text-error text-xs mt-1">{{ errors.zip }}</p>
              </div>
              <div class="space-y-xs sm:col-span-2">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Street Address <span class="text-primary">*</span></label>
                <input v-model="form.street" @input="errors.street = ''" :ref="el => fieldRefs.street = el"
                  placeholder="Enter full street address, building & house number" class="input-field" :class="errors.street ? '!border-error' : ''" />
                <p v-if="errors.street" class="text-error text-xs mt-1">{{ errors.street }}</p>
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
              <input v-model="form.idNumber" @input="errors.idNumber = ''" :ref="el => fieldRefs.idNumber = el"
                placeholder="Enter the ID / document number" class="input-field" :class="errors.idNumber ? '!border-error' : ''" />
              <p v-if="errors.idNumber" class="text-error text-xs mt-1">{{ errors.idNumber }}</p>
            </div>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Front of ID <span class="text-primary">*</span></label>
              <div @click="triggerFileInput('front')" :ref="el => fieldRefs.idFrontUrl = el"
                @dragover.prevent="dragOver.front = true" @dragleave.prevent="dragOver.front = false"
                @drop.prevent="handleDrop($event, 'idFrontUrl', 'front')"
                class="cursor-pointer border-2 border-dashed rounded-xl p-lg text-center transition-colors relative overflow-hidden"
                :class="form.idFrontUrl ? 'border-primary/50' : errors.idFrontUrl ? '!border-error' : dragOver.front ? 'border-primary bg-primary/5' : 'border-outline-variant hover:border-primary/40'">
                <template v-if="form.idFrontUrl">
                  <img :src="form.idFrontUrl" class="w-full h-36 object-contain rounded-lg mx-auto" />
                  <button type="button" @click.stop="removeDocument('idFrontUrl', 'front')"
                    class="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 hover:bg-error text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Remove uploaded document">
                    <span class="material-symbols-outlined text-base">close</span>
                  </button>
                  <p class="text-[10px] text-on-surface-variant mt-xs">Click image to replace, or use the ✕ to remove.</p>
                </template>
                <template v-else>
                  <span class="material-symbols-outlined text-3xl text-on-surface-variant block mb-xs">cloud_upload</span>
                  <p class="text-xs text-on-surface">Drag and drop your document here, or <span class="text-primary font-bold">browse files</span></p>
                  <p class="text-[10px] text-on-surface-variant mt-1">Supports high-resolution PNG, JPG, or PDF (Max 10MB)</p>
                </template>
              </div>
              <p v-if="errors.idFrontUrl" class="text-error text-xs mt-1">{{ errors.idFrontUrl }}</p>
              <input type="file" ref="frontFileInput" class="hidden" accept="image/*" @change="e => handleFileInputChange(e, 'idFrontUrl')" />
            </div>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Back of ID <span class="text-primary">*</span></label>
              <div @click="triggerFileInput('back')" :ref="el => fieldRefs.idBackUrl = el"
                @dragover.prevent="dragOver.back = true" @dragleave.prevent="dragOver.back = false"
                @drop.prevent="handleDrop($event, 'idBackUrl', 'back')"
                class="cursor-pointer border-2 border-dashed rounded-xl p-md text-center transition-colors relative overflow-hidden"
                :class="form.idBackUrl ? 'border-primary/50' : errors.idBackUrl ? '!border-error' : dragOver.back ? 'border-primary bg-primary/5' : 'border-outline-variant hover:border-primary/40'">
                <template v-if="form.idBackUrl">
                  <img :src="form.idBackUrl" class="w-full h-24 object-contain rounded-lg mx-auto" />
                  <button type="button" @click.stop="removeDocument('idBackUrl', 'back')"
                    class="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 hover:bg-error text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Remove uploaded document">
                    <span class="material-symbols-outlined text-base">close</span>
                  </button>
                </template>
                <p v-else class="text-xs text-on-surface-variant">Drag and drop, or <span class="text-primary font-bold">browse files</span></p>
              </div>
              <p v-if="errors.idBackUrl" class="text-error text-xs mt-1">{{ errors.idBackUrl }}</p>
              <input type="file" ref="backFileInput" class="hidden" accept="image/*" @change="e => handleFileInputChange(e, 'idBackUrl')" />
            </div>
          </div>

          <!-- Actions -->
          <div class="flex justify-end pt-md">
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
          <p class="text-xs text-on-surface-variant">Please confirm everything below is correct before submitting for approval.</p>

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
              <p class="text-[10px] text-on-surface-variant mt-0.5">All data encrypted with TLS 1.3 &amp; AES-256 standards.</p>
            </div>
          </div>
          <div class="glass rounded-xl p-md flex items-start gap-sm">
            <span class="material-symbols-outlined text-primary">bolt</span>
            <div>
              <p class="font-bold text-xs text-on-surface">Fast Review</p>
              <p class="text-[10px] text-on-surface-variant mt-0.5">Submissions are prioritized and reviewed quickly.</p>
            </div>
          </div>
          <div class="glass rounded-xl p-md flex items-start gap-sm">
            <span class="material-symbols-outlined text-primary">verified_user</span>
            <div>
              <p class="font-bold text-xs text-on-surface">GDPR &amp; Privacy</p>
              <p class="text-[10px] text-on-surface-variant mt-0.5">Strict confidentiality guaranteed for all players.</p>
            </div>
          </div>
        </div>
      </template>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { useNotificationsStore } from '@/store/notifications'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import { COUNTRIES } from '@/constants/countries'

const auth = useAuthStore()
const ui = useUiStore()
const notifications = useNotificationsStore()
const countries = COUNTRIES

const loading = ref(true)
const submitting = ref(false)
const kycStatus = ref('not_submitted')
const submission = ref(null)
const uiStep = ref('form') // 'form' | 'review'

const frontFileInput = ref(null)
const backFileInput = ref(null)
const dragOver = ref({ front: false, back: false })
const errors = ref({})
const fieldRefs = ref({})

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
      ? `Reason: ${submission.value.rejectionReason.trim().replace(/\.+$/, '')}. Please review and resubmit below.`
      : 'Please review and resubmit your information below.'
  }
  return {
    pending: 'Your submission is being reviewed. This usually takes under 24 hours.',
    approved: 'Your identity is verified.'
  }[kycStatus.value]
})

async function fetchStatus() {
  loading.value = true
  try {
    const { data } = await api.get('/kyc/status')
    const previousStatus = kycStatus.value
    kycStatus.value = data.data.kycStatus
    submission.value = data.data.submission
    // If a live update (or a fresh load) finds us rejected, make sure the
    // resubmission form is what's showing -- not a stale review/summary
    // view left over from before the rejection came in.
    if (kycStatus.value === 'rejected' && previousStatus !== 'rejected') {
      uiStep.value = 'form'
    }
  } catch (e) {
    console.error('Failed to load KYC status', e)
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  ui.startLoading('Loading verification status...')
  try {
    await fetchStatus()
  } finally {
    ui.stopLoading()
  }
})

// The notifications store already receives kyc_approved/kyc_rejected pushes
// over the live socket connection -- react immediately instead of making
// the player refresh the page to see the new status (and, if rejected, to
// be able to resubmit at all).
watch(() => notifications.items[0], (newest) => {
  if (!newest) return
  if (newest.type === 'kyc_approved' || newest.type === 'kyc_rejected') {
    fetchStatus()
    auth.fetchMe()
  }
})

function triggerFileInput(which) {
  if (which === 'front') frontFileInput.value?.click()
  else backFileInput.value?.click()
}

function processFile(file, field) {
  // The file picker's accept="image/*" only constrains what the OS dialog
  // shows -- drag-and-drop bypasses it entirely, so this is the one place
  // that actually guards against a non-image file reaching either path.
  if (!file.type.startsWith('image/')) {
    ui.error('Please upload an image file (JPG, PNG, etc.)')
    return
  }
  if (file.size > 10 * 1024 * 1024) {
    ui.error('Image must be less than 10MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => {
    form.value[field] = e.target.result
    if (errors.value[field]) errors.value[field] = ''
  }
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

function removeDocument(field, which) {
  form.value[field] = ''
  // Clears the <input type="file">'s own value too -- otherwise re-selecting
  // the exact same file after removing it wouldn't fire 'change' at all,
  // since the browser only fires it on an actual value change.
  const input = which === 'front' ? frontFileInput.value : backFileInput.value
  if (input) input.value = ''
}

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

function formatIdType(type) {
  return docTypes.find(d => d.value === type)?.label || type
}

// Order matters: this is the order fields are scrolled to when more than
// one is invalid, so it should follow the form's visual top-to-bottom flow.
const FIELD_ORDER = ['legalFirstName', 'legalMiddleName', 'legalLastName', 'dateOfBirth', 'nationality', 'country', 'state', 'city', 'zip', 'street', 'idNumber', 'idFrontUrl', 'idBackUrl']

// Letters (incl. accented), spaces, hyphens, and apostrophes only -- catches
// stray digits/symbols without rejecting real names like "Mary-Jane O'Neil".
const NAME_RE = /^[\p{L}][\p{L}\s'-]*$/u
// Most non-US postal codes mix letters and digits (e.g. Canada "A1A 1A1",
// UK "SW1A 1AA") -- only US has a fixed digits-only format, so that's the
// one case this can actually validate strictly without false-rejecting a
// real address from a player anywhere else.
const US_ZIP_RE = /^\d{5}(-\d{4})?$/
const GENERIC_POSTAL_RE = /^[A-Za-z0-9][A-Za-z0-9\s-]{1,9}$/

function continueToReview() {
  const next = {}
  if (!form.value.legalFirstName.trim()) {
    next.legalFirstName = 'First name is required.'
  } else if (!NAME_RE.test(form.value.legalFirstName.trim())) {
    next.legalFirstName = 'First name can only contain letters.'
  }
  if (!form.value.legalLastName.trim()) {
    next.legalLastName = 'Last name is required.'
  } else if (!NAME_RE.test(form.value.legalLastName.trim())) {
    next.legalLastName = 'Last name can only contain letters.'
  }
  if (form.value.legalMiddleName.trim() && !NAME_RE.test(form.value.legalMiddleName.trim())) {
    next.legalMiddleName = 'Middle name can only contain letters.'
  }
  if (!form.value.dateOfBirth) {
    next.dateOfBirth = 'Date of birth is required.'
  } else {
    const dob = new Date(form.value.dateOfBirth)
    const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
    if (isNaN(dob.getTime()) || age < 18) next.dateOfBirth = 'You must be at least 18 years old to verify your identity.'
  }
  if (!form.value.nationality) next.nationality = 'Please select your nationality.'
  if (!form.value.country) next.country = 'Please select your country of residence.'
  if (!form.value.state.trim()) {
    next.state = 'State / province is required.'
  } else if (/^\d+$/.test(form.value.state.trim())) {
    next.state = 'Please enter a valid state or province.'
  }
  if (!form.value.city.trim()) {
    next.city = 'City is required.'
  } else if (/^\d+$/.test(form.value.city.trim())) {
    next.city = 'Please enter a valid city.'
  }
  if (!form.value.zip.trim()) {
    next.zip = 'ZIP code is required.'
  } else {
    const zip = form.value.zip.trim()
    const isValid = form.value.country === 'United States' ? US_ZIP_RE.test(zip) : GENERIC_POSTAL_RE.test(zip)
    if (!isValid) next.zip = form.value.country === 'United States' ? 'Enter a valid 5-digit US ZIP code.' : 'Please enter a valid postal code.'
  }
  if (!form.value.street.trim()) next.street = 'Street address is required.'
  if (!form.value.idNumber.trim()) {
    next.idNumber = 'ID number is required.'
  } else if (!/^[A-Za-z0-9\s-]{4,30}$/.test(form.value.idNumber.trim())) {
    next.idNumber = 'Enter a valid ID number (4-30 letters/numbers).'
  }
  if (!form.value.idFrontUrl) next.idFrontUrl = 'Please upload the front of your ID.'
  if (!form.value.idBackUrl) next.idBackUrl = 'Please upload the back of your ID.'

  errors.value = next
  const firstInvalid = FIELD_ORDER.find(key => next[key])
  if (firstInvalid) {
    const el = fieldRefs.value[firstInvalid]
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el?.focus?.()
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
    errors.value = {}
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
