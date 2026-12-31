<template>
  <AppLayout>
    <div class="max-w-2xl mx-auto">
      <header class="text-center mb-xl">
        <h1 class="font-display font-bold text-4xl md:text-5xl text-gradient-gold">Suggestion Box</h1>
        <p class="text-on-surface-variant text-sm md:text-base mt-sm max-w-xl mx-auto">
          Share an idea or report a bug. An approved suggestion earns you a free spin.
        </p>
      </header>

      <div v-if="loading" class="flex flex-col items-center justify-center py-20">
        <LoadingSpinner size="lg" color="#ffd700" />
      </div>

      <template v-else>
        <!-- Pending / resolved status banner -->
        <section v-if="submission && submission.status === 'pending'" class="glass rounded-xl p-lg flex items-center gap-md mb-lg border border-secondary/30 bg-secondary/5">
          <span class="material-symbols-outlined text-3xl shrink-0 text-secondary">schedule</span>
          <div class="min-w-0">
            <p class="font-display font-bold text-lg text-on-surface">Awaiting Review</p>
            <p class="text-sm text-on-surface-variant mt-0.5">
              Your {{ submission.type === 'suggestion' ? 'suggestion' : 'report' }} is pending review. You can submit another once it's resolved.
            </p>
          </div>
        </section>

        <template v-else>
          <section v-if="submission && submission.status === 'approved' && submission.rewardGranted" class="glass rounded-xl p-lg flex items-center gap-md mb-lg border border-primary/30 bg-primary/5">
            <span class="material-symbols-outlined text-3xl shrink-0 text-primary" style="font-variation-settings:'FILL' 1">casino</span>
            <div class="min-w-0">
              <p class="font-display font-bold text-lg text-on-surface">You Earned a Free Spin!</p>
              <p class="text-sm text-on-surface-variant mt-0.5">Your last suggestion was approved. Head to the Spin Wheel to use it.</p>
            </div>
          </section>
          <section v-else-if="submission && submission.status === 'rejected'" class="glass rounded-xl p-lg flex items-center gap-md mb-lg border border-error/30 bg-error/5">
            <span class="material-symbols-outlined text-3xl shrink-0 text-error">info</span>
            <div class="min-w-0">
              <p class="font-display font-bold text-lg text-on-surface">Last Submission Reviewed</p>
              <p class="text-sm text-on-surface-variant mt-0.5">{{ submission.rejectionReason || "It wasn't approved this time. Feel free to submit another." }}</p>
            </div>
          </section>

          <!-- Submission form -->
          <section class="glass rounded-2xl p-lg md:p-xl space-y-lg">
            <div class="flex gap-xs">
              <button type="button" @click="form.type = 'suggestion'"
                :class="['flex-1 py-sm rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors', form.type === 'suggestion' ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant']">
                Suggestion
              </button>
              <button type="button" @click="form.type = 'complaint_bug'"
                :class="['flex-1 py-sm rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors', form.type === 'complaint_bug' ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant']">
                Complaint / Bug
              </button>
            </div>
            <p class="text-xs text-on-surface-variant">
              <template v-if="form.type === 'suggestion'">Got an idea to improve the site? An approved suggestion earns you a free spin.</template>
              <template v-else>Something broken, or an issue with your account? Let us know -- this won't earn a spin, but we'll look into it.</template>
            </p>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Title</label>
              <input v-model="form.title" maxlength="150"
                :placeholder="form.type === 'suggestion' ? 'Short summary of your idea' : 'Short summary of the issue'"
                class="input-field w-full" />
            </div>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Description</label>
              <textarea v-model="form.message" rows="5" maxlength="2000"
                :placeholder="form.type === 'suggestion' ? 'What would make Fortune Palace better?' : 'What happened, and when?'"
                class="input-field w-full"></textarea>
              <p class="text-[10px] text-on-surface-variant text-right">{{ form.message.length }}/2000</p>
            </div>

            <div class="space-y-xs">
              <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Screenshot (optional)</label>
              <div @click="triggerFileInput" @dragover.prevent="dragOver = true" @dragleave.prevent="dragOver = false"
                @drop.prevent="handleDrop"
                class="cursor-pointer border-2 border-dashed rounded-xl p-lg text-center transition-colors relative overflow-hidden"
                :class="form.imageUrl ? 'border-primary/50' : dragOver ? 'border-primary bg-primary/5' : 'border-outline-variant hover:border-primary/40'">
                <template v-if="form.imageUrl">
                  <img :src="form.imageUrl" class="w-full h-40 object-contain rounded-lg mx-auto" />
                  <button type="button" @click.stop="removeImage"
                    class="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 hover:bg-error text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Remove uploaded image">
                    <span class="material-symbols-outlined text-base">close</span>
                  </button>
                </template>
                <template v-else>
                  <span class="material-symbols-outlined text-3xl text-on-surface-variant block mb-xs">cloud_upload</span>
                  <p class="text-xs text-on-surface">Drag and drop an image here, or <span class="text-primary font-bold">browse files</span></p>
                  <p class="text-[10px] text-on-surface-variant mt-1">PNG or JPG (Max 10MB)</p>
                </template>
              </div>
              <input type="file" ref="imageFileInput" class="hidden" accept="image/*" @change="handleFileInputChange" />
            </div>

            <button type="button" @click="submit" :disabled="submitting || !form.title.trim() || !form.message.trim()"
              class="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-50">
              <LoadingSpinner v-if="submitting" class="w-4 h-4" />
              {{ submitting ? 'Submitting...' : 'Submit' }}
            </button>
          </section>
        </template>
      </template>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'

const ui = useUiStore()

const loading = ref(true)
const submitting = ref(false)
const submission = ref(null)
const form = ref({ type: 'suggestion', title: '', message: '', imageUrl: '' })
const imageFileInput = ref(null)
const dragOver = ref(false)

async function fetchMine() {
  loading.value = true
  try {
    const { data } = await api.get('/suggestions/mine')
    submission.value = data.data.submission
  } catch (e) {
    ui.error('Failed to load your submissions')
  } finally {
    loading.value = false
  }
}

async function submit() {
  if (!form.value.title.trim() || !form.value.message.trim()) return
  submitting.value = true
  try {
    await api.post('/suggestions', {
      type: form.value.type,
      title: form.value.title.trim(),
      message: form.value.message.trim(),
      imageUrl: form.value.imageUrl || undefined
    })
    ui.success('Submitted! We\'ll review it shortly.')
    form.value.title = ''
    form.value.message = ''
    removeImage()
    await fetchMine()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to submit')
  } finally {
    submitting.value = false
  }
}

function triggerFileInput() {
  imageFileInput.value?.click()
}

function processImageFile(file) {
  if (!file.type.startsWith('image/')) {
    ui.error('Please upload an image file (JPG, PNG, etc.)')
    return
  }
  if (file.size > 10 * 1024 * 1024) {
    ui.error('Image must be less than 10MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => { form.value.imageUrl = e.target.result }
  reader.readAsDataURL(file)
}

function handleFileInputChange(event) {
  const file = event.target.files[0]
  if (file) processImageFile(file)
}

function handleDrop(event) {
  dragOver.value = false
  const file = event.dataTransfer.files[0]
  if (file) processImageFile(file)
}

function removeImage() {
  form.value.imageUrl = ''
  if (imageFileInput.value) imageFileInput.value.value = ''
}

onMounted(fetchMine)
</script>
