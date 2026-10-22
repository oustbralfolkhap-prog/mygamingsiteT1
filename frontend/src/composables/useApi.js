import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' }
})

// Attach a JWT to every request: the real session token if logged in,
// otherwise fall back to the anonymous guest-chat token (see
// components/ui/ChatWidget.vue) so a logged-out visitor's support requests
// still authenticate as their guest account.
api.interceptors.request.use(config => {
  const token = localStorage.getItem('us_token') || localStorage.getItem('us_guest_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Handle 401 globally -- only force a redirect to /login for a real logged-in
// session gone bad. A guest-chat token expiring/being invalid shouldn't boot
// an anonymous visitor to the login page; just drop it so the chat widget
// mints a fresh guest session on its next request.
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      const hadRealSession = !!localStorage.getItem('us_token')
      localStorage.removeItem('us_token')
      localStorage.removeItem('us_guest_token')
      if (hadRealSession) {
        const isLoginRequest = err.config?.url?.includes('/auth/login')
        const isAlreadyOnLogin = window.location.pathname === '/login'
        if (!isLoginRequest && !isAlreadyOnLogin) {
          window.location.href = '/login'
        }
      }
    }
    return Promise.reject(err)
  }
)

// Shared accessors for the anonymous guest-chat token so the chat widget and
// the login/register flows (which hand it to the backend to merge guest chat
// history onto the new/existing account -- see routes/auth.js) read and
// clear it the same way.
export function getGuestToken() {
  return localStorage.getItem('us_guest_token')
}

export function clearGuestToken() {
  localStorage.removeItem('us_guest_token')
}

export default api
