import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' }
})

// Attach JWT token to every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('us_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Handle 401 globally -- only force a redirect to /login for a real logged-in
// session gone bad (e.g. an expired/invalidated token on a protected
// request). A failed /auth/login attempt itself also responds 401 (wrong
// password) -- without excluding it here, this redirect fired on every bad
// login and hard-reloaded the page, wiping out the "Invalid email or
// password" error the login form had just shown before the admin could even
// read it.
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      const hadRealSession = !!localStorage.getItem('us_token')
      localStorage.removeItem('us_token')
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

export default api
