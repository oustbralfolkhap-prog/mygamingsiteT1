<template>
  <AppLayout>
    <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-md mb-xl">
      <div>
        <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Role Management</h1>
        <p class="text-on-surface-variant text-base md:text-lg mt-1">Define administrative access levels and manage user permissions.</p>
      </div>
      <button @click="showCreateModal = true"
        class="btn-primary flex items-center gap-sm flex-shrink-0">
        <span class="material-symbols-outlined">person_add</span>
        <span class="text-sm uppercase tracking-wider">CREATE USER</span>
      </button>
    </div>

    <!-- Admins Table -->
    <section class="glass rounded-xl overflow-hidden mb-xl">
      <div class="px-lg py-md border-b border-outline-variant bg-surface-container-high/50">
        <h3 class="font-display font-semibold text-xl text-on-surface">System Administrators</h3>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left">
          <thead>
            <tr class="bg-surface-container-highest/30">
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">User</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Current Role</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Status</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Last Login</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-outline-variant/30">
            <tr v-for="admin in admins" :key="admin.id"
              class="hover:bg-surface-variant/20 transition-colors">
              <td class="px-lg py-lg">
                <div class="flex items-center gap-md">
                  <div class="h-10 w-10 rounded-full flex items-center justify-center border"
                    :class="admin.role === 'superadmin' ? 'bg-secondary-container/30 text-secondary border-secondary/20' : 'bg-surface-container-highest text-on-surface-variant border-outline-variant/30'">
                    <span class="material-symbols-outlined">{{ admin.role === 'superadmin' ? 'verified_user' : 'person' }}</span>
                  </div>
                  <div>
                    <p class="font-bold text-on-surface">{{ admin.name }}</p>
                    <p class="text-xs text-on-surface-variant">{{ admin.email }}</p>
                  </div>
                </div>
              </td>
              <td class="px-lg py-lg">
                <span class="px-3 py-1 rounded-full text-xs font-bold uppercase"
                  :class="{
                    'gold-gradient text-on-primary': admin.role === 'superadmin',
                    'bg-secondary-container/20 text-secondary border border-secondary/30': admin.role === 'admin',
                    'bg-tertiary-container/10 text-tertiary border border-tertiary/20': admin.role === 'agent',
                  }">
                  {{ admin.role }}
                </span>
              </td>
              <td class="px-lg py-lg">
                <div class="flex items-center gap-xs">
                  <span class="w-2 h-2 rounded-full" :class="{
                    'bg-primary animate-pulse': admin.status === 'Active',
                    'bg-on-surface-variant': admin.status === 'Idle',
                    'bg-error': admin.status === 'Offline',
                  }"></span>
                  <span class="text-sm text-on-surface-variant">{{ admin.status }}</span>
                </div>
              </td>
              <td class="px-lg py-lg text-sm text-on-surface-variant">{{ admin.lastLogin }}</td>
              <td class="px-lg py-lg text-right">
                <div class="flex justify-end gap-sm">
                  <button v-if="canManageUser(admin.role)" @click="openEditModal(admin)" class="p-2 text-on-surface-variant hover:text-primary transition-colors" title="Edit Staff Details">
                    <span class="material-symbols-outlined">edit</span>
                  </button>
                  <button v-if="canManageUser(admin.role) && admin.id !== auth.user?.id" @click="deleteUser(admin)" class="p-2 text-on-surface-variant hover:text-error transition-colors" title="Remove Staff User">
                    <span class="material-symbols-outlined">delete_forever</span>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Permissions Matrix -->
    <section class="grid grid-cols-1 lg:grid-cols-12 gap-lg">
      <!-- Role Cards -->
      <div class="lg:col-span-4 flex flex-col gap-md">
        <div v-for="role in roles" :key="role.id"
          @click="selectedRole = role.id"
          :class="selectedRole === role.id ? 'border-primary/40 shadow-gold-sm' : 'border-transparent'"
          class="glass p-lg rounded-xl cursor-pointer hover:bg-surface-container-high/50 transition-all border">
          <div class="flex justify-between items-center mb-md">
            <h4 class="font-display font-semibold text-xl" :class="selectedRole === role.id ? 'text-primary' : 'text-on-surface'">
              {{ role.name }}
            </h4>
            <span class="material-symbols-outlined" :class="role.iconColor">{{ role.icon }}</span>
          </div>
          <p class="text-sm text-on-surface-variant mb-md">{{ role.description }}</p>
          <div class="flex flex-wrap gap-xs">
            <span v-for="tag in role.tags" :key="tag"
              class="rounded-full px-2 py-0.5 text-xs font-bold uppercase"
              :class="selectedRole === role.id ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-surface-variant text-on-surface-variant'">
              {{ tag }}
            </span>
          </div>
        </div>
      </div>

      <!-- Permissions Detail -->
      <div class="lg:col-span-8 glass rounded-xl flex flex-col">
        <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center">
          <h4 class="font-display font-semibold text-xl text-on-surface">
            Permission Details: <span class="text-primary">{{ roles.find(r => r.id === selectedRole)?.name }}</span>
          </h4>
          <button class="text-primary text-xs font-bold border border-primary/40 px-lg py-sm rounded-lg hover:bg-primary/10 transition-colors">
            SAVE CHANGES
          </button>
        </div>
        <div class="p-lg overflow-y-auto">
          <div v-for="group in permissionGroups" :key="group.title" class="mb-lg">
            <h5 class="text-xs font-bold text-primary tracking-widest mb-md border-b border-outline-variant/30 pb-2 uppercase">
              {{ group.title }}
            </h5>
            <div class="space-y-md">
              <div v-for="perm in group.permissions" :key="perm.label"
                class="flex items-center justify-between p-md rounded-lg transition-all cursor-pointer hover:bg-surface-container-high/50">
                <div>
                  <p class="font-bold text-on-surface">{{ perm.label }}</p>
                  <p class="text-sm text-on-surface-variant">{{ perm.desc }}</p>
                </div>
                <label class="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" :checked="perm.enabled" class="sr-only peer" />
                  <div class="w-11 h-6 bg-surface-container-highest rounded-full peer
                              peer-checked:after:translate-x-full peer-checked:after:border-white
                              after:content-[''] after:absolute after:top-[2px] after:left-[2px]
                              after:bg-white after:border-gray-300 after:border after:rounded-full
                              after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Create User Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showCreateModal" @click.self="showCreateModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-lg rounded-2xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-on-surface">Add New Administrative User</h3>
              <button @click="showCreateModal = false">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <div class="p-lg space-y-lg">
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Full Name</label>
                <input v-model="newUser.name" class="input-field" placeholder="e.g. John Doe" />
              </div>
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Elite Email</label>
                <input v-model="newUser.email" type="email" class="input-field" placeholder="name@uptownslots.elite" />
              </div>
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Security Role</label>
                <div class="grid grid-cols-3 gap-sm">
                  <label v-for="r in allowedRoles" :key="r"
                    class="flex items-center gap-xs p-md rounded-lg cursor-pointer border transition-all"
                    :class="newUser.role === r ? 'border-primary/50 bg-primary/5' : 'border-outline-variant/30 bg-surface-container-high'">
                    <input type="radio" v-model="newUser.role" :value="r" class="text-primary" />
                    <span class="text-xs font-bold uppercase">{{ r }}</span>
                  </label>
                </div>
              </div>
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Initial Password (Optional)</label>
                <input v-model="newUser.password" type="password" class="input-field" placeholder="Min. 6 characters for direct credentials login" />
              </div>
              <button
                @click="createUser"
                :disabled="creatingUser"
                class="w-full btn-primary flex items-center justify-center gap-2"
              >
                <LoadingSpinner v-if="creatingUser" size="sm" color="#ffffff" />
                <span>{{ creatingUser ? 'INITIALIZING...' : 'INITIALIZE ADMINISTRATIVE ACCOUNT' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Edit User Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showEditModal" @click.self="showEditModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-lg rounded-2xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-on-surface">Edit Administrative User</h3>
              <button @click="showEditModal = false">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <div class="p-lg space-y-lg">
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Full Name</label>
                <input v-model="editForm.name" class="input-field" placeholder="e.g. John Doe" />
              </div>
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Elite Email</label>
                <input v-model="editForm.email" type="email" class="input-field" placeholder="name@uptownslots.elite" />
              </div>
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Security Role</label>
                <div class="grid grid-cols-3 gap-sm">
                  <label v-for="r in allowedRoles" :key="r"
                    class="flex items-center gap-xs p-md rounded-lg cursor-pointer border transition-all"
                    :class="editForm.role === r ? 'border-primary/50 bg-primary/5' : 'border-outline-variant/30 bg-surface-container-high'">
                    <input type="radio" v-model="editForm.role" :value="r" class="text-primary" />
                    <span class="text-xs font-bold uppercase">{{ r }}</span>
                  </label>
                </div>
              </div>
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Administrative Password</label>
                <input v-model="editForm.password" class="input-field" placeholder="Enter password" />
                <p class="text-[10px] text-on-surface-variant mt-1">💡 Superadmin can see and modify this password at any time.</p>
              </div>
              <button
                @click="updateUser"
                :disabled="updatingUser"
                class="w-full btn-primary flex items-center justify-center gap-2"
              >
                <LoadingSpinner v-if="updatingUser" size="sm" color="#ffffff" />
                <span>{{ updatingUser ? 'SAVING...' : 'SAVE ADMINISTRATIVE ACCOUNT' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Custom Confirmation Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showDeleteConfirmModal" @click.self="showDeleteConfirmModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-md rounded-2xl overflow-hidden border border-error/30 shadow-2xl">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-error flex items-center gap-xs">
                <span class="material-symbols-outlined">warning</span>
                Confirm Deletion
              </h3>
              <button @click="showDeleteConfirmModal = false">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <div class="p-lg space-y-lg text-center">
              <p class="text-sm text-on-surface-variant leading-relaxed">
                Are you sure you want to permanently remove the administrative user
                <br /><strong class="text-on-surface">{{ adminToDelete?.name }}</strong> (<span class="text-xs font-mono text-on-surface-variant">{{ adminToDelete?.email }}</span>)?
                <br /><span class="text-xs text-error font-semibold mt-xs block">⚠️ This action is irreversible.</span>
              </p>
              
              <div class="flex gap-md pt-xs">
                <button @click="showDeleteConfirmModal = false"
                  class="flex-1 px-lg py-md rounded-xl border border-outline-variant text-on-surface font-bold text-xs uppercase hover:bg-surface-variant/20 transition-all active:scale-95 cursor-pointer">
                  Cancel
                </button>
                <button @click="confirmDeleteUser"
                  class="flex-1 bg-error text-on-error px-lg py-md rounded-xl font-bold text-xs uppercase hover:brightness-110 active:scale-95 transition-all cursor-pointer shadow-lg shadow-error/10">
                  Delete User
                </button>
              </div>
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
import { useAuthStore } from '@/store/auth'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'

const ui = useUiStore()
const auth = useAuthStore()

const showCreateModal = ref(false)
const showEditModal   = ref(false)
const showDeleteConfirmModal = ref(false)
const adminToDelete = ref(null)
const selectedRole    = ref('superadmin')
const newUser = ref({ name: '', email: '', role: 'agent', password: '' })
const editForm = ref({ id: '', name: '', email: '', role: '', password: '' })
const admins = ref([])
const creatingUser = ref(false)
const updatingUser = ref(false)

const roleHierarchy = {
  superadmin: 3,
  admin: 2,
  agent: 1,
  user: 0
}

const canManageUser = (targetRole) => {
  const requesterRole = auth.user?.role || 'user'
  return roleHierarchy[requesterRole] >= roleHierarchy[targetRole]
}

const allowedRoles = computed(() => {
  const requesterRole = auth.user?.role || 'user'
  return ['agent', 'admin', 'superadmin'].filter(r => roleHierarchy[requesterRole] >= roleHierarchy[r])
})

onMounted(async () => {
  ui.startLoading('Loading Role Management...')
  try {
    await fetchAdmins()
  } finally {
    ui.stopLoading()
  }
})

async function fetchAdmins() {
  try {
    const { data } = await api.get('/admin/users')
    admins.value = data.data.map(u => ({
      id: u._id || u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      plainPassword: u.plainPassword || '',
      status: u.status === 'active' ? 'Active' : 'Offline',
      lastLogin: new Date(u.lastLogin || Date.now()).toLocaleTimeString()
    }))
  } catch (e) {
    console.error("Failed to fetch admin users", e)
  }
}

async function createUser() {
  creatingUser.value = true
  try {
    await api.post('/admin/users', newUser.value)
    showCreateModal.value = false
    newUser.value = { name: '', email: '', role: 'agent', password: '' }
    await fetchAdmins()
    ui.success('User created successfully!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to create user')
  } finally {
    creatingUser.value = false
  }
}

function openEditModal(admin) {
  editForm.value = {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    role: admin.role,
    password: admin.plainPassword
  }
  showEditModal.value = true
}

async function updateUser() {
  updatingUser.value = true
  try {
    await api.patch(`/admin/users/${editForm.value.id}`, {
      name: editForm.value.name,
      email: editForm.value.email,
      role: editForm.value.role,
      password: editForm.value.password
    })
    showEditModal.value = false
    await fetchAdmins()
    ui.success('User details updated successfully!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to update user')
  } finally {
    updatingUser.value = false
  }
}

function deleteUser(admin) {
  adminToDelete.value = admin
  showDeleteConfirmModal.value = true
}

async function confirmDeleteUser() {
  if (!adminToDelete.value) return
  showDeleteConfirmModal.value = false
  ui.startLoading('Deleting user...')
  try {
    await api.delete(`/admin/users/${adminToDelete.value.id}`)
    await fetchAdmins()
    ui.success('User removed successfully!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to delete user')
  } finally {
    ui.stopLoading()
    adminToDelete.value = null
  }
}

async function changeUserRole(admin) {
  const newRole = prompt(`Change role for ${admin.name} to (agent, admin, superadmin):`, admin.role)
  if (!newRole || !['agent', 'admin', 'superadmin'].includes(newRole.trim().toLowerCase())) return
  ui.startLoading('Updating user role...')
  try {
    await api.patch(`/admin/users/${admin.id}/role`, { role: newRole.trim().toLowerCase() })
    await fetchAdmins()
    ui.success('Role updated successfully!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to update role')
  } finally {
    ui.stopLoading()
  }
}

const roles = [
  { id: 'superadmin', name: 'Superadmin', icon: 'verified',       iconColor: 'text-primary',   description: 'Unrestricted access to all modules, financial data, and system settings.', tags: ['ALL_ACCESS', 'FINANCE_MGMT', 'USER_DELETE'] },
  { id: 'admin',      name: 'Admin',      icon: 'security',       iconColor: 'text-secondary', description: 'Full control over games, player accounts, and reports.', tags: ['Game Config', 'Payout Approval'] },
  { id: 'agent',      name: 'Agent',      icon: 'support_agent',  iconColor: 'text-tertiary',  description: 'Customer support level. Can view history, chat with players.', tags: ['Chat Access', 'View Profile'] },
]

const permissionGroups = [
  {
    title: 'Financial Control',
    permissions: [
      { label: 'Manage Treasury',    desc: 'Access to global vault and payout structures', enabled: true },
      { label: 'Refund & Chargeback',desc: 'Authorize manual player account adjustments',  enabled: true },
    ]
  },
  {
    title: 'Game Governance',
    permissions: [
      { label: 'RTP Adjustments',    desc: 'Modify Return to Player percentages globally',  enabled: true },
      { label: 'Provider Management',desc: 'Integrate or remove external game providers',  enabled: true },
    ]
  },
  {
    title: 'User Management',
    permissions: [
      { label: 'Ban / Suspend Users',desc: 'Restrict player access to the platform',       enabled: true },
      { label: 'View Private Data',  desc: 'Access sensitive user information',             enabled: true },
    ]
  },
]
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
