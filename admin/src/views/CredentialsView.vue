<template>
  <AppLayout>
    <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-md mb-xl">
      <div>
        <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Game Credentials</h1>
        <p class="text-on-surface-variant text-base md:text-lg mt-1">Manage API tokens and login credentials for all integrated game providers.</p>
      </div>
      <button @click="openAddModal" class="btn-primary flex items-center justify-center gap-2 cursor-pointer flex-shrink-0"
        :disabled="availableGames.length === 0">
        <span class="material-symbols-outlined text-sm">add</span>
        <span>ADD GAME CREDENTIAL</span>
      </button>
    </div>

    <!-- Clover (Card Payments) Settings -->
    <section class="glass rounded-xl overflow-hidden mb-xl">
      <div class="p-md sm:p-lg border-b border-outline-variant flex items-center gap-md">
        <div class="w-12 h-12 rounded-xl bg-surface-container-highest flex items-center justify-center flex-shrink-0">
          <span class="material-symbols-outlined text-primary">credit_card</span>
        </div>
        <div>
          <h3 class="font-display font-semibold text-lg text-on-surface">Clover (Card Payments)</h3>
          <p class="text-xs text-on-surface-variant">Hosted Checkout credentials for the card deposit option.</p>
        </div>
      </div>
      <div class="p-md sm:p-lg grid grid-cols-1 md:grid-cols-2 gap-md">
        <div class="space-y-xs">
          <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Merchant ID</label>
          <input v-model="cloverForm.merchantId" placeholder="e.g. 7VVKDWD3A2ZG1" class="input-field" />
        </div>
        <div class="space-y-xs">
          <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">API Base URL</label>
          <input v-model="cloverForm.apiBaseUrl" placeholder="https://api.clover.com" class="input-field" />
        </div>
        <div class="space-y-xs">
          <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">
            Private Token
            <span v-if="cloverSettings.privateTokenConfigured" class="text-primary normal-case font-normal">(configured -- leave blank to keep)</span>
          </label>
          <input v-model="cloverForm.privateToken" type="password" placeholder="Re-enter to update" class="input-field" />
        </div>
        <div class="space-y-xs">
          <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">
            Webhook Secret
            <span v-if="cloverSettings.webhookSecretConfigured" class="text-primary normal-case font-normal">(configured -- leave blank to keep)</span>
          </label>
          <input v-model="cloverForm.webhookSecret" type="password" placeholder="Re-enter to update" class="input-field" />
        </div>
      </div>
      <div class="px-md pb-md sm:px-lg sm:pb-lg">
        <button @click="saveCloverSettings" class="btn-primary text-xs flex items-center justify-center gap-2" :disabled="cloverSaving">
          <LoadingSpinner v-if="cloverSaving" class="w-4 h-4" />
          {{ cloverSaving ? 'SAVING...' : 'SAVE CLOVER SETTINGS' }}
        </button>
      </div>
    </section>

    <!-- Empty State -->
    <div v-if="configuredCredentials.length === 0" class="glass rounded-xl p-xl text-center mb-xl">
      <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">sports_esports</span>
      <p class="text-on-surface font-bold">No games configured yet</p>
      <p class="text-on-surface-variant text-sm mt-xs">Click "Add Game Credential" above to pick a game and configure it -- it'll appear on the live site as soon as you save.</p>
    </div>

    <!-- Credential Cards Grid -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-lg mb-xl">
      <div v-for="cred in configuredCredentials" :key="cred.gameName"
        class="glass rounded-xl overflow-hidden group hover:border-primary/40 hover:shadow-gold-sm transition-all duration-300">
        <!-- Header -->
        <div class="p-md sm:p-lg border-b border-outline-variant flex justify-between items-start gap-sm">
          <div class="flex items-center gap-md min-w-0">
            <div class="w-12 h-12 rounded-xl bg-surface-container-highest flex items-center justify-center flex-shrink-0">
              <span class="material-symbols-outlined text-primary">sports_esports</span>
            </div>
            <div class="min-w-0">
              <h3 class="font-display font-semibold text-lg text-on-surface truncate">{{ cred.displayName }}</h3>
              <p class="text-xs text-on-surface-variant uppercase tracking-wider font-mono truncate">
                ID: {{ cred.isConfigured ? cred.gameId : 'unconfigured' }}
              </p>
            </div>
          </div>
          <span class="px-2 py-1 rounded-full text-xs font-bold uppercase border flex-shrink-0"
            :class="{
              'border-primary/30 text-primary bg-primary/10': cred.status === 'active',
              'border-error/30 text-error bg-error/10': cred.status === 'expired',
              'border-on-surface-variant/30 text-on-surface-variant bg-surface-variant/10': cred.status === 'expiring' || cred.status === 'unconfigured',
            }">
            {{ cred.status }}
          </span>
        </div>

        <!-- Credential Fields -->
        <div class="p-md sm:p-lg space-y-md">
          <!-- GameVault / Vegas Sweep / Juwa / Juwa 2.0 Fields (Agent ID / Secret Key) -->
          <template v-if="['game_vault', 'vegas_sweep', 'juwa', 'juwa_2'].includes(cred.gameName)">
            <div>
              <label class="text-xs text-on-surface-variant uppercase tracking-wider block mb-xs font-bold">Agent ID</label>
              <div class="flex items-center gap-sm bg-surface-container-low border border-outline-variant rounded-lg px-md py-sm min-w-0">
                <span class="text-sm text-on-surface font-mono flex-grow truncate">{{ cred.isConfigured ? cred.gameId : 'Not Configured' }}</span>
                <button v-if="cred.isConfigured" @click="copy(cred.gameId)" class="text-on-surface-variant hover:text-primary transition-colors flex-shrink-0">
                  <span class="material-symbols-outlined text-sm">content_copy</span>
                </button>
              </div>
            </div>
            <div>
              <label class="text-xs text-on-surface-variant uppercase tracking-wider block mb-xs font-bold">Secret Key</label>
              <div class="flex items-center gap-sm bg-surface-container-low border border-outline-variant rounded-lg px-md py-sm min-w-0">
                <span class="text-sm text-on-surface font-mono flex-grow truncate">
                  {{ cred.isConfigured ? (cred.showPass ? cred.password : '••••••••••••') : 'Not Configured' }}
                </span>
                <button v-if="cred.isConfigured" @click="cred.showPass = !cred.showPass" class="text-on-surface-variant hover:text-primary transition-colors flex-shrink-0">
                  <span class="material-symbols-outlined text-sm">{{ cred.showPass ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>
            </div>
          </template>

          <!-- Other Game Fields (Login Username / Login Password) -->
          <template v-else>
            <div>
              <label class="text-xs text-on-surface-variant uppercase tracking-wider block mb-xs font-bold">Login Username</label>
              <div class="flex items-center gap-sm bg-surface-container-low border border-outline-variant rounded-lg px-md py-sm min-w-0">
                <span class="text-sm text-on-surface font-mono flex-grow truncate">{{ cred.isConfigured ? cred.username : 'Not Configured' }}</span>
                <button v-if="cred.isConfigured" @click="copy(cred.username)" class="text-on-surface-variant hover:text-primary transition-colors flex-shrink-0">
                  <span class="material-symbols-outlined text-sm">content_copy</span>
                </button>
              </div>
            </div>
            <div>
              <label class="text-xs text-on-surface-variant uppercase tracking-wider block mb-xs font-bold">Password</label>
              <div class="flex items-center gap-sm bg-surface-container-low border border-outline-variant rounded-lg px-md py-sm min-w-0">
                <span class="text-sm text-on-surface font-mono flex-grow truncate">
                  {{ cred.isConfigured ? (cred.showPass ? cred.password : '••••••••••••') : 'Not Configured' }}
                </span>
                <button v-if="cred.isConfigured" @click="cred.showPass = !cred.showPass" class="text-on-surface-variant hover:text-primary transition-colors flex-shrink-0">
                  <span class="material-symbols-outlined text-sm">{{ cred.showPass ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>
            </div>
          </template>

          <!-- API Base URL -->
          <div>
            <label class="text-xs text-on-surface-variant uppercase tracking-wider block mb-xs font-bold">API Base URL</label>
            <div class="flex items-center gap-sm bg-surface-container-low border border-outline-variant rounded-lg px-md py-sm min-w-0">
              <span class="text-sm text-on-surface font-mono truncate flex-grow">
                {{ cred.isConfigured ? (cred.apiBaseUrl || 'Using default') : 'Not Configured' }}
              </span>
            </div>
          </div>

          <!-- Token Status (Only for non-signature configured games) -->
          <div v-if="!['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure'].includes(cred.gameName) && cred.isConfigured" class="rounded-lg p-sm sm:p-md border mb-md"
            :class="cred.status === 'active' ? 'border-primary/20 bg-primary/5' : 'border-error/20 bg-error/5'">
            <div class="flex justify-between items-center mb-sm gap-xs">
              <span class="text-xs font-bold uppercase tracking-wider text-on-surface-variant truncate">
                {{ ['orion_stars', 'milkyway', 'fire_kirin', 'panda_masters'].includes(cred.gameName) ? 'Session Cookie Status' : 'API Token Status' }}
              </span>
              <span class="text-xs font-bold flex-shrink-0" :class="cred.status === 'active' ? 'text-primary' : 'text-error'">
                {{ cred.tokenExpiry }}
              </span>
            </div>
            <div class="w-full bg-surface-container-highest h-1.5 rounded-full overflow-hidden">
              <div class="h-full rounded-full transition-all duration-700"
                :class="cred.status === 'active' ? 'bg-primary' : 'bg-error'"
                :style="`width: ${cred.tokenPercent}%`"></div>
            </div>
          </div>

          <!-- Configured Download Links Badges -->
          <div class="space-y-xs pt-xs border-t border-outline-variant/20">
            <span class="text-[10px] text-on-surface-variant uppercase tracking-wider block font-bold">Configured Play Links</span>
            <div class="flex flex-wrap gap-xs">
              <span v-if="cred.webLink" class="bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-gold-sm">
                <span class="material-symbols-outlined text-xs">language</span> WEB
              </span>
              <span v-if="cred.androidLink" class="bg-secondary/10 border border-secondary/20 text-secondary text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-purple">
                <span class="material-symbols-outlined text-xs">android</span> ANDROID
              </span>
              <span v-if="cred.iosLink" class="bg-tertiary/10 border border-tertiary/20 text-tertiary text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <span class="material-symbols-outlined text-xs">phone_iphone</span> IOS
              </span>
              <span v-if="!cred.webLink && !cred.androidLink && !cred.iosLink" class="text-xs text-on-surface-variant italic">
                No active links
              </span>
            </div>
          </div>
        </div>

        <!-- Actions -->
        <div class="px-md pb-md sm:px-lg sm:pb-lg flex flex-col gap-sm">
          <button v-if="!['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine'].includes(cred.gameName)" @click="refreshToken(cred)" class="w-full btn-secondary text-xs flex items-center justify-center gap-1">
            <span class="material-symbols-outlined text-sm">refresh</span> REFRESH TOKEN
          </button>
          <div class="flex gap-sm">
            <button @click="editCredential(cred)" class="flex-1 bg-surface-container border border-outline-variant hover:border-primary/40 hover:text-primary text-on-surface text-xs font-bold py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all duration-200 active:scale-95">
              <span class="material-symbols-outlined text-sm">edit</span> EDIT
            </button>
            <button @click="deleteCredential(cred.id)" class="flex-1 bg-surface-container border border-outline-variant hover:border-error/40 hover:text-error text-on-surface-variant text-xs font-bold py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all duration-200 active:scale-95">
              <span class="material-symbols-outlined text-sm">delete</span> DELETE
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Summary Table (Configured Gateways Only) -->
    <section v-if="configuredCredentials.length > 0" class="glass rounded-xl overflow-hidden">
      <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low">
        <h3 class="font-display font-semibold text-xl text-on-surface">Token Summary</h3>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left">
          <thead>
            <tr class="bg-surface-container-highest/20">
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Game</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Game ID / Agent ID</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Status</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Token Expiry</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Last Updated</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant text-right">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-outline-variant/20">
            <tr v-for="cred in configuredCredentials" :key="cred.id" class="hover:bg-surface-variant/20 transition-colors">
              <td class="px-lg py-md">
                <div class="flex items-center gap-sm">
                  <span class="material-symbols-outlined text-primary text-sm">sports_esports</span>
                  <span class="font-bold text-on-surface">{{ cred.displayName }}</span>
                </div>
              </td>
              <td class="px-lg py-md font-mono text-xs text-on-surface-variant">{{ cred.gameId }}</td>
              <td class="px-lg py-md">
                <span class="px-2 py-0.5 rounded-full text-xs font-bold uppercase"
                  :class="cred.status === 'active' ? 'bg-primary/10 text-primary' : cred.status === 'expired' ? 'bg-error/10 text-error' : 'bg-on-surface-variant/10 text-on-surface-variant'">
                  {{ cred.status }}
                </span>
              </td>
              <td class="px-lg py-md text-sm text-on-surface-variant">
                {{ ['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure'].includes(cred.gameName) ? 'Dynamic Signatures (No Token)' : cred.tokenExpiry }}
              </td>
              <td class="px-lg py-md text-sm text-on-surface-variant">{{ cred.updated }}</td>
              <td class="px-lg py-md text-right">
                <div class="flex gap-xs items-center justify-end">
                  <button v-if="!['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine'].includes(cred.gameName)" @click="refreshToken(cred)" class="text-primary text-xs font-bold hover:underline">Refresh</button>
                  <span v-else class="text-on-surface-variant text-xs italic">N/A</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Configure/Edit Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showAddModal" @click.self="showAddModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-lg rounded-2xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl">
                {{ isEditingConfigured ? 'Edit' : 'Add' }} Game Credentials
              </h3>
              <button @click="showAddModal = false">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <div class="p-lg space-y-md max-h-[80vh] overflow-y-auto">
              <!-- Game picker: fixed label when editing an existing one, a
                   dropdown of not-yet-configured games when adding new --
                   you can't pick a game that's already configured (edit it
                   from its own card instead). -->
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Game</label>
                <div v-if="isEditingConfigured" class="input-field flex items-center text-on-surface-variant">
                  {{ getGameDisplayName(newCred.gameName) }}
                </div>
                <select v-else v-model="newCred.gameName" class="input-field">
                  <option value="" disabled>Select a game...</option>
                  <option v-for="g in availableGames" :key="g.id" :value="g.id">{{ g.displayName }}</option>
                </select>
              </div>

              <!-- GameVault / Vegas Sweep / Juwa / Juwa 2.0 Config fields (Agent ID / Secret Key / Base URL) -->
              <template v-if="['game_vault', 'vegas_sweep', 'juwa', 'juwa_2'].includes(newCred.gameName)">
                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Agent ID</label>
                  <input v-model="newCred.gameId" placeholder="Agent ID (from GameVault)" class="input-field" />
                </div>
                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Secret Key</label>
                  <input v-model="newCred.loginPassword" type="password" placeholder="Secret Key (re-enter to update)" class="input-field" />
                </div>
              </template>

              <!-- Standard fields for other games -->
              <template v-else>
                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Game ID</label>
                  <input v-model="newCred.gameId" placeholder="Game ID (from provider)" class="input-field" />
                </div>
                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Login Username</label>
                  <input v-model="newCred.loginUsername" placeholder="Login Username" class="input-field" />
                </div>
                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Login Password</label>
                  <input v-model="newCred.loginPassword" type="password" placeholder="Login Password (re-enter to update)" class="input-field" />
                </div>
              </template>

              <!-- API Base URL -->
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">API Base URL</label>
                <input v-model="newCred.apiBaseUrl" placeholder="API Base URL (e.g. https://agent.lasvegassweeps.com)" class="input-field" />
              </div>

              <!-- Play Links -->
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Web Play URL (optional)</label>
                <input v-model="newCred.webLink" placeholder="Web Play URL" class="input-field" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Android Download URL (optional)</label>
                <input v-model="newCred.androidLink" placeholder="Android Download URL" class="input-field" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">iOS App Download URL (optional)</label>
                <input v-model="newCred.iosLink" placeholder="iOS App Download URL" class="input-field" />
              </div>

              <!-- Public catalog: category + Hot/New badges shown on the site -->
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Category (shown on site)</label>
                <select v-model="newCred.category" class="input-field">
                  <option value="fish">Fish</option>
                  <option value="slots">Slots</option>
                  <option value="table">Table</option>
                </select>
              </div>
              <div class="flex gap-lg pt-xs">
                <label class="flex items-center gap-sm cursor-pointer">
                  <input type="checkbox" v-model="newCred.isHot" class="w-4 h-4" />
                  <span class="text-xs font-bold uppercase tracking-wider">HOT badge</span>
                </label>
                <label class="flex items-center gap-sm cursor-pointer">
                  <input type="checkbox" v-model="newCred.isNewGame" class="w-4 h-4" />
                  <span class="text-xs font-bold uppercase tracking-wider">NEW badge</span>
                </label>
              </div>

              <!-- Manual Token Override (Hide for signature-based games, orion_stars, milkyway, fire_kirin, and panda_masters) -->
              <template v-if="!['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters'].includes(newCred.gameName)">
                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">
                    Manual API Session Token (Optional)
                  </label>
                  <input v-model="newCred.token" placeholder="Manual API Session Token" class="input-field" />
                </div>
                <div v-if="newCred.token" class="space-y-xs text-left">
                  <label class="text-[10px] text-on-surface-variant uppercase tracking-wider block font-bold">
                    Token Expiry Date
                  </label>
                  <input v-model="newCred.tokenExpiresAt" type="datetime-local" class="input-field" />
                </div>
              </template>

              <button @click="addCredential" class="w-full btn-primary flex items-center justify-center gap-2 mt-md" :disabled="actionLoading">
                <LoadingSpinner v-if="actionLoading" class="w-4 h-4" />
                {{ actionLoading ? 'SAVING...' : 'SAVE CREDENTIAL' }}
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

const showAddModal = ref(false)
const newCred = ref({ gameName: '', gameId: '', loginUsername: '', loginPassword: '', apiBaseUrl: '', webLink: '', androidLink: '', iosLink: '', token: '', tokenExpiresAt: '', category: 'slots', isHot: false, isNewGame: false })
const credentials = ref([])
const actionLoading = ref(false)

const cloverSettings = ref({ merchantId: '', apiBaseUrl: '', privateTokenConfigured: false, webhookSecretConfigured: false })
const cloverForm = ref({ merchantId: '', apiBaseUrl: '', privateToken: '', webhookSecret: '' })
const cloverSaving = ref(false)

async function fetchCloverSettings() {
  try {
    const { data } = await api.get('/admin/clover-settings')
    cloverSettings.value = data.data
    cloverForm.value.merchantId = data.data.merchantId
    cloverForm.value.apiBaseUrl = data.data.apiBaseUrl
  } catch (e) {
    console.error('Failed to fetch Clover settings', e)
  }
}

async function saveCloverSettings() {
  cloverSaving.value = true
  try {
    await api.put('/admin/clover-settings', cloverForm.value)
    cloverForm.value.privateToken = ''
    cloverForm.value.webhookSecret = ''
    await fetchCloverSettings()
    ui.success('Clover settings saved!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to save Clover settings')
  } finally {
    cloverSaving.value = false
  }
}



const gameOptions = [
  { id: 'fire_kirin', displayName: 'Fire Kirin' },
  { id: 'orion_stars', displayName: 'Orion Stars' },
  { id: 'juwa', displayName: 'Juwa' },
  { id: 'juwa_2', displayName: 'Juwa 2.0' },
  { id: 'game_vault', displayName: 'Game Vault' },
  { id: 'vegas_sweep', displayName: 'Vegas Sweep' },
  { id: 'panda_masters', displayName: 'Panda Masters' },
  { id: 'golden_treasure', displayName: 'Golden Treasure' },
  { id: 'vblink', displayName: 'Vblink' },
  { id: 'milkyway', displayName: 'Milky Way' },
  { id: 'ultra_panda', displayName: 'Ultra Panda' },
  { id: 'egame', displayName: 'Egame' },
  { id: 'cash_machine', displayName: 'Cash Machine' },
  { id: 'game_room', displayName: 'Game Room' }
]

onMounted(async () => {
  ui.startLoading('Loading Game Credentials...')
  try {
    await Promise.all([fetchCredentials(), fetchCloverSettings()])
  } finally {
    ui.stopLoading()
  }
})

// Only actually-configured games show as cards now -- no more placeholder
// "Not Configured" cards for every possible game. A game disappearing here
// (deleted) or appearing (added) is exactly what the public game catalog
// reflects too, since GET /games reads the same GameCredential collection
// directly with no separate hardcoded list.
const configuredCredentials = computed(() => credentials.value.map(c => ({ ...c, isConfigured: true })))

// Games from the supported-integrations list that don't have a credential
// row yet -- what the "Add Game Credential" dropdown offers. A game drops
// out of this list the moment it's configured, and reappears the moment
// its credential is deleted.
const availableGames = computed(() => gameOptions.filter(opt => !credentials.value.some(c => c.gameName === opt.id)))

const isEditingConfigured = computed(() => {
  return credentials.value.some(c => c.gameName === newCred.value.gameName)
})

function getGameDisplayName(gameName) {
  return gameOptions.find(g => g.id === gameName)?.displayName || gameName
}

async function fetchCredentials() {
  try {
    const { data } = await api.get('/admin/credentials')
    credentials.value = data.data.map(cred => {
      let tokenPercent = 0
      let tokenExpiry = 'EXPIRED'
      let status = 'expired'
      
      if (cred.token && cred.tokenExpiresAt) {
        const expires = new Date(cred.tokenExpiresAt)
        const now = new Date()
        const diffMs = expires - now
        if (diffMs > 0) {
          status = 'active'
          const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
          if (diffHours >= 24) {
            const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
            tokenExpiry = `Expires in ${diffDays} day${diffDays > 1 ? 's' : ''}`
          } else {
            const diffMins = Math.ceil(diffMs / (1000 * 60))
            if (diffHours > 0) {
              const remainingMins = diffMins % 60
              tokenExpiry = `Expires in ${diffHours} hr${diffHours > 1 ? 's' : ''} ${remainingMins} min${remainingMins !== 1 ? 's' : ''}`
            } else {
              tokenExpiry = `Expires in ${diffMins} min${diffMins > 1 ? 's' : ''}`
            }
          }
          const maxDuration = ['orion_stars', 'milkyway', 'fire_kirin', 'panda_masters'].includes(cred.gameName) ? (4 * 60 * 60 * 1000) : (6 * 60 * 60 * 1000)
          tokenPercent = Math.min(100, Math.max(10, Math.round((diffMs / maxDuration) * 100)))
        } else {
          // Token exists but is expired. Since backend auto-renews, show as active/auto-renewing.
          status = 'active'
          tokenExpiry = 'Auto-renewing'
          tokenPercent = 100
        }
      } else if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure'].includes(cred.gameName)) {
        // Dynamic signature authentication
        status = 'active'
        tokenExpiry = 'Dynamic Signature'
        tokenPercent = 100
      } else {
        // No token yet, but auto-renewal handles it.
        status = 'active'
        tokenExpiry = 'Auto-renewing'
        tokenPercent = 100
      }
      
      return {
        id: cred._id || cred.id,
        gameName: cred.gameName,
        displayName: cred.gameDisplayName,
        gameId: cred.gameId,
        username: cred.loginUsername,
        password: '***',
        status: status,
        tokenExpiry: tokenExpiry,
        tokenPercent: tokenPercent,
        showPass: false,
        apiBaseUrl: cred.apiBaseUrl || '',
        webLink: cred.webLink || '',
        androidLink: cred.androidLink || '',
        iosLink: cred.iosLink || '',
        token: cred.token || '',
        tokenExpiresAt: cred.tokenExpiresAt || '',
        category: cred.category || 'slots',
        isHot: !!cred.isHot,
        isNewGame: !!cred.isNewGame,
        updated: new Date(cred.updatedAt).toLocaleDateString()
      }
    })
  } catch (e) {
    console.error("Failed to fetch credentials", e)
  }
}

function copy(text) { 
  if (!text) return
  navigator.clipboard.writeText(text).then(() => ui.success('Copied!', 2000)) 
}

async function refreshToken(cred) {
  try {
    ui.info(`Token refresh check requested for ${cred.displayName}`)
    await fetchCredentials()
  } catch {}
}

async function addCredential() {
  if (!newCred.value.gameName) { ui.warning('Please select a game'); return }
  actionLoading.value = true
  
  // Default values to satisfy backend DB schema requirements
  const payload = {
    ...newCred.value,
    gameDisplayName: getGameDisplayName(newCred.value.gameName)
  }
  
  if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure'].includes(payload.gameName)) {
    if (!['egame', 'ultra_panda', 'vblink', 'golden_treasure'].includes(payload.gameName)) {
      payload.loginUsername = payload.gameName === 'game_vault' 
        ? 'gamevault_agent' 
        : (payload.gameName === 'vegas_sweep' 
          ? 'vegassweep_agent' 
          : (payload.gameName === 'juwa' ? 'juwa_agent' : 'juwa2_agent'));
    }
    // Clear unused fields for signature-based logic
    payload.token = ''
    payload.tokenExpiresAt = ''
  }

  try {
    await api.post('/admin/credentials', payload)
    showAddModal.value = false
    newCred.value = { gameName: '', gameId: '', loginUsername: '', loginPassword: '', apiBaseUrl: '', webLink: '', androidLink: '', iosLink: '', token: '', tokenExpiresAt: '', category: 'slots', isHot: false, isNewGame: false }
    await fetchCredentials()
    ui.success('Credential saved!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to save')
  } finally {
    actionLoading.value = false
  }
}

function openAddModal() {
  newCred.value = { gameName: '', gameId: '', loginUsername: '', loginPassword: '', apiBaseUrl: '', webLink: '', androidLink: '', iosLink: '', token: '', tokenExpiresAt: '', category: 'slots', isHot: false, isNewGame: false }
  showAddModal.value = true
}

function editCredential(cred) {
  newCred.value = {
    gameName: cred.gameName || '',
    gameId: cred.gameId || '',
    loginUsername: cred.username || '',
    loginPassword: '', // leave empty unless editing
    apiBaseUrl: cred.apiBaseUrl || '',
    webLink: cred.webLink || '',
    androidLink: cred.androidLink || '',
    iosLink: cred.iosLink || '',
    token: cred.token || '',
    tokenExpiresAt: cred.tokenExpiresAt ? new Date(cred.tokenExpiresAt).toISOString().slice(0, 16) : '',
    category: cred.category || 'slots',
    isHot: !!cred.isHot,
    isNewGame: !!cred.isNewGame
  }
  showAddModal.value = true
}

async function deleteCredential(id) {
  if (!confirm('Are you sure you want to permanently delete this game credential? This will disable dynamic player provisioning and play links.')) return
  try {
    await api.delete(`/admin/credentials/${id}`)
    await fetchCredentials()
    ui.success('Credential deleted successfully!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to delete credential')
  }
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
