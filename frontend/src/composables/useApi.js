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

// Handle 401 globally
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('us_token')
      const isLoginRequest = err.config?.url?.includes('/auth/login')
      const isAlreadyOnLogin = window.location.pathname === '/login'
      if (!isLoginRequest && !isAlreadyOnLogin) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export default api
