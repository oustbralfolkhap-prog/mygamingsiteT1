<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Email Templates</h1>
      <p class="text-on-surface-variant text-base md:text-lg mt-1">
        Full control over the raw HTML sent for verification and welcome emails. Use token placeholders for dynamic values -- see the reference below.
      </p>
    </div>

    <!-- Token reference -->
    <div class="card p-md mb-lg flex flex-wrap gap-sm items-center">
      <span class="text-xs font-bold text-on-surface-variant uppercase tracking-wider mr-sm">Available tokens:</span>
      <code v-for="t in activeTokens" :key="t" class="text-xs bg-surface-container-low border border-outline-variant/40 rounded px-2 py-1 text-primary font-mono">{{ tokenLabel(t) }}</code>
    </div>

    <!-- Tabs -->
    <div class="flex gap-sm mb-lg">
      <button @click="activeTab = 'otp'"
        class="px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer transition-all"
        :class="activeTab === 'otp' ? 'bg-primary text-on-primary' : 'bg-surface-container border border-outline-variant text-on-surface-variant'">
        OTP Verification Email
      </button>
      <button @click="activeTab = 'welcome'"
        class="px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer transition-all"
        :class="activeTab === 'welcome' ? 'bg-primary text-on-primary' : 'bg-surface-container border border-outline-variant text-on-surface-variant'">
        Welcome Email
      </button>
    </div>

    <div class="grid grid-cols-1 xl:grid-cols-2 gap-lg">
      <!-- Editor -->
      <div class="card p-lg space-y-md">
        <div class="space-y-xs">
          <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Subject</label>
          <input v-model="current.subject" class="input-field font-mono text-sm" />
        </div>
        <div class="space-y-xs">
          <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">HTML Body</label>
          <textarea v-model="current.html" rows="18" spellcheck="false"
            class="input-field resize-y font-mono text-xs leading-relaxed"></textarea>
        </div>

        <div class="flex flex-wrap gap-sm pt-sm">
          <button @click="saveTemplate" :disabled="saving" class="btn-primary text-xs py-2 px-4 flex items-center gap-2 cursor-pointer">
            <LoadingSpinner v-if="saving" size="sm" color="#ffffff" />
            {{ saving ? 'SAVING...' : 'SAVE' }}
          </button>
          <button @click="sendTest" :disabled="testing" class="btn-secondary text-xs py-2 px-4 flex items-center gap-2 cursor-pointer">
            <LoadingSpinner v-if="testing" size="sm" />
            {{ testing ? 'SENDING...' : 'SEND TEST TO MYSELF' }}
          </button>
          <button @click="resetToDefault" class="text-xs py-2 px-4 rounded-lg border border-outline-variant text-on-surface-variant hover:text-error hover:border-error/40 cursor-pointer">
            RESET TO DEFAULT
          </button>
        </div>
      </div>

      <!-- Live Preview -->
      <div class="card p-lg space-y-md">
        <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Preview (with sample data)</label>
        <div class="bg-white rounded-xl overflow-hidden border border-outline-variant">
          <iframe :srcdoc="previewHtml" class="w-full h-[600px] border-0" sandbox=""></iframe>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

const ui = useUiStore()
const saving = ref(false)
const testing = ref(false)
const activeTab = ref('otp')
const defaults = ref({ otpSubject: '', otpHtml: '', welcomeSubject: '', welcomeHtml: '' })

const otp = reactive({ subject: '', html: '' })
const welcome = reactive({ subject: '', html: '' })

const current = computed(() => activeTab.value === 'otp' ? otp : welcome)

const tokensByTemplate = {
  otp: ['OTP', 'EMAIL', 'SITE_NAME', 'SITE_NAME_UPPER', 'TAGLINE'],
  welcome: ['NAME', 'SITE_NAME', 'SITE_NAME_UPPER', 'TAGLINE', 'DASHBOARD_URL', 'DOMAIN']
}
const activeTokens = computed(() => tokensByTemplate[activeTab.value])
function tokenLabel(t) {
  return '{{' + t + '}}'
}

const sampleTokens = {
  otp: { OTP: '123456', EMAIL: 'player@example.com', SITE_NAME: 'Uptown Slots', SITE_NAME_UPPER: 'UPTOWN SLOTS', TAGLINE: 'Elite Nightlife Gaming' },
  welcome: { NAME: 'Jordan', SITE_NAME: 'Uptown Slots', SITE_NAME_UPPER: 'UPTOWN SLOTS', TAGLINE: 'Elite Nightlife Gaming', DASHBOARD_URL: '#', DOMAIN: 'yourdomain.com' }
}

// Mirrors backend/config/mail.js's renderTemplate() exactly -- client-side
// so the preview updates instantly without a round trip.
function renderTemplate(template, tokens) {
  return (template || '').replace(/\{\{(\w+)\}\}/g, (match, key) => (key in tokens ? tokens[key] : match))
}

const previewHtml = computed(() => {
  const tokens = sampleTokens[activeTab.value]
  return `<div style="background:#f4f4f4;padding:24px;">${renderTemplate(current.value.html, tokens)}</div>`
})

onMounted(async () => {
  ui.startLoading('Loading Email Templates...')
  try {
    const [templatesRes, defaultsRes] = await Promise.all([
      api.get('/settings/email-templates'),
      api.get('/settings/email-templates/defaults')
    ])
    defaults.value = defaultsRes.data.data
    const saved = templatesRes.data.data

    otp.subject = saved.otpSubject || defaults.value.otpSubject
    otp.html = saved.otpHtml || defaults.value.otpHtml
    welcome.subject = saved.welcomeSubject || defaults.value.welcomeSubject
    welcome.html = saved.welcomeHtml || defaults.value.welcomeHtml
  } catch (e) {
    ui.error('Failed to load email templates')
  } finally {
    ui.stopLoading()
  }
})

async function saveTemplate() {
  if (activeTab.value === 'otp' && !otp.html.includes('{{OTP}}')) {
    ui.warning('The OTP template must include {{OTP}} or users won\'t see their verification code.')
    return
  }
  saving.value = true
  try {
    const payload = activeTab.value === 'otp'
      ? { otpSubject: otp.subject, otpHtml: otp.html }
      : { welcomeSubject: welcome.subject, welcomeHtml: welcome.html }
    await api.patch('/settings/email-templates', payload)
    ui.success('Template saved')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to save template')
  } finally {
    saving.value = false
  }
}

async function sendTest() {
  testing.value = true
  try {
    const { data } = await api.post('/settings/email-templates/test', {
      template: activeTab.value,
      subject: current.value.subject,
      html: current.value.html
    })
    ui.success(data.message)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to send test email')
  } finally {
    testing.value = false
  }
}

function resetToDefault() {
  if (!confirm('Discard your changes to this template and restore the built-in default? This does not affect the other template.')) return
  if (activeTab.value === 'otp') {
    otp.subject = defaults.value.otpSubject
    otp.html = defaults.value.otpHtml
  } else {
    welcome.subject = defaults.value.welcomeSubject
    welcome.html = defaults.value.welcomeHtml
  }
}
</script>
