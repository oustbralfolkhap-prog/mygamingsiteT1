import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { pinia } from './pinia'
import './styles/main.css'

const app = createApp(App)
app.use(pinia)
app.use(router)
app.mount('#app')

// Browsers change a focused <input type="number">'s value when the mouse
// wheel scrolls over it -- surprising and easy to trigger by accident on
// money fields (balance adjustments, etc.). Block that app-wide instead of
// patching every individual input.
document.addEventListener('wheel', (e) => {
  if (document.activeElement === e.target && e.target.tagName === 'INPUT' && e.target.type === 'number') {
    e.preventDefault()
  }
}, { passive: false })

// Completes the reload-and-redirect started in router/index.js's onError
// handler (stale chunk after a new deploy) -- lands the user where they were
// actually trying to go instead of wherever the reload happened to occur.
try {
  const redirect = sessionStorage.getItem('us_admin_post_reload_redirect')
  if (redirect) {
    sessionStorage.removeItem('us_admin_post_reload_redirect')
    router.replace(redirect)
  }
} catch {}
