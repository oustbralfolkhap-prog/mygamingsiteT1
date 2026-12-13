<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Bonuses</h1>
      <p class="text-on-surface-variant text-base md:text-lg mt-1">Configure the deposit and referral bonus rules, and review referral activity.</p>
    </div>

    <!-- Stats Bar -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-lg mb-xl">
      <div class="glass p-lg rounded-xl">
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Total Referrals</p>
        <h3 class="font-display font-semibold text-2xl text-on-surface">{{ stats.totalReferrals }}</h3>
      </div>
      <div class="glass p-lg rounded-xl">
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Completed Referrals</p>
        <h3 class="font-display font-semibold text-2xl text-primary">{{ stats.completedReferrals }}</h3>
      </div>
      <div class="glass p-lg rounded-xl">
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Referral Bonus Paid</p>
        <h3 class="font-display font-semibold text-2xl text-secondary">${{ stats.totalReferralBonusPaid.toFixed(2) }}</h3>
      </div>
      <div class="glass p-lg rounded-xl">
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Deposit Bonus Paid</p>
        <h3 class="font-display font-semibold text-2xl text-secondary">${{ stats.totalDepositBonusPaid.toFixed(2) }}</h3>
      </div>
    </div>

    <div class="grid grid-cols-1 xl:grid-cols-12 gap-lg">
      <!-- Settings -->
      <div class="xl:col-span-5">
        <div class="glass rounded-xl p-lg space-y-lg">
          <h3 class="font-display font-semibold text-xl text-on-surface">Bonus Rules</h3>

          <!-- Deposit Bonus -->
          <div class="p-md rounded-xl border border-outline-variant/30 space-y-md">
            <div class="flex items-center justify-between">
              <div>
                <p class="font-bold text-on-surface flex items-center gap-sm">
                  <span class="material-symbols-outlined text-primary text-lg">payments</span>
                  First-Time Deposit Bonus
                </p>
                <p class="text-xs text-on-surface-variant mt-0.5">Credited once, on a player's very first approved deposit.</p>
              </div>
              <button type="button" @click="form.depositBonusEnabled = !form.depositBonusEnabled"
                class="w-11 h-6 rounded-full transition-all shrink-0 relative"
                :class="form.depositBonusEnabled ? 'bg-primary' : 'bg-outline-variant'">
                <span class="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" :class="form.depositBonusEnabled ? 'left-[22px]' : 'left-0.5'"></span>
              </button>
            </div>
            <div class="flex items-center gap-sm">
              <input v-model.number="form.depositBonusPercent" type="number" min="0" step="1" class="input-field w-28" :disabled="!form.depositBonusEnabled" />
              <span class="text-sm text-on-surface-variant">% of the deposit amount</span>
            </div>
            <p class="text-[10px] text-on-surface-variant">Example: a {{ form.depositBonusPercent || 0 }}% bonus on a $10 deposit credits an extra ${{ ((form.depositBonusPercent || 0) / 100 * 10).toFixed(2) }} -- $10 + ${{ ((form.depositBonusPercent || 0) / 100 * 10).toFixed(2) }} = ${{ (10 + (form.depositBonusPercent || 0) / 100 * 10).toFixed(2) }} total.</p>
          </div>

          <!-- Referral Bonus -->
          <div class="p-md rounded-xl border border-outline-variant/30 space-y-md">
            <div class="flex items-center justify-between">
              <div>
                <p class="font-bold text-on-surface flex items-center gap-sm">
                  <span class="material-symbols-outlined text-primary text-lg">group_add</span>
                  Referral Bonus
                </p>
                <p class="text-xs text-on-surface-variant mt-0.5">Paid to the referrer when their referred friend's first deposit is approved.</p>
              </div>
              <button type="button" @click="form.referralBonusEnabled = !form.referralBonusEnabled"
                class="w-11 h-6 rounded-full transition-all shrink-0 relative"
                :class="form.referralBonusEnabled ? 'bg-primary' : 'bg-outline-variant'">
                <span class="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" :class="form.referralBonusEnabled ? 'left-[22px]' : 'left-0.5'"></span>
              </button>
            </div>
            <div class="flex items-center gap-sm">
              <input v-model.number="form.referralBonusPercent" type="number" min="0" step="1" class="input-field w-28" :disabled="!form.referralBonusEnabled" />
              <span class="text-sm text-on-surface-variant">% of the referred friend's deposit</span>
            </div>
            <p class="text-[10px] text-on-surface-variant">Example: if their friend deposits $10, a {{ form.referralBonusPercent || 0 }}% referral bonus pays the referrer ${{ ((form.referralBonusPercent || 0) / 100 * 10).toFixed(2) }}.</p>
          </div>

          <button type="button" @click="saveSettings" :disabled="saving"
            class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm disabled:opacity-50">
            {{ saving ? 'Saving...' : 'Save Bonus Rules' }}
          </button>

          <p class="text-[10px] text-on-surface-variant leading-relaxed">
            Per-payment-method and tiered bonus rates aren't built yet -- these are global flat rates for now.
          </p>
        </div>
      </div>

      <!-- Referral List -->
      <div class="xl:col-span-7">
        <div class="glass rounded-xl overflow-hidden bg-[#1e192d]/40">
          <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
            <h3 class="font-display font-semibold text-xl text-on-surface">Referral Activity</h3>
            <div class="flex gap-sm">
              <button v-for="f in ['All', 'Pending', 'Completed']" :key="f"
                @click="filter = f"
                :class="filter === f ? 'bg-primary text-on-primary' : 'glass text-on-surface-variant'"
                class="px-md py-xs rounded-full text-xs font-bold uppercase transition-all">{{ f }}</button>
            </div>
          </div>
          <div class="divide-y divide-outline-variant/20 max-h-[65vh] overflow-y-auto">
            <div v-for="r in filteredReferrals" :key="r._id" class="p-md flex items-center justify-between gap-sm">
              <div class="min-w-0">
                <p class="font-bold text-on-surface truncate">
                  {{ r.referrerId?.name || 'Unknown' }}
                  <span class="text-on-surface-variant font-normal">referred</span>
                  {{ r.referredUserId?.name || 'Unknown' }}
                </p>
                <p class="text-xs text-on-surface-variant truncate">{{ formatDate(r.createdAt) }}</p>
              </div>
              <div class="flex items-center gap-sm shrink-0">
                <span v-if="r.bonusAmount" class="text-xs font-bold text-primary">+${{ r.bonusAmount.toFixed(2) }}</span>
                <span class="text-xs px-2 py-0.5 rounded-full font-bold uppercase"
                  :class="r.status === 'completed' ? 'bg-primary/10 text-primary' : 'bg-on-surface-variant/10 text-on-surface-variant'">{{ r.status }}</span>
              </div>
            </div>
            <div v-if="filteredReferrals.length === 0" class="p-xl text-center">
              <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">group_add</span>
              <p class="text-on-surface-variant text-sm">No referrals match this filter</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

const ui = useUiStore()

const saving = ref(false)
const filter = ref('All')
const referrals = ref([])
const stats = ref({ totalReferrals: 0, completedReferrals: 0, totalReferralBonusPaid: 0, depositBonusUsers: 0, totalDepositBonusPaid: 0 })

const form = ref({
  depositBonusEnabled: true,
  depositBonusPercent: 100,
  referralBonusEnabled: true,
  referralBonusPercent: 100
})

const filteredReferrals = computed(() => {
  if (filter.value === 'All') return referrals.value
  return referrals.value.filter(r => r.status === filter.value.toLowerCase())
})

async function loadAll() {
  ui.startLoading('Loading bonus settings...')
  try {
    const [settingsRes, referralsRes, statsRes] = await Promise.all([
      api.get('/bonuses/settings'),
      api.get('/bonuses/referrals'),
      api.get('/bonuses/stats')
    ])
    form.value = {
      depositBonusEnabled: settingsRes.data.data.depositBonusEnabled,
      depositBonusPercent: settingsRes.data.data.depositBonusPercent,
      referralBonusEnabled: settingsRes.data.data.referralBonusEnabled,
      referralBonusPercent: settingsRes.data.data.referralBonusPercent
    }
    referrals.value = referralsRes.data.data
    stats.value = statsRes.data.data
  } catch (e) {
    ui.error('Failed to load bonus data')
  } finally {
    ui.stopLoading()
  }
}

onMounted(loadAll)

async function saveSettings() {
  saving.value = true
  try {
    const { data } = await api.patch('/bonuses/settings', form.value)
    form.value = {
      depositBonusEnabled: data.data.depositBonusEnabled,
      depositBonusPercent: data.data.depositBonusPercent,
      referralBonusEnabled: data.data.referralBonusEnabled,
      referralBonusPercent: data.data.referralBonusPercent
    }
    ui.success('Bonus rules saved.')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to save bonus rules')
  } finally {
    saving.value = false
  }
}

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: ADMIN_TIMEZONE })
}
</script>
