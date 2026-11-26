<template>
  <AppLayout>
    <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-md mb-xl">
      <div>
        <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Staff Management</h1>
        <p class="text-on-surface-variant text-base md:text-lg mt-1">Create staff accounts and assign exactly which parts of the admin panel each one can access.</p>
      </div>
      <button @click="openCreateModal"
        class="btn-primary flex items-center gap-sm flex-shrink-0">
        <span class="material-symbols-outlined">person_add</span>
        <span class="text-sm uppercase tracking-wider">CREATE STAFF</span>
      </button>
    </div>

    <!-- Staff Table -->
    <section class="glass rounded-xl overflow-hidden">
      <div class="px-lg py-md border-b border-outline-variant bg-surface-container-high/50">
        <h3 class="font-display font-semibold text-xl text-on-surface">Staff & Superadmin Accounts</h3>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left">
          <thead>
            <tr class="bg-surface-container-highest/30">
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">User</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Role</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant">Permissions</th>
              <th class="px-lg py-md text-xs font-bold uppercase tracking-widest text-on-surface-variant text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-outline-variant/30">
            <tr v-for="member in staff" :key="member.id" class="hover:bg-surface-variant/20 transition-colors">
              <td class="px-lg py-lg">
                <div class="flex items-center gap-md">
                  <div class="h-10 w-10 rounded-full flex items-center justify-center border"
                    :class="member.role === 'superadmin' ? 'bg-secondary-container/30 text-secondary border-secondary/20' : 'bg-surface-container-highest text-on-surface-variant border-outline-variant/30'">
                    <span class="material-symbols-outlined">{{ member.role === 'superadmin' ? 'verified_user' : 'person' }}</span>
                  </div>
                  <div>
                    <div class="flex items-center gap-xs">
                      <p class="font-bold text-on-surface">{{ member.name }}{{ member.id === auth.user?.id ? ' (You)' : '' }}</p>
                      <span v-if="member.accountLocked" title="Locked after too many failed login attempts -- edit this account and set a new password to unlock."
                        class="flex items-center gap-0.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-error/10 text-error border border-error/30">
                        <span class="material-symbols-outlined text-[12px]">lock</span> Locked
                      </span>
                    </div>
                    <p class="text-xs text-on-surface-variant">{{ member.email }}</p>
                  </div>
                </div>
              </td>
              <td class="px-lg py-lg">
                <span class="px-3 py-1 rounded-full text-xs font-bold uppercase"
                  :class="member.role === 'superadmin' ? 'gold-gradient text-on-primary' : 'bg-secondary-container/20 text-secondary border border-secondary/30'">
                  {{ member.role }}
                </span>
              </td>
              <td class="px-lg py-lg">
                <span v-if="member.role === 'superadmin'" class="text-xs text-on-surface-variant italic">All access (implicit)</span>
                <div v-else class="flex flex-wrap gap-xs max-w-xs">
                  <span v-if="member.permissions.length === 0" class="text-xs text-on-surface-variant italic">No permissions assigned</span>
                  <span v-for="key in member.permissions" :key="key"
                    class="text-[10px] bg-surface-container-low border border-outline-variant/40 rounded px-2 py-0.5 text-on-surface-variant">
                    {{ permissionLabel(key) }}
                  </span>
                </div>
              </td>
              <td class="px-lg py-lg text-right">
                <div class="flex justify-end gap-sm">
                  <button v-if="canManage(member)" @click="openEditModal(member)" class="p-2 text-on-surface-variant hover:text-primary transition-colors" title="Edit Staff Member">
                    <span class="material-symbols-outlined">edit</span>
                  </button>
                  <button v-if="canManage(member)" @click="deleteUser(member)" class="p-2 text-on-surface-variant hover:text-error transition-colors" title="Remove Staff User">
                    <span class="material-symbols-outlined">delete_forever</span>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Create Staff Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showCreateModal" @click.self="showCreateModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-lg rounded-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-on-surface">Create Staff Account</h3>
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
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Email</label>
                <input v-model="newUser.email" type="email" class="input-field" placeholder="name@yourdomain.com" />
              </div>
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Initial Password</label>
                <input v-model="newUser.password" type="password" class="input-field" placeholder="8+ chars, a letter, a number, a symbol" />
              </div>

              <div v-if="auth.isSuperAdmin" class="flex items-center gap-sm p-md rounded-lg border border-outline-variant/30 bg-surface-container-high">
                <input type="checkbox" v-model="newUser.isSuperAdmin" id="create-superadmin" class="w-4 h-4" />
                <label for="create-superadmin" class="text-xs font-bold uppercase cursor-pointer">Make this a Superadmin (unrestricted, all access)</label>
              </div>

              <div v-if="!newUser.isSuperAdmin">
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Permissions</label>
                <PermissionCheckboxList v-model="newUser.permissions" :disable-staff-management="!auth.isSuperAdmin" />
              </div>

              <button @click="createUser" :disabled="creatingUser" class="w-full btn-primary flex items-center justify-center gap-2">
                <LoadingSpinner v-if="creatingUser" size="sm" color="#ffffff" />
                <span>{{ creatingUser ? 'CREATING...' : 'CREATE STAFF ACCOUNT' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Edit Staff Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showEditModal" @click.self="showEditModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-lg rounded-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-on-surface">Edit Staff Account</h3>
              <button @click="showEditModal = false">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <div class="p-lg space-y-lg">
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Full Name</label>
                <input v-model="editForm.name" class="input-field" />
              </div>
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Email</label>
                <input v-model="editForm.email" type="email" class="input-field" />
              </div>
              <div>
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">New Password (optional)</label>
                <input v-model="editForm.password" type="password" class="input-field" placeholder="Leave blank to keep current password" />
              </div>

              <div v-if="auth.isSuperAdmin" class="flex items-center gap-sm p-md rounded-lg border border-outline-variant/30 bg-surface-container-high">
                <input type="checkbox" v-model="editForm.isSuperAdmin" id="edit-superadmin" class="w-4 h-4" />
                <label for="edit-superadmin" class="text-xs font-bold uppercase cursor-pointer">Superadmin (unrestricted, all access)</label>
              </div>

              <div v-if="!editForm.isSuperAdmin">
                <label class="text-xs font-bold uppercase tracking-widest text-primary block mb-xs">Permissions</label>
                <PermissionCheckboxList v-model="editForm.permissions" :disable-staff-management="!auth.isSuperAdmin" />
              </div>

              <button @click="updateUser" :disabled="updatingUser" class="w-full btn-primary flex items-center justify-center gap-2">
                <LoadingSpinner v-if="updatingUser" size="sm" color="#ffffff" />
                <span>{{ updatingUser ? 'SAVING...' : 'SAVE CHANGES' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Delete Confirmation Modal -->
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
                Are you sure you want to permanently remove the staff account
                <br /><strong class="text-on-surface">{{ userToDelete?.name }}</strong> (<span class="text-xs font-mono text-on-surface-variant">{{ userToDelete?.email }}</span>)?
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
import { ref, onMounted, h, defineComponent } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import { useAuthStore } from '@/store/auth'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import { PERMISSIONS } from '@/constants/permissions'

const ui = useUiStore()
const auth = useAuthStore()

const showCreateModal = ref(false)
const showEditModal = ref(false)
const showDeleteConfirmModal = ref(false)
const userToDelete = ref(null)
const staff = ref([])
const creatingUser = ref(false)
const updatingUser = ref(false)

const emptyNewUser = () => ({ name: '', email: '', password: '', isSuperAdmin: false, permissions: [] })
const newUser = ref(emptyNewUser())
const editForm = ref({ id: '', name: '', email: '', password: '', isSuperAdmin: false, permissions: [] })

function permissionLabel(key) {
  return PERMISSIONS.find(p => p.key === key)?.label || key
}

// A superadmin can manage anyone; a staff member with staffManagement can
// manage other staff but never another superadmin or themselves (mirrors the
// backend's own escalation guards in routes/admin.js).
function canManage(member) {
  if (member.id === auth.user?.id) return false
  if (member.role === 'superadmin') return auth.isSuperAdmin
  return true
}

onMounted(async () => {
  ui.startLoading('Loading Staff Management...')
  try {
    await fetchStaff()
  } finally {
    ui.stopLoading()
  }
})

async function fetchStaff() {
  try {
    const { data } = await api.get('/admin/users')
    staff.value = data.data.map(u => ({
      id: u._id || u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      permissions: u.permissions || [],
      accountLocked: !!u.accountLocked
    }))
  } catch (e) {
    console.error('Failed to fetch staff users', e)
  }
}

function openCreateModal() {
  newUser.value = emptyNewUser()
  showCreateModal.value = true
}

async function createUser() {
  if (!newUser.value.name.trim() || !newUser.value.email.trim() || !newUser.value.password) {
    ui.warning('Name, email, and password are required.')
    return
  }
  creatingUser.value = true
  try {
    await api.post('/admin/users', {
      name: newUser.value.name,
      email: newUser.value.email,
      password: newUser.value.password,
      role: newUser.value.isSuperAdmin ? 'superadmin' : 'staff',
      permissions: newUser.value.permissions
    })
    showCreateModal.value = false
    await fetchStaff()
    ui.success('Staff account created')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to create staff account')
  } finally {
    creatingUser.value = false
  }
}

function openEditModal(member) {
  editForm.value = {
    id: member.id,
    name: member.name,
    email: member.email,
    password: '',
    isSuperAdmin: member.role === 'superadmin',
    permissions: [...member.permissions]
  }
  showEditModal.value = true
}

async function updateUser() {
  updatingUser.value = true
  try {
    const payload = {
      name: editForm.value.name,
      email: editForm.value.email,
      role: editForm.value.isSuperAdmin ? 'superadmin' : 'staff',
      permissions: editForm.value.permissions
    }
    if (editForm.value.password) payload.password = editForm.value.password
    await api.patch(`/admin/users/${editForm.value.id}`, payload)
    showEditModal.value = false
    await fetchStaff()
    ui.success('Staff account updated')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to update staff account')
  } finally {
    updatingUser.value = false
  }
}

function deleteUser(member) {
  userToDelete.value = member
  showDeleteConfirmModal.value = true
}

async function confirmDeleteUser() {
  if (!userToDelete.value) return
  showDeleteConfirmModal.value = false
  ui.startLoading('Deleting user...')
  try {
    await api.delete(`/admin/users/${userToDelete.value.id}`)
    await fetchStaff()
    ui.success('User removed successfully!')
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to delete user')
  } finally {
    ui.stopLoading()
    userToDelete.value = null
  }
}

// Small local component: a checkbox per permission, with 'staffManagement'
// disabled (not just hidden) when the current user can't grant it, so it's
// visible-but-unreachable rather than mysteriously missing.
const PermissionCheckboxList = defineComponent({
  props: { modelValue: { type: Array, required: true }, disableStaffManagement: { type: Boolean, default: false } },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    function toggle(key) {
      const next = props.modelValue.includes(key)
        ? props.modelValue.filter(k => k !== key)
        : [...props.modelValue, key]
      emit('update:modelValue', next)
    }
    return () => h('div', { class: 'space-y-xs' }, PERMISSIONS.map(perm => {
      const isDisabled = perm.key === 'staffManagement' && props.disableStaffManagement
      return h('label', {
        key: perm.key,
        class: [
          'flex items-center justify-between p-md rounded-lg border transition-all',
          isDisabled ? 'opacity-40 cursor-not-allowed border-outline-variant/20' : 'cursor-pointer border-outline-variant/30 hover:bg-surface-container-high/50'
        ]
      }, [
        h('div', {}, [
          h('p', { class: 'font-bold text-on-surface text-sm' }, perm.label + (isDisabled ? ' (Superadmin only)' : '')),
          h('p', { class: 'text-xs text-on-surface-variant' }, perm.description)
        ]),
        h('input', {
          type: 'checkbox',
          checked: props.modelValue.includes(perm.key),
          disabled: isDisabled,
          class: 'w-5 h-5 flex-shrink-0 ml-md',
          onChange: () => toggle(perm.key)
        })
      ])
    }))
  }
})
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
