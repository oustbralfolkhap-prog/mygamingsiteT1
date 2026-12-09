<template>
  <div class="min-h-screen bg-background text-on-surface font-body relative">
    <!-- Only on pages that actually render TopNav/SideNav -- login/register/
         auth-callback have no navbar for the banner to sit above, and pushing
         a fixed top offset there with nothing compensating for it would just
         cover their own content. -->
    <ClientOnly v-if="hasNavbar">
      <InstallBanner />
    </ClientOnly>
    <router-view v-slot="{ Component, route: currentRoute }">
      <!-- Only the login/register swap gets a cross-fade -- scoped narrowly
           so every other route keeps its exact previous (no-transition)
           navigation behavior. -->
      <transition v-if="AUTH_PATHS.includes(currentRoute.path)" name="auth-fade">
        <component :is="Component" :key="currentRoute.path" />
      </transition>
      <component v-else :is="Component" />
    </router-view>
    <!-- Global Chat Widget (shown to everyone, logged in or not, on non-support pages -- see ChatWidget.vue for the guest-session bootstrap) -->
    <ClientOnly v-if="!isOnSupportPage">
      <ChatWidget />
    </ClientOnly>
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
import ClientOnly from '@/components/ui/ClientOnly.vue'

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

const AUTH_PATHS = ['/login', '/register']

// auth.fetchMe() is handled by the router guard in router/index.js
</script>

<style>
/* Scoped to the login/register swap only (see AUTH_PATHS above) -- a smooth
   simultaneous cross-dissolve (no mode="out-in") so the shared header/tabs/
   Google-button block never jumps, flashes, or snaps between the two routes.
   The leaving page is pulled out of flow during the overlap so it fades out
   on top of the incoming page instead of both stacking and doubling height. */
.auth-fade-enter-active,
.auth-fade-leave-active {
  transition: opacity 0.35s ease-in-out;
}
.auth-fade-enter-from,
.auth-fade-leave-to {
  opacity: 0;
}
.auth-fade-leave-active {
  position: absolute;
  inset: 0;
  width: 100%;
}
</style>
