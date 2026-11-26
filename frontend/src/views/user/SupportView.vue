<template>
  <AppLayout>
    <div class="flex h-[calc(100vh-140px)] overflow-hidden rounded-2xl glass border border-outline-variant">
      <!-- Left Sidebar: VIP Concierge Info -->
      <div class="hidden md:flex w-80 flex-shrink-0 border-r border-outline-variant flex-col bg-surface-container p-lg gap-lg">
        <div class="text-center pb-md border-b border-outline-variant/30">
          <div class="w-20 h-20 rounded-full bg-secondary-container mx-auto flex items-center justify-center mb-md border-2 border-primary shadow-purple">
            <span class="material-symbols-outlined text-on-secondary-container text-4xl" style="font-variation-settings:'FILL' 1">support_agent</span>
          </div>
          <h2 class="font-display font-bold text-xl text-primary">VIP Support Lounge</h2>
          <div class="flex items-center justify-center gap-xs mt-xs">
            <span class="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse"></span>
            <span class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">Concierge Online</span>
          </div>
        </div>

        <!-- Ticket Info & Metadata -->
        <div class="flex-1 space-y-md text-sm">
          <div class="bg-surface-container-low/50 rounded-xl p-md border border-outline-variant/30 space-y-sm">
            <p class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Session Details</p>
            <div v-if="activeThread" class="space-y-xs">
              <div class="flex justify-between">
                <span class="text-on-surface-variant text-xs">Priority:</span>
                <span class="font-bold text-xs text-secondary uppercase">{{ activeThread.priority }}</span>
              </div>
            </div>
            <div v-else class="text-xs text-on-surface-variant animate-pulse">Initializing concierge session...</div>
          </div>

          <div class="bg-surface-container-low/50 rounded-xl p-md border border-outline-variant/30 space-y-sm">
            <p class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Concierge Guidelines</p>
            <ul class="text-xs text-on-surface-variant space-y-xs list-disc list-inside leading-relaxed">
              <li>Recharges are credited instantly.</li>
              <li>Redeem cashouts take 5–15 mins.</li>
              <li>Please provide screenshots if requested.</li>
              <li>Keep game credentials secure.</li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Right Chat Panel -->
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
              <p class="text-sm text-on-surface-variant">Connecting to VIP Support Concierge...</p>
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
        <div class="p-md sm:p-lg border-t border-outline-variant bg-surface-container">
          <div class="flex gap-sm sm:gap-md items-end bg-surface-container-low rounded-2xl border border-outline-variant/60 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/30 transition-all p-sm pl-md">
            <button @click="triggerFileInput" class="text-on-surface-variant hover:text-primary transition-colors cursor-pointer flex items-center justify-center pb-1">
              <span class="material-symbols-outlined">image</span>
            </button>
            <input type="file" ref="fileInput" class="hidden" accept="image/*" @change="onFileSelected" />

            <textarea v-model="reply" @keydown.enter.exact.prevent="sendReply"
              placeholder="Type your message to VIP support... (Enter to send)" 
              class="flex-grow bg-transparent border-none outline-none focus:ring-0 text-sm text-on-surface resize-none max-h-32 min-h-[2.5rem] placeholder:text-on-surface-variant leading-relaxed"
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
  </AppLayout>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api, { getGuestToken, ensureGuestSession } from '@/composables/useApi'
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

// Pre-create notification sound for reuse (avoids re-fetching/decoding it on every message)
const notificationSound = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-84.wav')
notificationSound.volume = 0.5

onMounted(async () => {
  ui.startLoading('Connecting to VIP Support Lounge...')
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

    // Connect to WebSocket Server
    const socketUrl = import.meta.env.VITE_API_URL
      ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
      : (window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin);

    const token = localStorage.getItem('us_token') || getGuestToken();
    
    socket = io(socketUrl, {
      auth: { token }
    });
    
    socket.on('connect', () => {
      if (activeThread.value) {
        socket.emit('join_thread', activeThread.value._id || activeThread.value.id);
      }
    });
    
    socket.on('new_message', (msg) => {
      const exists = selectedMessages.value.some(m => (m._id || m.id) === (msg._id || msg.id));
      if (!exists) {
        selectedMessages.value.push(msg);
        if (!isMessageFromMe(msg) && msg.senderRole !== 'system') {
          playChime();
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
  notificationSound.currentTime = 0
  notificationSound.play().catch(e => console.log('Audio autoplay blocked or failed', e))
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
  
  if (file.size > 5 * 1024 * 1024) {
    ui.error('Image size must be less than 5MB')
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

function formatTime(date) {
  if (!date) return 'Just now'
  const d = new Date(date)
  const diff = Math.round((Date.now() - d.getTime()) / 60000)
  if (diff < 1) return 'Just now'
  if (diff < 60) return `${diff} min${diff > 1 ? 's' : ''} ago`
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
</script>

<style scoped>
.glass {
  background: rgba(42, 32, 61, 0.6);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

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
