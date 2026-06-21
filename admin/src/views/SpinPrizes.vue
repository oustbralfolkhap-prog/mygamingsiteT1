<template>
  <AppLayout>
    <!-- Page Header -->
    <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-md mb-xl">
      <div>
        <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Spin Wheel Prizes</h1>
        <p class="text-on-surface-variant text-base md:text-lg mt-1">
          Configure dynamic prizes, values, probability distributions, and wedge colors for the VIP daily spin wheel.
        </p>
      </div>
      <button @click="openAddModal" class="btn-primary flex items-center gap-sm flex-shrink-0">
        <span class="material-symbols-outlined">add_circle</span>
        <span class="text-sm uppercase tracking-wider">ADD NEW PRIZE</span>
      </button>
    </div>

    <!-- Active Distribution Summary -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-lg mb-xl">
      <div class="card p-lg space-y-sm">
        <span class="text-xs uppercase tracking-widest text-on-surface-variant font-bold">Total Prizes</span>
        <p class="font-display font-bold text-4xl text-primary">{{ prizes.length }}</p>
      </div>
      <div class="card p-lg space-y-sm">
        <span class="text-xs uppercase tracking-widest text-on-surface-variant font-bold">Active Segments</span>
        <p class="font-display font-bold text-4xl text-secondary">{{ activePrizesCount }}</p>
      </div>
      <div class="card p-lg space-y-sm">
        <span class="text-xs uppercase tracking-widest text-on-surface-variant font-bold">Highest Reward</span>
        <p class="font-display font-bold text-4xl text-primary">${{ highestRewardValue }}</p>
      </div>
      <div class="card p-lg space-y-sm">
        <span class="text-xs uppercase tracking-widest text-on-surface-variant font-bold">Probability Sum</span>
        <p class="font-display font-mono font-bold text-4xl text-tertiary">{{ probabilitySum }}</p>
      </div>
    </div>

    <!-- Prize Cards Grid -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-lg mb-xl">
      <div v-for="prize in prizes" :key="prize._id"
        class="glass rounded-xl overflow-hidden group hover:border-primary/40 hover:shadow-gold-sm transition-all duration-300 relative flex flex-col justify-between">
        
        <!-- Background Wedge Color Accent Strip -->
        <div class="h-3 w-full" :style="`background: ${prize.color}`"></div>

        <!-- Body -->
        <div class="p-lg space-y-md flex-grow">
          <div class="flex justify-between items-start">
            <div>
              <h3 class="font-display font-bold text-2xl text-on-surface">{{ prize.label }}</h3>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border border-primary/20 bg-primary/5 text-primary">
                {{ prize.type }}
              </span>
            </div>
            <button @click="toggleActiveState(prize)"
              class="px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider transition-all duration-200 border cursor-pointer"
              :class="prize.isActive 
                ? 'border-primary/30 text-primary bg-primary/10 hover:bg-primary/20' 
                : 'border-outline-variant/30 text-on-surface-variant bg-surface-container-high hover:bg-surface-variant/40'">
              {{ prize.isActive ? 'Active' : 'Disabled' }}
            </button>
          </div>

          <!-- Specs -->
          <div class="grid grid-cols-2 gap-md bg-surface-container-low p-md rounded-lg border border-outline-variant/20">
            <div>
              <span class="text-[10px] text-on-surface-variant uppercase tracking-wider block">Wallet Credit</span>
              <span class="font-display font-bold text-lg text-on-surface">${{ prize.value }}</span>
            </div>
            <div>
              <span class="text-[10px] text-on-surface-variant uppercase tracking-wider block">Weight (Prob)</span>
              <span class="font-display font-bold text-lg text-tertiary">{{ prize.probability }} / {{ probabilitySum }}</span>
            </div>
          </div>

          <!-- Color Indicator & Odds -->
          <div class="flex justify-between items-center text-xs">
            <span class="text-on-surface-variant">Win Probability Chance:</span>
            <span class="font-bold text-primary">{{ calculateOddsPercent(prize.probability) }}%</span>
          </div>
        </div>

        <!-- Footer Actions -->
        <div class="p-md border-t border-outline-variant/20 bg-surface-container-high/30 flex gap-sm">
          <button @click="openEditModal(prize)" 
            class="flex-1 py-sm px-md rounded-lg bg-surface-container border border-outline-variant text-xs font-bold text-on-surface hover:text-primary hover:border-primary/40 active:scale-95 transition-all flex items-center justify-center gap-xs cursor-pointer">
            <span class="material-symbols-outlined text-sm">edit</span> EDIT
          </button>
          <button @click="deletePrize(prize._id)" 
            class="py-sm px-md rounded-lg bg-surface-container border border-outline-variant text-xs font-bold text-on-surface-variant hover:text-error hover:border-error/40 active:scale-95 transition-all flex items-center justify-center cursor-pointer">
            <span class="material-symbols-outlined text-sm">delete</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Add/Edit Prize Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showModal" @click.self="showModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-md">
          <div class="glass w-full max-w-lg rounded-2xl overflow-hidden shadow-gold border border-primary/20">
            <!-- Modal Header -->
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-primary flex items-center gap-sm">
                <span class="material-symbols-outlined">casino</span>
                {{ isEdit ? 'Edit Spin Prize' : 'Add Spin Prize' }}
              </h3>
              <button @click="showModal = false" class="cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>

            <!-- Modal Content -->
            <div class="p-lg space-y-md">
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Display Label</label>
                <input v-model="form.label" placeholder="e.g. $3 Free Play, $0 Try Again" class="input-field" />
              </div>

              <div class="grid grid-cols-2 gap-md">
                <div class="space-y-xs">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Credit Value ($)</label>
                  <input v-model.number="form.value" type="number" step="0.5" placeholder="e.g. 3, 5, 0" class="input-field" />
                </div>
                <div class="space-y-xs">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Prize Type</label>
                  <select v-model="form.type" class="input-field">
                    <option value="freeplay">Free Play Wallet Credit</option>
                    <option value="points">VIP Loyalty Points</option>
                    <option value="no_prize">No Prize / Try Again</option>
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-md">
                <div class="space-y-xs">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Probability Weight</label>
                  <input v-model.number="form.probability" type="number" min="1" placeholder="e.g. 10, 20" class="input-field" />
                </div>
                <div class="space-y-xs">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Wedge Color</label>
                  <div class="flex gap-sm items-center">
                    <input v-model="form.color" type="color" class="w-10 h-10 rounded border border-outline-variant cursor-pointer p-0" />
                    <span class="text-xs font-mono uppercase text-on-surface-variant">{{ form.color }}</span>
                  </div>
                </div>
              </div>

              <!-- Color Presets -->
              <div class="space-y-xs">
                <label class="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Luxury Color Presets</label>
                <div class="flex gap-sm">
                  <button v-for="c in colorPresets" :key="c" @click="form.color = c"
                    class="w-6 h-6 rounded-full border border-white/20 active:scale-95 transition-all cursor-pointer"
                    :style="`background: ${c}`"></button>
                </div>
              </div>

              <div class="flex items-center gap-sm pt-sm">
                <input v-model="form.isActive" type="checkbox" id="isActive" class="w-4 h-4 rounded border-outline-variant text-primary cursor-pointer" />
                <label for="isActive" class="text-xs font-bold text-on-surface-variant cursor-pointer uppercase">ENABLE THIS SEGMENT ON THE SPIN WHEEL</label>
              </div>

              <!-- Submit -->
              <button
                @click="submitForm"
                :disabled="actionLoading"
                class="w-full btn-primary font-display font-bold py-md rounded-xl mt-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <LoadingSpinner v-if="actionLoading" size="sm" color="#ffffff" />
                <span>{{ isEdit ? (actionLoading ? 'SAVING...' : 'SAVE CHANGES') : (actionLoading ? 'CREATING...' : 'CREATE PRIZE SEGMENT') }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

const ui = useUiStore()

const prizes = ref([])
const showModal = ref(false)
const isEdit = ref(false)
const editId = ref(null)
const actionLoading = ref(false)

const form = ref({
  label: '',
  value: 0,
  type: 'freeplay',
  color: '#2A203D',
  probability: 10,
  isActive: true
})

const colorPresets = [
  '#2A203D', // Charcoal purple
  '#D4AF37', // Pure gold
  '#5D03CA', // Royal violet
  '#B8860B', // Dark goldenrod
  '#38342b', // Deep carbon
  '#93000a', // Crimson ruby
  '#0a2e1a', // Emerald forest
]

onMounted(async () => {
  ui.startLoading('Loading Spin Prizes...')
  try {
    await fetchPrizes()
  } finally {
    ui.stopLoading()
  }
})

async function fetchPrizes() {
  try {
    const { data } = await api.get('/admin/spin-prizes')
    prizes.value = data.data
  } catch (e) {
    console.error("Failed to load spin prizes", e)
  }
}

const activePrizesCount = computed(() => prizes.value.filter(p => p.isActive).length)

const highestRewardValue = computed(() => {
  if (prizes.value.length === 0) return 0
  return Math.max(...prizes.value.map(p => p.value))
})

const probabilitySum = computed(() => {
  return prizes.value.filter(p => p.isActive).reduce((sum, p) => sum + p.probability, 0)
})

function calculateOddsPercent(weight) {
  if (probabilitySum.value === 0) return 0
  return ((weight / probabilitySum.value) * 100).toFixed(1)
}

function openAddModal() {
  isEdit.value = false
  editId.value = null
  form.value = {
    label: '',
    value: 0,
    type: 'freeplay',
    color: '#2A203D',
    probability: 10,
    isActive: true
  }
  showModal.value = true
}

function openEditModal(prize) {
  isEdit.value = true
  editId.value = prize._id
  form.value = {
    label: prize.label,
    value: prize.value,
    type: prize.type,
    color: prize.color,
    probability: prize.probability,
    isActive: prize.isActive
  }
  showModal.value = true
}

async function submitForm() {
  if (!form.value.label) { ui.warning('Display label is required'); return }
  if (form.value.value < 0) { ui.warning('Prize value cannot be negative'); return }
  if (form.value.probability < 1) { ui.warning('Weight must be at least 1'); return }

  actionLoading.value = true
  try {
    if (isEdit.value) {
      await api.put(`/admin/spin-prizes/${editId.value}`, form.value)
    } else {
      await api.post('/admin/spin-prizes', form.value)
    }
    showModal.value = false
    await fetchPrizes()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to save prize')
  } finally {
    actionLoading.value = false
  }
}

async function toggleActiveState(prize) {
  try {
    await api.put(`/admin/spin-prizes/${prize._id}`, {
      ...prize,
      isActive: !prize.isActive
    })
    await fetchPrizes()
  } catch (e) {
    ui.error('Failed to update active state')
  }
}

async function deletePrize(id) {
  if (!confirm('Are you sure you want to permanently delete this spin prize?')) return
  try {
    await api.delete(`/admin/spin-prizes/${id}`)
    await fetchPrizes()
  } catch (e) {
    ui.error('Failed to delete prize')
  }
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
