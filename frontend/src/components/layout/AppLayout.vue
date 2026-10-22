<template>
  <div class="min-h-screen bg-background">
    <TopNav />
    <SideNav v-if="showSide" />
    <main :class="showSide ? 'md:ml-64 pt-[calc(5rem+var(--install-banner-h))]' : 'pt-[calc(5rem+var(--install-banner-h))]'" class="min-h-screen">
      <div class="px-margin-mobile md:px-margin-desktop py-lg max-w-screen-2xl mx-auto">
        <slot />
      </div>
    </main>
    <AppFooter />
  </div>
</template>

<script setup>
import TopNav    from './TopNav.vue'
import SideNav   from './SideNav.vue'
import AppFooter from './AppFooter.vue'

defineProps({ showSide: { type: Boolean, default: true } })
</script>
