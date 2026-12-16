<template>
  <div class="min-h-screen bg-background">
    <TopNav />
    <SideNav :show-side="showSide" />
    <main :class="showSide ? 'md:ml-64 pt-20' : 'pt-20'" class="min-h-screen">
      <div class="px-margin-mobile md:px-margin-desktop py-lg max-w-screen-2xl mx-auto">
        <slot />
      </div>
    </main>
    <AppFooter />
  </div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'
import TopNav    from './TopNav.vue'
import SideNav   from './SideNav.vue'
import AppFooter from './AppFooter.vue'
import { connectAdminSocket, getAdminSocket } from '@/composables/useAdminSocket'
import { useNotificationsStore } from '@/store/notifications'
import { useUiStore } from '@/store/ui'
import { useAuthStore } from '@/store/auth'

defineProps({ showSide: { type: Boolean, default: true } })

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
  notifications.pushItem('payments', `New payment — $${amount} from ${who}`)
  notifications.scheduleRefetchPendingCounts()
  playSound(bellSound)
  ui.info(`New payment received — $${amount} from ${who}`, 6000, { label: 'View', to: '/payments' })
}

function onPaymentResolved() {
  if (!auth.hasPermission('payments')) return
  notifications.scheduleRefetchPendingCounts()
}

function onWithdrawalSubmitted(request) {
  if (!auth.hasPermission('withdrawals')) return
  const amount = Number(request.amount || 0).toFixed(2)
  const who = request.userId?.name || request.userId?.username || 'a player'
  notifications.pushItem('withdrawals', `New withdrawal — $${amount} from ${who}`)
  notifications.scheduleRefetchPendingCounts()
  playSound(bellSound)
  ui.info(`New withdrawal request — $${amount} from ${who}`, 6000, { label: 'View', to: '/withdrawals' })
}

function onWithdrawalResolved() {
  if (!auth.hasPermission('withdrawals')) return
  notifications.scheduleRefetchPendingCounts()
}

function onKycSubmitted(submission) {
  if (!auth.hasPermission('kyc')) return
  const who = submission.userId?.name || submission.userId?.username || 'a player'
  notifications.pushItem('kyc', `New KYC submission from ${who}`)
  notifications.scheduleRefetchPendingCounts()
  playSound(bellSound)
  ui.info(`New identity verification submitted by ${who}`, 6000, { label: 'View', to: '/kyc' })
}

function onKycResolved() {
  if (!auth.hasPermission('kyc')) return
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
    notifications.pushItem('chat', payload.lastMessage || 'New support message')
    playSound(chatSound)
    ui.info('New support chat message', 6000, { label: 'View', to: '/support' })
  }
}

// 'connect' fires on the very first connection AND on every automatic
// reconnect after a drop (these logs show ping-timeout/transport-close
// reconnects happen constantly on real mobile/flaky networks) -- a
// payment/withdrawal/KYC event that fired while this admin's socket was
// mid-reconnect never reaches the handlers below, so the pending counts
// silently go stale until the admin happens to navigate (which remounts
// this component and re-fetches) or refresh. Re-fetching here closes that
// gap the same way the player-side chat/notification resync already does.
function onSocketConnect() {
  notifications.fetchPendingCounts()
}

onMounted(() => {
  const socket = connectAdminSocket()
  notifications.fetchPendingCounts()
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
  socket.on('thread_activity', onThreadActivity)
})

onUnmounted(() => {
  const socket = getAdminSocket()
  if (!socket) return
  socket.off('connect', onSocketConnect)
  socket.off('payment_submitted', onPaymentSubmitted)
  socket.off('payment_resolved', onPaymentResolved)
  socket.off('withdrawal_submitted', onWithdrawalSubmitted)
  socket.off('withdrawal_resolved', onWithdrawalResolved)
  socket.off('kyc_submitted', onKycSubmitted)
  socket.off('kyc_resolved', onKycResolved)
  socket.off('thread_activity', onThreadActivity)
})
</script>
