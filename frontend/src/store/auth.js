import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/composables/useApi'

export const useAuthStore = defineStore('auth', () => {
  const user    = ref(null)
  // Guarded for SSG's Node-side prerender pass (no localStorage there) --
  // every real browser visit still reads the stored token normally.
  const token   = ref(typeof localStorage !== 'undefined' ? localStorage.getItem('us_token') || null : null)
  const loading = ref(false)
  // True only for the remainder of the current browser session right after
  // a real login/register/OAuth completes (set in setToken(), the one
  // choke point all three flows call) -- never persisted, so a page
  // refresh naturally clears it back to false even though the token itself
  // stays valid. Lets InstallBanner show itself right after signing in
  // without reappearing on every subsequent refresh of an already-logged-in
  // session.
  const justLoggedIn = ref(false)

  const isLoggedIn  = computed(() => !!token.value && !!user.value)
  // Any admin-panel-eligible account (staff or superadmin) -- used only to
  // decide whether to show/redirect to the admin panel link. Granular
  // per-feature permissions are an admin-panel-only concept (see
  // admin/src/store/auth.js's hasPermission), not needed on the public site.
  const isStaff     = computed(() => ['staff', 'superadmin'].includes(user.value?.role))

  async function fetchMe() {
    if (!token.value) return
    loading.value = true
    try {
      const { data } = await api.get('/auth/me')
      user.value = data.user
    } catch (e) {
      // Only a confirmed 401 (the server rejecting this token outright)
      // should end the session. This gets called very often in the
      // background (e.g. WalletView's 30s poll) -- a network blip, a
      // timeout, or a transient 5xx must NOT silently log the user out
      // just because one of those background calls happened to fail.
      if (e.response?.status === 401) {
        token.value = null
        user.value  = null
        localStorage.removeItem('us_token')
      }
    } finally {
      loading.value = false
    }
  }

  function loginWithGoogle(redirectPath = '', referralCode = '') {
    const apiBaseUrl = import.meta.env.VITE_API_URL || '/api';
    const base = `${apiBaseUrl}/auth/google`
    const path = redirectPath || '/auth/callback'
    const fullRedirect = window.location.origin + path
    let url = `${base}?redirect=${encodeURIComponent(fullRedirect)}`
    // Carried through to the backend's OAuth `state` param so a brand new
    // Google signup still gets linked to whoever referred them -- see
    // routes/auth.js's /google route and config/passport.js's strategy.
    if (referralCode) url += `&ref=${encodeURIComponent(referralCode)}`
    window.location.href = url
  }

  function setToken(t) {
    token.value = t
    justLoggedIn.value = true
    localStorage.setItem('us_token', t)
  }

  async function logout() {
    try { await api.post('/auth/logout') } catch {}
    token.value = null
    user.value  = null
    localStorage.removeItem('us_token')
  }

  return { user, token, loading, isLoggedIn, isStaff, justLoggedIn,
           fetchMe, loginWithGoogle, setToken, logout }
})
