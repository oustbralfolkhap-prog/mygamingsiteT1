<template>
  <AppLayout>
    <div class="flex h-[calc(100vh-140px)] overflow-hidden rounded-2xl glass border border-outline-variant">
      <!-- Left Sidebar: VIP Concierge Info -->
      <div class="w-80 flex-shrink-0 border-r border-outline-variant flex flex-col bg-surface-container p-lg gap-lg">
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
                <span class="text-on-surface-variant text-xs">Case ID:</span>
                <span class="font-mono font-bold text-xs text-on-surface">{{ activeThread.caseNumber }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-on-surface-variant text-xs">Status:</span>
                <span class="font-bold text-xs text-primary capitalize">{{ activeThread.status }}</span>
              </div>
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
      <div class="flex-grow flex flex-col bg-background/20">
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
                  <p class="text-sm whitespace-pre-wrap leading-relaxed">{{ msg.message }}</p>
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

        <!-- Message Input box -->
        <div class="p-lg border-t border-outline-variant bg-surface-container">
          <div class="flex gap-md items-end bg-surface-container-low rounded-2xl border border-outline-variant/60 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/30 transition-all p-sm pl-md">
            <textarea v-model="reply" @keydown.enter.exact.prevent="sendReply"
              placeholder="Type your message to VIP support... (Enter to send)" 
              class="flex-grow bg-transparent border-none outline-none focus:ring-0 text-sm text-on-surface resize-none max-h-32 min-h-[2.5rem] placeholder:text-on-surface-variant leading-relaxed"
              rows="1"></textarea>
            <button
              @click="sendReply"
              :disabled="sendingReply || !reply.trim()"
              class="w-10 h-10 gold-gradient rounded-xl flex items-center justify-center shadow-gold active:scale-95 transition-transform flex-shrink-0 disabled:opacity-40 cursor-pointer"
            >
              <LoadingSpinner v-if="sendingReply" size="sm" color="#ffffff" />
              <span v-else class="material-symbols-outlined text-on-primary">send</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'

const auth             = useAuthStore()
const ui               = useUiStore()
const activeThread     = ref(null)
const reply            = ref('')
const chatEl           = ref(null)
const selectedMessages = ref([])
const sendingReply     = ref(false)

let pollInterval = null

onMounted(async () => {
  ui.startLoading('Connecting to VIP Support Lounge...')
  try {
    await fetchActiveThread()
    await loadMessages()
    
    // Set up polling loop every 3 seconds to fetch new messages
    pollInterval = setInterval(loadMessages, 3000)
  } finally {
    ui.stopLoading()
  }
})

onUnmounted(() => {
  if (pollInterval) {
    clearInterval(pollInterval)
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

async function loadMessages() {
  if (!activeThread.value) return
  const id = activeThread.value._id || activeThread.value.id
  try {
    const { data } = await api.get(`/support/threads/${id}/messages`)
    const msgs = data.data.messages
    
    // Only update and scroll if the message count has changed to prevent jerky scrolling
    if (msgs.length !== selectedMessages.value.length) {
      selectedMessages.value = msgs
      await nextTick()
      if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight
    }
  } catch (e) {
    console.error("Failed to load thread messages", e)
  }
}

async function sendReply() {
  if (!reply.value.trim() || !activeThread.value) return
  const text = reply.value.trim()
  reply.value = ''
  const id = activeThread.value._id || activeThread.value.id
  sendingReply.value = true
  try {
    const { data } = await api.post(`/support/threads/${id}/messages`, { message: text })
    selectedMessages.value.push(data.data)
    await nextTick()
    if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight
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

function formatTime(date) {
  if (!date) return 'Just now'
  const d = new Date(date)
  const diff = Math.round((Date.now() - d.getTime()) / 60000)
  if (diff < 1) return 'Just now'
  if (diff < 60) return `${diff} min${diff > 1 ? 's' : ''} ago`
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
</script>
