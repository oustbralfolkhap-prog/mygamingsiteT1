<template>
  <!-- Dedicated full-height chat page -- no AppLayout/AppFooter here on
       purpose: a footer below the chat box (and the extra padding
       AppLayout's wrapper adds) competed with this page actually filling
       the screen like a real chat app. pb-[...] on <main> clears the fixed
       MobileBottomNav (which still renders here -- this is additive on top
       of the app shell, not a full takeover of it) using its exact height
       (h-16) plus the safe-area inset it itself pads with -- only while
       logged in, since MobileBottomNav itself only renders then too; a
       guest has no bar to clear, so the page should use the full height. -->
  <div class="h-[100dvh] bg-background overflow-hidden">
    <TopNav />
    <SideNav />
    <!-- MobileBottomNav hides itself while any field is focused (see
         ui.isKeyboardOpen) -- the padding reserved for it below must follow
         the same flag, or that reserved space just shows up as a dead gap
         above the keyboard once the bar it was clearing is gone. -->
    <MobileBottomNav />
    <main class="md:ml-64 h-full flex flex-col pt-[calc(5rem+var(--install-banner-h))]"
      :class="auth.isLoggedIn && !ui.isKeyboardOpen ? 'pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0' : 'pb-0'">
      <!-- No padding/rounding/border around this -- a dedicated chat page
           should fill the space edge to edge like a real chat app, not sit
           inside a card. -->
      <div class="flex h-full min-h-0 overflow-hidden">
        <!-- Chat Panel -->
        <div class="flex-grow flex flex-col bg-background/20 min-w-0">

        <!-- Message list -->
        <div ref="chatEl" class="flex-grow overflow-y-auto p-lg space-y-md bg-background/20" style="scrollbar-width: thin;">
          <template v-if="selectedMessages.length > 0">
            <div v-for="msg in selectedMessages" :key="msg._id || msg.id"
              class="flex gap-md" :class="isMessageFromMe(msg) ? 'flex-row-reverse' : ''">
              
              <!-- Sender Avatar / Icon -->
              <div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                :class="isMessageFromMe(msg) 
                  ? 'bg-primary text-on-primary border border-primary-container' 
                  : (msg.senderRole === 'system' ? 'bg-surface-container-highest text-on-surface-variant border border-outline-variant' : 'bg-secondary-container text-on-secondary-container border border-secondary/30')">
                <span class="material-symbols-outlined text-sm">
                  {{ isMessageFromMe(msg) ? 'person' : (msg.senderRole === 'system' ? 'notifications' : 'support_agent') }}
                </span>
              </div>

              <!-- Message Bubble -->
              <div class="max-w-[70%]">
                <!-- System notification style -->
                <div v-if="msg.senderRole === 'system'" 
                  class="px-lg py-sm rounded-xl bg-surface-container-highest/60 border border-outline-variant/30 text-on-surface-variant text-xs text-center italic">
                  <p>{{ msg.message }}</p>
                </div>
                <!-- Normal sender styles -->
                <div v-else class="px-lg py-md rounded-2xl shadow-md border"
                  :class="isMessageFromMe(msg)
                    ? 'gold-gradient border-primary/20 text-on-primary rounded-tr-xs'
                    : 'bg-surface-container border-outline-variant/30 text-on-surface rounded-tl-xs'">
                  <p v-if="msg.message" class="text-sm whitespace-pre-wrap leading-relaxed">{{ msg.message }}</p>
                  
                  <!-- Message attachments -->
                  <div v-if="msg.attachments && msg.attachments.length" class="mt-sm space-y-sm">
                    <div v-for="(img, idx) in msg.attachments" :key="idx" 
                      class="relative rounded-xl overflow-hidden border border-white/10 shadow cursor-pointer hover:opacity-90 transition-opacity max-w-full"
                      @click="openLightbox(img)">
                      <img :src="img" class="max-h-64 w-auto max-w-full object-contain rounded-xl" />
                    </div>
                  </div>
                </div>
                <div class="flex items-center gap-xs mt-1" :class="isMessageFromMe(msg) ? 'justify-end' : 'justify-start'">
                  <span class="text-[10px] text-on-surface-variant/60 font-semibold">{{ formatTime(msg.createdAt) }}</span>
                  <span v-if="isMessageFromMe(msg)" class="material-symbols-outlined text-xs text-primary" style="font-variation-settings:'FILL' 1">done_all</span>
                </div>
              </div>
            </div>
          </template>
          
          <!-- Loading placeholder -->
          <div v-else class="flex-grow flex items-center justify-center h-full">
            <div class="text-center space-y-md">
              <LoadingSpinner size="lg" />
              <p class="text-sm text-on-surface-variant">Connecting to Support Lounge...</p>
            </div>
          </div>
        </div>

        <!-- Attachment Preview Area -->
        <div v-if="attachmentPreview" class="px-lg py-xs bg-surface-container border-t border-outline-variant flex items-center justify-between">
          <div class="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-primary/30 shadow-purple">
            <img :src="attachmentPreview" class="w-full h-full object-cover" />
            <button @click="clearAttachment" class="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity text-error cursor-pointer">
              <span class="material-symbols-outlined text-md font-bold">delete</span>
            </button>
          </div>
          <button @click="clearAttachment" class="text-on-surface-variant hover:text-error text-xs flex items-center gap-xs cursor-pointer">
            <span class="material-symbols-outlined text-sm">close</span>
            Remove Image
          </button>
        </div>

        <!-- Message Input box -->
        <div class="p-md sm:p-lg pb-lg sm:pb-xl border-t border-outline-variant bg-surface-container">
          <div class="flex gap-sm sm:gap-md items-center bg-surface-container-low rounded-2xl border border-outline-variant/60 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/30 transition-all p-sm pl-md">
            <button @click="triggerFileInput" class="w-10 h-10 text-on-surface-variant hover:text-primary transition-colors cursor-pointer flex items-center justify-center flex-shrink-0">
              <span class="material-symbols-outlined">image</span>
            </button>
            <input type="file" ref="fileInput" class="hidden" accept="image/*" @change="onFileSelected" />

            <textarea v-model="reply" @keydown.enter.exact.prevent="sendReply"
              placeholder="Message support..."
              class="flex-grow bg-transparent border-none outline-none focus:ring-0 text-sm text-on-surface resize-none max-h-32 min-h-[2.5rem] py-2.5 placeholder:text-on-surface-variant leading-relaxed"
              rows="1"></textarea>
            <button
              @click="sendReply"
              :disabled="sendingReply || (!reply.trim() && !attachmentPreview)"
              class="w-10 h-10 gold-gradient rounded-xl flex items-center justify-center shadow-gold active:scale-95 transition-transform flex-shrink-0 disabled:opacity-40 cursor-pointer"
            >
              <LoadingSpinner v-if="sendingReply" size="sm" color="#ffffff" />
              <span v-else class="material-symbols-outlined text-on-primary">send</span>
            </button>
          </div>
        </div>
      </div>
    </div>
    </main>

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
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import TopNav from '@/components/layout/TopNav.vue'
import SideNav from '@/components/layout/SideNav.vue'
import MobileBottomNav from '@/components/layout/MobileBottomNav.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api, { getGuestToken, ensureGuestSession } from '@/composables/useApi'
import { useUnlockAudio } from '@/composables/useUnlockAudio'
import { isMobilePhone } from '@/composables/useIsMobilePhone'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import { io } from 'socket.io-client'

const auth             = useAuthStore()
const ui               = useUiStore()
const activeThread     = ref(null)
const reply            = ref('')
const chatEl           = ref(null)
const selectedMessages = ref([])
const sendingReply     = ref(false)

const fileInput         = ref(null)
const attachmentPreview = ref(null)
const lightboxImage     = ref(null)

let socket = null
let pollTimer = null

// Hard backstop independent of 'connect' and tab-visibility -- neither is
// guaranteed to fire promptly on every browser/OS/network, so this caps
// how stale the open conversation can ever get at this interval.
function pollMissed() {
  fetchActiveThread();
  if (activeThread.value) loadMessages();
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') pollMissed();
}

// Pre-create notification sound for reuse. Self-hosted (public/sounds/) --
// a previous version pointed at a third-party CDN URL that silently started
// returning 403s, so the chime never actually played for anyone.
const notificationSound = new Audio('/sounds/chat.mp3')
notificationSound.volume = 0.5
let unlockAudio = null

onMounted(async () => {
  // Opening this page is reading the conversation -- MobileBottomNav's Chat
  // icon shouldn't keep showing an unread dot for messages the player is
  // now looking at.
  ui.hasUnreadChat = false
  // No point unlocking a chime that playChime() will never actually play on
  // a phone.
  if (!isMobilePhone()) unlockAudio = useUnlockAudio(notificationSound)
  ui.startLoading('Connecting to Support Lounge...')
  try {
    // A logged-out visitor can still use this page: mint (or reuse) the same
    // anonymous guest session the floating ChatWidget uses, so /support/*
    // calls and the socket connection below authenticate as that guest
    // account. Shared via useApi.js so this page and ChatWidget (mounted
    // globally, also racing to do this on first load) can't each mint their
    // own separate guest account out from under the other.
    await ensureGuestSession(auth.isLoggedIn)
    await fetchActiveThread()
    await loadMessages()
    markThreadRead()

    // Connect to WebSocket Server
    const socketUrl = import.meta.env.VITE_API_URL
      ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
      : (window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin);

    const token = localStorage.getItem('us_token') || getGuestToken();
    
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
      // 'connect' also fires on every automatic reconnect -- a reply that
      // arrived during the disconnect window never reaches the
      // 'new_message' handler below, so without this it silently never
      // appeared even with this exact page left open the whole time, until
      // a manual reload. Same fix as the floating ChatWidget.vue got.
      pollMissed();
    });

    document.addEventListener('visibilitychange', handleVisibilityChange)
    pollTimer = setInterval(pollMissed, 30000)

    socket.on('new_message', (msg) => {
      const exists = selectedMessages.value.some(m => (m._id || m.id) === (msg._id || msg.id));
      if (!exists) {
        selectedMessages.value.push(msg);
        if (!isMessageFromMe(msg) && msg.senderRole !== 'system') {
          playChime();
          markThreadRead();
        }
        nextTick(() => {
          if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight;
        });
      }
    });
  } finally {
    ui.stopLoading()
  }
})

onUnmounted(() => {
  if (socket) {
    if (activeThread.value) {
      socket.emit('leave_thread', activeThread.value._id || activeThread.value.id);
    }
    socket.disconnect();
  }
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  if (pollTimer) clearInterval(pollTimer)
  if (unlockAudio) unlockAudio()
})

async function fetchActiveThread() {
  try {
    const { data } = await api.get('/support/active')
    activeThread.value = data.data
  } catch (e) {
    console.error("Failed to load active support thread", e)
    ui.error('Failed to connect to support. Please reload.')
  }
}

function playChime() {
  // A phone only gets the snackbar + unread badge, never the sound.
  if (isMobilePhone()) return
  notificationSound.currentTime = 0
  notificationSound.play().catch(e => console.log('Audio autoplay blocked or failed', e))
}

// Fire-and-forget: this page being open is the player genuinely reading the
// conversation, so tell the server to clear userUnreadCount too -- not just
// the local ui.hasUnreadChat flag -- so a later reload doesn't resurrect the
// dot for a message already read. See routes/support.js's POST .../read.
function markThreadRead() {
  if (!activeThread.value) return
  const id = activeThread.value._id || activeThread.value.id
  api.post(`/support/threads/${id}/read`).catch(() => {})
}

async function loadMessages() {
  if (!activeThread.value) return
  const id = activeThread.value._id || activeThread.value.id
  try {
    const { data } = await api.get(`/support/threads/${id}/messages`)
    selectedMessages.value = data.data.messages
    await nextTick()
    if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight
  } catch (e) {
    console.error("Failed to load thread messages", e)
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
  sendingReply.value = true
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
    ui.error('Failed to send message')
  } finally {
    sendingReply.value = false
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
  if (diffMin < 60) return `${diffMin} min${diffMin > 1 ? 's' : ''} ago`
  if (diffMin < 360) {
    const diffHr = Math.floor(diffMin / 60)
    return `${diffHr} hour${diffHr > 1 ? 's' : ''} ago`
  }
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
}
</script>

<style scoped>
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
</style>
