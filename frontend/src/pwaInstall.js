import { ref } from 'vue'

// Captured once, as early as possible (imported directly from main.js, not
// gated behind any route or component condition). beforeinstallprompt fires
// at most once per page load and can't be re-dispatched -- a listener
// attached later (e.g. only once InstallBanner.vue mounts, which it doesn't
// on /login, /register, /auth/callback) can permanently miss it for anyone
// who lands first on one of those routes and only sees the banner after
// logging in.
export const deferredInstallPrompt = ref(null)

// Guarded for SSG's Node-side prerender pass (no `window` there) -- this
// module is imported unconditionally from main.js, so these top-level
// listener registrations would otherwise throw during the build.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredInstallPrompt.value = e
  })

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt.value = null
  })
}

export async function promptInstall() {
  const e = deferredInstallPrompt.value
  if (!e) return null
  deferredInstallPrompt.value = null
  e.prompt()
  const { outcome } = await e.userChoice
  return outcome
}
