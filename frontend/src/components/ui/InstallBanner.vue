<template>
  <Transition name="slide-down">
    <div v-if="visible" class="fixed top-0 inset-x-0 z-[60] h-11 bg-primary text-on-primary shadow-gold-sm">
      <div class="h-full max-w-screen-2xl mx-auto px-sm sm:px-lg flex items-center justify-center gap-sm sm:gap-md">
        <img src="@/assets/logo.png" alt="Fortune Palace" class="w-6 h-6 rounded-md object-cover shrink-0 hidden xs:block" />

        <p class="text-[11px] sm:text-xs font-bold truncate">
          <template v-if="isIos">
            Install Fortune Palace: tap <span class="material-symbols-outlined align-middle text-[13px]">ios_share</span> then "Add to Home Screen"
          </template>
          <template v-else>
            Install the Fortune Palace app for instant one-tap access
          </template>
        </p>

        <button v-if="!isIos" @click="install"
          class="shrink-0 bg-on-primary/15 hover:bg-on-primary/25 px-sm sm:px-md py-1 rounded-md text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer">
          Install
        </button>

        <button @click="dismiss" class="shrink-0 ml-xs text-on-primary/80 hover:text-on-primary transition-colors cursor-pointer" title="Dismiss">
          <span class="material-symbols-outlined text-base">close</span>
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, computed, watch, onUnmounted } from 'vue'
import { useAuthStore } from '@/store/auth'
import { deferredInstallPrompt, promptInstall } from '@/pwaInstall'

const auth = useAuthStore()

// Permanent (never-expiring) flag -- set once we have real evidence the
// visitor installed the app, so the banner stops forever, not just for a
// cooldown period. Different from "dismissed" below, which has no
// persistence at all: per product decision, closing the banner only hides
// it for the current visit -- it comes back next time until they actually
// install the app.
const INSTALLED_KEY = 'us_pwa_installed'

function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
}

// Computed synchronously (not inside onMounted) so the very first render
// already reflects reality -- avoids a one-frame flash of the banner for a
// returning visitor who already installed the app.
function wasInstalled() {
  try { return localStorage.getItem(INSTALLED_KEY) === '1' } catch { return false }
}

const dismissed = ref(false)
const alreadyInstalled = ref(isStandalone() || wasInstalled())
// No browser on iOS -- Safari, Chrome, Firefox, whatever -- ever fires
// beforeinstallprompt; Apple only allows its own WebKit engine on iOS, and
// that engine never supports it. Previously excluded Chrome/Firefox here
// (crios/fxios), which showed them the real "Install" button instead of
// manual instructions -- promptInstall() silently no-ops with nothing to
// prompt, since deferredInstallPrompt never gets set on iOS regardless of
// browser, so the button just did nothing when tapped.
const isIos = ref(/iphone|ipad|ipod/i.test(window.navigator.userAgent))

// Per product decision: only show right after a real login/register/OAuth
// completes this session (see store/auth.js's justLoggedIn), not on every
// refresh of an already-authenticated session and not to a logged-out
// visitor just browsing.
const visible = computed(() => auth.justLoggedIn && !dismissed.value && !alreadyInstalled.value)

function dismiss() {
  dismissed.value = true
}

async function install() {
  const outcome = await promptInstall()
  if (outcome === 'accepted') {
    try { localStorage.setItem(INSTALLED_KEY, '1') } catch {}
    alreadyInstalled.value = true
  }
}

onUnmounted(() => {
  document.documentElement.classList.remove('has-install-banner')
})

watch(visible, (v) => {
  document.documentElement.classList.toggle('has-install-banner', v)
}, { immediate: true })
</script>

<style scoped>
.slide-down-enter-active, .slide-down-leave-active { transition: transform 0.3s ease, opacity 0.3s ease; }
.slide-down-enter-from, .slide-down-leave-to { transform: translateY(-100%); opacity: 0; }
</style>
