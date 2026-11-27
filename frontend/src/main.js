import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './styles/main.css'
import './pwaInstall'

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')

// Completes the reload-and-redirect started in router/index.js's onError
// handler (stale chunk after a new deploy) -- lands the user where they were
// actually trying to go instead of wherever the reload happened to occur.
try {
  const redirect = sessionStorage.getItem('us_post_reload_redirect')
  if (redirect) {
    sessionStorage.removeItem('us_post_reload_redirect')
    router.replace(redirect)
  }
} catch {}

// Registered purely so the browser considers the site PWA-installable --
// see public/sw.js for what it does (and deliberately doesn't) cache.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
