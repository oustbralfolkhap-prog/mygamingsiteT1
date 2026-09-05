<template>
  <div class="min-h-screen bg-background flex items-center justify-center font-body text-on-surface">
    <!-- Background Gradient -->
    <div class="fixed inset-0 z-0">
      <div class="w-full h-full" style="background: radial-gradient(circle at 50% 50%, #201335 0%, #110e07 100%)"></div>
    </div>

    <!-- Spinner & Status Card -->
    <div class="relative z-10 text-center space-y-md max-w-sm px-md">
      <div class="glass-gold p-xl rounded-xl shadow-gold space-y-lg flex flex-col items-center">
        <!-- Spinner or Error Status Icon -->
        <div v-if="!errorOccurred" 
             class="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin">
        </div>
        <div v-else 
             class="w-16 h-16 rounded-full bg-error-container border border-error/30 flex items-center justify-center shadow-gold-sm text-error animate-bounce">
          <span class="material-symbols-outlined text-4xl" style="font-variation-settings: 'FILL' 1">gpp_bad</span>
        </div>

        <div class="space-y-sm">
          <h2 class="font-display font-semibold text-xl tracking-tight" :class="errorOccurred ? 'text-error' : 'text-primary'">
            {{ errorOccurred ? 'Security Exception' : 'Access Gate' }}
          </h2>
          <p class="text-xs text-on-surface-variant font-medium leading-relaxed transition-all duration-300">
            {{ statusMessage }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'

const route  = useRoute()
const router = useRouter()
const auth   = useAuthStore()

const statusMessage = ref('Validating staff credentials...')
const errorOccurred = ref(false)

onMounted(async () => {
  const token = route.query.token

  // Strip the token out of the URL/history immediately — it's sensitive and
  // shouldn't persist in browser history, sync, or shared screenshots. This
  // page also holds it visible in the address bar for several seconds via
  // the setTimeout delays below, so this needs to happen up front.
  window.history.replaceState(null, '', window.location.pathname)

  if (token) {
    auth.setToken(token)
    try {
      statusMessage.value = 'Contacting central security gateway...'
      await auth.fetchMe()

      // Validate staff authorization role (agent, admin, or superadmin)
      if (auth.isAgent) {
        statusMessage.value = 'Access Granted. Generating session keys...'
        setTimeout(() => {
          router.push('/')
        }, 1000)
      } else {
        errorOccurred.value = true
        statusMessage.value = 'Access Denied: You do not possess staff role permissions for the Admin Center.'
        // Wipe token and redirect to login shortly
        setTimeout(async () => {
          await auth.logout()
        }, 4000)
      }
    } catch (e) {
      errorOccurred.value = true
      statusMessage.value = 'Authentication validation failed. Please try again.'
      setTimeout(() => {
        router.push('/login?error=server_error')
      }, 3000)
    }
  } else {
    errorOccurred.value = true
    statusMessage.value = 'No secure authentication token was supplied.'
    setTimeout(() => {
      router.push('/login?error=no_token')
    }, 2000)
  }
})
</script>
