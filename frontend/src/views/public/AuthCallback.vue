<template>
  <div class="min-h-screen bg-background flex items-center justify-center">
    <div class="text-center">
      <div class="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-lg"></div>
      <p class="text-on-surface-variant font-display font-semibold text-xl">Entering the Crown...</p>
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
  const isNew  = route.query.isNew === 'true'

  if (token) {
    auth.setToken(token)
    await auth.fetchMe()

    if (isNew) {
      router.push('/spin')
    } else {
      router.push(route.query.redirect || '/dashboard')
    }
  } else {
    router.push('/login?error=no_token')
  }
})
</script>
