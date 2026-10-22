<template>
  <div class="min-h-screen bg-background text-on-surface font-body">
    <!-- Only on pages that actually render TopNav/SideNav -- login/register/
         auth-callback have no navbar for the banner to sit above, and pushing
         a fixed top offset there with nothing compensating for it would just
         cover their own content. -->
    <InstallBanner v-if="hasNavbar" />
    <router-view />
    <!-- Global Chat Widget (shown to everyone, logged in or not, on non-support pages -- see ChatWidget.vue for the guest-session bootstrap) -->
    <ChatWidget v-if="!isOnSupportPage" />
    <Snackbar />
    <LoadingScreen v-if="ui.screenLoading" :message="ui.loadingMessage" />
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { useUiStore } from '@/store/ui'
import { useGamesStore } from '@/store/games'
import Snackbar from '@/components/ui/Snackbar.vue'
import LoadingScreen from '@/components/ui/LoadingScreen.vue'
import InstallBanner from '@/components/ui/InstallBanner.vue'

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

const NO_NAVBAR_PATHS = ['/login', '/register', '/auth/callback']
const hasNavbar = computed(() => !NO_NAVBAR_PATHS.includes(route.path))

// auth.fetchMe() is handled by the router guard in router/index.js
</script>
