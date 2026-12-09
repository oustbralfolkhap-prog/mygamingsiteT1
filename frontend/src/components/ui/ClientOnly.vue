<template>
  <template v-if="mounted">
    <slot />
  </template>
</template>

<script setup>
// Renders nothing during vite-ssg's Node-side prerender pass (and on the
// very first client paint, before hydration) -- only mounts its slot once
// actually running in a real browser. Use this around anything that reads
// window/document/localStorage/navigator at setup time (not just inside an
// event handler, which never fires during SSG) instead of auditing every
// such component line by line.
import { ref, onMounted } from 'vue'

const mounted = ref(false)
onMounted(() => { mounted.value = true })
</script>
