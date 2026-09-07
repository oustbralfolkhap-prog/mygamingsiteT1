<template>
  <div class="flex justify-center gap-2">
    <input v-for="(_, idx) in 6" :key="idx"
      :ref="el => setRef(el, idx)"
      v-model="digits[idx]"
      @input="onInput(idx, $event)"
      @keydown="onKeydown(idx, $event)"
      @paste="onPaste"
      type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="1"
      class="w-11 h-13 sm:w-12 sm:h-14 text-center text-lg sm:text-xl font-bold font-mono bg-[#0F0A1A] border rounded-xl outline-none transition-all"
      :class="digits[idx] ? 'border-primary text-primary shadow-gold-sm' : 'border-outline-variant text-on-surface'" />
  </div>
</template>

<script setup>
// A 6-box OTP entry with auto-advance-on-type, backspace-to-previous, and
// paste support (pasting a full 6-digit code fills every box at once).
// v-model works as a single 6-character string, same shape as the plain
// text input it replaces, so call sites don't need to change their
// submit/validation logic.
import { ref, watch } from 'vue'

const props = defineProps({ modelValue: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue'])

const digits = ref(['', '', '', '', '', ''])
const refs = ref([])

watch(() => props.modelValue, (val) => {
  if (val === digits.value.join('')) return
  const chars = (val || '').split('')
  for (let i = 0; i < 6; i++) digits.value[i] = chars[i] || ''
})

function setRef(el, idx) { if (el) refs.value[idx] = el }

function emitValue() {
  emit('update:modelValue', digits.value.join(''))
}

function onInput(idx, e) {
  const val = e.target.value.replace(/[^0-9]/g, '')
  digits.value[idx] = val.slice(-1)
  emitValue()
  if (val && idx < 5) refs.value[idx + 1]?.focus()
}

function onKeydown(idx, e) {
  if (e.key === 'Backspace' && !digits.value[idx] && idx > 0) {
    refs.value[idx - 1]?.focus()
  }
}

function onPaste(e) {
  e.preventDefault()
  const paste = (e.clipboardData || window.clipboardData).getData('text').replace(/[^0-9]/g, '').slice(0, 6)
  for (let i = 0; i < 6; i++) digits.value[i] = paste[i] || ''
  emitValue()
  const lastFilled = Math.min(paste.length, 6) - 1
  if (lastFilled >= 0) refs.value[lastFilled]?.focus()
}
</script>
