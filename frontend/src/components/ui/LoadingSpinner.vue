<template>
  <div
    class="spinner-ring"
    :style="{
      width: sizePx,
      height: sizePx,
      borderWidth: borderPx,
      borderTopColor: color
    }"
  ></div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  size: {
    type: String,
    default: 'md' // sm, md, lg
  },
  color: {
    type: String,
    default: '#d4af37' // primary gold
  }
})

const sizePx = computed(() => {
  if (props.size === 'sm') return '16px'
  if (props.size === 'lg') return '48px'
  return '24px'
})

const borderPx = computed(() => {
  if (props.size === 'sm') return '2px'
  if (props.size === 'lg') return '4px'
  return '3px'
})
</script>

<style scoped>
.spinner-ring {
  display: inline-block;
  border-style: solid;
  border-color: rgba(212, 175, 55, 0.1);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  flex-shrink: 0;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style>
