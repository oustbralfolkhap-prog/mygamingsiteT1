<template>
  <div class="min-h-screen bg-background text-on-surface font-body">
    <router-view />
    <!-- Global Chat Widget (shown to everyone, logged in or not, on non-support pages -- see ChatWidget.vue for the guest-session bootstrap) -->
    <ChatWidget v-if="!isOnSupportPage" />
    <Snackbar />
    <LoadingScreen v-if="ui.screenLoading" :message="ui.loadingMessage" />
    <InstallAppPrompt />
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { useUiStore } from '@/store/ui'
import { useGamesStore } from '@/store/games'
import Snackbar from '@/components/ui/Snackbar.vue'
import LoadingScreen from '@/components/ui/LoadingScreen.vue'
import InstallAppPrompt from '@/components/ui/InstallAppPrompt.vue'

// Lazy-loaded: pulls in socket.io-client, so it's split out of the main
// bundle and only fetched once this component actually mounts (immediately,
// for everyone, since the widget itself now also serves logged-out visitors
// -- see ChatWidget.vue's guest-session bootstrap).
const ChatWidget = defineAsyncComponent(() => import('@/components/ui/ChatWidget.vue'))

const route = useRoute()
const ui = useUiStore()

// Kick off the games catalog fetch as early as possible, regardless of which
// page the visitor lands on first -- by the time they navigate to Home/Games/
// a game detail page, it's usually already resolved (see store/games.js).
useGamesStore().fetchGames()

const isOnSupportPage = computed(() =>
  route.path.includes('/support') || route.path.includes('/admin/support')
)

// auth.fetchMe() is handled by the router guard in router/index.js
</script>
