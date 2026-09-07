<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Site Branding</h1>
      <p class="text-on-surface-variant text-base md:text-lg mt-1">
        Controls this deployment's public identity -- site name, logo, and email branding. No redeploy needed; changes apply immediately.
      </p>
    </div>

    <div class="max-w-2xl space-y-lg">
      <!-- Logo -->
      <div class="card p-lg space-y-md">
        <h3 class="font-display font-bold text-lg text-on-surface">Logo</h3>
        <div class="flex items-center gap-lg">
          <div class="w-20 h-20 rounded-xl bg-surface-container-low border border-outline-variant flex items-center justify-center overflow-hidden flex-shrink-0">
            <img v-if="form.logoUrl" :src="form.logoUrl" alt="Logo preview" class="w-full h-full object-contain" />
            <span v-else class="material-symbols-outlined text-3xl text-on-surface-variant">image</span>
          </div>
          <div class="space-y-xs">
            <label class="btn-secondary text-xs py-2 px-4 cursor-pointer inline-block">
              UPLOAD NEW LOGO
              <input type="file" accept="image/*" class="hidden" @change="handleLogoUpload" />
            </label>
            <p class="text-[10px] text-on-surface-variant">PNG or SVG recommended, under 2MB.</p>
          </div>
        </div>
      </div>

      <!-- Identity -->
      <div class="card p-lg space-y-md">
        <h3 class="font-display font-bold text-lg text-on-surface">Identity</h3>
        <div class="space-y-xs">
          <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Site Name</label>
          <input v-model="form.siteName" placeholder="e.g. Uptown Slots" class="input-field" />
        </div>
        <div class="space-y-xs">
          <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Tagline</label>
          <input v-model="form.tagline" placeholder="e.g. Elite Nightlife Gaming" class="input-field" />
        </div>
        <div class="space-y-xs">
          <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Meta Description</label>
          <textarea v-model="form.metaDescription" rows="3" placeholder="Shown in search engine results and social share previews"
            class="input-field resize-none"></textarea>
        </div>
      </div>

      <!-- Email -->
      <div class="card p-lg space-y-md">
        <h3 class="font-display font-bold text-lg text-on-surface">Support</h3>
        <div class="space-y-xs">
          <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Support Email</label>
          <input v-model="form.supportEmail" type="email" placeholder="support@yourdomain.com" class="input-field" />
        </div>
      </div>

      <button
        @click="saveSettings"
        :disabled="saving"
        class="w-full btn-primary font-display font-bold py-md rounded-xl flex items-center justify-center gap-2 cursor-pointer"
      >
        <LoadingSpinner v-if="saving" size="sm" color="#ffffff" />
        <span>{{ saving ? 'SAVING...' : 'SAVE CHANGES' }}</span>
      </button>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

const ui = useUiStore()
const saving = ref(false)

const form = ref({
  siteName: '',
  tagline: '',
  logoUrl: '',
  metaDescription: '',
  supportEmail: ''
})

onMounted(async () => {
  ui.startLoading('Loading Settings...')
  try {
    const { data } = await api.get('/settings')
    form.value = { ...form.value, ...data.data }
  } catch (e) {
    ui.error('Failed to load site settings')
  } finally {
    ui.stopLoading()
  }
})

function handleLogoUpload(event) {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 2 * 1024 * 1024) {
    ui.error('Logo must be less than 2MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => {
    form.value.logoUrl = e.target.result // base64 -- uploaded to Cloudinary on save
  }
  reader.readAsDataURL(file)
}

async function saveSettings() {
  if (!form.value.siteName.trim()) {
    ui.warning('Site name cannot be empty')
    return
  }
  saving.value = true
  try {
    const { data } = await api.patch('/settings', form.value)
    form.value = { ...form.value, ...data.data }
    ui.success('Branding updated')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to save settings')
  } finally {
    saving.value = false
  }
}
</script>
