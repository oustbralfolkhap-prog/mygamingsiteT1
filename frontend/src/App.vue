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
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import ChatWidget from '@/components/ui/ChatWidget.vue'
import Snackbar from '@/components/ui/Snackbar.vue'
import LoadingScreen from '@/components/ui/LoadingScreen.vue'

const auth = useAuthStore()
const route = useRoute()
const ui = useUiStore()

const isOnSupportPage = computed(() =>
  route.path.includes('/support') || route.path.includes('/admin/support')
)

onMounted(() => {
  if (auth.token && !auth.user) {
    auth.fetchMe()
  }
})
</script>
