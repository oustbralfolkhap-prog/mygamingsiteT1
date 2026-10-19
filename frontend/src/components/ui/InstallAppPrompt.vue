<template>
  <Transition name="slide-up">
    <div v-if="visible"
      class="fixed bottom-0 inset-x-0 sm:bottom-lg sm:left-auto sm:right-lg sm:max-w-sm z-[90] p-md sm:p-0">
      <div class="glass-gold rounded-2xl p-lg shadow-gold border border-primary/20 flex items-start gap-md">
        <img src="@/assets/logo.png" alt="Uptown Slots" class="w-12 h-12 rounded-xl object-cover shrink-0" />
        <div class="flex-1 min-w-0">
          <p class="font-display font-bold text-sm text-on-surface">Install Uptown Slots</p>
          <p class="text-xs text-on-surface-variant mt-1 leading-relaxed">
            <template v-if="isIos">
              Tap <span class="material-symbols-outlined align-middle text-sm text-primary">ios_share</span> then
              "Add to Home Screen" for instant one-tap access.
            </template>
            <template v-else>
              Add the app to your home screen for instant one-tap access and a faster, full-screen experience.
            </template>
          </p>
          <div v-if="!isIos" class="flex gap-xs mt-md">
            <button @click="install"
              class="btn-primary text-xs px-md py-2 rounded-lg font-bold uppercase tracking-wider cursor-pointer">
              Install App
            </button>
            <button @click="dismiss"
              class="text-xs px-md py-2 rounded-lg font-bold uppercase tracking-wider text-on-surface-variant hover:text-white transition-colors cursor-pointer">
              Not Now
            </button>
          </div>
        </div>
        <button @click="dismiss" class="text-on-surface-variant hover:text-error transition-colors cursor-pointer shrink-0" title="Dismiss">
          <span class="material-symbols-outlined text-lg">close</span>
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'

const DISMISS_KEY = 'us_install_prompt_dismissed_at'
const DISMISS_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

const visible = ref(false)
const isIos = ref(false)
let deferredPrompt = null

function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
}

function recentlyDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0)
    return Date.now() - at < DISMISS_SNOOZE_MS
  } catch {
    return false
  }
}

function dismiss() {
  visible.value = false
  try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch {}
}

async function install() {
  if (!deferredPrompt) return
  deferredPrompt.prompt()
  await deferredPrompt.userChoice
  deferredPrompt = null
  visible.value = false
}

function onBeforeInstallPrompt(e) {
  e.preventDefault()
  deferredPrompt = e
  if (!recentlyDismissed()) visible.value = true
}

onMounted(() => {
  if (isStandalone()) return

  const ua = window.navigator.userAgent
  isIos.value = /iphone|ipad|ipod/i.test(ua) && !/crios|fxios/i.test(ua)

  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)

  // iOS Safari has no beforeinstallprompt event at all -- it's the only
  // signal we get, so just show the manual-instructions banner directly.
  if (isIos.value && /safari/i.test(ua) && !recentlyDismissed()) {
    visible.value = true
  }
})

onUnmounted(() => {
  window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
})
</script>

<style scoped>
.slide-up-enter-active, .slide-up-leave-active { transition: all 0.35s ease; }
.slide-up-enter-from, .slide-up-leave-to { opacity: 0; transform: translateY(16px); }
</style>
