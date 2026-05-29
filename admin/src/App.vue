<template>
  <router-view />
  <Snackbar />
  <LoadingScreen v-if="ui.screenLoading" :message="ui.loadingMessage" />
</template>

<script setup>
// Main App Component
import { useUiStore } from '@/store/ui'
import Snackbar from '@/components/common/Snackbar.vue'
import LoadingScreen from '@/components/common/LoadingScreen.vue'

const ui = useUiStore()
</script>
