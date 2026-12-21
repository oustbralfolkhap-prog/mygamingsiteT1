<template>
  <AppLayout>
    <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-md mb-xl">
      <div>
        <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Email Marketing</h1>
        <p class="text-on-surface-variant text-base md:text-lg mt-1">Customize every email the platform sends, and send any of them to a chosen audience.</p>
      </div>
      <button v-if="activeTab === 'templates'" @click="openCreateModal" type="button" class="btn-primary flex items-center justify-center gap-2 cursor-pointer flex-shrink-0">
        <span class="material-symbols-outlined text-sm">add</span>
        <span>NEW TEMPLATE</span>
      </button>
    </div>

    <!-- Tabs -->
    <div class="flex gap-xs mb-lg border-b border-outline-variant/30">
      <button type="button" @click="activeTab = 'templates'"
        :class="['px-md py-sm text-sm font-bold uppercase tracking-wider cursor-pointer border-b-2 -mb-px transition-colors', activeTab === 'templates' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface']">
        Templates
      </button>
      <button type="button" @click="openHistoryTab"
        :class="['px-md py-sm text-sm font-bold uppercase tracking-wider cursor-pointer border-b-2 -mb-px transition-colors', activeTab === 'history' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface']">
        History
      </button>
      <button type="button" @click="openUnsubscribersTab"
        :class="['px-md py-sm text-sm font-bold uppercase tracking-wider cursor-pointer border-b-2 -mb-px transition-colors', activeTab === 'unsubscribers' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface']">
        Unsubscribers
      </button>
    </div>

    <!-- History Tab -->
    <section v-if="activeTab === 'history'" class="space-y-md">
      <div v-if="historyLoading" class="flex justify-center py-xl">
        <LoadingSpinner class="w-8 h-8" />
      </div>
      <div v-else-if="history.length === 0" class="glass rounded-xl p-xl text-center">
        <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-3 block">history</span>
        <p class="text-on-surface-variant text-lg font-bold">No emails sent yet</p>
        <p class="text-on-surface-variant text-xs mt-1">Every broadcast send will show up here.</p>
      </div>
      <div v-else class="glass rounded-xl border border-outline-variant/30 overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-left text-sm">
            <thead>
              <tr class="bg-surface-container-high border-b border-outline-variant/50 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                <th class="p-4">Sent</th>
                <th class="p-4">Template</th>
                <th class="p-4">Audience</th>
                <th class="p-4">Sent By</th>
                <th class="p-4">Status</th>
                <th class="p-4 text-center">Sent</th>
                <th class="p-4 text-center">Failed</th>
                <th class="p-4 text-center">Detail</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/20">
              <tr v-for="h in history" :key="h._id" class="hover:bg-surface-container-high/50 transition-colors">
                <td class="p-4 text-xs text-on-surface-variant whitespace-nowrap">{{ formatDateTime(h.sentAt) }}</td>
                <td class="p-4 text-on-surface font-semibold">{{ h.templateLabel }}</td>
                <td class="p-4 text-on-surface-variant">
                  <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-primary/10 text-primary mr-1">{{ h.audienceType === 'player' ? 'Player' : 'Segment' }}</span>
                  {{ h.audienceLabel }}
                </td>
                <td class="p-4 text-xs text-on-surface-variant">{{ h.sentBy }}</td>
                <td class="p-4">
                  <span v-if="h.inProgress" class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-primary/10 text-primary inline-flex items-center gap-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
                    Sending...
                  </span>
                  <span v-else class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-success/10 text-success">Done</span>
                </td>
                <td class="p-4 text-center text-success font-bold">{{ h.sentCount }}</td>
                <td class="p-4 text-center font-bold" :class="h.failedCount ? 'text-error' : 'text-on-surface-variant'">{{ h.failedCount }}</td>
                <td class="p-4 text-center">
                  <button v-if="h.failures.length" @click="selectedHistory = h" class="text-primary hover:text-white bg-primary/10 hover:bg-primary font-bold text-xs uppercase px-3 py-1.5 rounded-lg transition-all cursor-pointer">
                    View
                  </button>
                  <span v-else class="text-on-surface-variant text-xs">--</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div v-if="historyPagination.total > historyPagination.limit" class="bg-surface-container-high p-4 border-t border-outline-variant/30 flex justify-between items-center text-xs">
          <p class="text-on-surface-variant">
            Showing {{ (historyPagination.page - 1) * historyPagination.limit + 1 }} - {{ Math.min(historyPagination.page * historyPagination.limit, historyPagination.total) }} of {{ historyPagination.total }} sends
          </p>
          <div class="flex items-center gap-2">
            <button :disabled="historyPagination.page === 1" @click="changeHistoryPage(historyPagination.page - 1)"
              class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">
              PREVIOUS
            </button>
            <button :disabled="historyPagination.page * historyPagination.limit >= historyPagination.total" @click="changeHistoryPage(historyPagination.page + 1)"
              class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">
              NEXT
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Unsubscribers Tab -->
    <section v-if="activeTab === 'unsubscribers'" class="space-y-md">
      <div v-if="unsubscribersLoading" class="flex justify-center py-xl">
        <LoadingSpinner class="w-8 h-8" />
      </div>
      <div v-else-if="unsubscribers.length === 0" class="glass rounded-xl p-xl text-center">
        <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-3 block">mail</span>
        <p class="text-on-surface-variant text-lg font-bold">No unsubscribers</p>
        <p class="text-on-surface-variant text-xs mt-1">Players who click "Unsubscribe" in a marketing email will show up here.</p>
      </div>
      <div v-else class="glass rounded-xl border border-outline-variant/30 overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-left text-sm">
            <thead>
              <tr class="bg-surface-container-high border-b border-outline-variant/50 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                <th class="p-4">Name</th>
                <th class="p-4">Username</th>
                <th class="p-4">Email</th>
                <th class="p-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/20">
              <tr v-for="p in unsubscribers" :key="p._id" class="hover:bg-surface-container-high/50 transition-colors">
                <td class="p-4 text-on-surface font-semibold">{{ p.name }}</td>
                <td class="p-4 text-on-surface-variant">{{ p.username }}</td>
                <td class="p-4 text-on-surface-variant">{{ p.email }}</td>
                <td class="p-4 text-center">
                  <button @click="resubscribe(p)" :disabled="p.resubscribing"
                    class="text-primary hover:text-white bg-primary/10 hover:bg-primary font-bold text-xs uppercase px-3 py-1.5 rounded-lg transition-all cursor-pointer disabled:opacity-50">
                    {{ p.resubscribing ? 'Re-subscribing...' : 'Re-subscribe' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div v-if="unsubscribersPagination.total > unsubscribersPagination.limit" class="bg-surface-container-high p-4 border-t border-outline-variant/30 flex justify-between items-center text-xs">
          <p class="text-on-surface-variant">
            Showing {{ (unsubscribersPagination.page - 1) * unsubscribersPagination.limit + 1 }} - {{ Math.min(unsubscribersPagination.page * unsubscribersPagination.limit, unsubscribersPagination.total) }} of {{ unsubscribersPagination.total }}
          </p>
          <div class="flex items-center gap-2">
            <button :disabled="unsubscribersPagination.page === 1" @click="changeUnsubscribersPage(unsubscribersPagination.page - 1)"
              class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">
              PREVIOUS
            </button>
            <button :disabled="unsubscribersPagination.page * unsubscribersPagination.limit >= unsubscribersPagination.total" @click="changeUnsubscribersPage(unsubscribersPagination.page + 1)"
              class="px-3 py-1.5 bg-surface-container border border-outline-variant rounded-lg text-on-surface active:scale-95 disabled:opacity-50 transition-all font-bold cursor-pointer">
              NEXT
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Send an Email -->
    <section v-if="activeTab === 'templates'" class="glass rounded-xl p-lg space-y-md mb-xl">
      <div class="flex items-start gap-sm">
        <span class="material-symbols-outlined text-primary text-2xl">send</span>
        <div>
          <h3 class="font-display font-semibold text-xl text-on-surface">Send an Email</h3>
          <p class="text-xs text-on-surface-variant mt-0.5">Pick a template and an audience, then send it on demand.</p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-md">
        <div class="space-y-xs">
          <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Template</label>
          <select v-model="sendForm.templateKey" class="input-field">
            <option value="" disabled>Select a template...</option>
            <option v-for="tpl in sendableTemplates" :key="tpl.key" :value="tpl.key">
              {{ tpl.label }}{{ tpl.isCustom ? ' (Custom)' : '' }}
            </option>
          </select>
        </div>

        <div class="space-y-xs">
          <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Audience</label>
          <div class="flex gap-xs">
            <button type="button" @click="audienceMode = 'segment'"
              :class="['flex-1 py-sm rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors', audienceMode === 'segment' ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant']">
              Segment
            </button>
            <button type="button" @click="audienceMode = 'player'"
              :class="['flex-1 py-sm rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors', audienceMode === 'player' ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant']">
              Specific Player
            </button>
          </div>
        </div>
      </div>

      <!-- Segment mode -->
      <div v-if="audienceMode === 'segment'" class="grid grid-cols-1 md:grid-cols-2 gap-md">
        <div class="space-y-xs">
          <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Segment</label>
          <select v-model="sendForm.segment" class="input-field">
            <option value="" disabled>Select a segment...</option>
            <option v-for="seg in segments" :key="seg.key" :value="seg.key">
              {{ seg.label }} ({{ seg.count }})
            </option>
          </select>
        </div>
      </div>

      <!-- Specific player mode -->
      <div v-else class="space-y-xs">
        <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Player</label>
        <div v-if="selectedPlayer" class="flex items-center justify-between p-sm rounded-xl border border-outline-variant/30">
          <span class="text-sm text-on-surface">{{ selectedPlayer.name }} <span class="text-on-surface-variant">({{ selectedPlayer.email }})</span></span>
          <button type="button" @click="selectedPlayer = null" class="text-on-surface-variant hover:text-error cursor-pointer">
            <span class="material-symbols-outlined text-base">close</span>
          </button>
        </div>
        <template v-else>
          <input v-model="playerQuery" @input="debouncedPlayerSearch" class="input-field" placeholder="Search by name, username, or email..." />
          <div v-if="playerResults.length" class="rounded-xl border border-outline-variant/30 divide-y divide-outline-variant/10 max-h-40 overflow-y-auto">
            <button v-for="p in playerResults" :key="p._id" type="button" @click="selectPlayer(p)"
              class="w-full text-left px-sm py-sm text-sm hover:bg-white/5 cursor-pointer flex justify-between">
              <span class="text-on-surface">{{ p.name }}</span>
              <span class="text-on-surface-variant">{{ p.email }}</span>
            </button>
          </div>
        </template>
      </div>

      <button type="button" @click="openSendConfirm" :disabled="!canSend"
        class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm disabled:opacity-40">
        <span class="material-symbols-outlined text-lg">send</span>
        Send Email
      </button>
    </section>

    <div v-if="activeTab === 'templates' && loading" class="flex justify-center py-xl">
      <LoadingSpinner class="w-8 h-8" />
    </div>

    <div v-else-if="activeTab === 'templates'" class="grid grid-cols-1 md:grid-cols-2 gap-lg">
      <div v-for="tpl in templates" :key="tpl.key"
        class="glass rounded-xl p-lg space-y-md cursor-pointer group hover:border-primary/40 hover:shadow-gold-sm transition-all duration-300"
        @click="openEditor(tpl)">
        <div class="flex items-start justify-between gap-sm">
          <div class="flex items-start gap-sm">
            <span class="material-symbols-outlined text-primary text-2xl">mail</span>
            <div>
              <h3 class="font-display font-semibold text-xl text-on-surface">{{ tpl.label }}</h3>
              <p class="text-xs text-on-surface-variant mt-0.5">{{ tpl.description }}</p>
            </div>
          </div>
          <button v-if="tpl.isCustom" type="button" @click.stop="deleteTemplate(tpl)" class="text-on-surface-variant hover:text-error cursor-pointer flex-shrink-0">
            <span class="material-symbols-outlined text-lg">delete</span>
          </button>
          <span v-else-if="tpl.isCustomized" class="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-primary/15 text-primary flex-shrink-0">
            Customized
          </span>
        </div>
        <p class="text-xs text-on-surface-variant truncate border-t border-outline-variant/20 pt-sm">
          {{ tpl.subject }}
        </p>
      </div>
    </div>

    <!-- Create Template Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="creating" @click.self="creating = false"
          class="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-md rounded-2xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl">New Template</h3>
              <button @click="creating = false" type="button">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <div class="p-lg space-y-md">
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Name</label>
                <input v-model="createForm.name" class="input-field" placeholder="e.g. Black Friday Promo" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Start with</label>
                <div class="flex gap-xs">
                  <button type="button" @click="createForm.mode = 'scratch'"
                    :class="['flex-1 py-sm rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors', createForm.mode === 'scratch' ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant']">
                    Blank
                  </button>
                  <button type="button" @click="createForm.mode = 'copy'"
                    :class="['flex-1 py-sm rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors', createForm.mode === 'copy' ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface-variant']">
                    Copy Existing
                  </button>
                </div>
              </div>
              <div v-if="createForm.mode === 'copy'" class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Copy from</label>
                <select v-model="createForm.copyFromKey" class="input-field">
                  <option value="" disabled>Select a template...</option>
                  <option v-for="tpl in templates" :key="tpl.key" :value="tpl.key">{{ tpl.label }}</option>
                </select>
              </div>
              <button type="button" @click="createTemplate" :disabled="creatingLoading || !createForm.name.trim() || (createForm.mode === 'copy' && !createForm.copyFromKey)"
                class="w-full btn-primary flex items-center justify-center gap-2 mt-md">
                <LoadingSpinner v-if="creatingLoading" class="w-4 h-4" />
                {{ creatingLoading ? 'Creating...' : 'Create & Edit' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Send Confirmation Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="confirmingSend" @click.self="confirmingSend = false"
          class="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 backdrop-blur-sm p-md">
          <div class="glass-gold w-full max-w-md rounded-2xl overflow-hidden shadow-gold border border-primary/20 text-on-surface bg-[#1e192d] p-lg text-center space-y-lg">
            <div class="w-14 h-14 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
              <span class="material-symbols-outlined text-primary text-3xl">mail</span>
            </div>
            <div class="space-y-xs">
              <h3 class="font-display font-bold text-xl text-on-surface">Send this email now?</h3>
              <p class="text-sm text-on-surface-variant">
                This will immediately send <strong class="text-on-surface">{{ selectedTemplateLabel }}</strong> to
                <strong class="text-on-surface">{{ sendTargetDescription }}</strong>. This can't be undone.
              </p>
            </div>
            <div class="flex gap-sm">
              <button @click="confirmingSend = false" :disabled="sending"
                class="flex-1 border border-outline-variant/30 text-on-surface-variant hover:text-white hover:bg-white/5 font-bold py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                Cancel
              </button>
              <button @click="confirmSend" :disabled="sending"
                class="flex-1 btn-primary py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                {{ sending ? 'Sending...' : 'Send Now' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- History Failure Detail Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="selectedHistory" @click.self="selectedHistory = null" class="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 backdrop-blur-md p-md">
          <div class="bg-surface w-full max-w-lg rounded-2xl border border-outline-variant/30 overflow-hidden shadow-2xl">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-lg text-error flex items-center gap-sm">
                <span class="material-symbols-outlined">error</span>
                <span>{{ selectedHistory.failedCount }} Failed Deliveries</span>
              </h3>
              <button @click="selectedHistory = null" class="cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <div class="p-lg max-h-[60vh] overflow-y-auto divide-y divide-outline-variant/10" style="scrollbar-width: thin;">
              <div v-for="(f, i) in selectedHistory.failures" :key="i" class="py-sm">
                <p class="text-sm text-on-surface font-semibold">{{ f.name || 'Unknown' }} <span class="text-on-surface-variant font-normal">({{ f.email }})</span></p>
                <p class="text-xs text-error mt-0.5">{{ f.error }}</p>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Generic Confirm Dialog -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="confirmDialog.open" @click.self="confirmDialog.open = false"
          class="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 backdrop-blur-sm p-md">
          <div class="glass-gold w-full max-w-md rounded-2xl overflow-hidden shadow-gold border border-primary/20 text-on-surface bg-[#1e192d] p-lg text-center space-y-lg">
            <div class="w-14 h-14 mx-auto rounded-full flex items-center justify-center" :class="confirmDialog.danger ? 'bg-error/10' : 'bg-primary/10'">
              <span class="material-symbols-outlined text-3xl" :class="confirmDialog.danger ? 'text-error' : 'text-primary'">{{ confirmDialog.danger ? 'warning' : 'help' }}</span>
            </div>
            <div class="space-y-xs">
              <h3 class="font-display font-bold text-xl text-on-surface">{{ confirmDialog.title }}</h3>
              <p class="text-sm text-on-surface-variant">{{ confirmDialog.message }}</p>
            </div>
            <div class="flex gap-sm">
              <button @click="confirmDialog.open = false"
                class="flex-1 border border-outline-variant/30 text-on-surface-variant hover:text-white hover:bg-white/5 font-bold py-sm rounded-xl uppercase tracking-wider text-xs active:scale-95 transition-all cursor-pointer">
                Cancel
              </button>
              <button @click="runConfirm"
                :class="confirmDialog.danger ? 'bg-error text-on-error' : 'btn-primary'"
                class="flex-1 py-sm rounded-xl uppercase tracking-wider text-xs font-bold active:scale-95 transition-all cursor-pointer">
                {{ confirmDialog.confirmText }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Edit Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="editing" @click.self="closeEditor"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-4xl rounded-2xl overflow-hidden">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl">{{ editing.label }}</h3>
              <button @click="closeEditor" type="button">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>

            <div class="p-lg max-h-[75vh] overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-lg">
              <!-- Edit fields -->
              <div class="space-y-md">
                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Subject</label>
                  <div v-if="editing?.availablePlaceholders?.length" class="flex flex-wrap items-center gap-xs mb-xs">
                    <span class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Insert:</span>
                    <button v-for="token in editing.availablePlaceholders" :key="token" type="button" @click="insertSubjectPlaceholder(token)"
                      class="text-xs font-mono px-2 py-0.5 rounded-md bg-surface-container-highest text-primary hover:bg-primary/20 cursor-pointer transition-colors">
                      {{ placeholderLabel(token) }}
                    </button>
                  </div>
                  <input ref="subjectInputRef" v-model="form.subject" class="input-field" placeholder="Email subject" />
                </div>

                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Body</label>
                  <RichTextEditor v-model="form.bodyHtml" :placeholders="editing.availablePlaceholders" />
                </div>

                <div class="grid grid-cols-2 gap-sm">
                  <div class="space-y-xs">
                    <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Button Text (optional)</label>
                    <input v-model="form.ctaText" class="input-field" placeholder="e.g. Claim Your Bonus" />
                  </div>
                  <div class="space-y-xs">
                    <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Button Link (optional)</label>
                    <input v-model="form.ctaUrl" class="input-field" placeholder="https://..." />
                  </div>
                </div>

                <div class="space-y-xs">
                  <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Footer Disclaimer</label>
                  <textarea v-model="form.footerText" rows="2" class="input-field resize-none" placeholder="Small legal/disclaimer line shown at the bottom"></textarea>
                </div>

                <p v-if="editing.requiredPlaceholders.length" class="text-xs text-on-surface-variant">
                  Must include {{ requiredPlaceholdersText }} somewhere above.
                </p>
              </div>

              <!-- Live Preview -->
              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Live Preview</label>
                <div class="rounded-xl border border-outline-variant/30 overflow-hidden bg-[#0f0a1a]" style="height: 480px;">
                  <iframe v-if="previewHtml" :srcdoc="previewHtml" class="w-full h-full" sandbox=""></iframe>
                </div>
              </div>
            </div>

            <div class="px-lg py-md border-t border-outline-variant flex flex-wrap items-center justify-end gap-sm bg-surface-container">
              <button v-if="editing.isCustom" type="button" @click="deleteTemplate(editing)" :disabled="actionLoading"
                class="text-xs font-bold uppercase tracking-wider px-sm py-sm rounded-xl text-error hover:bg-error/10 cursor-pointer transition-colors flex items-center gap-1">
                <span class="material-symbols-outlined text-base">delete</span>
                Delete Template
              </button>
              <button v-else-if="editing.isCustomized" type="button" @click="resetTemplate" :disabled="actionLoading"
                class="text-xs font-bold uppercase tracking-wider px-sm py-sm rounded-xl text-error hover:bg-error/10 cursor-pointer transition-colors flex items-center gap-1">
                <span class="material-symbols-outlined text-base">restart_alt</span>
                Reset to Default
              </button>
              <button type="button" @click="sendTestEmail" :disabled="actionLoading"
                class="text-xs font-bold uppercase tracking-wider px-md py-sm rounded-xl border border-outline-variant/30 text-on-surface-variant hover:text-white hover:bg-white/5 cursor-pointer transition-colors">
                {{ testSending ? 'Sending...' : 'Send Test Email' }}
              </button>
              <button type="button" @click="saveTemplate" :disabled="actionLoading"
                class="btn-primary text-xs flex items-center justify-center gap-2">
                <LoadingSpinner v-if="saving" class="w-4 h-4" />
                {{ saving ? 'Saving...' : 'Save' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </AppLayout>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import RichTextEditor from '@/components/common/RichTextEditor.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

const ui = useUiStore()

const activeTab = ref('templates')

const templates = ref([])
const loading = ref(false)
const editing = ref(null)
const form = reactive({ subject: '', bodyHtml: '', ctaText: '', ctaUrl: '', footerText: '' })
const subjectInputRef = ref(null)
const previewHtml = ref('')
const saving = ref(false)
const testSending = ref(false)
const resetting = ref(false)
const deleting = ref(false)
const actionLoading = computed(() => saving.value || testSending.value || resetting.value || deleting.value)
const requiredPlaceholdersText = computed(() => (editing.value?.requiredPlaceholders || []).map(t => `{{${t}}}`).join(', '))

function placeholderLabel(token) {
  return `{{${token}}}`
}

function insertSubjectPlaceholder(token) {
  const text = placeholderLabel(token)
  const el = subjectInputRef.value
  const start = el?.selectionStart ?? form.subject.length
  const end = el?.selectionEnd ?? form.subject.length
  form.subject = form.subject.slice(0, start) + text + form.subject.slice(end)
  nextTick(() => {
    if (!el) return
    el.focus()
    const pos = start + text.length
    el.setSelectionRange(pos, pos)
  })
}

const sendableTemplates = computed(() => templates.value.filter(t => !t.requiredPlaceholders.includes('otp')))

// ─── Send an Email ──────────────────────────────────────────────────────────
const sendForm = reactive({ templateKey: '', segment: '' })
const audienceMode = ref('segment')
const segments = ref([])
const playerQuery = ref('')
const playerResults = ref([])
const selectedPlayer = ref(null)
const confirmingSend = ref(false)
const sending = ref(false)

async function fetchSegments() {
  try {
    const { data } = await api.get('/admin/email-templates/segments')
    segments.value = data.data.segments
  } catch (e) {
    ui.error('Failed to load audience segments')
  }
}

let playerSearchTimer = null
function debouncedPlayerSearch() {
  clearTimeout(playerSearchTimer)
  playerSearchTimer = setTimeout(async () => {
    if (!playerQuery.value.trim()) { playerResults.value = []; return }
    try {
      const { data } = await api.get('/admin/email-templates/players/search', { params: { q: playerQuery.value } })
      playerResults.value = data.data.players
    } catch (e) {
      // Search is a convenience -- stay silent on failure.
    }
  }, 400)
}

function selectPlayer(p) {
  selectedPlayer.value = p
  playerResults.value = []
  playerQuery.value = ''
}

const canSend = computed(() => {
  if (!sendForm.templateKey) return false
  return audienceMode.value === 'segment' ? !!sendForm.segment : !!selectedPlayer.value
})

const selectedTemplateLabel = computed(() => templates.value.find(t => t.key === sendForm.templateKey)?.label || '')

const sendTargetDescription = computed(() => {
  if (audienceMode.value === 'player') {
    return selectedPlayer.value ? `${selectedPlayer.value.name} (${selectedPlayer.value.email})` : ''
  }
  const seg = segments.value.find(s => s.key === sendForm.segment)
  return seg ? `${seg.count} player${seg.count === 1 ? '' : 's'} in "${seg.label}"` : ''
})

function openSendConfirm() {
  confirmingSend.value = true
}

async function confirmSend() {
  sending.value = true
  try {
    const body = audienceMode.value === 'player'
      ? { templateKey: sendForm.templateKey, userId: selectedPlayer.value._id }
      : { templateKey: sendForm.templateKey, segment: sendForm.segment }
    const { data } = await api.post('/admin/email-templates/send', body)
    const count = data.data.recipientCount
    ui.success(count > 0
      ? `Sending to ${count} player${count === 1 ? '' : 's'} in the background -- check History for progress.`
      : 'No eligible recipients to send to.')
    confirmingSend.value = false
    selectedPlayer.value = null
    fetchSegments()
    historyLoaded.value = false
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to send email')
  } finally {
    sending.value = false
  }
}

// ─── Create Template ────────────────────────────────────────────────────────
const creating = ref(false)
const creatingLoading = ref(false)
const createForm = reactive({ name: '', mode: 'scratch', copyFromKey: '' })

function openCreateModal() {
  createForm.name = ''
  createForm.mode = 'scratch'
  createForm.copyFromKey = ''
  creating.value = true
}

async function createTemplate() {
  creatingLoading.value = true
  try {
    const { data } = await api.post('/admin/email-templates/custom', {
      name: createForm.name.trim(),
      copyFromKey: createForm.mode === 'copy' ? createForm.copyFromKey : undefined
    })
    templates.value.push(data.data.template)
    creating.value = false
    openEditor(data.data.template)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to create template')
  } finally {
    creatingLoading.value = false
  }
}

function deleteTemplate(tpl) {
  askConfirm({
    title: 'Delete this template?',
    message: `Delete "${tpl.label}"? This can't be undone.`,
    confirmText: 'Delete',
    danger: true,
    onConfirm: async () => {
      deleting.value = true
      try {
        await api.delete(`/admin/email-templates/${tpl.key}`)
        templates.value = templates.value.filter(t => t.key !== tpl.key)
        if (editing.value?.key === tpl.key) closeEditor()
        ui.success('Template deleted')
      } catch (e) {
        ui.error(e.response?.data?.message || 'Failed to delete template')
      } finally {
        deleting.value = false
      }
    }
  })
}

// ─── Template list + editor ────────────────────────────────────────────────
async function loadTemplates() {
  loading.value = true
  try {
    const { data } = await api.get('/admin/email-templates')
    templates.value = data.data.templates
  } catch (e) {
    ui.error('Failed to load email templates')
  } finally {
    loading.value = false
  }
}

function openEditor(tpl) {
  editing.value = tpl
  form.subject = tpl.subject
  form.bodyHtml = tpl.bodyHtml
  form.ctaText = tpl.ctaText
  form.ctaUrl = tpl.ctaUrl
  form.footerText = tpl.footerText
}

function closeEditor() {
  editing.value = null
  previewHtml.value = ''
}

let previewTimer = null
async function refreshPreview() {
  if (!editing.value) return
  try {
    const { data } = await api.post(`/admin/email-templates/${editing.value.key}/preview`, { ...form })
    previewHtml.value = data.data.html
  } catch (e) {
    // Preview is a convenience, not a blocker -- stay silent on failure.
  }
}

watch(form, () => {
  clearTimeout(previewTimer)
  previewTimer = setTimeout(refreshPreview, 400)
}, { deep: true })

watch(editing, (tpl) => {
  if (tpl) refreshPreview()
})

function missingRequiredPlaceholders() {
  if (!editing.value) return []
  const haystack = `${form.subject} ${form.bodyHtml} ${form.footerText}`
  return editing.value.requiredPlaceholders.filter(token => !haystack.includes(`{{${token}}}`))
}

async function saveTemplate() {
  const missing = missingRequiredPlaceholders()
  if (missing.length) {
    ui.error(`This template must include ${missing.map(t => `{{${t}}}`).join(', ')} somewhere in the subject, body, or footer.`)
    return
  }
  saving.value = true
  try {
    await api.put(`/admin/email-templates/${editing.value.key}`, { ...form })
    ui.success('Template saved')
    closeEditor()
    loadTemplates()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to save template')
  } finally {
    saving.value = false
  }
}

async function sendTestEmail() {
  testSending.value = true
  try {
    const { data } = await api.post(`/admin/email-templates/${editing.value.key}/test-send`, { ...form })
    ui.success(`Test email sent to ${data.data.sentTo}`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to send test email')
  } finally {
    testSending.value = false
  }
}

function resetTemplate() {
  askConfirm({
    title: 'Reset to default?',
    message: `Reset "${editing.value.label}" back to its default content? Your customization will be lost.`,
    confirmText: 'Reset',
    danger: true,
    onConfirm: async () => {
      resetting.value = true
      try {
        const { data } = await api.post(`/admin/email-templates/${editing.value.key}/reset`)
        form.subject = data.data.subject
        form.bodyHtml = data.data.bodyHtml
        form.ctaText = data.data.ctaText
        form.ctaUrl = data.data.ctaUrl
        form.footerText = data.data.footerText
        editing.value.isCustomized = false
        ui.success('Template reset to default')
        loadTemplates()
      } catch (e) {
        ui.error('Failed to reset template')
      } finally {
        resetting.value = false
      }
    }
  })
}

// ─── Generic in-app confirmation dialog (replaces native confirm()) ────────
const confirmDialog = reactive({ open: false, title: '', message: '', confirmText: 'Confirm', danger: false, onConfirm: null })

function askConfirm({ title, message, confirmText = 'Confirm', danger = false, onConfirm }) {
  confirmDialog.title = title
  confirmDialog.message = message
  confirmDialog.confirmText = confirmText
  confirmDialog.danger = danger
  confirmDialog.onConfirm = onConfirm
  confirmDialog.open = true
}

function runConfirm() {
  confirmDialog.open = false
  confirmDialog.onConfirm?.()
}

// ─── History tab ────────────────────────────────────────────────────────────
const history = ref([])
const historyLoading = ref(false)
const historyLoaded = ref(false)
const selectedHistory = ref(null)
const historyPagination = ref({ page: 1, limit: 20, total: 0 })

let historyPollTimer = null

async function fetchHistory() {
  historyLoading.value = true
  try {
    const { data } = await api.get('/admin/email-templates/history', {
      params: { page: historyPagination.value.page, limit: historyPagination.value.limit }
    })
    history.value = data.data.history
    historyPagination.value = data.pagination
    historyLoaded.value = true
  } catch (e) {
    ui.error('Failed to load send history')
  } finally {
    historyLoading.value = false
    // A broadcast sends in the background now -- while this page is on the
    // History tab and any row is still sending, keep refetching so progress
    // and the final tally show up without the admin having to hit refresh.
    clearTimeout(historyPollTimer)
    if (activeTab.value === 'history' && history.value.some(h => h.inProgress)) {
      historyPollTimer = setTimeout(fetchHistory, 5000)
    }
  }
}

function openHistoryTab() {
  activeTab.value = 'history'
  if (!historyLoaded.value) fetchHistory()
}

watch(activeTab, (tab) => {
  if (tab !== 'history') clearTimeout(historyPollTimer)
})

onUnmounted(() => clearTimeout(historyPollTimer))

function changeHistoryPage(page) {
  historyPagination.value.page = page
  fetchHistory()
}

// ─── Unsubscribers tab ──────────────────────────────────────────────────────
const unsubscribers = ref([])
const unsubscribersLoading = ref(false)
const unsubscribersLoaded = ref(false)
const unsubscribersPagination = ref({ page: 1, limit: 20, total: 0 })

async function fetchUnsubscribers() {
  unsubscribersLoading.value = true
  try {
    const { data } = await api.get('/admin/email-templates/unsubscribers', {
      params: { page: unsubscribersPagination.value.page, limit: unsubscribersPagination.value.limit }
    })
    unsubscribers.value = data.data.players
    unsubscribersPagination.value = data.pagination
    unsubscribersLoaded.value = true
  } catch (e) {
    ui.error('Failed to load unsubscribers')
  } finally {
    unsubscribersLoading.value = false
  }
}

function openUnsubscribersTab() {
  activeTab.value = 'unsubscribers'
  if (!unsubscribersLoaded.value) fetchUnsubscribers()
}

function changeUnsubscribersPage(page) {
  unsubscribersPagination.value.page = page
  fetchUnsubscribers()
}

async function resubscribe(player) {
  player.resubscribing = true
  try {
    await api.post(`/admin/email-templates/unsubscribers/${player._id}/resubscribe`)
    unsubscribers.value = unsubscribers.value.filter(p => p._id !== player._id)
    unsubscribersPagination.value.total--
    ui.success(`${player.name} will receive marketing emails again.`)
  } catch (e) {
    ui.error('Failed to re-subscribe player')
    player.resubscribing = false
  }
}

function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A'
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
    timeZone: ADMIN_TIMEZONE
  })
}

onMounted(() => {
  loadTemplates()
  fetchSegments()
})
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
