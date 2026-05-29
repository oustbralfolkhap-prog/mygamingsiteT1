<template>
  <div class="fixed bottom-6 right-6 z-50">
    <!-- Chat Button -->
    <button @click="open = !open"
      class="w-14 h-14 bg-secondary-container text-on-secondary-container rounded-full shadow-purple
             flex items-center justify-center transition-all hover:scale-110 active:scale-95"
      style="box-shadow: 0 0 15px rgba(93,3,202,0.4)">
      <span class="material-symbols-outlined text-2xl" style="font-variation-settings: 'FILL' 1;">
        {{ open ? 'close' : 'chat' }}
      </span>
    </button>

    <!-- Mini Chat Panel -->
    <Transition name="slide-up">
      <div v-if="open"
        class="absolute bottom-20 right-0 w-80 glass rounded-2xl overflow-hidden shadow-2xl border border-outline-variant">
        <div class="p-md bg-surface-container border-b border-outline-variant flex items-center justify-between">
          <div class="flex items-center gap-sm">
            <div class="w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center">
              <span class="material-symbols-outlined text-sm text-on-secondary-container">support_agent</span>
            </div>
            <div>
              <p class="font-bold text-sm text-on-surface">VIP Support</p>
              <div class="flex items-center gap-1">
                <span class="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                <span class="text-xs text-on-surface-variant">Online</span>
              </div>
            </div>
          </div>
        </div>
        <div class="p-md text-center">
          <p class="text-sm text-on-surface-variant mb-md">Need help? Our elite concierge team is ready.</p>
          <router-link to="/support" @click="open = false"
            class="btn-primary text-sm inline-block">
            Open Support
          </router-link>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref } from 'vue'
const open = ref(false)
</script>

<style scoped>
.slide-up-enter-active, .slide-up-leave-active { transition: all 0.3s ease; }
.slide-up-enter-from, .slide-up-leave-to { opacity: 0; transform: translateY(16px); }
</style>
