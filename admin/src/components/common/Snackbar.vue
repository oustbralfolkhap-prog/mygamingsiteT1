<template>
  <Teleport to="body">
    <TransitionGroup
      name="snackbar"
      tag="div"
      class="snackbar-container"
    >
      <div
        v-for="notification in notifications"
        :key="notification.id"
        class="snackbar-item"
        :class="`snackbar--${notification.type}`"
      >
        <div class="snackbar-accent" :class="`accent--${notification.type}`"></div>
        <div class="snackbar-body">
          <span class="snackbar-icon">{{ iconMap[notification.type] }}</span>
          <div class="snackbar-content">
            <p class="snackbar-message">{{ notification.message }}</p>
            <button
              v-if="notification.action"
              class="snackbar-action"
              @click="handleAction(notification)"
            >
              {{ notification.action.label }}
            </button>
          </div>
          <button
            class="snackbar-close"
            @click="ui.removeNotification(notification.id)"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      </div>
    </TransitionGroup>
  </Teleport>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useUiStore } from '@/store/ui'

const ui = useUiStore()
const router = useRouter()
const notifications = computed(() => ui.notifications)

const iconMap = {
  success: '✅',
  error: '❌',
  warning: '⚠️',
  info: 'ℹ️'
}

function handleAction(notification) {
  ui.removeNotification(notification.id)
  router.push(notification.action.to)
}
</script>

<style scoped>
.snackbar-container {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 10000;
  display: flex;
  flex-direction: column-reverse;
  gap: 10px;
  pointer-events: none;
  max-height: 100vh;
  overflow: visible;
}

.snackbar-item {
  display: flex;
  align-items: stretch;
  max-width: 400px;
  min-width: 300px;
  border-radius: 12px;
  overflow: hidden;
  background: rgba(15, 15, 20, 0.95);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(212, 175, 55, 0.15);
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.4),
    0 0 0 1px rgba(255, 255, 255, 0.05);
  pointer-events: auto;
}

.snackbar-accent {
  width: 4px;
  flex-shrink: 0;
}

.accent--success {
  background: linear-gradient(to bottom, #34d399, #10b981);
}

.accent--error {
  background: linear-gradient(to bottom, #f87171, #ef4444);
}

.accent--warning {
  background: linear-gradient(to bottom, #fbbf24, #f59e0b);
}

.accent--info {
  background: linear-gradient(to bottom, #60a5fa, #3b82f6);
}

.snackbar-body {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  flex: 1;
  min-width: 0;
}

.snackbar-icon {
  font-size: 18px;
  flex-shrink: 0;
  line-height: 1;
}

.snackbar-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.snackbar-message {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
  color: rgba(255, 255, 255, 0.92);
  margin: 0;
  word-break: break-word;
}

.snackbar-action {
  align-self: flex-start;
  border: 1px solid rgba(212, 175, 55, 0.4);
  background: rgba(212, 175, 55, 0.12);
  color: #d4af37;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.snackbar-action:hover {
  background: rgba(212, 175, 55, 0.22);
}

.snackbar--success .snackbar-message {
  color: #d4eee2;
}

.snackbar--error .snackbar-message {
  color: #fdd;
}

.snackbar--warning .snackbar-message {
  color: #fef3c7;
}

.snackbar--info .snackbar-message {
  color: #dbeafe;
}

.snackbar-close {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(212, 175, 55, 0.7);
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  font-weight: bold;
  transition: all 0.2s ease;
  line-height: 1;
}

.snackbar-close:hover {
  background: rgba(212, 175, 55, 0.15);
  color: #d4af37;
}

/* Transitions */
.snackbar-enter-active {
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

.snackbar-leave-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 1, 1);
}

.snackbar-enter-from {
  opacity: 0;
  transform: translateX(100px) scale(0.95);
}

.snackbar-enter-to {
  opacity: 1;
  transform: translateX(0) scale(1);
}

.snackbar-leave-from {
  opacity: 1;
  transform: translateX(0) scale(1);
}

.snackbar-leave-to {
  opacity: 0;
  transform: translateX(60px) scale(0.9);
}

.snackbar-move {
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

/* Mobile responsive */
@media (max-width: 480px) {
  .snackbar-container {
    bottom: 16px;
    right: 16px;
    left: 16px;
  }

  .snackbar-item {
    max-width: 100%;
    min-width: unset;
  }
}
</style>
