<template>
  <AppLayout :show-side="false">
    <div class="flex h-[calc(100vh-90px)] overflow-hidden rounded-2xl glass border border-outline-variant">
      <!-- Thread Sidebar -->
      <div class="w-72 flex-shrink-0 border-r border-outline-variant flex flex-col bg-surface-container">
        <div class="p-lg border-b border-outline-variant flex justify-between items-center">
          <h2 class="font-display font-semibold text-xl text-on-surface">My Tickets</h2>
          <button @click="createThread" class="btn-primary text-xs px-md py-sm flex items-center gap-1">
            <span class="material-symbols-outlined text-sm">add</span> NEW
          </button>
        </div>
        <div class="flex-1 overflow-y-auto">
          <div v-for="thread in myThreads" :key="thread._id || thread.id"
            @click="selectThread(thread)"
            class="p-md border-b border-outline-variant/30 cursor-pointer transition-all"
            :class="(selectedThread?._id || selectedThread?.id) === (thread._id || thread.id) ? 'bg-primary/5 border-l-2 border-primary' : 'hover:bg-surface-container-low'">
            <div class="flex justify-between items-start mb-1">
              <p class="font-bold text-sm text-on-surface">{{ thread.subject }}</p>
              <span class="text-xs px-1.5 py-0.5 rounded font-bold"
                :class="{
                  'bg-secondary/10 text-secondary': thread.status === 'open',
                  'bg-primary/10 text-primary': thread.status === 'assigned',
                  'bg-outline-variant/30 text-on-surface-variant': thread.status === 'resolved',
                }">{{ thread.status }}</span>
            </div>
            <p class="text-xs text-on-surface-variant truncate">{{ thread.lastMessage || 'Awaiting agent support...' }}</p>
            <p class="text-xs text-on-surface-variant/60 mt-1">{{ formatTime(thread.lastMessageAt || thread.createdAt) }}</p>
          </div>
          <div v-if="myThreads.length === 0" class="p-xl text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-4xl block mb-sm">chat_bubble</span>
            <p class="text-sm text-on-surface-variant">No support tickets yet.</p>
          </div>
        </div>
      </div>

      <!-- Chat Area -->
      <div class="flex-1 flex flex-col">
        <template v-if="selectedThread">
          <div class="px-lg py-md border-b border-outline-variant bg-surface-container flex items-center justify-between">
            <div>
              <p class="font-bold text-on-surface">{{ selectedThread.subject }}</p>
              <p class="text-xs text-on-surface-variant">Case {{ selectedThread.caseNumber }} · Agent: Support Team</p>
            </div>
            <button
              @click="closeThread"
              :disabled="closingThread"
              class="glass text-on-surface-variant text-xs px-md py-sm rounded-lg hover:border-primary/30 transition-all flex items-center gap-1.5"
            >
              <LoadingSpinner v-if="closingThread" size="sm" />
              <span>MARK RESOLVED</span>
            </button>
          </div>

          <div ref="chatEl" class="flex-1 overflow-y-auto p-lg space-y-md bg-background/30">
            <div v-for="msg in selectedMessages" :key="msg._id || msg.id"
              class="flex gap-md" :class="isMessageFromMe(msg) ? 'flex-row-reverse' : ''">
              <div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                :class="isMessageFromMe(msg) ? 'bg-primary text-on-primary' : 'bg-secondary-container text-on-secondary-container'">
                <span class="material-symbols-outlined text-sm">{{ isMessageFromMe(msg) ? 'person' : 'support_agent' }}</span>
              </div>
              <div class="max-w-[70%]">
                <div class="px-lg py-md rounded-2xl"
                  :class="isMessageFromMe(msg)
                    ? 'gold-gradient text-on-primary rounded-tr-sm'
                    : 'bg-surface-container border border-outline-variant/30 text-on-surface rounded-tl-sm'">
                  <p class="text-sm">{{ msg.message }}</p>
                </div>
                <p class="text-xs text-on-surface-variant mt-1" :class="isMessageFromMe(msg) ? 'text-right' : ''">{{ formatTime(msg.createdAt) }}</p>
              </div>
            </div>
          </div>

          <div class="p-lg border-t border-outline-variant bg-surface-container">
            <div class="flex gap-md">
              <input v-model="reply" @keyup.enter="sendReply"
                placeholder="Type your message..." class="input-field flex-1" />
              <button
                @click="sendReply"
                :disabled="sendingReply"
                class="w-12 h-12 gold-gradient rounded-xl flex items-center justify-center shadow-gold active:scale-95 transition-transform"
              >
                <LoadingSpinner v-if="sendingReply" size="sm" color="#ffffff" />
                <span v-else class="material-symbols-outlined text-on-primary">send</span>
              </button>
            </div>
          </div>
        </template>

        <div v-else class="flex-1 flex items-center justify-center">
          <div class="text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-7xl block mb-lg">support_agent</span>
            <p class="font-display font-semibold text-2xl text-on-surface">VIP Support Center</p>
            <p class="text-on-surface-variant text-sm mt-2 mb-xl">Our elite team is available 24/7</p>
            <button @click="createThread" class="btn-primary">START NEW TICKET</button>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'

const auth             = useAuthStore()
const ui               = useUiStore()
const selectedThread   = ref(null)
const reply            = ref('')
const chatEl           = ref(null)
const myThreads        = ref([])
const selectedMessages = ref([])
const sendingReply     = ref(false)
const closingThread     = ref(false)

onMounted(async () => {
  ui.startLoading('Loading Support Portal...')
  try {
    await fetchThreads()
  } finally {
    ui.stopLoading()
  }
})

async function fetchThreads() {
  try {
    const { data } = await api.get('/support/threads')
    myThreads.value = data.data
  } catch (e) {
    console.error("Failed to load threads", e)
  }
}

async function selectThread(thread) {
  selectedThread.value = thread
  await loadMessages()
}

async function loadMessages() {
  if (!selectedThread.value) return
  const id = selectedThread.value._id || selectedThread.value.id
  try {
    const { data } = await api.get(`/support/threads/${id}/messages`)
    selectedMessages.value = data.data.messages
    await nextTick()
    if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight
  } catch (e) {
    console.error("Failed to load thread messages", e)
  }
}

async function createThread() {
  const subject = prompt('What do you need help with?')
  if (!subject) return
  ui.startLoading('Starting support session...')
  try {
    const { data } = await api.post('/support/threads', { subject })
    const newThread = data.data
    myThreads.value.unshift(newThread)
    await selectThread(newThread)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to start new ticket')
  } finally {
    ui.stopLoading()
  }
}

async function sendReply() {
  if (!reply.value.trim() || !selectedThread.value) return
  const text = reply.value.trim()
  reply.value = ''
  const id = selectedThread.value._id || selectedThread.value.id
  sendingReply.value = true
  try {
    const { data } = await api.post(`/support/threads/${id}/messages`, { message: text })
    selectedMessages.value.push(data.data)
    await nextTick()
    if (chatEl.value) chatEl.value.scrollTop = chatEl.value.scrollHeight
    
    // Refresh thread list to show new lastMessage
    await fetchThreads()
  } catch (e) {
    ui.error('Failed to send message')
  } finally {
    sendingReply.value = false
  }
}

async function closeThread() {
  if (!selectedThread.value) return
  const id = selectedThread.value._id || selectedThread.value.id
  closingThread.value = true
  try {
    await api.patch(`/support/threads/${id}/close`)
    selectedThread.value.status = 'resolved'
    ui.success('Ticket marked as resolved.')
    await fetchThreads()
  } catch (e) {
    ui.error('Failed to mark resolved')
  } finally {
    closingThread.value = false
  }
}

function isMessageFromMe(msg) {
  const senderIdVal = msg.senderId?._id || msg.senderId;
  return senderIdVal === auth.user?.id || msg.senderRole === 'user';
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
