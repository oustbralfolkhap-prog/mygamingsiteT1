import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/composables/useApi'

export const useAuthStore = defineStore('auth', () => {
  const user    = ref(null)
  const token   = ref(localStorage.getItem('us_token') || null)
  const loading = ref(false)

  const isLoggedIn  = computed(() => !!token.value && !!user.value)
  const isAdmin     = computed(() => ['admin', 'superadmin'].includes(user.value?.role))
  const isSuperAdmin= computed(() => user.value?.role === 'superadmin')
  const isAgent     = computed(() => ['agent', 'admin', 'superadmin'].includes(user.value?.role))

  async function fetchMe() {
    if (!token.value) return
    loading.value = true
    try {
      const { data } = await api.get('/auth/me')
      user.value = data.user
    } catch (e) {
      token.value = null
      user.value  = null
      localStorage.removeItem('us_token')
    } finally {
      loading.value = false
    }
  }

  function loginWithGoogle(redirectPath = '') {
    const apiBaseUrl = import.meta.env.VITE_API_URL || '/api';
    const base = `${apiBaseUrl}/auth/google`
    if (redirectPath) {
      // Append the full frontend origin to redirect correctly
      const fullRedirect = window.location.origin + redirectPath
      window.location.href = `${base}?redirect=${encodeURIComponent(fullRedirect)}`
    } else {
      window.location.href = base
    }
  }

  function setToken(t) {
    token.value = t
    localStorage.setItem('us_token', t)
  }

  async function logout() {
    try { await api.post('/auth/logout') } catch {}
    token.value = null
    user.value  = null
    localStorage.removeItem('us_token')
  }

  return { user, token, loading, isLoggedIn, isAdmin, isSuperAdmin, isAgent,
           fetchMe, loginWithGoogle, setToken, logout }
})
