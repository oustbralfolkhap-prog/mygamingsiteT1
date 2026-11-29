<template>
  <footer class="w-full md:ml-64 md:w-[calc(100%-16rem)] bg-surface-container-lowest border-t border-outline-variant py-xl px-margin-mobile md:px-margin-desktop">
    <div class="flex flex-col md:flex-row justify-between items-center w-full max-w-7xl mx-auto gap-md">
      <div>
        <h2 class="font-display font-bold text-xl text-primary">Fortune Palace</h2>
        <p class="text-xs text-on-surface-variant mt-1">© 2024 Fortune Palace. Play Responsibly.</p>
      </div>
      <div class="flex flex-wrap justify-center gap-lg">
        <router-link v-for="link in links" :key="link.label" :to="link.to"
          class="text-xs font-bold uppercase tracking-widest text-on-surface-variant hover:text-tertiary transition-colors hover:underline underline-offset-4">
          {{ link.label }}
        </router-link>
      </div>
      <div class="flex gap-md">
        <span class="material-symbols-outlined text-on-surface-variant cursor-pointer hover:text-primary">language</span>
        <span class="material-symbols-outlined text-on-surface-variant cursor-pointer hover:text-primary">shield</span>
        <span class="material-symbols-outlined text-on-surface-variant cursor-pointer hover:text-primary">verified_user</span>
      </div>
    </div>
  </footer>
</template>

<script setup>
const links = [
  { label: 'Terms of Service', to: '/terms' },
  { label: 'Privacy Policy', to: '/privacy-policy' },
]
</script>

