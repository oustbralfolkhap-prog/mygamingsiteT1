<template>
  <div>
    <div v-if="placeholders.length" class="flex flex-wrap items-center gap-xs mb-xs">
      <span class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Insert:</span>
      <button v-for="token in placeholders" :key="token" type="button" @click="insertPlaceholder(token)"
        class="text-xs font-mono px-2 py-0.5 rounded-md bg-surface-container-highest text-primary hover:bg-primary/20 cursor-pointer transition-colors">
        {{ placeholderLabel(token) }}
      </button>
    </div>

    <div class="rounded-xl border border-outline-variant/30 overflow-hidden">
      <div class="flex flex-wrap items-center gap-1 p-xs border-b border-outline-variant/30 bg-surface-container-highest">
        <button type="button" @click="editor?.chain().focus().toggleBold().run()" :class="toolbarBtnClass(editor?.isActive('bold'))" title="Bold">
          <span class="material-symbols-outlined text-base">format_bold</span>
        </button>
        <button type="button" @click="editor?.chain().focus().toggleItalic().run()" :class="toolbarBtnClass(editor?.isActive('italic'))" title="Italic">
          <span class="material-symbols-outlined text-base">format_italic</span>
        </button>
        <span class="w-px h-5 bg-outline-variant/30 mx-1"></span>
        <button type="button" @click="editor?.chain().focus().toggleHeading({ level: 2 }).run()" :class="toolbarBtnClass(editor?.isActive('heading', { level: 2 }))" title="Heading">
          <span class="text-xs font-bold px-1">H2</span>
        </button>
        <button type="button" @click="editor?.chain().focus().toggleHeading({ level: 3 }).run()" :class="toolbarBtnClass(editor?.isActive('heading', { level: 3 }))" title="Subheading">
          <span class="text-xs font-bold px-1">H3</span>
        </button>
        <span class="w-px h-5 bg-outline-variant/30 mx-1"></span>
        <button type="button" @click="editor?.chain().focus().toggleBulletList().run()" :class="toolbarBtnClass(editor?.isActive('bulletList'))" title="Bullet list">
          <span class="material-symbols-outlined text-base">format_list_bulleted</span>
        </button>
        <button type="button" @click="editor?.chain().focus().toggleOrderedList().run()" :class="toolbarBtnClass(editor?.isActive('orderedList'))" title="Numbered list">
          <span class="material-symbols-outlined text-base">format_list_numbered</span>
        </button>
        <span class="w-px h-5 bg-outline-variant/30 mx-1"></span>
        <button type="button" @click="setLink" :class="toolbarBtnClass(editor?.isActive('link'))" title="Link">
          <span class="material-symbols-outlined text-base">link</span>
        </button>
        <span class="w-px h-5 bg-outline-variant/30 mx-1"></span>
        <button type="button" @click="editor?.chain().focus().undo().run()" class="toolbar-btn" title="Undo">
          <span class="material-symbols-outlined text-base">undo</span>
        </button>
        <button type="button" @click="editor?.chain().focus().redo().run()" class="toolbar-btn" title="Redo">
          <span class="material-symbols-outlined text-base">redo</span>
        </button>
      </div>
      <EditorContent :editor="editor" class="rich-text-content p-sm min-h-[160px] max-h-[320px] overflow-y-auto text-sm text-on-surface" />
    </div>

    <!-- Link URL Dialog (replaces native window.prompt) -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="linkDialogOpen" @click.self="linkDialogOpen = false"
          class="fixed inset-0 z-[75] flex items-center justify-center bg-black/70 backdrop-blur-sm p-md">
          <div class="glass w-full max-w-sm rounded-2xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-lg">Link URL</h3>
              <button @click="linkDialogOpen = false" type="button">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <div class="p-lg space-y-md">
              <input v-model="linkUrlInput" @keyup.enter="confirmLink" class="input-field" placeholder="https://" autofocus />
              <div class="flex gap-sm">
                <button v-if="editingHasLink" type="button" @click="removeLink"
                  class="flex-1 border border-outline-variant/30 text-error hover:bg-error/10 font-bold py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer">
                  Remove Link
                </button>
                <button type="button" @click="confirmLink"
                  class="flex-1 btn-primary py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer">
                  Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, onBeforeUnmount, watch } from 'vue'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholders: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue'])

const editor = useEditor({
  content: props.modelValue,
  extensions: [StarterKit, Link.configure({ openOnClick: false, autolink: false })],
  onUpdate: ({ editor: ed }) => emit('update:modelValue', ed.getHTML())
})

// Only re-pushes content into the editor when the change came from outside
// (switching templates, "Reset to Default") -- never on every keystroke,
// which would otherwise fight the user's own typing/cursor position.
watch(() => props.modelValue, (next) => {
  if (editor.value && next !== editor.value.getHTML()) {
    editor.value.commands.setContent(next, false)
  }
})

function placeholderLabel(token) {
  return `{{${token}}}`
}

function insertPlaceholder(token) {
  editor.value?.chain().focus().insertContent(placeholderLabel(token)).run()
}

const linkDialogOpen = ref(false)
const linkUrlInput = ref('')
const editingHasLink = ref(false)

function setLink() {
  if (!editor.value) return
  const previousUrl = editor.value.getAttributes('link').href
  linkUrlInput.value = previousUrl || 'https://'
  editingHasLink.value = !!previousUrl
  linkDialogOpen.value = true
}

function confirmLink() {
  const url = linkUrlInput.value.trim()
  linkDialogOpen.value = false
  if (!url) {
    editor.value.chain().focus().extendMarkRange('link').unsetLink().run()
    return
  }
  editor.value.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
}

function removeLink() {
  linkDialogOpen.value = false
  editor.value.chain().focus().extendMarkRange('link').unsetLink().run()
}

function toolbarBtnClass(active) {
  return ['toolbar-btn', active ? 'toolbar-btn-active' : '']
}

onBeforeUnmount(() => {
  editor.value?.destroy()
})
</script>

<style scoped>
.toolbar-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  color: var(--color-on-surface-variant, #a1a1aa);
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}
.toolbar-btn:hover {
  background-color: rgba(255, 255, 255, 0.08);
  color: var(--color-on-surface, #fff);
}
.toolbar-btn-active {
  background-color: rgba(212, 175, 55, 0.2);
  color: #ffd700;
}
.rich-text-content :deep(p) {
  margin-bottom: 0.5em;
}
.rich-text-content :deep(h2) {
  font-size: 1.1em;
  font-weight: 700;
  margin: 0.5em 0;
}
.rich-text-content :deep(h3) {
  font-size: 0.95em;
  font-weight: 700;
  margin: 0.5em 0;
  color: #ffd700;
}
.rich-text-content :deep(ul),
.rich-text-content :deep(ol) {
  padding-left: 1.25em;
  margin-bottom: 0.5em;
}
.rich-text-content :deep(a) {
  color: #ffd700;
  text-decoration: underline;
}
.rich-text-content :deep(.ProseMirror) {
  outline: none;
}
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
