<template>
  <div class="min-h-screen bg-background text-on-surface font-body relative">
    <!-- Only on pages that actually render TopNav/SideNav -- login/register/
         auth-callback have no navbar for the banner to sit above, and pushing
         a fixed top offset there with nothing compensating for it would just
         cover their own content. -->
    <InstallBanner v-if="hasNavbar" />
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
    <ChatWidget v-if="!isOnSupportPage" />
    <Snackbar />
    <LoadingScreen v-if="ui.screenLoading" :message="ui.loadingMessage" />
    <!-- Vercel Web Analytics -- independent of our own custom AnalyticsVisitor
         tracking (routes/analytics.js). Only reports real browsers that
         actually execute this script, so it's naturally immune to the kind
         of direct-API spam bot our own /track endpoint had to be hardened
         against -- a useful cross-check on raw traffic volume. -->
    <VercelAnalytics />
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Analytics as VercelAnalytics } from '@vercel/analytics/vue'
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

const AUTH_PATHS = ['/login', '/register']

// auth.fetchMe() is handled by the router guard in router/index.js

// Tracked app-wide (not per-page) so MobileBottomNav can hide itself any
// time a text field is focused, anywhere -- see ui.isKeyboardOpen for why.
const FIELD_TAGS = ['INPUT', 'TEXTAREA']

function handleFocusIn(e) {
  if (FIELD_TAGS.includes(e.target.tagName)) ui.setKeyboardOpen(true)
}

function handleFocusOut(e) {
  if (!FIELD_TAGS.includes(e.target.tagName)) return
  // Deferred: when focus moves straight from one field to another, focusout
  // on the old one fires before focusin on the new one, so checking
  // document.activeElement synchronously here would see neither and flash
  // the nav back in between two fields on the same form.
  setTimeout(() => {
    const active = document.activeElement
    if (!active || !FIELD_TAGS.includes(active.tagName)) ui.setKeyboardOpen(false)
  }, 0)
}

// iOS's own keyboard-dismiss control (and swiping it away) hides the
// keyboard without blurring the field underneath -- the field stays
// document.activeElement, so focusout above never fires and the nav bar
// stayed hidden forever. visualViewport.height actually shrinks/grows with
// the real on-screen keyboard regardless of focus state, so it's used here
// as the authoritative closing signal; focusin above still gives the
// immediate opening signal without waiting for the resize to land.
//
// Comparing against the live window.innerHeight (instead of this tracked
// baseline) was wrong: focusing a field also makes Safari collapse its own
// URL bar/toolbar, which grows window.innerHeight at roughly the same time
// the keyboard shrinks visualViewport.height, so the diff could land under
// the threshold while the keyboard was still fully open -- flipping the nav
// back on and leaving a gap where its padding was still reserved. Tracking
// the tallest visualViewport.height actually observed isn't affected by the
// browser chrome's own resizing (chrome collapsing with no keyboard just
// ratchets this baseline up, same as a real "fully closed" reading would).
let maxViewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight

function handleViewportResize() {
  if (!window.visualViewport) return
  const vh = window.visualViewport.height
  if (vh > maxViewportHeight) maxViewportHeight = vh
  ui.setKeyboardOpen((maxViewportHeight - vh) > 150)
}

// iOS Safari doesn't always repaint a `fixed` element into its corrected
// position the moment the keyboard that was overlapping it closes -- it can
// sit "stuck" until the next scroll gesture forces a repaint, which is the
// gap that lingered until the user manually scrolled. Nudging the scroll
// position (even by zero) right as the nav reappears forces that repaint
// immediately instead of waiting on the user.
watch(() => ui.isKeyboardOpen, (open) => {
  if (open) return
  requestAnimationFrame(() => window.scrollTo(window.scrollX, window.scrollY))
})

onMounted(() => {
  document.addEventListener('focusin', handleFocusIn)
  document.addEventListener('focusout', handleFocusOut)
  window.visualViewport?.addEventListener('resize', handleViewportResize)
})

onUnmounted(() => {
  document.removeEventListener('focusin', handleFocusIn)
  document.removeEventListener('focusout', handleFocusOut)
  window.visualViewport?.removeEventListener('resize', handleViewportResize)
})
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
