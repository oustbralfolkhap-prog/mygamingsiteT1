<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Panels</h1>
      <p class="text-on-surface-variant text-base md:text-lg mt-1">Set each game's category, Hot/New badges, and vendor-update maintenance mode.</p>
    </div>

    <!-- Empty State -->
    <div v-if="!loading && panels.length === 0" class="glass rounded-xl p-xl text-center">
      <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">dashboard_customize</span>
      <p class="text-on-surface font-bold">No configured games yet</p>
      <p class="text-on-surface-variant text-sm mt-xs">Add a game credential first on the Credentials page -- it'll show up here once it's configured.</p>
    </div>

    <!-- Panel Cards -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-lg">
      <div v-for="panel in panels" :key="panel.id"
        class="glass rounded-xl overflow-hidden group hover:border-primary/40 hover:shadow-gold-sm transition-all duration-300"
        :class="panel.isUnderUpdate ? 'border-error/30' : ''">
        <div class="p-md sm:p-lg border-b border-outline-variant flex justify-between items-start gap-sm">
          <div class="flex items-center gap-md min-w-0">
            <div class="w-12 h-12 rounded-xl bg-surface-container-highest flex items-center justify-center flex-shrink-0">
              <span class="material-symbols-outlined text-primary">sports_esports</span>
            </div>
            <div class="min-w-0">
              <h3 class="font-display font-semibold text-lg text-on-surface truncate">{{ panel.gameDisplayName }}</h3>
            </div>
          </div>
          <span v-if="panel.isUnderUpdate" class="px-2 py-1 rounded-full text-xs font-bold uppercase border border-error/30 text-error bg-error/10 flex-shrink-0">
            Under Update
          </span>
        </div>

        <div class="p-md sm:p-lg space-y-md">
          <!-- Category (shown on site) -->
          <div class="space-y-xs">
            <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Category (shown on site)</label>
            <select :value="panel.category" @change="saveCategory(panel, $event.target.value)" :disabled="savingId === panel.id" class="input-field">
              <option value="fish">Fish</option>
              <option value="slots">Slots</option>
              <option value="table">Table</option>
            </select>
          </div>

          <!-- Badge Toggles -->
          <div class="flex gap-sm">
            <button @click="toggleFlag(panel, 'isHot')" :disabled="savingId === panel.id"
              class="flex-1 py-2 rounded-lg text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              :class="panel.isHot ? 'bg-error-container text-on-error-container border-error/40' : 'bg-surface-container border-outline-variant text-on-surface-variant hover:border-error/40'">
              <span class="material-symbols-outlined text-sm align-middle mr-1">local_fire_department</span>HOT
            </button>
            <button @click="toggleFlag(panel, 'isNewGame')" :disabled="savingId === panel.id"
              class="flex-1 py-2 rounded-lg text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              :class="panel.isNewGame ? 'bg-secondary-container text-white border-secondary/40' : 'bg-surface-container border-outline-variant text-on-surface-variant hover:border-secondary/40'">
              <span class="material-symbols-outlined text-sm align-middle mr-1">new_releases</span>NEW
            </button>
          </div>

          <!-- Update / Mark Active Toggle -->
          <button @click="toggleFlag(panel, 'isUnderUpdate')" :disabled="savingId === panel.id"
            class="w-full py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            :class="panel.isUnderUpdate ? 'bg-primary/10 text-primary border-primary/40 hover:bg-primary/20' : 'bg-surface-container border-outline-variant text-on-surface-variant hover:border-error/40 hover:text-error'">
            <LoadingSpinner v-if="savingId === panel.id" class="w-4 h-4" />
            <template v-else>
              <span class="material-symbols-outlined text-sm">{{ panel.isUnderUpdate ? 'check_circle' : 'build' }}</span>
              {{ panel.isUnderUpdate ? 'MARK ACTIVE' : 'UPDATE' }}
            </template>
          </button>
          <p v-if="panel.isUnderUpdate" class="text-[11px] text-on-surface-variant leading-relaxed">
            Players see a maintenance message on this game's detail page and can't create new accounts until you mark it active again.
          </p>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

const ui = useUiStore()
const panels = ref([])
const loading = ref(false)
const savingId = ref(null)

async function fetchPanels() {
  loading.value = true
  try {
    const { data } = await api.get('/admin/panels')
    panels.value = data.data.map(p => ({ id: p._id || p.id, ...p }))
  } catch (e) {
    console.error('Failed to fetch panels', e)
    ui.error('Failed to load panels')
  } finally {
    loading.value = false
  }
}

async function toggleFlag(panel, field) {
  savingId.value = panel.id
  const nextValue = !panel[field]
  try {
    const { data } = await api.patch(`/admin/panels/${panel.id}`, { [field]: nextValue })
    Object.assign(panel, data.data)
    ui.success('Saved!', 1500)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to save')
  } finally {
    savingId.value = null
  }
}

async function saveCategory(panel, category) {
  const previous = panel.category
  savingId.value = panel.id
  try {
    const { data } = await api.patch(`/admin/panels/${panel.id}`, { category })
    Object.assign(panel, data.data)
    ui.success('Saved!', 1500)
  } catch (e) {
    panel.category = previous
    ui.error(e.response?.data?.message || 'Failed to save')
  } finally {
    savingId.value = null
  }
}

onMounted(fetchPanels)
</script>
