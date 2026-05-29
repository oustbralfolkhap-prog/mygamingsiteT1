<template>
  <div class="snackbar-container">
    <TransitionGroup name="snackbar">
      <div
        v-for="n in notifications"
        :key="n.id"
        class="snackbar-item"
        :class="`snackbar-${n.type}`"
      >
        <div class="snackbar-icon">
          <span v-if="n.type === 'success'">✅</span>
          <span v-else-if="n.type === 'error'">❌</span>
          <span v-else-if="n.type === 'warning'">⚠️</span>
          <span v-else>ℹ️</span>
        </div>
        <p class="snackbar-message">{{ n.message }}</p>
        <button class="snackbar-close" @click="ui.removeNotification(n.id)">&times;</button>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useUiStore } from '@/store/ui'

const ui = useUiStore()
const notifications = computed(() => ui.notifications)
</script>

<style scoped>
.snackbar-container {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 10000;
  display: flex;
  flex-direction: column-reverse;
  gap: 12px;
  max-width: 400px;
  width: calc(100% - 48px);
  pointer-events: none;
}

.snackbar-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 18px;
  border-radius: 12px;
  background: rgba(15, 15, 20, 0.95);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(212, 175, 55, 0.15);
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.5),
    0 0 0 1px rgba(255, 255, 255, 0.03) inset;
  border-left: 4px solid;
  pointer-events: all;
  color: #e8e0d0;
  font-family: 'Inter', 'Segoe UI', sans-serif;
  font-size: 14px;
  line-height: 1.4;
}

.snackbar-success {
  border-left-color: #10b981;
}
.snackbar-error {
  border-left-color: #ef4444;
}
.snackbar-warning {
  border-left-color: #f59e0b;
}
.snackbar-info {
  border-left-color: #3b82f6;
}

.snackbar-icon {
  font-size: 18px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.snackbar-message {
  flex: 1;
  margin: 0;
  color: #eae1d4;
}

.snackbar-close {
  background: none;
  border: none;
  color: rgba(212, 175, 55, 0.6);
  font-size: 20px;
  cursor: pointer;
  padding: 0 2px;
  line-height: 1;
  flex-shrink: 0;
  transition: color 0.2s;
}
.snackbar-close:hover {
  color: #d4af37;
}

/* Slide-in from right / fade-out */
.snackbar-enter-active {
  transition: all 0.35s cubic-bezier(0.21, 1.02, 0.73, 1);
}
.snackbar-leave-active {
  transition: all 0.25s ease-in;
}
.snackbar-enter-from {
  opacity: 0;
  transform: translateX(80px);
}
.snackbar-leave-to {
  opacity: 0;
  transform: translateX(40px) scale(0.95);
}
.snackbar-move {
  transition: transform 0.3s ease;
}

/* Mobile responsive */
@media (max-width: 480px) {
  .snackbar-container {
    bottom: 16px;
    right: 16px;
    left: 16px;
    width: auto;
    max-width: none;
  }
}
</style>
