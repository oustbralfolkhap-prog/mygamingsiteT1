<template>
  <div class="min-h-screen bg-background flex items-center justify-center">
    <div class="text-center">
      <div class="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-lg"></div>
      <p class="text-on-surface-variant font-display font-semibold text-xl">Entering the Lounge...</p>
    </div>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'

const route  = useRoute()
const router = useRouter()
const auth   = useAuthStore()

onMounted(async () => {
  const token  = route.query.token

  // Strip the token out of the URL/history immediately — it's sensitive and
  // shouldn't persist in browser history, sync, or shared screenshots.
  window.history.replaceState(null, '', window.location.pathname)

  if (token) {
    auth.setToken(token)
    await auth.fetchMe()

    if (auth.isStaff) {
      const adminUrl = import.meta.env.VITE_ADMIN_URL || 'http://localhost:5174'
      window.location.href = adminUrl
    } else {
      router.replace(route.query.redirect || '/')
    }
  } else {
    router.replace('/login?error=no_token')
  }
})
</script>
