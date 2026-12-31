<template>
  <div class="min-h-screen bg-background">
    <TopNav />
    <SideNav :show-side="showSide" />
    <!-- fullBleed: for a page that manages its own full-height scrolling
         internally (e.g. the Support inbox's own thread-list/conversation
         panes) -- skips the padded, max-width, centered content wrapper
         every other page gets, and pins height to exactly the viewport
         below the header instead of growing with content, so the page's
         own internal panes can scroll independently instead of the whole
         document scrolling. No footer either, since there's no natural
         place for one below a pane that already fills the remaining
         screen. -->
    <main v-if="fullBleed" :class="showSide ? 'md:ml-64' : ''" class="pt-20 h-screen overflow-hidden">
      <slot />
    </main>
    <template v-else>
      <main :class="showSide ? 'md:ml-64 pt-20' : 'pt-20'" class="min-h-screen">
        <div class="px-margin-mobile md:px-margin-desktop py-lg max-w-screen-2xl mx-auto">
          <slot />
        </div>
      </main>
    </template>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'
import TopNav    from './TopNav.vue'
import SideNav   from './SideNav.vue'
import { connectAdminSocket, getAdminSocket } from '@/composables/useAdminSocket'
import { useNotificationsStore } from '@/store/notifications'
import { useUiStore } from '@/store/ui'
import { useAuthStore } from '@/store/auth'

defineProps({ showSide: { type: Boolean, default: true }, fullBleed: { type: Boolean, default: false } })

const notifications = useNotificationsStore()
const ui = useUiStore()
const auth = useAuthStore()

// Self-hosted (public/sounds/) -- same files the 5 per-page listeners
// already use for their own in-page sound.
const bellSound = new Audio('/sounds/bell.mp3')
bellSound.volume = 0.5
const chatSound = new Audio('/sounds/chat.mp3')
chatSound.volume = 0.5

function playSound(audio) {
  audio.currentTime = 0
  audio.play().catch(() => {})
}

// This component is mounted on every admin route (used as a per-page
// wrapper, not a persistent router layout), so these are the ONE set of
// global listeners that fire regardless of which page is actually open --
// the thing the whole notification-bell feature exists for. Permission is
// the real gate server-side (these rooms are only joined if the account
// holds the matching permission -- see backend/config/socket.js), but each
// handler also checks auth.hasPermission() as a second layer so a UI bug
// can't surface a category this account can't act on.
function onPaymentSubmitted(payment) {
  if (!auth.hasPermission('payments')) return
  const amount = Number(payment.amount || 0).toFixed(2)
  const who = payment.userId?.name || payment.userId?.username || 'a player'
  notifications.pushItem('payments', `New payment — $${amount} from ${who}`, payment._id)
  notifications.scheduleRefetchPendingCounts()
  playSound(bellSound)
  ui.success(`New payment received — $${amount} from ${who}`, 6000, { label: 'View', to: '/payments' })
}

function onPaymentResolved() {
  if (!auth.hasPermission('payments')) return
  notifications.scheduleRefetchPendingCounts()
}

const LINK_PAYMENT_METHOD_LABELS = { card: 'Card', google_pay: 'Google Pay', apple_pay: 'Apple Pay', clover: 'Card' }

// Card/Google Pay/Apple Pay deposits need no admin review -- Clover's
// webhook approves or declines them on its own (see routes/clover.js) -- but
// unlike payment_submitted above, that resolution IS worth a toast from
// anywhere in the panel: it's a final outcome, not a checkout that might
// still be abandoned.
function onLinkPaymentUpdated(payment) {
  if (!auth.hasPermission('payments')) return
  if (payment.status !== 'approved' && payment.status !== 'rejected') return
  const amount = Number(payment.amount || 0).toFixed(2)
  const methodLabel = LINK_PAYMENT_METHOD_LABELS[payment.method] || payment.method
  playSound(bellSound)
  if (payment.status === 'approved') {
    ui.success(`Link payment approved — $${amount} (${methodLabel})`, 6000, { label: 'View', to: '/link-payments' })
  } else {
    ui.error(`Link payment declined — $${amount} (${methodLabel})`, 6000, { label: 'View', to: '/link-payments' })
  }
}

function onWithdrawalSubmitted(request) {
  if (!auth.hasPermission('withdrawals')) return
  const amount = Number(request.amount || 0).toFixed(2)
  const who = request.userId?.name || request.userId?.username || 'a player'
  notifications.pushItem('withdrawals', `New withdrawal — $${amount} from ${who}`, request._id)
  notifications.scheduleRefetchPendingCounts()
  playSound(bellSound)
  ui.success(`New withdrawal request — $${amount} from ${who}`, 6000, { label: 'View', to: '/withdrawals' })
}

function onWithdrawalResolved() {
  if (!auth.hasPermission('withdrawals')) return
  notifications.scheduleRefetchPendingCounts()
}

function onKycSubmitted(submission) {
  if (!auth.hasPermission('kyc')) return
  const who = submission.userId?.name || submission.userId?.username || 'a player'
  notifications.pushItem('kyc', `New KYC submission from ${who}`, submission._id)
  notifications.scheduleRefetchPendingCounts()
  playSound(bellSound)
  ui.success(`New identity verification submitted by ${who}`, 6000, { label: 'View', to: '/kyc' })
}

function onKycResolved() {
  if (!auth.hasPermission('kyc')) return
  notifications.scheduleRefetchPendingCounts()
}

function onSuggestionSubmitted(submission) {
  if (!auth.hasPermission('suggestions')) return
  const who = submission.userId?.name || submission.userId?.username || 'a player'
  const label = submission.type === 'suggestion' ? 'suggestion' : 'complaint/bug report'
  notifications.pushItem('suggestions', `New ${label} from ${who}`, submission._id)
  notifications.scheduleRefetchPendingCounts()
  playSound(bellSound)
  ui.success(`New ${label} submitted by ${who}`, 6000, { label: 'View', to: '/suggestions' })
}

function onSuggestionResolved() {
  if (!auth.hasPermission('suggestions')) return
  notifications.scheduleRefetchPendingCounts()
}

// Fires on every message AND on assign/close/open -- only assign/close/open
// updates lack lastMessageSenderRole, so this still only toasts/chimes for
// an actual inbound player message, but now on every one of them (not just
// the first), so staff doesn't miss a message in an ongoing conversation.
// The badge count itself is still re-synced on every one of these events.
function onThreadActivity(payload) {
  if (!auth.hasPermission('chat')) return
  notifications.scheduleRefetchPendingCounts()
  if (payload.lastMessageSenderRole === 'user') {
    // Matches /admin/notifications/recent's composite id exactly -- the
    // same thread can generate several distinct "new message" moments, so
    // this needs to be per-message, not per-thread.
    const eventId = `${payload.threadId}-${new Date(payload.lastMessageAt).getTime()}`
    notifications.pushItem('chat', payload.lastMessage || 'New support message', eventId)
    playSound(chatSound)
    ui.success('New support chat message', 6000, { label: 'View', to: '/support' })
  }
}

const CATEGORY_PRESENTATION = {
  payments:    { sound: () => bellSound, route: '/payments' },
  withdrawals: { sound: () => bellSound, route: '/withdrawals' },
  kyc:         { sound: () => bellSound, route: '/kyc' },
  chat:        { sound: () => chatSound, route: '/support' },
  suggestions: { sound: () => bellSound, route: '/suggestions' }
}

// Catches up on anything that happened while this admin's socket was
// disconnected or mid-reconnect -- the live handlers above only ever fire
// for events received while actually connected, so fetchPendingCounts()
// alone (which DOES already get called on every reconnect) kept the
// numbers right but silently dropped the toast/sound/bell-list entry
// itself for whatever was missed. Presents oldest-first per category so a
// burst of several missed events toasts in the order they actually
// happened, same as the player-side notification resync.
async function presentMissed() {
  const missed = await notifications.resyncMissed()
  for (const category of Object.keys(CATEGORY_PRESENTATION)) {
    const { sound, route } = CATEGORY_PRESENTATION[category]
    for (const item of (missed[category] || []).slice().reverse()) {
      notifications.pushItem(category, item.message, item.id)
      playSound(sound())
      ui.success(item.message, 6000, { label: 'View', to: route })
    }
  }
}

// 'connect' fires on the very first connection AND on every automatic
// reconnect after a drop (these logs show ping-timeout/transport-close
// reconnects happen constantly on real mobile/flaky networks).
function onSocketConnect() {
  presentMissed()
}

// Page Visibility API catches the case a dropped connection doesn't always
// cover on its own: backgrounding a tab doesn't reliably fire the
// WebSocket's disconnect/reconnect pair at all on some browsers/OSes -- it
// can just go quiet and resume later without a formal reconnect ever
// happening. Foregrounding the tab is the one event guaranteed to fire
// either way (mirrors ChatWidget.vue's own handleVisibilityChange on the
// player side).
function onVisibilityChange() {
  if (document.visibilityState === 'visible') presentMissed()
}

// Hard backstop independent of either event above -- caps how stale the
// bell can ever get at this interval, regardless of any edge case in
// reconnect/visibility detection on a given browser/OS/network.
let pollTimer = null

onMounted(() => {
  const socket = connectAdminSocket()
  presentMissed()
  document.addEventListener('visibilitychange', onVisibilityChange)
  pollTimer = setInterval(presentMissed, 30000)
  if (!socket) return
  socket.on('connect', onSocketConnect)
  socket.on('payment_submitted', onPaymentSubmitted)
  socket.on('payment_resolved', onPaymentResolved)
  // Deliberately NOT listening to link_payment_submitted/link_payment_updated
  // here -- those are card/Google Pay/Apple Pay/Clover deposits, resolved
  // automatically by Clover's webhook with no admin action needed, so they'd
  // just be a false "money received" alert for a checkout that may still
  // fail or get abandoned. LinkPayments.vue still listens to both directly
  // for its own in-page live list.
  socket.on('withdrawal_submitted', onWithdrawalSubmitted)
  socket.on('withdrawal_resolved', onWithdrawalResolved)
  socket.on('kyc_submitted', onKycSubmitted)
  socket.on('kyc_resolved', onKycResolved)
  socket.on('suggestion_submitted', onSuggestionSubmitted)
  socket.on('suggestion_resolved', onSuggestionResolved)
  socket.on('thread_activity', onThreadActivity)
  socket.on('link_payment_updated', onLinkPaymentUpdated)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  if (pollTimer) clearInterval(pollTimer)
  const socket = getAdminSocket()
  if (!socket) return
  socket.off('connect', onSocketConnect)
  socket.off('payment_submitted', onPaymentSubmitted)
  socket.off('payment_resolved', onPaymentResolved)
  socket.off('withdrawal_submitted', onWithdrawalSubmitted)
  socket.off('withdrawal_resolved', onWithdrawalResolved)
  socket.off('kyc_submitted', onKycSubmitted)
  socket.off('kyc_resolved', onKycResolved)
  socket.off('suggestion_submitted', onSuggestionSubmitted)
  socket.off('suggestion_resolved', onSuggestionResolved)
  socket.off('thread_activity', onThreadActivity)
  socket.off('link_payment_updated', onLinkPaymentUpdated)
})
</script>
