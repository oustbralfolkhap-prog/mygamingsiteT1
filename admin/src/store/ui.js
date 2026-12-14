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

  // `action` is an optional { label, to } -- renders a button in Snackbar.vue
  // that navigates to `to` (a vue-router path) then dismisses the toast.
  function showSnackbar(message, type = 'info', duration = 4000, action = null) {
    const id = _nextId++
    notifications.value.push({ id, message, type, duration, action })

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
  function success(msg, duration = 4000, action = null) {
    return showSnackbar(msg, 'success', duration, action)
  }

  // Shorthand helpers
  function error(msg, duration = 5000, action = null) {
    return showSnackbar(msg, 'error', duration, action)
  }

  function warning(msg, duration = 4500, action = null) {
    return showSnackbar(msg, 'warning', duration, action)
  }

  function info(msg, duration = 4000, action = null) {
    return showSnackbar(msg, 'info', duration, action)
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
