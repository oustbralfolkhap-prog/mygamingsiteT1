<template>
  <AppLayout full-bleed>
  <div class="h-full w-full overflow-hidden bg-background">
    <div class="flex h-full">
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
                <router-link
                  v-if="(selectedThread.userId?._id || selectedThread.userId?.id) && !selectedThread.userId?.isGuest"
                  :to="'/players/' + (selectedThread.userId?._id || selectedThread.userId?.id)"
                  target="_blank"
                  class="text-xs text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span class="material-symbols-outlined text-sm">manage_accounts</span>
                  <span>View Customer</span>
                </router-link>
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
                  <span v-if="isStaffSender(msg) && msg.senderId?.name"> · Sent by {{ msg.senderId.name }}</span>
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
          <div class="relative p-md sm:p-lg border-t border-outline-variant bg-surface-container">
            <!-- Saved Reply slash-command dropdown -->
            <div v-if="slashMatches.length > 0"
              class="absolute left-md right-md sm:left-lg sm:right-lg bottom-full mb-xs glass-purple rounded-xl border border-outline-variant/30 shadow-2xl overflow-hidden max-h-56 overflow-y-auto z-10">
              <button v-for="(reply, idx) in slashMatches" :key="reply._id || reply.id"
                @click="applySavedReply(reply)"
                @mouseenter="slashActiveIndex = idx"
                class="w-full text-left px-md py-sm flex items-start gap-sm transition-colors cursor-pointer"
                :class="idx === slashActiveIndex ? 'bg-primary/10' : 'hover:bg-surface-variant/10'">
                <span class="font-mono font-bold text-xs text-primary shrink-0 mt-0.5">/{{ reply.shortcut }}</span>
                <span class="text-xs text-on-surface-variant truncate">{{ reply.message }}</span>
              </button>
            </div>

            <p v-if="messageInput === '/'" class="text-[10px] text-on-surface-variant mb-xs px-xs">
              No saved replies yet — add one with the bookmark icon below.
            </p>

            <div class="flex items-end gap-sm sm:gap-md">
              <div class="flex-1 bg-surface-container-low rounded-2xl border border-outline-variant focus-within:border-primary transition-all p-sm sm:p-md min-w-0">
                <textarea v-model="messageInput" ref="messageTextarea"
                  @keydown="onComposerKeydown"
                  placeholder="Type your reply... (Enter to send, / for saved replies)"
                  class="w-full bg-transparent border-none outline-none text-sm leading-relaxed text-on-surface resize-none max-h-64 min-h-[4.5rem] placeholder:text-on-surface-variant"
                  rows="3"></textarea>
                <div class="flex justify-between items-center mt-xs pt-xs sm:mt-sm sm:pt-sm border-t border-outline-variant/30">
                  <div class="flex gap-sm">
                    <button @click="triggerFileInput" class="text-on-surface-variant hover:text-primary transition-colors cursor-pointer flex items-center justify-center" title="Attach image">
                      <span class="material-symbols-outlined text-lg">attach_file</span>
                    </button>
                    <input type="file" ref="fileInput" class="hidden" accept="image/*" @change="onFileSelected" />
                    <button @click="showSavedRepliesModal = true" class="text-on-surface-variant hover:text-primary transition-colors cursor-pointer flex items-center justify-center" title="Saved replies">
                      <span class="material-symbols-outlined text-lg">bookmark</span>
                    </button>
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

      <!-- Thread List -->
      <div :class="selectedThread ? 'hidden md:flex' : 'flex'" class="w-full md:w-80 flex-shrink-0 border border-outline-variant flex flex-col bg-surface-container">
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
                  <span v-if="needsReply(thread)"
                    class="absolute -top-0.5 -right-0.5 w-3 h-3 bg-secondary rounded-full border-2 border-surface-container"
                    title="Awaiting your reply"></span>
                </div>
                <div>
                  <p class="font-bold text-sm text-on-surface">{{ thread.userId?.name || 'Guest User' }}</p>
                </div>
              </div>
              <div class="text-right flex-shrink-0">
                <p class="text-xs text-on-surface-variant">{{ formatTime(thread.lastMessageAt || thread.createdAt) }}</p>
              </div>
            </div>
            <p class="text-xs truncate pl-10" :class="needsReply(thread) ? 'text-on-surface font-semibold' : 'text-on-surface-variant'">
              {{ lastMessagePreview(thread) }}
            </p>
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

    <!-- Manage Saved Replies Modal -->
    <Transition name="fade">
      <div v-if="showSavedRepliesModal" @click.self="closeSavedRepliesModal"
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-lg">
        <div class="glass-purple w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-outline-variant/30 max-h-[85vh] flex flex-col">
          <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
            <h3 class="font-display font-semibold text-lg text-on-surface">Saved Replies</h3>
            <button @click="closeSavedRepliesModal" class="cursor-pointer text-on-surface-variant hover:text-error transition-colors">
              <span class="material-symbols-outlined text-lg">close</span>
            </button>
          </div>

          <div class="flex-1 overflow-y-auto p-lg space-y-sm">
            <div v-if="savedReplies.length === 0" class="text-center py-lg">
              <span class="material-symbols-outlined text-on-surface-variant text-4xl block mb-xs">bookmark_border</span>
              <p class="text-xs text-on-surface-variant">No saved replies yet. Add one below.</p>
            </div>
            <div v-for="reply in savedReplies" :key="reply._id || reply.id"
              class="flex items-start justify-between gap-sm p-md rounded-xl border border-outline-variant/20"
              :class="editingReplyId === (reply._id || reply.id) ? 'bg-primary/10 border-primary/30' : 'bg-surface-container-low'">
              <div class="min-w-0">
                <p class="font-mono font-bold text-xs text-primary">/{{ reply.shortcut }}</p>
                <p class="text-xs text-on-surface-variant mt-1 leading-relaxed">{{ reply.message }}</p>
              </div>
              <div class="flex items-center gap-sm shrink-0">
                <button @click="startEditReply(reply)" class="text-on-surface-variant hover:text-primary transition-colors cursor-pointer" title="Edit">
                  <span class="material-symbols-outlined text-base">edit</span>
                </button>
                <button @click="deleteSavedReply(reply)" class="text-on-surface-variant hover:text-error transition-colors cursor-pointer" title="Delete">
                  <span class="material-symbols-outlined text-base">delete</span>
                </button>
              </div>
            </div>
          </div>

          <div class="p-lg border-t border-outline-variant bg-surface-container space-y-sm">
            <div class="flex items-center justify-between gap-xs">
              <div class="flex items-center gap-xs">
                <span class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Insert:</span>
                <button type="button" @click="insertReplyPlaceholder('username')"
                  class="text-xs font-mono px-2 py-0.5 rounded-md bg-surface-container-highest text-primary hover:bg-primary/20 cursor-pointer transition-colors">
                  {{ placeholderLabel('username') }}
                </button>
              </div>
              <button v-if="editingReplyId" type="button" @click="cancelEditReply"
                class="text-[10px] text-on-surface-variant hover:text-error uppercase tracking-wider font-bold cursor-pointer">
                Cancel Edit
              </button>
            </div>
            <div class="flex gap-sm">
              <span class="flex items-center px-sm bg-surface-container-low border border-outline-variant rounded-lg text-on-surface-variant font-mono text-sm">/</span>
              <input v-model="newReplyShortcut" placeholder="shortcut"
                class="w-28 bg-surface-container-low border border-outline-variant rounded-lg px-sm py-sm text-sm text-on-surface focus:border-primary outline-none font-mono" />
              <input ref="newReplyMessageInput" v-model="newReplyMessage" placeholder="Full reply message..." @keydown.enter="saveSavedReply"
                class="flex-1 min-w-0 bg-surface-container-low border border-outline-variant rounded-lg px-md py-sm text-sm text-on-surface focus:border-primary outline-none" />
            </div>
            <p class="text-[10px] text-on-surface-variant">{{ placeholderLabel('username') }} is swapped for the player's username when a reply using it is sent.</p>
            <button @click="saveSavedReply" :disabled="savingReply || !newReplyShortcut.trim() || !newReplyMessage.trim()"
              class="w-full btn-primary py-sm text-xs font-bold uppercase tracking-wider disabled:opacity-50 cursor-pointer">
              {{ savingReply ? 'Saving...' : (editingReplyId ? 'Save Changes' : 'Add Saved Reply') }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, nextTick, watch } from 'vue'
import { useAuthStore } from '@/store/auth'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import { connectAdminSocket, getAdminSocket } from '@/composables/useAdminSocket'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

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

// Saved replies (canned responses) -- typed as /shortcut in the composer
const savedReplies         = ref([])
const messageTextarea      = ref(null)
const slashActiveIndex     = ref(0)
const showSavedRepliesModal = ref(false)
const newReplyShortcut     = ref('')
const newReplyMessage      = ref('')
const newReplyMessageInput = ref(null)
const savingReply          = ref(false)
const editingReplyId       = ref(null)

let socket = null

// Re-joins the currently open thread's room on (re)connect -- e.g. a
// network blip reconnect, since room membership doesn't survive that --
// AND reloads the thread list + open conversation's messages. Without the
// reload, a message that arrived during the disconnect window never
// reaches handleNewMessage below, so it silently never appeared even with
// this exact conversation left open the whole time, until a manual
// refresh -- same bug class as the player-side ChatWidget.vue fix.
const handleConnect = () => {
  if (selectedThread.value) {
    socket.emit('join_thread', selectedThread.value._id || selectedThread.value.id);
    loadMessages();
  }
  fetchThreads();
}

// Hard backstop independent of 'connect' and tab-visibility -- neither is
// guaranteed to fire promptly on every browser/OS/network, so this caps
// how stale the open conversation can ever get at this interval.
function pollMissed() {
  handleConnect();
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') pollMissed();
}

// The toast + sound for an inbound player message now live in
// AppLayout.vue's global listener (fires on every admin page, this one
// included) -- this only needs to keep the thread list itself live, not
// duplicate that alert a second time.
const handleThreadActivity = async (activity) => {
  const tIdx = threads.value.findIndex(t => (t._id || t.id) === activity.threadId.toString());

  // assign/close/open emit a minimal { threadId, status } payload (no
  // `message`/`lastMessage*` fields) -- only the richer new-message shape
  // carries those, so guard every access below the status-only fields.
  if (tIdx !== -1) {
    const thread = threads.value[tIdx];
    if ('lastMessage' in activity) thread.lastMessage = activity.lastMessage;
    if ('lastMessageSenderRole' in activity) thread.lastMessageSenderRole = activity.lastMessageSenderRole;
    if ('lastMessageAt' in activity) thread.lastMessageAt = activity.lastMessageAt;
    thread.status = activity.status;

    const isCurrent = selectedThread.value && (selectedThread.value._id || selectedThread.value.id) === activity.threadId.toString();
    if (!isCurrent && activity.message) {
      thread.unreadCount = activity.unreadCount;
    }

    threads.value.sort((a, b) => new Date(b.lastMessageAt || b.createdAt) - new Date(a.lastMessageAt || a.createdAt));
  } else if (activity.message) {
    await fetchThreads();
  }
}

// The toast + sound for an inbound player message now live in
// AppLayout.vue's global listener (which fires for this open conversation
// too), so this only needs to keep the visible transcript itself live.
const handleNewMessage = (msg) => {
  const exists = currentMessages.value.some(m => (m._id || m.id) === (msg._id || msg.id));
  if (!exists) {
    currentMessages.value.push(msg);
    nextTick(() => {
      if (messagesEl.value) messagesEl.value.scrollTop = messagesEl.value.scrollHeight;
    });
  }
}

// This page used to open its own socket.io connection; it now attaches its
// own listeners to the single shared connection every admin page uses (see
// useAdminSocket.js) and detaches just those listeners on unmount, leaving
// the connection itself open for the rest of the panel.
const connectSocket = () => {
  socket = connectAdminSocket();
  if (!socket) return;

  socket.on('connect', handleConnect);
  socket.on('thread_activity', handleThreadActivity);
  socket.on('new_message', handleNewMessage);

  // The shared socket may already be connected (carried over from a
  // previous page) -- the 'connect' event above won't fire again in that
  // case, so join the current thread's room directly too.
  if (socket.connected && selectedThread.value) {
    socket.emit('join_thread', selectedThread.value._id || selectedThread.value.id);
  }
}

const disconnectSocket = () => {
  if (socket) {
    socket.off('connect', handleConnect);
    socket.off('thread_activity', handleThreadActivity);
    socket.off('new_message', handleNewMessage);
    socket = null;
  }
}

let pollTimer = null

onMounted(async () => {
  ui.startLoading('Loading Support Inbox...')
  try {
    await fetchThreads()
    connectSocket()
  } finally {
    ui.stopLoading()
  }
  fetchSavedReplies()
  document.addEventListener('visibilitychange', handleVisibilityChange)
  pollTimer = setInterval(pollMissed, 20000)
})

onUnmounted(() => {
  disconnectSocket()
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  if (pollTimer) clearInterval(pollTimer)
})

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
    // loadMessages()'s own scroll-to-bottom is a no-op here: the message
    // pane sits behind v-if="messagesLoading" (still true at that point),
    // so messagesEl isn't in the DOM yet -- that's what was landing an
    // admin opening any thread on the first message instead of the most
    // recent one. Scroll again now that it's actually mounted.
    await nextTick()
    if (messagesEl.value) messagesEl.value.scrollTop = messagesEl.value.scrollHeight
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

// ─── Saved Replies (/shortcut) ─────────────────────────────────────────────
const slashMatches = computed(() => {
  if (!messageInput.value.startsWith('/')) return []
  const query = messageInput.value.slice(1).toLowerCase()
  return savedReplies.value.filter(r => r.shortcut.toLowerCase().includes(query))
})

watch(slashMatches, () => { slashActiveIndex.value = 0 })

// The textarea had no auto-grow at all (fixed rows="1" + a CSS min-height
// shorter than two real lines of text) -- any reply past one line just
// scrolled inside that cramped box instead of growing, which is what made
// longer messages look clipped/overlapping mid-line. Resize it to fit its
// own content on every change, up to the max-h-64 cap in the template
// above; watch() instead of an @input handler so it also reacts to
// messageInput being set programmatically (saved replies, clearing on
// send), not just direct typing.
watch(messageInput, () => {
  nextTick(() => {
    const el = messageTextarea.value
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  })
})

function onComposerKeydown(e) {
  if (slashMatches.value.length > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      slashActiveIndex.value = (slashActiveIndex.value + 1) % slashMatches.value.length
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      slashActiveIndex.value = (slashActiveIndex.value - 1 + slashMatches.value.length) % slashMatches.value.length
      return
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      applySavedReply(slashMatches.value[slashActiveIndex.value])
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      messageInput.value = ''
      return
    }
  }

  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    sendMessage()
  }
}

function placeholderLabel(token) {
  return `{{${token}}}`
}

function insertReplyPlaceholder(token) {
  const text = placeholderLabel(token)
  const el = newReplyMessageInput.value
  const start = el?.selectionStart ?? newReplyMessage.value.length
  const end = el?.selectionEnd ?? newReplyMessage.value.length
  newReplyMessage.value = newReplyMessage.value.slice(0, start) + text + newReplyMessage.value.slice(end)
  nextTick(() => {
    if (!el) return
    el.focus()
    const pos = start + text.length
    el.setSelectionRange(pos, pos)
  })
}

async function applySavedReply(reply) {
  const player = selectedThread.value?.userId
  const username = player?.username || player?.name
  messageInput.value = username ? reply.message.replace(/\{\{username\}\}/g, username) : reply.message
  await nextTick()
  messageTextarea.value?.focus()
}

async function fetchSavedReplies() {
  try {
    const { data } = await api.get('/support/saved-replies')
    savedReplies.value = data.data
  } catch (e) {
    console.error('Failed to load saved replies', e)
  }
}

function startEditReply(reply) {
  editingReplyId.value = reply._id || reply.id
  newReplyShortcut.value = reply.shortcut
  newReplyMessage.value = reply.message
  nextTick(() => newReplyMessageInput.value?.focus())
}

function cancelEditReply() {
  editingReplyId.value = null
  newReplyShortcut.value = ''
  newReplyMessage.value = ''
}

function closeSavedRepliesModal() {
  showSavedRepliesModal.value = false
  cancelEditReply()
}

async function saveSavedReply() {
  if (!newReplyShortcut.value.trim() || !newReplyMessage.value.trim()) return
  savingReply.value = true
  try {
    const payload = { shortcut: newReplyShortcut.value.trim(), message: newReplyMessage.value.trim() }
    if (editingReplyId.value) {
      const { data } = await api.patch(`/support/saved-replies/${editingReplyId.value}`, payload)
      const idx = savedReplies.value.findIndex(r => (r._id || r.id) === editingReplyId.value)
      if (idx !== -1) savedReplies.value[idx] = data.data
      savedReplies.value.sort((a, b) => a.shortcut.localeCompare(b.shortcut))
      ui.success('Saved reply updated')
      cancelEditReply()
    } else {
      const { data } = await api.post('/support/saved-replies', payload)
      savedReplies.value.push(data.data)
      savedReplies.value.sort((a, b) => a.shortcut.localeCompare(b.shortcut))
      newReplyShortcut.value = ''
      newReplyMessage.value = ''
      ui.success('Saved reply added')
    }
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to save reply')
  } finally {
    savingReply.value = false
  }
}

async function deleteSavedReply(reply) {
  const id = reply._id || reply.id
  try {
    await api.delete(`/support/saved-replies/${id}`)
    savedReplies.value = savedReplies.value.filter(r => (r._id || r.id) !== id)
    if (editingReplyId.value === id) cancelEditReply()
  } catch (e) {
    ui.error('Failed to delete saved reply')
  }
}

function isStaffSender(msg) {
  return ['staff', 'superadmin'].includes(msg.senderRole || msg.senderId?.role)
}

// A ticket "needs a reply" iff it's still active and the most recent message
// came from the customer (or the automated welcome message) -- flips off the
// moment any staff member sends something, not just when someone views it.
function needsReply(thread) {
  if (thread.status !== 'open' && thread.status !== 'assigned') return false
  return !['staff', 'superadmin'].includes(thread.lastMessageSenderRole)
}

function lastMessagePreview(thread) {
  const prefix = ['staff', 'superadmin'].includes(thread.lastMessageSenderRole) ? 'You: ' : ''
  return prefix + (thread.lastMessage || 'New conversation')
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
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: ADMIN_TIMEZONE })
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.glass-purple {
  background: rgba(22, 19, 31, 0.97);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(199, 170, 255, 0.15);
}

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
