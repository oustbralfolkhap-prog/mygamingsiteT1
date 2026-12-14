import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/composables/useApi'
import { disconnectAdminSocket } from '@/composables/useAdminSocket'

export const useAuthStore = defineStore('auth', () => {
  const user    = ref(null)
  const token   = ref(localStorage.getItem('us_token') || null)
  const loading = ref(false)

  const isLoggedIn  = computed(() => !!token.value && !!user.value)
  const isSuperAdmin= computed(() => user.value?.role === 'superadmin')
  // Any admin-panel-eligible account, regardless of which specific
  // permissions they hold -- used for "is this a staff account at all"
  // checks (e.g. can they log into the admin panel in the first place).
  const isStaff     = computed(() => ['staff', 'superadmin'].includes(user.value?.role))
  // superadmin implicitly holds every permission; a 'staff' account's real
  // access is whatever's in their permissions array. See
  // backend/config/permissions.js for the canonical list of keys.
  function hasPermission(key) {
    if (user.value?.role === 'superadmin') return true
    return !!user.value?.permissions?.includes(key)
  }

  async function fetchMe() {
    if (!token.value) return
    loading.value = true
    try {
      const { data } = await api.get('/auth/me')
      user.value = data.user
    } catch (e) {
      // Only a confirmed 401 (the server rejecting this token outright)
      // should end the session -- a network blip, a timeout, or a
      // transient 5xx must not silently log the admin out.
      if (e.response?.status === 401) {
        token.value = null
        user.value  = null
        localStorage.removeItem('us_token')
      }
    } finally {
      loading.value = false
    }
  }

  function loginWithGoogle(redirectPath = '') {
    const apiBaseUrl = import.meta.env.VITE_API_URL || '/api';
    const base = `${apiBaseUrl}/auth/google`
    const path = redirectPath || '/auth/callback'
    const fullRedirect = window.location.origin + path
    window.location.href = `${base}?redirect=${encodeURIComponent(fullRedirect)}`
  }

  async function loginWithEmail(email, password, turnstileToken) {
    loading.value = true
    try {
      const { data } = await api.post('/auth/login', { email, password, turnstileToken })
      setToken(data.token)
      user.value = data.user
      return data
    } finally {
      loading.value = false
    }
  }

  function setToken(t) {
    token.value = t
    localStorage.setItem('us_token', t)
  }

  async function logout() {
    try { await api.post('/auth/logout') } catch {}
    disconnectAdminSocket()
    token.value = null
    user.value  = null
    localStorage.removeItem('us_token')
    window.location.href = '/login'
  }

  return { user, token, loading, isLoggedIn, isSuperAdmin, isStaff, hasPermission,
           fetchMe, loginWithGoogle, loginWithEmail, setToken, logout }
})
