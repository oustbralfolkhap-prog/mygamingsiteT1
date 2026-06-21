import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const notifications = ref([])
  let _nextId = 1

  // Global full-screen loading state
  const screenLoading = ref(false)
  const loadingMessage = ref('')

  // Mobile sidebar open state
  const isSidebarOpen = ref(false)

  function toggleSidebar() {
    isSidebarOpen.value = !isSidebarOpen.value
  }

  function closeSidebar() {
    isSidebarOpen.value = false
  }

  function startLoading(message = 'Securing administrative panel...') {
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

    if (duration > 0) {
      setTimeout(() => {
        removeNotification(id)
      }, duration)
    }

    return id
  }

  function removeNotification(id) {
    const idx = notifications.value.findIndex(n => n.id === id)
    if (idx !== -1) notifications.value.splice(idx, 1)
  }

  // Shorthand helpers
  function success(msg, duration = 4000) {
    return showSnackbar(msg, 'success', duration)
  }

  // Shorthand helpers
  function error(msg, duration = 5000) {
    return showSnackbar(msg, 'error', duration)
  }

  function warning(msg, duration = 4500) {
    return showSnackbar(msg, 'warning', duration)
  }

  function info(msg, duration = 4000) {
    return showSnackbar(msg, 'info', duration)
  }

  return {
    notifications,
    screenLoading,
    loadingMessage,
    isSidebarOpen,
    toggleSidebar,
    closeSidebar,
    startLoading,
    stopLoading,
    showSnackbar,
    removeNotification,
    success,
    error,
    warning,
    info
  }
})
