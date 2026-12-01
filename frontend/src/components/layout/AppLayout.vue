<template>
  <!-- pb-20 clears the fixed MobileBottomNav (h-16 + its safe-area inset) on
       mobile, so the page's own bottom content and AppFooter never end up
       hidden behind it; cancelled on desktop, where that bar doesn't render. -->
  <div class="min-h-screen bg-background pb-20 md:pb-0">
    <TopNav />
    <SideNav v-if="showSide" />
    <main :class="showSide ? 'md:ml-64 pt-[calc(5rem+var(--install-banner-h))]' : 'pt-[calc(5rem+var(--install-banner-h))]'" class="min-h-screen">
      <div class="px-margin-mobile md:px-margin-desktop py-lg max-w-screen-2xl mx-auto">
        <slot />
      </div>
    </main>
    <AppFooter />
    <MobileBottomNav />
  </div>
</template>

<script setup>
import TopNav           from './TopNav.vue'
import SideNav          from './SideNav.vue'
import AppFooter        from './AppFooter.vue'
import MobileBottomNav  from './MobileBottomNav.vue'

defineProps({ showSide: { type: Boolean, default: true } })
</script>
