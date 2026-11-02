<template>
  <AppLayout :show-side="false">
    <div class="flex h-[calc(100vh-90px)] overflow-hidden rounded-2xl glass border border-outline-variant">
      <!-- Thread List -->
      <div :class="selectedThread ? 'hidden md:flex' : 'flex'" class="w-full md:w-80 flex-shrink-0 border-r border-outline-variant flex flex-col bg-surface-container">
        <div class="p-lg border-b border-outline-variant">
          <router-link to="/" class="flex items-center gap-xs text-on-surface-variant hover:text-primary mb-sm">
            <span class="material-symbols-outlined text-sm">arrow_back</span>
            <span class="text-[10px] font-bold uppercase tracking-wider">Back to Dashboard</span>
          </router-link>
          <h2 class="font-display font-semibold text-xl text-on-surface mb-md">Support Inbox</h2>
          <div class="flex items-center gap-sm bg-surface-container-low rounded-lg px-md py-sm border border-outline-variant">
            <span class="material-symbols-outlined text-on-surface-variant text-sm">search</span>
            <input v-model="searchQuery" placeholder="Search tickets..."
              class="bg-transparent border-none outline-none text-sm text-on-surface flex-grow placeholder:text-on-surface-variant" />
          </div>
        </div>
        <!-- Filter Tabs -->
        <div class="flex px-md pt-md gap-xs border-b border-outline-variant pb-md">
          <button v-for="tab in tabs" :key="tab"
            @click="activeFilter = tab"
            :class="activeFilter === tab ? 'bg-primary/10 text-primary border-primary/30' : 'text-on-surface-variant border-outline-variant'"
            class="flex-1 py-1 rounded-lg text-xs font-bold uppercase border transition-all">
            {{ tab }}
          </button>
        </div>
        <!-- Threads -->
        <div class="flex-1 overflow-y-auto">
          <div v-for="thread in filteredThreads" :key="thread._id || thread.id"
            @click="selectThread(thread)"
            class="p-md cursor-pointer transition-all border-b border-outline-variant/30"
            :class="(selectedThread?._id || selectedThread?.id) === (thread._id || thread.id) ? 'bg-primary/5 border-l-2 border-primary' : 'hover:bg-surface-container-low'">
            <div class="flex justify-between items-start mb-1">
              <div class="flex items-center gap-sm">
                <div class="relative">
                  <div class="w-9 h-9 rounded-full bg-surface-container-highest flex items-center justify-center">
                    <span class="material-symbols-outlined text-sm text-primary">person</span>
                  </div>
                  <span v-if="thread.unreadCount > 0"
                    class="absolute -top-1 -right-1 w-4 h-4 bg-secondary rounded-full flex items-center justify-center text-white text-[10px] font-bold">
                    {{ thread.unreadCount }}
                  </span>
                </div>
                <div>
                  <p class="font-bold text-sm text-on-surface">{{ thread.userId?.name || 'Guest User' }}</p>
                </div>
              </div>
              <div class="text-right flex-shrink-0">
                <p class="text-xs text-on-surface-variant">{{ formatTime(thread.lastMessageAt || thread.createdAt) }}</p>
                <span class="text-xs px-1.5 py-0.5 rounded font-bold uppercase mt-0.5 inline-block"
                  :class="{
                    'bg-error/10 text-error': thread.priority === 'High',
                    'bg-secondary/10 text-secondary': thread.priority === 'Standard',
                    'bg-primary/10 text-primary': thread.priority === 'Urgent',
                  }">{{ thread.priority }}</span>
              </div>
            </div>
            <p class="text-xs text-on-surface-variant truncate pl-10">{{ thread.lastMessage || 'Awaiting agent support...' }}</p>
          </div>
        </div>
      </div>

      <!-- Chat Panel -->
      <div :class="selectedThread ? 'flex' : 'hidden md:flex'" class="flex-grow flex-shrink flex flex-col min-w-0">
        <template v-if="selectedThread">
          <!-- Chat Header -->
          <div class="px-md sm:px-lg py-md border-b border-outline-variant bg-surface-container flex items-center justify-between">
            <div class="flex items-center gap-sm sm:gap-md min-w-0">
              <!-- Mobile Back Button -->
              <button @click="selectedThread = null" class="md:hidden text-on-surface-variant hover:text-primary mr-xs flex items-center justify-center cursor-pointer flex-shrink-0">
                <span class="material-symbols-outlined text-2xl">arrow_back</span>
              </button>

              <div class="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center flex-shrink-0">
                <span class="material-symbols-outlined text-on-secondary-container">person</span>
              </div>
              <div class="min-w-0">
                <p class="font-bold text-on-surface truncate">{{ selectedThread.userId?.name || 'Guest User' }}</p>
                <div class="flex items-center gap-xs">
                  <span class="w-2 h-2 rounded-full bg-green-500 animate-pulse flex-shrink-0"></span>
                  <span class="text-xs text-on-surface-variant truncate">Online</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-sm flex-shrink-0">
              <span class="px-2 py-1 rounded-full text-xs font-bold border"
                :class="{
                  'border-primary/30 text-primary bg-primary/10': selectedThread.status === 'open' || selectedThread.status === 'assigned',
                  'border-on-surface-variant/30 text-on-surface-variant bg-surface-container-highest': selectedThread.status === 'resolved' || selectedThread.status === 'closed',
                }">{{ (selectedThread.status === 'resolved' || selectedThread.status === 'closed') ? 'CLOSED' : 'OPEN' }}</span>
              <button
                v-if="selectedThread.status === 'open' || selectedThread.status === 'assigned'"
                class="btn-secondary text-xs px-md py-sm flex items-center justify-center gap-1.5"
                @click="closeThread"
              >
                <span>CLOSE TICKET</span>
              </button>
              <button
                v-else
                class="btn-primary text-xs px-md py-sm flex items-center justify-center gap-1.5"
                @click="reopenThread"
              >
                <span>OPEN TICKET</span>
              </button>
            </div>
          </div>

          <!-- Messages -->
          <div v-if="messagesLoading" class="flex-1 flex items-center justify-center bg-background/40">
            <div class="text-center">
              <LoadingSpinner size="lg" />
              <p class="text-on-surface-variant text-sm mt-sm">Loading messages...</p>
            </div>
          </div>
          <div v-else ref="messagesEl" class="flex-1 overflow-y-auto p-md sm:p-lg space-y-md bg-background/40">
            <div v-for="msg in currentMessages" :key="msg._id || msg.id"
              class="flex gap-md"
              :class="isStaffSender(msg) ? 'flex-row-reverse' : ''">
              <div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                :class="isStaffSender(msg) ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant'">
                <span class="material-symbols-outlined text-sm">{{ isStaffSender(msg) ? 'support_agent' : 'person' }}</span>
              </div>
              <div class="max-w-[85%] md:max-w-[70%]">
                <div class="rounded-2xl px-lg py-md shadow"
                  :class="isStaffSender(msg)
                    ? 'gold-gradient text-on-primary rounded-tr-sm'
                    : 'bg-surface-container text-on-surface rounded-tl-sm border border-outline-variant/30'">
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
                <p class="text-xs text-on-surface-variant mt-1" :class="isStaffSender(msg) ? 'text-right' : ''">
                  {{ formatTime(msg.createdAt) }}
                </p>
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

          <!-- Input Area -->
          <div class="p-md sm:p-lg border-t border-outline-variant bg-surface-container">
            <div class="flex items-end gap-sm sm:gap-md">
              <div class="flex-1 bg-surface-container-low rounded-2xl border border-outline-variant focus-within:border-primary transition-all p-sm sm:p-md min-w-0">
                <textarea v-model="messageInput" @keydown.enter.exact.prevent="sendMessage"
                  placeholder="Type your reply... (Enter to send)"
                  class="w-full bg-transparent border-none outline-none text-sm text-on-surface resize-none max-h-32 min-h-[2rem] placeholder:text-on-surface-variant"
                  rows="1"></textarea>
                <div class="flex justify-between items-center mt-xs pt-xs sm:mt-sm sm:pt-sm border-t border-outline-variant/30">
                  <div class="flex gap-sm">
                    <button @click="triggerFileInput" class="text-on-surface-variant hover:text-primary transition-colors cursor-pointer flex items-center justify-center">
                      <span class="material-symbols-outlined text-lg">attach_file</span>
                    </button>
                    <input type="file" ref="fileInput" class="hidden" accept="image/*" @change="onFileSelected" />
                  </div>
                  <span class="text-xs text-on-surface-variant">{{ messageInput.length }}/500</span>
                </div>
              </div>
              <button
                @click="sendMessage"
                :disabled="sending || (!messageInput.trim() && !attachmentPreview)"
                class="w-10 h-10 sm:w-12 sm:h-12 gold-gradient rounded-2xl flex items-center justify-center shadow-gold active:scale-95 transition-transform flex-shrink-0 disabled:opacity-50 cursor-pointer"
              >
                <LoadingSpinner v-if="sending" size="sm" color="#ffffff" />
                <span v-else class="material-symbols-outlined text-on-primary text-sm sm:text-base">send</span>
              </button>
            </div>
          </div>
        </template>

        <div v-else class="flex-1 flex items-center justify-center">
          <div class="text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-7xl block mb-lg">support_agent</span>
            <p class="font-display font-semibold text-2xl text-on-surface-variant">Select a ticket to begin</p>
            <p class="text-on-surface-variant text-sm mt-2">{{ filteredThreads.length }} tickets waiting</p>
          </div>
        </div>
      </div>

      <!-- Right: Player Info Panel -->
      <div v-if="selectedThread" class="hidden lg:flex w-64 flex-shrink-0 border-l border-outline-variant bg-surface-container flex flex-col p-lg gap-lg overflow-y-auto">
        <div class="text-center">
          <div class="w-16 h-16 rounded-full bg-secondary-container mx-auto flex items-center justify-center mb-sm">
            <span class="material-symbols-outlined text-on-secondary-container text-3xl">person</span>
          </div>
          <p class="font-bold text-on-surface">{{ selectedThread.userId?.name || 'Guest User' }}</p>
          <p class="text-xs text-on-surface-variant">@{{ selectedThread.userId?.username || 'N/A' }}</p>
          <span class="badge-vip mt-1 inline-block uppercase">{{ selectedThread.userId?.vipTier || 'Bronze' }}</span>
        </div>

        <div class="mt-md">
          <router-link
            v-if="selectedThread.userId?._id || selectedThread.userId?.id"
            :to="'/players/' + (selectedThread.userId?._id || selectedThread.userId?.id)"
            target="_blank"
            class="btn-primary w-full text-xs py-sm flex items-center justify-center gap-1 font-bold shadow-gold"
          >
            <span class="material-symbols-outlined text-sm">manage_accounts</span>
            <span>VIEW CUSTOMER</span>
          </router-link>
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
import { ref, onMounted, onUnmounted, computed, nextTick } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import { io } from 'socket.io-client'

const ui = useUiStore()

const auth           = useAuthStore()
const searchQuery    = ref('')
const activeFilter   = ref('Open')
const selectedThread = ref(null)
const messageInput   = ref('')
const messagesEl     = ref(null)
const threads        = ref([])
const currentMessages = ref([])
const tabs           = ['Open', 'Closed']
const sending        = ref(false)
const messagesLoading = ref(false)

const fileInput         = ref(null)
const attachmentPreview = ref(null)
const lightboxImage     = ref(null)

let socket = null

// Self-hosted (public/sounds/) -- a previous version pointed at a third-party
// CDN URL that silently started returning 403s, so the chime never actually
// played for agents either.
const notificationSound = new Audio('/sounds/notify.mp3')
notificationSound.volume = 0.5

const connectSocket = () => {
  disconnectSocket();
  const socketUrl = import.meta.env.VITE_API_URL 
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '') 
    : (window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin);
    
  const token = localStorage.getItem('us_token');
  
  socket = io(socketUrl, {
    auth: { token }
  });
  
  socket.on('connect', () => {
    socket.emit('join_admin_lobby');
    if (selectedThread.value) {
      socket.emit('join_thread', selectedThread.value._id || selectedThread.value.id);
    }
  });
  
  socket.on('thread_activity', async (activity) => {
    const tIdx = threads.value.findIndex(t => (t._id || t.id) === activity.threadId.toString());
    
    if (tIdx !== -1) {
      const thread = threads.value[tIdx];
      thread.lastMessage = activity.message.message;
      thread.lastMessageAt = activity.lastMessageAt;
      thread.status = activity.status;
      
      const isCurrent = selectedThread.value && (selectedThread.value._id || selectedThread.value.id) === activity.threadId.toString();
      if (!isCurrent) {
        thread.unreadCount = activity.unreadCount;
        if (activity.message.senderRole === 'user') {
          playChime();
          notifyNewMessage(activity.message);
        }
      }

      threads.value.sort((a, b) => new Date(b.lastMessageAt || b.createdAt) - new Date(a.lastMessageAt || a.createdAt));
    } else {
      await fetchThreads();
      if (activity.message.senderRole === 'user') {
        playChime();
        notifyNewMessage(activity.message);
      }
    }
  });

  socket.on('new_message', (msg) => {
    const exists = currentMessages.value.some(m => (m._id || m.id) === (msg._id || msg.id));
    if (!exists) {
      currentMessages.value.push(msg);
      if (msg.senderRole === 'user') {
        playChime();
        notifyNewMessage(msg);
      }
      nextTick(() => {
        if (messagesEl.value) messagesEl.value.scrollTop = messagesEl.value.scrollHeight;
      });
    }
  });
}

const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

onMounted(async () => {
  ui.startLoading('Loading Support Inbox...')
  try {
    await fetchThreads()
    connectSocket()
  } finally {
    ui.stopLoading()
  }
})

onUnmounted(() => {
  disconnectSocket()
})

function playChime() {
  notificationSound.play().catch(e => console.log('Audio autoplay blocked or failed', e))
}

function notifyNewMessage(message) {
  const senderName = message.senderId?.name || 'Guest User'
  const preview = (message.message || '').trim() || 'Sent an image'
  const truncated = preview.length > 80 ? preview.slice(0, 80) + '…' : preview
  ui.info(`${senderName}: ${truncated}`, 5000)
}

async function fetchThreads() {
  try {
    const { data } = await api.get('/support/threads')
    threads.value = data.data
  } catch (e) {
    console.error("Failed to load threads", e)
  }
}

async function selectThread(thread) {
  const oldThreadId = selectedThread.value ? (selectedThread.value._id || selectedThread.value.id) : null;
  selectedThread.value = thread
  currentMessages.value = [] // Clear previous messages
  thread.unreadCount = 0
  messagesLoading.value = true
  
  if (socket) {
    if (oldThreadId) {
      socket.emit('leave_thread', oldThreadId);
    }
    socket.emit('join_thread', thread._id || thread.id);
  }
  
  try {
    await loadMessages()
  } finally {
    messagesLoading.value = false
  }
}

async function loadMessages() {
  if (!selectedThread.value) return
  const id = selectedThread.value._id || selectedThread.value.id
  try {
    const { data } = await api.get(`/support/threads/${id}/messages`)
    currentMessages.value = data.data.messages
    await nextTick()
    if (messagesEl.value) messagesEl.value.scrollTop = messagesEl.value.scrollHeight
  } catch (e) {
    console.error("Failed to load thread messages", e)
  }
}

const filteredThreads = computed(() => {
  let list = threads.value
  if (searchQuery.value) {
    list = list.filter(t => (t.userId?.name || '').toLowerCase().includes(searchQuery.value.toLowerCase()))
  }
  if (activeFilter.value === 'Open') {
    list = list.filter(t => t.status === 'open' || t.status === 'assigned')
  } else if (activeFilter.value === 'Closed') {
    list = list.filter(t => t.status === 'resolved' || t.status === 'closed')
  }
  return list
})



async function closeThread() {
  if (!selectedThread.value) return
  const id = selectedThread.value._id || selectedThread.value.id
  try {
    await api.patch(`/support/threads/${id}/close`)
    selectedThread.value.status = 'resolved'
    await fetchThreads()
    ui.success('Ticket closed successfully')
  } catch (e) {
    ui.error('Failed to close ticket')
  }
}

async function reopenThread() {
  if (!selectedThread.value) return
  const id = selectedThread.value._id || selectedThread.value.id
  try {
    await api.patch(`/support/threads/${id}/open`)
    selectedThread.value.status = 'open'
    await fetchThreads()
    ui.success('Ticket reopened successfully')
  } catch (e) {
    ui.error('Failed to reopen ticket')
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

async function sendMessage() {
  if ((!messageInput.value.trim() && !attachmentPreview.value) || !selectedThread.value) return
  const text = messageInput.value.trim()
  const imageBase64 = attachmentPreview.value
  
  messageInput.value = ''
  clearAttachment()
  
  const id = selectedThread.value._id || selectedThread.value.id
  sending.value = true
  try {
    const payload = { message: text }
    if (imageBase64) {
      payload.attachments = [imageBase64]
    }
    const { data } = await api.post(`/support/threads/${id}/messages`, payload)
    
    // Guard against race conditions where the WebSocket listener already received and pushed the broadcast
    const exists = currentMessages.value.some(m => (m._id || m.id) === (data.data._id || data.data.id));
    if (!exists) {
      currentMessages.value.push(data.data)
      await nextTick()
      if (messagesEl.value) messagesEl.value.scrollTop = messagesEl.value.scrollHeight
    }
    await fetchThreads()
  } catch (e) {
    ui.error('Failed to send reply')
  } finally {
    sending.value = false
  }
}

function isStaffSender(msg) {
  return ['staff', 'superadmin'].includes(msg.senderRole || msg.senderId?.role)
}

function openLightbox(img) {
  lightboxImage.value = img
}

function formatTime(date) {
  if (!date) return 'Just now'
  const d = new Date(date)
  const diff = Math.round((Date.now() - d.getTime()) / 60000)
  if (diff < 1) return 'Just now'
  if (diff < 60) return `${diff}m ago`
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
