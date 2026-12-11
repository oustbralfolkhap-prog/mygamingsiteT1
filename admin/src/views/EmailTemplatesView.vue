<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Email Templates</h1>
      <p class="text-on-surface-variant text-base md:text-lg mt-1">Customize the subject, body, and call-to-action for every automated email the platform sends.</p>
    </div>

    <div v-if="loading" class="flex justify-center py-xl">
      <LoadingSpinner class="w-8 h-8" />
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-lg">
      <div v-for="tpl in templates" :key="tpl.key"
        class="glass rounded-xl p-lg space-y-md cursor-pointer group hover:border-primary/40 hover:shadow-gold-sm transition-all duration-300"
        @click="openEditor(tpl)">
        <div class="flex items-start justify-between gap-sm">
          <div class="flex items-start gap-sm">
            <span class="material-symbols-outlined text-primary text-2xl">mail</span>
            <div>
              <h3 class="font-display font-semibold text-xl text-on-surface">{{ tpl.label }}</h3>
              <p class="text-xs text-on-surface-variant mt-0.5">{{ tpl.description }}</p>
            </div>
          </div>
          <span v-if="tpl.isCustomized" class="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-primary/15 text-primary flex-shrink-0">
            Customized
          </span>
        </div>
        <p class="text-xs text-on-surface-variant truncate border-t border-outline-variant/20 pt-sm">
          {{ tpl.subject }}
        </p>
      </div>
    </div>

    <!-- Edit Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="editing" @click.self="closeEditor"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-4xl rounded-2xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl">{{ editing.label }}</h3>
              <button @click="closeEditor" type="button">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>

            <div class="p-lg max-h-[75vh] overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-lg">
              <!-- Edit fields -->
              <div class="space-y-md">
                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Subject</label>
                  <input v-model="form.subject" class="input-field" placeholder="Email subject" />
                </div>

                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Body</label>
                  <RichTextEditor v-model="form.bodyHtml" :placeholders="editing.availablePlaceholders" />
                </div>

                <div class="grid grid-cols-2 gap-sm">
                  <div class="space-y-xs">
                    <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Button Text (optional)</label>
                    <input v-model="form.ctaText" class="input-field" placeholder="e.g. Claim Your Bonus" />
                  </div>
                  <div class="space-y-xs">
                    <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Button Link (optional)</label>
                    <input v-model="form.ctaUrl" class="input-field" placeholder="https://..." />
                  </div>
                </div>

                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Footer Disclaimer</label>
                  <textarea v-model="form.footerText" rows="2" class="input-field resize-none" placeholder="Small legal/disclaimer line shown at the bottom"></textarea>
                </div>

                <p v-if="editing.requiredPlaceholders.length" class="text-xs text-on-surface-variant">
                  Must include {{ requiredPlaceholdersText }} somewhere above.
                </p>
              </div>

              <!-- Live Preview -->
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Live Preview</label>
                <div class="rounded-xl border border-outline-variant/30 overflow-hidden bg-[#0f0a1a]" style="height: 480px;">
                  <iframe v-if="previewHtml" :srcdoc="previewHtml" class="w-full h-full" sandbox=""></iframe>
                </div>
              </div>
            </div>

            <div class="px-lg py-md border-t border-outline-variant flex flex-wrap items-center justify-end gap-sm bg-surface-container">
              <button v-if="editing.isCustomized" type="button" @click="resetTemplate" :disabled="actionLoading"
                class="text-xs font-bold uppercase tracking-wider px-sm py-sm rounded-xl text-error hover:bg-error/10 cursor-pointer transition-colors flex items-center gap-1">
                <span class="material-symbols-outlined text-base">restart_alt</span>
                Reset to Default
              </button>
              <button type="button" @click="sendTestEmail" :disabled="actionLoading"
                class="text-xs font-bold uppercase tracking-wider px-md py-sm rounded-xl border border-outline-variant/30 text-on-surface-variant hover:text-white hover:bg-white/5 cursor-pointer transition-colors">
                {{ testSending ? 'Sending...' : 'Send Test Email' }}
              </button>
              <button type="button" @click="saveTemplate" :disabled="actionLoading"
                class="btn-primary text-xs flex items-center justify-center gap-2">
                <LoadingSpinner v-if="saving" class="w-4 h-4" />
                {{ saving ? 'Saving...' : 'Save' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </AppLayout>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import RichTextEditor from '@/components/common/RichTextEditor.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'

const ui = useUiStore()

const templates = ref([])
const loading = ref(false)
const editing = ref(null)
const form = reactive({ subject: '', bodyHtml: '', ctaText: '', ctaUrl: '', footerText: '' })
const previewHtml = ref('')
const saving = ref(false)
const testSending = ref(false)
const resetting = ref(false)
const actionLoading = computed(() => saving.value || testSending.value || resetting.value)
const requiredPlaceholdersText = computed(() => (editing.value?.requiredPlaceholders || []).map(t => `{{${t}}}`).join(', '))

async function loadTemplates() {
  loading.value = true
  try {
    const { data } = await api.get('/admin/email-templates')
    templates.value = data.data.templates
  } catch (e) {
    ui.error('Failed to load email templates')
  } finally {
    loading.value = false
  }
}

function openEditor(tpl) {
  editing.value = tpl
  form.subject = tpl.subject
  form.bodyHtml = tpl.bodyHtml
  form.ctaText = tpl.ctaText
  form.ctaUrl = tpl.ctaUrl
  form.footerText = tpl.footerText
}

function closeEditor() {
  editing.value = null
  previewHtml.value = ''
}

let previewTimer = null
async function refreshPreview() {
  if (!editing.value) return
  try {
    const { data } = await api.post(`/admin/email-templates/${editing.value.key}/preview`, { ...form })
    previewHtml.value = data.data.html
  } catch (e) {
    // Preview is a convenience, not a blocker -- stay silent on failure.
  }
}

watch(form, () => {
  clearTimeout(previewTimer)
  previewTimer = setTimeout(refreshPreview, 400)
}, { deep: true })

watch(editing, (tpl) => {
  if (tpl) refreshPreview()
})

function missingRequiredPlaceholders() {
  if (!editing.value) return []
  const haystack = `${form.subject} ${form.bodyHtml} ${form.footerText}`
  return editing.value.requiredPlaceholders.filter(token => !haystack.includes(`{{${token}}}`))
}

async function saveTemplate() {
  const missing = missingRequiredPlaceholders()
  if (missing.length) {
    ui.error(`This template must include ${missing.map(t => `{{${t}}}`).join(', ')} somewhere in the subject, body, or footer.`)
    return
  }
  saving.value = true
  try {
    await api.put(`/admin/email-templates/${editing.value.key}`, { ...form })
    ui.success('Template saved')
    closeEditor()
    loadTemplates()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to save template')
  } finally {
    saving.value = false
  }
}

async function sendTestEmail() {
  testSending.value = true
  try {
    const { data } = await api.post(`/admin/email-templates/${editing.value.key}/test-send`, { ...form })
    ui.success(`Test email sent to ${data.data.sentTo}`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to send test email')
  } finally {
    testSending.value = false
  }
}

async function resetTemplate() {
  if (!confirm(`Reset "${editing.value.label}" back to its default content? Your customization will be lost.`)) return
  resetting.value = true
  try {
    const { data } = await api.post(`/admin/email-templates/${editing.value.key}/reset`)
    form.subject = data.data.subject
    form.bodyHtml = data.data.bodyHtml
    form.ctaText = data.data.ctaText
    form.ctaUrl = data.data.ctaUrl
    form.footerText = data.data.footerText
    editing.value.isCustomized = false
    ui.success('Template reset to default')
    loadTemplates()
  } catch (e) {
    ui.error('Failed to reset template')
  } finally {
    resetting.value = false
  }
}

onMounted(loadTemplates)
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
