import { ViteSSG } from 'vite-ssg'
import { createPinia } from 'pinia'
import App from './App.vue'
import { routes, configureRouter } from './router'
import './styles/main.css'
import './pwaInstall'

export const createApp = ViteSSG(
  App,
  { routes, scrollBehavior: () => ({ top: 0 }) },
  ({ app, router, head, isClient }) => {
    app.use(createPinia())
    configureRouter(router, head)

    if (isClient) {
      // Browsers change a focused <input type="number">'s value when the mouse
      // wheel scrolls over it -- surprising and easy to trigger by accident on
      // money fields (deposit/withdraw amounts, etc.). Block that app-wide instead
      // of patching every individual input.
      document.addEventListener('wheel', (e) => {
        if (document.activeElement === e.target && e.target.tagName === 'INPUT' && e.target.type === 'number') {
          e.preventDefault()
        }
      }, { passive: false })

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
    }
  }
)
