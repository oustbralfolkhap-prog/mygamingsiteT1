<template>
  <div class="min-h-screen bg-background text-on-surface font-body">
    <router-view />
    <!-- Global Chat Widget (shown for logged-in users on non-support pages) -->
    <ChatWidget v-if="auth.isLoggedIn && !isOnSupportPage" />
    <Snackbar />
    <LoadingScreen v-if="ui.screenLoading" :message="ui.loadingMessage" />
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import Snackbar from '@/components/ui/Snackbar.vue'
import LoadingScreen from '@/components/ui/LoadingScreen.vue'

// Lazy-loaded: pulls in socket.io-client, which logged-out visitors (who never
// see this widget, per the v-if below) shouldn't have to download at all.
const ChatWidget = defineAsyncComponent(() => import('@/components/ui/ChatWidget.vue'))

const auth = useAuthStore()
const route = useRoute()
const ui = useUiStore()

const isOnSupportPage = computed(() =>
  route.path.includes('/support') || route.path.includes('/admin/support')
)

// auth.fetchMe() is handled by the router guard in router/index.js
</script>
