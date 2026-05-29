<template>
  <div class="fixed bottom-6 right-6 z-50 flex flex-col items-end">
    <!-- Mini Chat Panel -->
    <Transition name="slide-up">
      <div v-if="open"
        class="w-80 sm:w-96 h-[500px] mb-md glass-purple rounded-2xl overflow-hidden shadow-2xl border border-primary/20 flex flex-col">
        <!-- Header -->
        <div class="p-md bg-surface-container border-b border-outline-variant flex items-center justify-between">
          <div class="flex items-center gap-sm">
            <div class="w-9 h-9 rounded-full bg-secondary-container flex items-center justify-center border border-secondary/20">
              <span class="material-symbols-outlined text-md text-on-secondary-container" style="font-variation-settings:'FILL' 1">support_agent</span>
            </div>
            <div>
              <p class="font-bold text-sm text-on-surface">VIP Support Chat</p>
              <div class="flex items-center gap-xs">
                <span class="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                <span class="text-xs text-on-surface-variant">Concierge Online</span>
              </div>
            </div>
          </div>
          <!-- Close inside header -->
          <button @click="open = false" class="text-on-surface-variant hover:text-error transition-colors cursor-pointer">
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
                  <p class="whitespace-pre-wrap leading-relaxed">{{ msg.message }}</p>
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

        <!-- Input Area -->
        <div class="p-md border-t border-outline-variant bg-surface-container">
          <div class="flex gap-sm items-center bg-surface-container-low rounded-xl border border-outline-variant/60 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20 transition-all p-xs px-sm">
            <input v-model="reply" @keyup.enter="sendReply"
              placeholder="Send message to VIP support..." 
              class="flex-grow bg-transparent border-none outline-none focus:ring-0 text-xs text-on-surface py-xs placeholder:text-on-surface-variant" />
            <button
              @click="sendReply"
              :disabled="sending || !reply.trim()"
              class="w-8 h-8 gold-gradient rounded-lg flex items-center justify-center shadow-gold active:scale-95 transition-transform flex-shrink-0 disabled:opacity-40 cursor-pointer"
            >
              <span v-if="sending" class="w-3.5 h-3.5 border-2 border-on-primary border-t-transparent rounded-full animate-spin"></span>
              <span v-else class="material-symbols-outlined text-sm text-on-primary">send</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Chat Button -->
    <button @click="toggleChat"
      class="w-14 h-14 bg-secondary-container text-on-secondary-container rounded-full shadow-purple
             flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer relative"
      style="box-shadow: 0 0 15px rgba(93,3,202,0.4)">
      <!-- Unread Indicator (pulsing dot) -->
      <span v-if="hasUnread" class="absolute top-0 right-0 w-3 h-3 bg-primary rounded-full border border-background shadow animate-pulse"></span>
      
      <span class="material-symbols-outlined text-2xl" style="font-variation-settings: 'FILL' 1;">
        {{ open ? 'close' : 'chat' }}
      </span>
    </button>
  </div>
</template>

<script setup>
import { ref, watch, onUnmounted, nextTick } from 'vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'

const auth             = useAuthStore()
const ui               = useUiStore()
const open             = ref(false)
const loading          = ref(false)
const sending          = ref(false)
const reply            = ref('')
const activeThread     = ref(null)
const selectedMessages = ref([])
const chatEl           = ref(null)
const hasUnread        = ref(false)

let pollInterval = null

// Watch the open state. If opened, load messages and start polling. If closed, stop polling.
watch(open, async (newVal) => {
  if (newVal) {
    hasUnread.value = false
    loading.value = true
    try {
      await fetchActiveThread()
      await loadMessages()
      // Start 3-second poll loop
      pollInterval = setInterval(loadMessages, 3000)
    } finally {
      loading.value = false
    }
  } else {
    stopPolling()
  }
})

onUnmounted(() => {
  stopPolling()
})

function stopPolling() {
  if (pollInterval) {
    clearInterval(pollInterval)
    pollInterval = null
  }
}

async function toggleChat() {
  open.value = !open.value
}

async function fetchActiveThread() {
  try {
    const { data } = await api.get('/support/active')
    activeThread.value = data.data
  } catch (e) {
    console.error("Failed to load active support thread in widget", e)
  }
}

async function loadMessages() {
  if (!activeThread.value) return
  const id = activeThread.value._id || activeThread.value.id
  try {
    const { data } = await api.get(`/support/threads/${id}/messages`)
    const msgs = data.data.messages
    
    // Only update and scroll if the message count has changed
    if (msgs.length !== selectedMessages.value.length) {
      // If the chat is closed and we receive a new message, trigger unread indicator!
      if (!open.value && selectedMessages.value.length > 0 && msgs.length > selectedMessages.value.length) {
        hasUnread.value = true
      }
      
      selectedMessages.value = msgs
      await nextTick()
      if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight
    }
  } catch (e) {
    console.error("Failed to load thread messages in widget", e)
  }
}

async function sendReply() {
  if (!reply.value.trim() || !activeThread.value) return
  const text = reply.value.trim()
  reply.value = ''
  const id = activeThread.value._id || activeThread.value.id
  sending.value = true
  try {
    const { data } = await api.post(`/support/threads/${id}/messages`, { message: text })
    selectedMessages.value.push(data.data)
    await nextTick()
    if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight
  } catch (e) {
    console.error("Failed to send message from widget", e)
  } finally {
    sending.value = false
  }
}

function isMessageFromMe(msg) {
  const senderIdVal = msg.senderId?._id || msg.senderId
  return senderIdVal === auth.user?.id || msg.senderRole === 'user'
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
.slide-up-enter-active, .slide-up-leave-active { transition: all 0.3s ease; }
.slide-up-enter-from, .slide-up-leave-to { opacity: 0; transform: translateY(16px); }

.glass-purple {
  background: rgba(22, 19, 31, 0.85);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(199, 170, 255, 0.15);
}
</style>
