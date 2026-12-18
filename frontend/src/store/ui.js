import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const notifications = ref([])
  let _nextId = 1

  // Global full-screen loading state
  const screenLoading = ref(false)
  const loadingMessage = ref('')

  function startLoading(message = 'Loading, please wait...') {
    loadingMessage.value = message
    screenLoading.value = true
  }

  function stopLoading() {
    screenLoading.value = false
    loadingMessage.value = ''
  }

  function showSnackbar(message, type = 'info', duration = 4000) {
    const id = _nextId++
    notifications.value.push({ id, message, type, duration })
    setTimeout(() => {
      removeNotification(id)
    }, duration)
    return id
  }

  function removeNotification(id) {
    const idx = notifications.value.findIndex(n => n.id === id)
    if (idx !== -1) notifications.value.splice(idx, 1)
  }

  // Shorthand helpers
  function success(msg, duration = 4000) { return showSnackbar(msg, 'success', duration) }
  function error(msg, duration = 4000)   { return showSnackbar(msg, 'error', duration) }
  function warning(msg, duration = 4000) { return showSnackbar(msg, 'warning', duration) }
  const isSidebarOpen = ref(false)

  function toggleSidebar() {
    isSidebarOpen.value = !isSidebarOpen.value
  }

  function closeSidebar() {
    isSidebarOpen.value = false
  }

  // Chat panel open state lives here (not as a local ref inside ChatWidget)
  // so the mobile bottom nav's Chat icon -- a separate component -- can open
  // the same panel ChatWidget renders, without ChatWidget itself needing to
  // know the trigger came from somewhere else.
  const isChatOpen = ref(false)
  const hasUnreadChat = ref(false)

  function toggleChat() {
    isChatOpen.value = !isChatOpen.value
  }

  // True while a text input/textarea is focused anywhere in the app, i.e.
  // the on-screen keyboard is (almost certainly) open. Tracked globally in
  // App.vue via document-level focusin/focusout, not per-page, since the
  // underlying bug -- iOS Safari positions `fixed` elements against the
  // layout viewport, which doesn't shrink for the keyboard, so a fixed
  // bottom bar ends up floating above the keyboard instead of hidden behind
  // it -- affects every page with a text field, not just chat.
  // MobileBottomNav hides itself while this is true.
  const isKeyboardOpen = ref(false)

  function setKeyboardOpen(value) {
    isKeyboardOpen.value = value
  }

  function info(msg, duration = 4000)    { return showSnackbar(msg, 'info', duration) }

  // Global Sign In / Create Account modal -- openable from any page without
  // navigating away (see AuthModal.vue). redirect/ref carry what used to be
  // the dedicated /login /register pages' own route.query, since the modal
  // itself has no query string of its own to read those from.
  const authModalOpen = ref(false)
  const authModalMode = ref('login') // 'login' | 'register'
  const authModalRedirect = ref(null)
  const authModalRef = ref(null)

  function openAuthModal(mode = 'login', opts = {}) {
    authModalMode.value = mode
    authModalRedirect.value = opts.redirect || null
    authModalRef.value = opts.ref || null
    authModalOpen.value = true
  }

  function closeAuthModal() {
    authModalOpen.value = false
  }

  return {
    notifications,
    screenLoading,
    loadingMessage,
    isSidebarOpen,
    startLoading,
    stopLoading,
    showSnackbar,
    removeNotification,
    success,
    error,
    warning,
    info,
    toggleSidebar,
    closeSidebar,
    isChatOpen,
    hasUnreadChat,
    toggleChat,
    isKeyboardOpen,
    setKeyboardOpen,
    authModalOpen,
    authModalMode,
    authModalRedirect,
    authModalRef,
    openAuthModal,
    closeAuthModal,
  }
})
