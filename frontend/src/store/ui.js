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

  // Referral bonus modal -- opened from either the TopNav button (desktop)
  // or the SideNav link (mobile, where the TopNav button is hidden), but the
  // modal itself lives in TopNav.vue since that's always mounted via
  // AppLayout, same as the existing profile-edit modal.
  const showReferralModal = ref(false)

  function openReferralModal() {
    closeSidebar()
    showReferralModal.value = true
  }

  function closeReferralModal() {
    showReferralModal.value = false
  }

  function info(msg, duration = 4000)    { return showSnackbar(msg, 'info', duration) }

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
    showReferralModal,
    openReferralModal,
    closeReferralModal,
  }
})
