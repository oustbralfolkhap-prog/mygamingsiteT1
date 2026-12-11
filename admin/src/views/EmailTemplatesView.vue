<template>
  <AppLayout>
    <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-md mb-xl">
      <div>
        <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Email Marketing</h1>
        <p class="text-on-surface-variant text-base md:text-lg mt-1">Customize every email the platform sends, and send any of them to a chosen audience.</p>
      </div>
      <button @click="openCreateModal" type="button" class="btn-primary flex items-center justify-center gap-2 cursor-pointer flex-shrink-0">
        <span class="material-symbols-outlined text-sm">add</span>
        <span>NEW TEMPLATE</span>
      </button>
    </div>

    <!-- Send an Email -->
    <section class="glass rounded-xl p-lg space-y-md mb-xl">
      <div class="flex items-start gap-sm">
        <span class="material-symbols-outlined text-primary text-2xl">send</span>
        <div>
          <h3 class="font-display font-semibold text-xl text-on-surface">Send an Email</h3>
          <p class="text-xs text-on-surface-variant mt-0.5">Pick a template and an audience, then send it on demand.</p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-md">
        <div class="space-y-xs">
          <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Template</label>
          <select v-model="sendForm.templateKey" class="input-field">
            <option value="" disabled>Select a template...</option>
            <option v-for="tpl in sendableTemplates" :key="tpl.key" :value="tpl.key">
              {{ tpl.label }}{{ tpl.isCustom ? ' (Custom)' : '' }}
            </option>
          </select>
        </div>

        <div class="space-y-xs">
          <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Audience</label>
          <div class="flex gap-xs">
            <button type="button" @click="audienceMode = 'segment'"
              :class="['flex-1 py-sm rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors', audienceMode === 'segment' ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant']">
              Segment
            </button>
            <button type="button" @click="audienceMode = 'player'"
              :class="['flex-1 py-sm rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors', audienceMode === 'player' ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant']">
              Specific Player
            </button>
          </div>
        </div>
      </div>

      <!-- Segment mode -->
      <div v-if="audienceMode === 'segment'" class="grid grid-cols-1 md:grid-cols-2 gap-md">
        <div class="space-y-xs">
          <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Segment</label>
          <select v-model="sendForm.segment" class="input-field">
            <option value="" disabled>Select a segment...</option>
            <option v-for="seg in segments" :key="seg.key" :value="seg.key">
              {{ seg.label }} ({{ seg.count }})
            </option>
          </select>
        </div>
      </div>

      <!-- Specific player mode -->
      <div v-else class="space-y-xs">
        <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Player</label>
        <div v-if="selectedPlayer" class="flex items-center justify-between p-sm rounded-xl border border-outline-variant/30">
          <span class="text-sm text-on-surface">{{ selectedPlayer.name }} <span class="text-on-surface-variant">({{ selectedPlayer.email }})</span></span>
          <button type="button" @click="selectedPlayer = null" class="text-on-surface-variant hover:text-error cursor-pointer">
            <span class="material-symbols-outlined text-base">close</span>
          </button>
        </div>
        <template v-else>
          <input v-model="playerQuery" @input="debouncedPlayerSearch" class="input-field" placeholder="Search by name, username, or email..." />
          <div v-if="playerResults.length" class="rounded-xl border border-outline-variant/30 divide-y divide-outline-variant/10 max-h-40 overflow-y-auto">
            <button v-for="p in playerResults" :key="p._id" type="button" @click="selectPlayer(p)"
              class="w-full text-left px-sm py-sm text-sm hover:bg-white/5 cursor-pointer flex justify-between">
              <span class="text-on-surface">{{ p.name }}</span>
              <span class="text-on-surface-variant">{{ p.email }}</span>
            </button>
          </div>
        </template>
      </div>

      <button type="button" @click="openSendConfirm" :disabled="!canSend"
        class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm disabled:opacity-40">
        <span class="material-symbols-outlined text-lg">send</span>
        Send Email
      </button>
    </section>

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
          <button v-if="tpl.isCustom" type="button" @click.stop="deleteTemplate(tpl)" class="text-on-surface-variant hover:text-error cursor-pointer flex-shrink-0">
            <span class="material-symbols-outlined text-lg">delete</span>
          </button>
          <span v-else-if="tpl.isCustomized" class="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-primary/15 text-primary flex-shrink-0">
            Customized
          </span>
        </div>
        <p class="text-xs text-on-surface-variant truncate border-t border-outline-variant/20 pt-sm">
          {{ tpl.subject }}
        </p>
      </div>
    </div>

    <!-- Create Template Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="creating" @click.self="creating = false"
          class="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-md rounded-2xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl">New Template</h3>
              <button @click="creating = false" type="button">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <div class="p-lg space-y-md">
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Name</label>
                <input v-model="createForm.name" class="input-field" placeholder="e.g. Black Friday Promo" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Start with</label>
                <div class="flex gap-xs">
                  <button type="button" @click="createForm.mode = 'scratch'"
                    :class="['flex-1 py-sm rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors', createForm.mode === 'scratch' ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant']">
                    Blank
                  </button>
                  <button type="button" @click="createForm.mode = 'copy'"
                    :class="['flex-1 py-sm rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors', createForm.mode === 'copy' ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant']">
                    Copy Existing
                  </button>
                </div>
              </div>
              <div v-if="createForm.mode === 'copy'" class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Copy from</label>
                <select v-model="createForm.copyFromKey" class="input-field">
                  <option value="" disabled>Select a template...</option>
                  <option v-for="tpl in templates" :key="tpl.key" :value="tpl.key">{{ tpl.label }}</option>
                </select>
              </div>
              <button type="button" @click="createTemplate" :disabled="creatingLoading || !createForm.name.trim() || (createForm.mode === 'copy' && !createForm.copyFromKey)"
                class="w-full btn-primary flex items-center justify-center gap-2 mt-md">
                <LoadingSpinner v-if="creatingLoading" class="w-4 h-4" />
                {{ creatingLoading ? 'Creating...' : 'Create & Edit' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Send Confirmation Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="confirmingSend" @click.self="confirmingSend = false"
          class="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 backdrop-blur-sm p-md">
          <div class="glass-gold w-full max-w-md rounded-2xl overflow-hidden shadow-gold border border-primary/20 text-on-surface bg-[#1e192d] p-lg text-center space-y-lg">
            <div class="w-14 h-14 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
              <span class="material-symbols-outlined text-primary text-3xl">mail</span>
            </div>
            <div class="space-y-xs">
              <h3 class="font-display font-bold text-xl text-on-surface">Send this email now?</h3>
              <p class="text-sm text-on-surface-variant">
                This will immediately send <strong class="text-on-surface">{{ selectedTemplateLabel }}</strong> to
                <strong class="text-on-surface">{{ sendTargetDescription }}</strong>. This can't be undone.
              </p>
            </div>
            <div class="flex gap-sm">
              <button @click="confirmingSend = false" :disabled="sending"
                class="flex-1 border border-outline-variant/30 text-on-surface-variant hover:text-white hover:bg-white/5 font-bold py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                Cancel
              </button>
              <button @click="confirmSend" :disabled="sending"
                class="flex-1 btn-primary py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                {{ sending ? 'Sending...' : 'Send Now' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Generic Confirm Dialog -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="confirmDialog.open" @click.self="confirmDialog.open = false"
          class="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 backdrop-blur-sm p-md">
          <div class="glass-gold w-full max-w-md rounded-2xl overflow-hidden shadow-gold border border-primary/20 text-on-surface bg-[#1e192d] p-lg text-center space-y-lg">
            <div class="w-14 h-14 mx-auto rounded-full flex items-center justify-center" :class="confirmDialog.danger ? 'bg-error/10' : 'bg-primary/10'">
              <span class="material-symbols-outlined text-3xl" :class="confirmDialog.danger ? 'text-error' : 'text-primary'">{{ confirmDialog.danger ? 'warning' : 'help' }}</span>
            </div>
            <div class="space-y-xs">
              <h3 class="font-display font-bold text-xl text-on-surface">{{ confirmDialog.title }}</h3>
              <p class="text-sm text-on-surface-variant">{{ confirmDialog.message }}</p>
            </div>
            <div class="flex gap-sm">
              <button @click="confirmDialog.open = false"
                class="flex-1 border border-outline-variant/30 text-on-surface-variant hover:text-white hover:bg-white/5 font-bold py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer">
                Cancel
              </button>
              <button @click="runConfirm"
                :class="confirmDialog.danger ? 'bg-error text-on-error' : 'btn-primary'"
                class="flex-1 py-sm rounded-xl uppercase tracking-wider text-xs font-bold active:scale-95 transition-all cursor-pointer">
                {{ confirmDialog.confirmText }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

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
              <button v-if="editing.isCustom" type="button" @click="deleteTemplate(editing)" :disabled="actionLoading"
                class="text-xs font-bold uppercase tracking-wider px-sm py-sm rounded-xl text-error hover:bg-error/10 cursor-pointer transition-colors flex items-center gap-1">
                <span class="material-symbols-outlined text-base">delete</span>
                Delete Template
              </button>
              <button v-else-if="editing.isCustomized" type="button" @click="resetTemplate" :disabled="actionLoading"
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
const deleting = ref(false)
const actionLoading = computed(() => saving.value || testSending.value || resetting.value || deleting.value)
const requiredPlaceholdersText = computed(() => (editing.value?.requiredPlaceholders || []).map(t => `{{${t}}}`).join(', '))

const sendableTemplates = computed(() => templates.value.filter(t => !t.requiredPlaceholders.includes('otp')))

// ─── Send an Email ──────────────────────────────────────────────────────────
const sendForm = reactive({ templateKey: '', segment: '' })
const audienceMode = ref('segment')
const segments = ref([])
const playerQuery = ref('')
const playerResults = ref([])
const selectedPlayer = ref(null)
const confirmingSend = ref(false)
const sending = ref(false)

async function fetchSegments() {
  try {
    const { data } = await api.get('/admin/email-templates/segments')
    segments.value = data.data.segments
  } catch (e) {
    ui.error('Failed to load audience segments')
  }
}

let playerSearchTimer = null
function debouncedPlayerSearch() {
  clearTimeout(playerSearchTimer)
  playerSearchTimer = setTimeout(async () => {
    if (!playerQuery.value.trim()) { playerResults.value = []; return }
    try {
      const { data } = await api.get('/admin/email-templates/players/search', { params: { q: playerQuery.value } })
      playerResults.value = data.data.players
    } catch (e) {
      // Search is a convenience -- stay silent on failure.
    }
  }, 400)
}

function selectPlayer(p) {
  selectedPlayer.value = p
  playerResults.value = []
  playerQuery.value = ''
}

const canSend = computed(() => {
  if (!sendForm.templateKey) return false
  return audienceMode.value === 'segment' ? !!sendForm.segment : !!selectedPlayer.value
})

const selectedTemplateLabel = computed(() => templates.value.find(t => t.key === sendForm.templateKey)?.label || '')

const sendTargetDescription = computed(() => {
  if (audienceMode.value === 'player') {
    return selectedPlayer.value ? `${selectedPlayer.value.name} (${selectedPlayer.value.email})` : ''
  }
  const seg = segments.value.find(s => s.key === sendForm.segment)
  return seg ? `${seg.count} player${seg.count === 1 ? '' : 's'} in "${seg.label}"` : ''
})

function openSendConfirm() {
  confirmingSend.value = true
}

async function confirmSend() {
  sending.value = true
  try {
    const body = audienceMode.value === 'player'
      ? { templateKey: sendForm.templateKey, userId: selectedPlayer.value._id }
      : { templateKey: sendForm.templateKey, segment: sendForm.segment }
    const { data } = await api.post('/admin/email-templates/send', body)
    ui.success(`Sent to ${data.data.sentCount} player${data.data.sentCount === 1 ? '' : 's'}${data.data.failedCount ? ` (${data.data.failedCount} failed)` : ''}.`)
    confirmingSend.value = false
    selectedPlayer.value = null
    fetchSegments()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to send email')
  } finally {
    sending.value = false
  }
}

// ─── Create Template ────────────────────────────────────────────────────────
const creating = ref(false)
const creatingLoading = ref(false)
const createForm = reactive({ name: '', mode: 'scratch', copyFromKey: '' })

function openCreateModal() {
  createForm.name = ''
  createForm.mode = 'scratch'
  createForm.copyFromKey = ''
  creating.value = true
}

async function createTemplate() {
  creatingLoading.value = true
  try {
    const { data } = await api.post('/admin/email-templates/custom', {
      name: createForm.name.trim(),
      copyFromKey: createForm.mode === 'copy' ? createForm.copyFromKey : undefined
    })
    templates.value.push(data.data.template)
    creating.value = false
    openEditor(data.data.template)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to create template')
  } finally {
    creatingLoading.value = false
  }
}

function deleteTemplate(tpl) {
  askConfirm({
    title: 'Delete this template?',
    message: `Delete "${tpl.label}"? This can't be undone.`,
    confirmText: 'Delete',
    danger: true,
    onConfirm: async () => {
      deleting.value = true
      try {
        await api.delete(`/admin/email-templates/${tpl.key}`)
        templates.value = templates.value.filter(t => t.key !== tpl.key)
        if (editing.value?.key === tpl.key) closeEditor()
        ui.success('Template deleted')
      } catch (e) {
        ui.error(e.response?.data?.message || 'Failed to delete template')
      } finally {
        deleting.value = false
      }
    }
  })
}

// ─── Template list + editor ────────────────────────────────────────────────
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

function resetTemplate() {
  askConfirm({
    title: 'Reset to default?',
    message: `Reset "${editing.value.label}" back to its default content? Your customization will be lost.`,
    confirmText: 'Reset',
    danger: true,
    onConfirm: async () => {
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
  })
}

// ─── Generic in-app confirmation dialog (replaces native confirm()) ────────
const confirmDialog = reactive({ open: false, title: '', message: '', confirmText: 'Confirm', danger: false, onConfirm: null })

function askConfirm({ title, message, confirmText = 'Confirm', danger = false, onConfirm }) {
  confirmDialog.title = title
  confirmDialog.message = message
  confirmDialog.confirmText = confirmText
  confirmDialog.danger = danger
  confirmDialog.onConfirm = onConfirm
  confirmDialog.open = true
}

function runConfirm() {
  confirmDialog.open = false
  confirmDialog.onConfirm?.()
}

onMounted(() => {
  loadTemplates()
  fetchSegments()
})
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
