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
  // Guarded for SSG's Node-side prerender pass (no localStorage there) --
  // it still makes the request, just unauthenticated, exactly right for the
  // public endpoints (e.g. GET /games) that pass runs during a build.
  if (typeof localStorage === 'undefined') return config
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
    if (typeof localStorage === 'undefined') return Promise.reject(err)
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

// Mints (or reuses) the anonymous guest-chat session, shared between
// ChatWidget.vue (mounted globally) and SupportView.vue (mounted per-route)
// so a fresh guest landing straight on /support doesn't race both of them
// into minting two separate guest accounts/tokens at once -- whichever
// localStorage write lost the race would otherwise leave the other
// component authenticating as a different guest than the thread it already
// fetched, producing 403s. Concurrent callers await the same in-flight
// request instead of each firing their own.
let guestSessionPromise = null
export function ensureGuestSession(isLoggedIn) {
  if (isLoggedIn) return Promise.resolve(true)
  if (getGuestToken()) return Promise.resolve(true)
  if (guestSessionPromise) return guestSessionPromise
  guestSessionPromise = api.post('/support/guest')
    .then(({ data }) => {
      localStorage.setItem('us_guest_token', data.data.token)
      return true
    })
    .catch(e => {
      console.error('Failed to start guest chat session', e)
      return false
    })
    .finally(() => { guestSessionPromise = null })
  return guestSessionPromise
}

export default api
