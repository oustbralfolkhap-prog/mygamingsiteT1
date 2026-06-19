import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/composables/useApi'

export const useAuthStore = defineStore('auth', () => {
  const user    = ref(null)
  const token   = ref(localStorage.getItem('lc_token') || null)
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
      localStorage.removeItem('lc_token')
    } finally {
      loading.value = false
    }
  }

  function loginWithGoogle() {
    // Redirection to main portal google auth route
    window.location.href = '/api/auth/google'
  }

  async function loginWithEmail(email, password) {
    loading.value = true
    try {
      const { data } = await api.post('/auth/login', { email, password })
      setToken(data.token)
      user.value = data.user
      return data
    } finally {
      loading.value = false
    }
  }

  function setToken(t) {
    token.value = t
    localStorage.setItem('lc_token', t)
  }

  async function logout() {
    try { await api.post('/auth/logout') } catch {}
    token.value = null
    user.value  = null
    localStorage.removeItem('lc_token')
    window.location.href = '/login'
  }

  return { user, token, loading, isLoggedIn, isAdmin, isSuperAdmin, isAgent,
           fetchMe, loginWithGoogle, loginWithEmail, setToken, logout }
})
