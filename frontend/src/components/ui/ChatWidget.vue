<template>
  <!-- Lifted clear of the mobile bottom nav when logged in (it only renders
       on mobile for a logged-in player -- see MobileBottomNav), since that
       bar is also fixed to the bottom of the screen and would otherwise
       overlap this panel/button. -->
  <div ref="widgetEl" class="fixed right-6 z-50 flex flex-col items-end max-w-[calc(100vw-2rem)] sm:max-w-none"
    :class="auth.isLoggedIn ? 'bottom-[5.5rem] md:bottom-6' : 'bottom-6'">
    <!-- Mini Chat Panel -->
    <Transition name="slide-up">
      <div v-if="ui.isChatOpen"
        class="w-[calc(100vw-2rem)] sm:w-96 h-[480px] sm:h-[500px] max-h-[80vh] mb-md glass-purple rounded-2xl overflow-hidden shadow-2xl border border-primary/20 flex flex-col">
        <!-- Header -->
        <div class="p-md bg-surface-container border-b border-outline-variant flex items-center justify-between">
          <div class="flex items-center gap-sm">
            <div class="w-9 h-9 rounded-full bg-secondary-container flex items-center justify-center border border-secondary/20">
              <span class="material-symbols-outlined text-md text-on-secondary-container" style="font-variation-settings:'FILL' 1">support_agent</span>
            </div>
            <div>
              <p class="font-bold text-sm text-on-surface">Support Chat</p>
              <div class="flex items-center gap-xs">
                <span class="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                <span class="text-xs text-on-surface-variant">Concierge Online</span>
              </div>
            </div>
          </div>
          <!-- Close inside header -->
          <button @click="ui.isChatOpen = false" class="text-on-surface-variant hover:text-error transition-colors cursor-pointer">
            <span class="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <!-- Messages Area -->
        <div ref="chatEl" class="flex-grow overflow-y-auto p-md space-y-sm bg-background/40" style="scrollbar-width: thin;">
          <template v-if="selectedMessages.length > 0">
            <div v-for="msg in selectedMessages" :key="msg._id || msg.id"
              class="flex gap-sm" :class="isMessageFromMe(msg) ? 'flex-row-reverse' : ''">
              
              <!-- Sender Icon -->
              <div class="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-[10px]"
                :class="isMessageFromMe(msg) 
                  ? 'bg-primary text-on-primary' 
                  : (msg.senderRole === 'system' ? 'bg-surface-container-highest text-on-surface-variant' : 'bg-secondary-container text-on-secondary-container')">
                <span class="material-symbols-outlined text-xs">
                  {{ isMessageFromMe(msg) ? 'person' : (msg.senderRole === 'system' ? 'notifications' : 'support_agent') }}
                </span>
              </div>

              <!-- Bubble -->
              <div class="max-w-[75%]">
                <div v-if="msg.senderRole === 'system'"
                  class="px-md py-xs rounded-lg bg-surface-container-highest/60 border border-outline-variant/30 text-on-surface-variant text-[10px] text-center italic">
                  <p>{{ msg.message }}</p>
                </div>
                <div v-else class="px-md py-sm rounded-xl text-xs border"
                  :class="isMessageFromMe(msg)
                    ? 'gold-gradient border-primary/20 text-on-primary rounded-tr-xs'
                    : 'bg-surface-container border-outline-variant/30 text-on-surface rounded-tl-xs'">
                  <p v-if="msg.message" class="whitespace-pre-wrap leading-relaxed">{{ msg.message }}</p>
                  
                  <!-- Message attachments -->
                  <div v-if="msg.attachments && msg.attachments.length" class="mt-xs space-y-xs">
                    <div v-for="(img, idx) in msg.attachments" :key="idx" 
                      class="relative rounded-lg overflow-hidden border border-white/10 shadow cursor-pointer hover:opacity-90 transition-opacity max-w-full"
                      @click="openLightbox(img)">
                      <img :src="img" class="max-h-40 w-auto max-w-full object-contain rounded-lg" />
                    </div>
                  </div>
                </div>
                <p class="text-[8px] text-on-surface-variant/60 mt-0.5" :class="isMessageFromMe(msg) ? 'text-right' : ''">
                  {{ formatTime(msg.createdAt) }}
                </p>
              </div>
            </div>
          </template>

          <div v-else-if="loading" class="h-full flex flex-col items-center justify-center space-y-sm">
            <div class="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
            <p class="text-xs text-on-surface-variant">Connecting...</p>
          </div>

          <div v-else class="h-full flex flex-col items-center justify-center text-center p-md">
            <span class="material-symbols-outlined text-on-surface-variant text-4xl block mb-xs">chat</span>
            <p class="text-xs text-on-surface-variant">No messages yet. Say hello to support!</p>
          </div>
        </div>

        <!-- Attachment Preview Area -->
        <div v-if="attachmentPreview" class="px-md py-xs bg-surface-container border-t border-outline-variant flex items-center justify-between">
          <div class="relative w-14 h-14 rounded-lg overflow-hidden border border-primary/30 shadow">
            <img :src="attachmentPreview" class="w-full h-full object-cover" />
            <button @click="clearAttachment" class="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity text-error cursor-pointer">
              <span class="material-symbols-outlined text-sm font-bold">delete</span>
            </button>
          </div>
          <button @click="clearAttachment" class="text-on-surface-variant hover:text-error text-[10px] flex items-center gap-xs cursor-pointer">
            <span class="material-symbols-outlined text-xs">close</span>
            Remove Image
          </button>
        </div>

        <!-- Input Area -->
        <div class="p-md border-t border-outline-variant bg-surface-container">
          <div class="flex gap-sm items-center bg-surface-container-low rounded-xl border border-outline-variant/60 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20 transition-all p-xs px-sm">
            <button @click="triggerFileInput" class="text-on-surface-variant hover:text-primary transition-colors cursor-pointer flex items-center justify-center p-xs">
              <span class="material-symbols-outlined text-sm">image</span>
            </button>
            <input type="file" ref="fileInput" class="hidden" accept="image/*" @change="onFileSelected" />

            <input v-model="reply" @keyup.enter="sendReply"
              placeholder="Send message to support..."
              class="flex-grow bg-transparent border-none outline-none focus:ring-0 text-xs text-on-surface py-xs placeholder:text-on-surface-variant" />
            <button
              @click="sendReply"
              :disabled="sending || (!reply.trim() && !attachmentPreview)"
              class="w-8 h-8 gold-gradient rounded-lg flex items-center justify-center shadow-gold active:scale-95 transition-transform flex-shrink-0 disabled:opacity-40 cursor-pointer"
            >
              <span v-if="sending" class="w-3.5 h-3.5 border-2 border-on-primary border-t-transparent rounded-full animate-spin"></span>
              <span v-else class="material-symbols-outlined text-sm text-on-primary">send</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Chat Button: hidden on mobile once logged in -- the bottom nav's
         Chat icon is the trigger there instead; still used on desktop
         regardless of login state (no bottom nav there), and on mobile for
         a logged-out guest (no bottom nav for them either). -->
    <button @click="ui.toggleChat()"
      :class="auth.isLoggedIn ? 'hidden md:flex' : 'flex'"
      class="w-14 h-14 bg-secondary-container text-on-secondary-container rounded-full shadow-purple
             items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer relative"
      style="box-shadow: 0 0 15px rgba(93,3,202,0.4)">
      <!-- Unread Indicator (pulsing dot) -->
      <span v-if="ui.hasUnreadChat" class="absolute top-0 right-0 w-3.5 h-3.5 bg-primary rounded-full border border-background shadow animate-pulse"></span>

      <span class="material-symbols-outlined text-2xl" style="font-variation-settings: 'FILL' 1;">
        {{ ui.isChatOpen ? 'close' : 'chat' }}
      </span>
    </button>

    <!-- Lightbox Modal -->
    <Transition name="fade">
      <div v-if="lightboxImage" 
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-lg"
        @click="lightboxImage = null">
        <button class="absolute top-6 right-6 text-white/80 hover:text-white transition-colors cursor-pointer bg-white/10 hover:bg-white/20 p-2 rounded-full flex items-center justify-center">
          <span class="material-symbols-outlined text-lg">close</span>
        </button>
        <img :src="lightboxImage" class="max-h-[85vh] max-w-[90vw] object-contain rounded-lg shadow-2xl border border-white/10 animate-scale-in" />
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { useNotificationsStore } from '@/store/notifications'
import { useGameSyncStore } from '@/store/gameSync'
import api, { getGuestToken, ensureGuestSession } from '@/composables/useApi'
import { useUnlockAudio } from '@/composables/useUnlockAudio'
import { isMobilePhone } from '@/composables/useIsMobilePhone'

const auth             = useAuthStore()
const ui               = useUiStore()
const loading          = ref(false)
const sending          = ref(false)
const reply            = ref('')
const activeThread     = ref(null)
const selectedMessages = ref([])
const chatEl           = ref(null)

const fileInput         = ref(null)
const attachmentPreview = ref(null)
const lightboxImage     = ref(null)
const widgetEl          = ref(null)

// Closes the panel on any click that lands outside this whole widget
// (button + panel + lightbox, all under the same ref). mousedown, not
// click, so it fires before whatever was clicked handles its own click
// -- otherwise a click inside the newly-focused element right behind the
// panel could get swallowed by the panel's own disappearing act.
function handleClickOutside(event) {
  if (ui.isChatOpen && widgetEl.value && !widgetEl.value.contains(event.target)) {
    ui.isChatOpen = false
  }
}

import { io } from 'socket.io-client'

let socket = null

// Pre-create notification sound for reuse. Self-hosted (public/sounds/) --
// a previous version pointed at a third-party CDN URL that silently started
// returning 403s, so the chime never actually played for anyone.
const notificationSound = new Audio('/sounds/chat.mp3')
notificationSound.volume = 0.5
let unlockAudio = null

// A logged-out visitor can still chat: mint (or reuse) an anonymous guest
// session so every /support/* call and the socket connection authenticate as
// that guest account. See useApi.js's request interceptor (falls back to
// this token when there's no real session) and routes/support.js's
// POST /guest. If they later register/log in, the backend merges this
// guest's thread onto their real account (see routes/auth.js) -- the widget
// itself doesn't need to do anything special for that beyond re-initializing
// once auth.isLoggedIn flips true.
async function ensureChatSession() {
  return ensureGuestSession(auth.isLoggedIn)
}

// ChatWidget mounts globally in App.vue as a sibling of <router-view>, so on
// a fresh page load it races the router guard's auth.fetchMe() instead of
// waiting on it. A valid token is already in auth.token synchronously (read
// from localStorage at store creation), but auth.isLoggedIn also requires
// auth.user, which only arrives once fetchMe() resolves -- so without this
// wait, every already-logged-in page load would initialize chat as a guest
// first (wasted /support/guest + /support/active + .../messages calls),
// then immediately re-initialize for real the moment auth.isLoggedIn flips
// true, doubling the widget's network cost on every page. Resolves
// immediately (no wait) for a genuine logged-out visitor, who has no token
// to resolve in the first place.
function waitForAuthResolved(timeoutMs = 4000) {
  return new Promise((resolve) => {
    if (auth.user || !auth.token) { resolve(); return }
    const stop = watch(() => [auth.user, auth.token], () => {
      if (auth.user || !auth.token) {
        stop()
        clearTimeout(timer)
        resolve()
      }
    })
    const timer = setTimeout(() => { stop(); resolve() }, timeoutMs)
  })
}

// Backstop for the same missed-message gap as the socket 'connect' resync
// below, for the case iOS actually covers more often: backgrounding a tab
// doesn't reliably fire the WebSocket's 'disconnect'/'connect' pair at all
// (it can just go quiet and resume later without ever formally reconnecting),
// so foregrounding the tab is the one event guaranteed to fire either way.
// Guarded on `initialized` -- a guest who's never opened the panel has no
// session (guest or real) to resync yet, see ensureInitialized() below.
function handleVisibilityChange() {
  if (document.visibilityState === 'visible' && initialized) {
    pollMissed();
  }
}

// Hard backstop independent of the socket 'connect' and visibilitychange
// resyncs above -- those cover the common cases, but a notification/chat
// reply should never depend on either firing promptly on every browser/OS/
// network. Caps how stale this tab can ever get at this interval instead.
//
// fetchActiveThread() alone already flips the unread dot on for a reply that
// arrived while this device was offline (see its own comment), but that's
// the ONLY effect it has -- it never shows the toast/chime the live
// 'new_message' handler below gives for the exact same reply, which is what
// produced a dot with no toast on a connection that only ever recovers
// through this backstop. Diffing selectedMessages before/after loadMessages()
// catches that gap by re-running the same presentation side effects for
// whatever actually turns out to be new.
async function pollMissed() {
  const knownIds = new Set(selectedMessages.value.map(m => m._id || m.id));
  await fetchActiveThread();
  useNotificationsStore().resyncMissed();
  if (!activeThread.value) return;
  await loadMessages();
  const newReplies = selectedMessages.value.filter(m =>
    !knownIds.has(m._id || m.id) && !isMessageFromMe(m) && m.senderRole !== 'system'
  );
  if (newReplies.length) {
    playChime();
    if (!ui.isChatOpen) {
      ui.hasUnreadChat = true;
      ui.success('New message from support');
    } else {
      markThreadRead();
    }
  }
}

// A real logged-in account gets its session (and the socket that also
// delivers balance/notification pushes beyond just chat) eagerly on mount.
// A guest's session is purely for chat, so this stays false for one until
// they actually open the panel (see the isChatOpen watcher below) instead of
// minting a throwaway guest account (routes/support.js's POST /guest) for
// every single anonymous visitor who merely loads a page.
let initialized = false
async function ensureInitialized() {
  if (initialized) return
  if (await ensureChatSession()) {
    initialized = true
    await initWidget()
  }
}

let pollTimer = null

onMounted(async () => {
  document.addEventListener('mousedown', handleClickOutside)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  // No point unlocking a chime that playChime() will never actually play on
  // a phone.
  if (!isMobilePhone()) unlockAudio = useUnlockAudio(notificationSound)

  // Guarded on `initialized` inside pollMissed's callers elsewhere, but this
  // interval itself runs regardless (cheap no-op check) -- a guest who never
  // opens the panel has nothing to resync and ensureChatSession()/
  // fetchActiveThread() below already no-op gracefully without a session.
  pollTimer = setInterval(() => { if (initialized) pollMissed() }, 45000)

  if (auth.token && !auth.user) {
    await waitForAuthResolved()
  }
  if (auth.isLoggedIn) {
    await ensureInitialized()
  }

  // Registered only now (after the initial resolution above), so this only
  // reacts to a genuine LATER login/logout while the widget is already
  // mounted -- never to auth.isLoggedIn's initial settling, which the wait
  // above already accounted for.
  watch(() => auth.isLoggedIn, async (isLoggedIn) => {
    disconnectSocket()
    activeThread.value = null
    selectedMessages.value = []
    ui.hasUnreadChat = false
    initialized = false
    // Logging in consumes/merges the guest token server-side (see
    // routes/auth.js) and the login views already clear it locally --
    // reinitialize immediately so notifications/balance pushes keep working.
    // Logging out, though, shouldn't immediately mint a fresh guest account;
    // defer that the same way a brand new anonymous visitor does, until they
    // actually open the panel again.
    if (isLoggedIn) {
      await ensureInitialized()
    }
  })
})

onUnmounted(() => {
  disconnectSocket()
  document.removeEventListener('mousedown', handleClickOutside)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  if (pollTimer) clearInterval(pollTimer)
  if (unlockAudio) unlockAudio()
})

// Watch the open state.
watch(() => ui.isChatOpen, async (newVal) => {
  if (newVal) {
    // First time a guest actually opens the panel -- this is the "using
    // chat" moment that earns them a session (see ensureInitialized above).
    // A no-op for an already-initialized real account.
    loading.value = true
    try {
      await ensureInitialized()
    } finally {
      loading.value = false
    }
    ui.hasUnreadChat = false
    if (!activeThread.value) {
      loading.value = true
      try {
        await fetchActiveThread()
      } finally {
        loading.value = false
      }
    }
    markThreadRead()
    // Messages are already loaded once by initWidget() and kept live via the
    // socket's new_message handler — only re-fetch if we somehow have none yet
    // (e.g. the thread was just resolved above), not on every single open.
    if (selectedMessages.value.length === 0) {
      await loadMessages()
    }
    await nextTick()
    if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight
  }
})

async function initWidget() {
  await fetchActiveThread()
  if (activeThread.value) {
    await loadMessages()
  }
  connectSocket()
}

function disconnectSocket() {
  if (socket) {
    if (activeThread.value) {
      socket.emit('leave_thread', activeThread.value._id || activeThread.value.id);
    }
    socket.disconnect();
    socket = null;
  }
}

function connectSocket() {
  disconnectSocket();

  const token = localStorage.getItem('us_token') || getGuestToken();
  if (!token) return;

  const socketUrl = import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
    : (window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin);

  socket = io(socketUrl, {
    auth: { token },
    // Backend runs on more than 1 Railway replica with no sticky-session
    // routing, so HTTP long-polling (the default first transport) kept
    // landing on a different replica than the one that owned the session
    // and getting rejected -- forcing straight to WebSocket sidesteps that
    // entirely since it's one persistent connection, not repeated requests.
    transports: ['websocket']
  });
  
  socket.on('connect', () => {
    if (activeThread.value) {
      socket.emit('join_thread', activeThread.value._id || activeThread.value.id);
    }
    // 'connect' also fires on every automatic reconnect (e.g. after the
    // phone locks/backgrounds the tab and the WebSocket drops) -- anything
    // that fired while disconnected (a staff reply, a deposit/withdrawal
    // approval, etc.) never reaches the live handlers below, so this
    // catches up the same way pollMissed()'s other two callers do.
    pollMissed();
  });

  socket.on('new_message', (msg) => {
    const exists = selectedMessages.value.some(m => (m._id || m.id) === (msg._id || msg.id));
    if (!exists) {
      selectedMessages.value.push(msg);
      if (!isMessageFromMe(msg) && msg.senderRole !== 'system') {
        playChime();
        if (!ui.isChatOpen) {
          ui.hasUnreadChat = true;
          // Only while the panel is closed -- with it open they're already
          // looking at the message appear live, so a toast on top would be
          // redundant. Deliberately generic (no message preview) -- this is
          // a support inbox, not a place to leak message content into a
          // toast that lingers on screen.
          ui.success('New message from support');
        } else {
          markThreadRead();
        }
      }
      nextTick(() => {
        if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight;
      });
    }
  });

  // This is the one socket connection every page keeps open (guest or
  // logged in), so it also doubles as the delivery channel for account
  // notifications (deposit/withdrawal approved/rejected, etc.) and live
  // balance updates -- see routes/admin.js, routes/withdrawals.js and
  // config/notifications.js on the backend. A guest will simply never
  // receive these (nothing server-side ever emits them to a guest's room).
  socket.on('notification', (notification) => {
    useNotificationsStore().handleIncoming(notification);
  });

  socket.on('balance_update', (snapshot) => {
    if (auth.user) {
      auth.user.depositBalance = snapshot.depositBalance;
      auth.user.bonusBalance = snapshot.bonusBalance;
      if (snapshot.vipTier !== undefined) auth.user.vipTier = snapshot.vipTier;
      if (snapshot.lifetimeDepositTotal !== undefined) auth.user.lifetimeDepositTotal = snapshot.lifetimeDepositTotal;
      if (snapshot.lifetimeXP !== undefined) auth.user.lifetimeXP = snapshot.lifetimeXP;
      if (snapshot.walletWithdrawPrincipal !== undefined) auth.user.walletWithdrawPrincipal = snapshot.walletWithdrawPrincipal;
      if (snapshot.status !== undefined) auth.user.status = snapshot.status;
      if (snapshot.spinsAvailable !== undefined) auth.user.spinsAvailable = snapshot.spinsAvailable;
    }
  });

  // An admin adding/withdrawing score on the player's behalf (see
  // routes/admin.js) changes a GameAccount, not the User document, so it
  // isn't covered by balance_update above -- relay it through gameSync so
  // GameDetailView.vue can patch its own account refs live if that account
  // happens to be open right now.
  socket.on('game_account_updated', (payload) => {
    useGameSyncStore().setAccountUpdate(payload);
  });
}

async function fetchActiveThread() {
  try {
    const { data } = await api.get('/support/active')
    activeThread.value = data.data
    // A brand new thread means the welcome message was just created server-side
    // (not delivered over the socket like a live reply, so it never hits the
    // new_message handler below) -- flag it unread so a first-time visitor
    // actually notices there's a message waiting, same as any other reply.
    // Likewise, a staff reply that arrived while this device was offline/
    // backgrounded (so it never hit the live socket handler either) is still
    // reflected in userUnreadCount server-side -- check it here so reopening
    // the app still shows the unread dot instead of only ever catching it live.
    if ((data.data.isNew || data.data.userUnreadCount > 0) && !ui.isChatOpen) {
      ui.hasUnreadChat = true
    }
  } catch (e) {
    console.error("Failed to load active support thread in widget", e)
  }
}

function playChime() {
  // A phone only gets the snackbar + unread badge, never the sound.
  if (isMobilePhone()) return
  notificationSound.currentTime = 0
  notificationSound.play().catch(e => console.log('Audio autoplay blocked or failed', e))
}

// Fire-and-forget: only called when the floating panel is actually open, so
// the server's unread count doesn't get cleared by the silent background
// prefetch in initWidget()/loadMessages(). See routes/support.js's
// POST .../read for why this is a separate call from loading messages.
function markThreadRead() {
  if (!activeThread.value) return
  const id = activeThread.value._id || activeThread.value.id
  api.post(`/support/threads/${id}/read`).catch(() => {})
}

async function loadMessages() {
  if (!activeThread.value) {
    await fetchActiveThread()
    return
  }
  const id = activeThread.value._id || activeThread.value.id
  try {
    const { data } = await api.get(`/support/threads/${id}/messages`)
    selectedMessages.value = data.data.messages
    await nextTick()
    if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight
  } catch (e) {
    console.error("Failed to load thread messages in widget", e)
  }
}

function triggerFileInput() {
  if (fileInput.value) {
    fileInput.value.click()
  }
}

function onFileSelected(event) {
  const file = event.target.files[0]
  if (!file) return
  
  if (file.size > 10 * 1024 * 1024) {
    ui.error('Image size must be less than 10MB')
    return
  }
  
  const reader = new FileReader()
  reader.onload = (e) => {
    attachmentPreview.value = e.target.result
  }
  reader.readAsDataURL(file)
}

function clearAttachment() {
  attachmentPreview.value = null
  if (fileInput.value) {
    fileInput.value.value = ''
  }
}

async function sendReply() {
  if ((!reply.value.trim() && !attachmentPreview.value) || !activeThread.value) return
  const text = reply.value.trim()
  const imageBase64 = attachmentPreview.value
  
  reply.value = ''
  clearAttachment()
  
  const id = activeThread.value._id || activeThread.value.id
  sending.value = true
  try {
    const payload = { message: text }
    if (imageBase64) {
      payload.attachments = [imageBase64]
    }
    const { data } = await api.post(`/support/threads/${id}/messages`, payload)
    
    // Guard against race conditions where the WebSocket listener already received and pushed the broadcast
    const exists = selectedMessages.value.some(m => (m._id || m.id) === (data.data._id || data.data.id));
    if (!exists) {
      selectedMessages.value.push(data.data)
      await nextTick()
      if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight
    }
  } catch (e) {
    console.error("Failed to send message from widget", e)
    ui.error('Failed to send message')
  } finally {
    sending.value = false
  }
}

function isMessageFromMe(msg) {
  const senderIdVal = msg.senderId?._id || msg.senderId
  return senderIdVal === auth.user?.id || msg.senderRole === 'user'
}

function openLightbox(img) {
  lightboxImage.value = img
}

// Relative time only for the first 6 hours -- anything older switches to an
// absolute date+time instead, so a message from yesterday (or last week)
// never gets misread as being from earlier today.
function formatTime(date) {
  if (!date) return 'Just now'
  const d = new Date(date)
  const diffMin = Math.round((Date.now() - d.getTime()) / 60000)
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  if (diffMin < 360) return `${Math.floor(diffMin / 60)}h ago`
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
}
</script>

<style scoped>
.slide-up-enter-active, .slide-up-leave-active { transition: all 0.3s ease; }
.slide-up-enter-from, .slide-up-leave-to { opacity: 0; transform: translateY(16px); }

.fade-enter-active, .fade-leave-active { transition: opacity 0.3s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.animate-scale-in {
  animation: scaleIn 0.3s ease-out;
}

@keyframes scaleIn {
  from {
    transform: scale(0.95);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

.glass-purple {
  background: rgba(22, 19, 31, 0.9);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(199, 170, 255, 0.15);
}
</style>
