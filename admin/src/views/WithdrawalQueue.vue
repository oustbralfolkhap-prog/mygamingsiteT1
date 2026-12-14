<template>
  <AppLayout>
    <div class="mb-xl flex flex-col sm:flex-row justify-between items-start sm:items-end gap-md mb-xl">
      <div>
        <h1 class="font-display font-bold text-3xl md:text-5xl text-on-surface">Withdrawals</h1>
        <p class="text-on-surface-variant text-base md:text-lg mt-1">Review, audit and complete payout requests for players.</p>
      </div>
      <!-- Configure Payout Methods Button -->
      <button @click="openPayoutModal" class="btn-secondary px-lg py-md flex items-center justify-center gap-2 cursor-pointer shadow-purple flex-shrink-0">
        <span class="material-symbols-outlined text-sm">settings</span>
        <span>CONFIGURE PAYOUTS</span>
      </button>
    </div>

    <!-- Stats Bar -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-lg mb-xl">
      <div v-for="s in stats" :key="s.label" class="glass p-lg rounded-xl">
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">{{ s.label }}</p>
        <h3 class="font-display font-semibold text-2xl" :class="s.color">{{ s.value }}</h3>
      </div>
    </div>

    <!-- Queue Grid -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-lg">
      <div class="xl:col-span-7">
        <div class="glass rounded-xl overflow-hidden bg-[#1e192d]/40">
          <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
            <h3 class="font-display font-semibold text-xl text-on-surface">Pending Requests</h3>
            <div class="flex gap-sm">
              <button v-for="f in ['All', 'Pending']" :key="f"
                @click="filter = f"
                :class="filter === f ? 'bg-secondary text-on-secondary' : 'glass text-on-surface-variant'"
                class="px-md py-xs rounded-full text-xs font-bold uppercase transition-all">{{ f }}</button>
            </div>
          </div>
          <div class="divide-y divide-outline-variant/20">
            <div v-for="w in filteredRequests" :key="w.id"
              @click="selectRequest(w)"
              class="p-md flex items-center justify-between gap-sm cursor-pointer transition-all border-b border-outline-variant/10 min-w-0"
              :class="selectedRequest?.id === w.id ? 'bg-secondary/5 border-l-2 border-secondary' : 'hover:bg-surface-variant/20'">
              <div class="flex items-center gap-md min-w-0">
                <div class="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center flex-shrink-0">
                  <span class="material-symbols-outlined text-secondary text-sm">person</span>
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-sm">
                    <p class="font-bold text-on-surface truncate">{{ w.user }}</p>
                  </div>
                  <p class="text-xs text-on-surface-variant truncate">{{ w.method }} · {{ w.time }}</p>
                </div>
              </div>
              <div class="text-right flex-shrink-0">
                <p class="font-bold text-error">${{ w.amount }}</p>
                <span class="text-xs px-2 py-0.5 rounded-full font-bold uppercase inline-block mt-0.5"
                  :class="{
                    'bg-on-surface-variant/10 text-on-surface-variant': w.status === 'pending',
                    'bg-primary/10 text-primary': w.status === 'approved',
                    'bg-error/10 text-error': w.status === 'rejected',
                  }">{{ w.status }}</span>
              </div>
            </div>
            <div v-if="filteredRequests.length === 0" class="p-xl text-center">
              <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">receipt_long</span>
              <p class="text-on-surface-variant text-sm">No payout requests matching filter</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Detail Panel -->
      <div class="xl:col-span-5">
        <div class="glass rounded-xl overflow-hidden sticky top-24 bg-[#1e192d]/40">
          <template v-if="selectedRequest">
            <div class="px-lg py-md border-b border-outline-variant bg-surface-container-low flex justify-between">
              <h3 class="font-display font-semibold text-xl text-on-surface">Payout Verification</h3>
              <span class="text-xs text-on-surface-variant font-mono">{{ selectedRequest.ticketId }}</span>
            </div>
            <div class="p-lg space-y-lg max-h-[75vh] overflow-y-auto" style="scrollbar-width: thin;">
              
              <!-- Tab selection for Dossier report -->
              <div class="flex gap-sm border-b border-outline-variant/30 pb-xs">
                <button @click="activePanelTab = 'verification'" 
                  :class="activePanelTab === 'verification' ? 'text-secondary border-b-2 border-secondary' : 'text-on-surface-variant hover:text-white'"
                  class="pb-xs font-bold text-xs uppercase cursor-pointer">Verification</button>
                <button @click="activePanelTab = 'dossier'" 
                  :class="activePanelTab === 'dossier' ? 'text-secondary border-b-2 border-secondary' : 'text-on-surface-variant hover:text-white'"
                  class="pb-xs font-bold text-xs uppercase cursor-pointer flex items-center gap-xs">
                  <span class="material-symbols-outlined text-xs">analytics</span> Player dossier
                </button>
              </div>

              <!-- Content Tab 1: Payout Verification details -->
              <div v-if="activePanelTab === 'verification'" class="space-y-lg">
                <!-- User details -->
                <div class="flex items-center gap-md p-md bg-surface-container rounded-xl border border-outline-variant/30">
                  <div class="w-12 h-12 rounded-full bg-secondary-container flex items-center justify-center">
                    <span class="material-symbols-outlined text-on-secondary-container">person</span>
                  </div>
                  <div>
                    <p class="font-bold text-on-surface">{{ selectedRequest.user }}</p>
                    <p class="text-xs text-on-surface-variant">@{{ selectedRequest.username }}</p>
                    <span class="badge-vip uppercase">{{ selectedRequest.vipTier }}</span>
                  </div>
                </div>

                <!-- Payout Target details -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  <div class="bg-surface-container-low p-md rounded-lg border border-outline-variant/20 min-w-0">
                    <p class="text-xs text-on-surface-variant uppercase tracking-wider mb-xs truncate">Requested Amount</p>
                    <p class="font-bold text-sm text-error truncate">${{ selectedRequest.amount }}</p>
                  </div>
                  <div class="bg-surface-container-low p-md rounded-lg border border-outline-variant/20 min-w-0">
                    <p class="text-xs text-on-surface-variant uppercase tracking-wider mb-xs truncate">Payout Method</p>
                    <p class="font-bold text-sm text-on-surface capitalize truncate">{{ selectedRequest.method }}</p>
                  </div>
                  <!-- Wallet withdrawals no longer carry a fee (it's already taken
                       once at in-game redeem time) -- these only still show for a
                       request created before that change, when feeAmount was nonzero. -->
                  <div v-if="selectedRequest.feeAmount" class="bg-surface-container-low p-md rounded-lg border border-outline-variant/20 min-w-0">
                    <p class="text-xs text-on-surface-variant uppercase tracking-wider mb-xs truncate">Tier Fee</p>
                    <p class="font-bold text-sm text-on-surface truncate">{{ selectedRequest.withdrawalFeePercent }}% (${{ selectedRequest.feeAmount }})</p>
                  </div>
                  <div v-if="selectedRequest.feeAmount" class="bg-surface-container-low p-md rounded-lg border border-outline-variant/20 min-w-0">
                    <p class="text-xs text-on-surface-variant uppercase tracking-wider mb-xs truncate">Net Payout To Send</p>
                    <p class="font-bold text-sm text-primary truncate">${{ selectedRequest.payoutAmount }}</p>
                  </div>
                  <div class="bg-surface-container-low p-md rounded-lg border border-outline-variant/20 sm:col-span-2 min-w-0">
                    <p class="text-xs text-on-surface-variant uppercase tracking-wider mb-xs truncate">Receiver Tag / Address</p>
                    <div class="flex items-center gap-sm mt-0.5 min-w-0">
                      <p class="font-mono font-bold text-sm text-secondary truncate flex-grow">{{ selectedRequest.receiverTag }}</p>
                      <button @click="copy(selectedRequest.receiverTag)" class="text-secondary hover:text-white transition-colors cursor-pointer p-0.5 flex-shrink-0">
                        <span class="material-symbols-outlined text-xs">content_copy</span>
                      </button>
                    </div>
                  </div>
                  <div class="bg-surface-container-low p-md rounded-lg border border-outline-variant/20 sm:col-span-2 min-w-0">
                    <p class="text-xs text-on-surface-variant uppercase tracking-wider mb-xs truncate">Receiver Account Name</p>
                    <p class="font-bold text-sm text-on-surface mt-0.5 truncate">{{ selectedRequest.receiverName }}</p>
                  </div>
                </div>

                <!-- User Payout QR Image (Optional) -->
                <div v-if="selectedRequest.receiverQrUrl || loadingDetail" class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30">
                  <p class="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-sm">Player Payout QR Code</p>
                  <div class="aspect-video bg-surface-container rounded-lg flex items-center justify-center border border-outline-variant/30 overflow-hidden relative group">
                    <img v-if="selectedRequest.receiverQrUrl" :src="selectedRequest.receiverQrUrl"
                      class="w-full h-full object-contain cursor-zoom-in group-hover:scale-102 transition-transform duration-300"
                      @click="openLightbox(selectedRequest.receiverQrUrl)" />
                    <div v-else class="flex flex-col items-center gap-sm text-on-surface-variant">
                      <span class="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                      <p class="text-[10px] uppercase tracking-wider">Loading...</p>
                    </div>
                  </div>
                </div>

                <!-- Admin Upload Completion proof receipt -->
                <div v-if="selectedRequest.status === 'pending'" class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30 space-y-sm">
                  <p class="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Upload Payout Screenshot Receipt (Required to Approve)</p>
                  
                  <div class="flex gap-md items-center">
                    <div v-if="adminProofPreview" class="relative w-16 h-16 rounded border overflow-hidden bg-white/5 flex items-center justify-center">
                      <img :src="adminProofPreview" class="w-full h-full object-cover" />
                      <button @click="clearAdminProof" class="absolute inset-0 bg-black/60 flex items-center justify-center text-error cursor-pointer opacity-0 hover:opacity-100 transition-opacity">
                        <span class="material-symbols-outlined text-xs">delete</span>
                      </button>
                    </div>
                    <button @click="triggerAdminProofInput" class="btn-secondary text-[10px] px-sm py-1.5 cursor-pointer">
                      {{ adminProofPreview ? 'Change Receipt' : 'Upload Receipt' }}
                    </button>
                    <input type="file" ref="adminProofInput" class="hidden" accept="image/*" @change="onAdminProofSelected" />
                  </div>
                </div>

                <!-- Payout Completion Receipt (For Approved Requests) -->
                <div v-if="selectedRequest.status === 'approved' && (selectedRequest.proofUrl || loadingDetail)" class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30">
                  <p class="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-sm">Payout Screenshot Receipt</p>
                  <div class="aspect-video bg-surface-container rounded-lg flex items-center justify-center border border-outline-variant/30 overflow-hidden relative group">
                    <img v-if="selectedRequest.proofUrl" :src="selectedRequest.proofUrl"
                      class="w-full h-full object-cover cursor-zoom-in group-hover:scale-105 transition-transform duration-300"
                      @click="openLightbox(selectedRequest.proofUrl)" />
                    <div v-if="selectedRequest.proofUrl" class="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                      <span class="material-symbols-outlined text-white text-2xl">zoom_in</span>
                    </div>
                    <div v-else class="flex flex-col items-center gap-sm text-on-surface-variant">
                      <span class="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
                      <p class="text-[10px] uppercase tracking-wider">Loading...</p>
                    </div>
                  </div>
                </div>

                <!-- Notes / decline feedback -->
                <div v-if="selectedRequest.status === 'pending'" class="space-y-xs">
                  <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Payout comments (Required for decline)</label>
                  <textarea v-model="reviewNotes" placeholder="Transaction ID, external notes e.t.c..."
                    class="input-field resize-none h-20 text-sm"></textarea>
                </div>
                <div v-else-if="selectedRequest.adminNotes" class="space-y-xs">
                  <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Payout Comments</label>
                  <p class="text-sm text-on-surface bg-surface-container-low p-md rounded-xl border border-outline-variant/30 italic">
                    {{ selectedRequest.adminNotes }}
                  </p>
                </div>

                <!-- Actions -->
                <div v-if="selectedRequest.status === 'pending'" class="flex gap-md">
                  <button @click="processWithdrawal('approved')" :disabled="processingRequest"
                    class="flex-grow gold-gradient text-on-primary font-bold py-md rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-gold text-xs disabled:opacity-50 cursor-pointer">
                    <LoadingSpinner v-if="processingRequest && actionType === 'approved'" size="sm" color="#ffffff" />
                    <template v-else>
                      <span class="material-symbols-outlined text-sm">check_circle</span> APPROVE & COMPLETE
                    </template>
                  </button>
                  <button @click="processWithdrawal('rejected')" :disabled="processingRequest"
                    class="flex-grow bg-error/20 text-error border border-error/30 font-bold py-md rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-transform text-xs disabled:opacity-50 cursor-pointer hover:bg-error/30">
                    <LoadingSpinner v-slot:loading v-if="processingRequest && actionType === 'rejected'" size="sm" color="#ef4444" />
                    <template v-else>
                      <span class="material-symbols-outlined text-sm">cancel</span> DECLINE & REFUND
                    </template>
                  </button>
                </div>
              </div>

              <!-- Content Tab 2: Player dossier summary report -->
              <div v-else class="space-y-lg">
                <div v-if="loadingDossier" class="py-xl text-center flex flex-col items-center justify-center gap-sm">
                  <div class="w-8 h-8 border-4 border-secondary border-t-transparent rounded-full animate-spin"></div>
                  <p class="text-xs text-on-surface-variant">Compiling player report...</p>
                </div>
                <div v-else-if="dossier" class="space-y-lg animate-fade-in">
                  
                  <!-- Platform dossier summary -->
                  <div class="grid grid-cols-2 gap-sm">
                    <div class="bg-surface-container p-sm rounded-lg border border-outline-variant/10 text-center">
                      <p class="text-[9px] text-on-surface-variant uppercase font-bold tracking-wider">Deposited (Cash)</p>
                      <p class="font-display font-bold text-base text-primary mt-0.5">${{ fmtMoney(dossier.financials.totalDeposits) }}</p>
                    </div>
                    <div class="bg-surface-container p-sm rounded-lg border border-outline-variant/10 text-center">
                      <p class="text-[9px] text-on-surface-variant uppercase font-bold tracking-wider">Withdrawn (Cash)</p>
                      <p class="font-display font-bold text-base text-error mt-0.5">${{ fmtMoney(dossier.financials.totalWithdrawals) }}</p>
                    </div>
                    <div class="bg-surface-container p-sm rounded-lg border border-outline-variant/10 text-center col-span-2">
                      <p class="text-[9px] text-on-surface-variant uppercase font-bold tracking-wider">Net Cash Flow (Revenue)</p>
                      <p class="font-display font-black text-lg mt-0.5" 
                        :class="dossier.financials.netCashFlow >= 0 ? 'text-primary' : 'text-error'">
                        {{ dossier.financials.netCashFlow >= 0 ? '+' : '-' }}${{ fmtMoney(Math.abs(dossier.financials.netCashFlow)) }}
                      </p>
                    </div>
                  </div>

                  <!-- Slot Game platform dossier dossier -->
                  <div class="space-y-sm">
                    <p class="text-[10px] font-bold uppercase tracking-wider text-secondary flex items-center gap-xs">
                      <span class="material-symbols-outlined text-xs">sports_esports</span>
                      Slot Platform Records
                    </p>
                    
                    <div v-if="dossier.gameRecords.length > 0" class="border border-outline-variant/20 rounded-xl overflow-hidden divide-y divide-outline-variant/20 bg-background/30 text-xs">
                      <div class="grid grid-cols-4 p-xs bg-surface-container/60 font-bold text-[9px] text-on-surface-variant uppercase">
                        <div>Platform</div>
                        <div class="text-right">Loaded</div>
                        <div class="text-right">Redeemed</div>
                        <div class="text-right">Net Profit</div>
                      </div>
                      <div v-for="g in dossier.gameRecords" :key="g.gameName" class="grid grid-cols-4 p-sm font-semibold">
                        <div class="capitalize text-on-surface truncate">{{ g.gameName?.replace('_', ' ') }}</div>
                        <div class="text-right text-on-surface-variant">${{ fmtMoney(g.totalLoaded) }}</div>
                        <div class="text-right text-on-surface-variant">${{ fmtMoney(g.totalRedeemed) }}</div>
                        <div class="text-right font-black" :class="g.netProfit >= 0 ? 'text-primary' : 'text-error'">
                          {{ g.netProfit >= 0 ? '+' : '-' }}${{ fmtMoney(Math.abs(g.netProfit)) }}
                        </div>
                      </div>
                    </div>
                    <p v-else class="text-xs text-on-surface-variant text-center py-sm italic bg-background/20 rounded-xl">No gameplay records loaded yet.</p>
                  </div>

                  <!-- Free Spin Rewards & Streaks -->
                  <div class="space-y-sm">
                    <p class="text-[10px] font-bold uppercase tracking-wider text-secondary flex items-center gap-xs">
                      <span class="material-symbols-outlined text-xs font-bold">casino</span>
                      Free Spins Wins
                    </p>
                    
                    <!-- Spin Stats Grid -->
                    <div class="grid grid-cols-2 gap-xs">
                      <div v-for="spinAgg in dossier.spins.aggregates" :key="spinAgg._id"
                        class="bg-surface-container/40 p-xs rounded-lg border border-outline-variant/10 text-center">
                        <p class="text-[8px] text-on-surface-variant uppercase font-bold tracking-wider">{{ spinAgg._id }} won</p>
                        <p class="font-display font-bold text-xs text-primary mt-0.5">
                          {{ spinAgg._id === 'points' ? `${fmtMoney(spinAgg.totalValue)} Pts` : `$${fmtMoney(spinAgg.totalValue)}` }}
                        </p>
                        <p class="text-[8px] text-on-surface-variant/70">{{ spinAgg.count }} spins</p>
                      </div>
                      <div v-if="!dossier.spins.aggregates || dossier.spins.aggregates.length === 0" class="col-span-2 bg-background/20 text-center p-sm rounded-lg text-xs italic text-on-surface-variant">
                        No free spin wins recorded yet.
                      </div>
                    </div>

                    <!-- Recent Spin Log -->
                    <div v-if="dossier.spins.recent && dossier.spins.recent.length > 0" class="border border-outline-variant/20 rounded-xl overflow-hidden divide-y divide-outline-variant/20 bg-background/30 text-xs">
                      <div class="grid grid-cols-3 p-xs bg-surface-container/60 font-bold text-[9px] text-on-surface-variant uppercase">
                        <div>Date</div>
                        <div>Segment</div>
                        <div class="text-right">Prize</div>
                      </div>
                      <div v-for="s in dossier.spins.recent" :key="s._id" class="grid grid-cols-3 p-sm">
                        <div class="text-on-surface-variant text-[10px]">{{ new Date(s.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: ADMIN_TIMEZONE }) }}</div>
                        <div class="text-on-surface truncate capitalize">{{ s.segmentLabel || s.rewardType }}</div>
                        <div class="text-right font-bold text-primary">
                          {{ s.rewardType === 'points' ? `${s.rewardValue} Pts` : `$${fmtMoney(s.rewardValue)}` }}
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Recent P2P Deposits -->
                  <div class="space-y-sm">
                    <p class="text-[10px] font-bold uppercase tracking-wider text-secondary flex items-center gap-xs">
                      <span class="material-symbols-outlined text-xs">download_for_offline</span>
                      Recent Deposits
                    </p>
                    <div v-if="dossier.recentDeposits && dossier.recentDeposits.length > 0" class="border border-outline-variant/20 rounded-xl overflow-hidden divide-y divide-outline-variant/20 bg-background/30 text-xs">
                      <div class="grid grid-cols-4 p-xs bg-surface-container/60 font-bold text-[9px] text-on-surface-variant uppercase">
                        <div>Ticket</div>
                        <div>Method</div>
                        <div class="text-right">Amount</div>
                        <div class="text-right">Status</div>
                      </div>
                      <div v-for="dep in dossier.recentDeposits" :key="dep._id" class="grid grid-cols-4 p-sm items-center font-semibold">
                        <div class="text-on-surface truncate font-mono text-[10px]">{{ dep.ticketId || dep._id.slice(-6) }}</div>
                        <div class="text-on-surface-variant capitalize text-[10px]">{{ dep.paymentMethod }}</div>
                        <div class="text-right text-primary font-bold">${{ fmtMoney(dep.amount) }}</div>
                        <div class="text-right">
                          <span class="text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase"
                            :class="dep.status === 'approved' ? 'bg-primary/10 text-primary' : dep.status === 'rejected' ? 'bg-error/10 text-error' : 'bg-on-surface-variant/10 text-on-surface-variant'">
                            {{ dep.status }}
                          </span>
                        </div>
                      </div>
                    </div>
                    <p v-else class="text-xs text-on-surface-variant text-center py-sm italic bg-background/20 rounded-xl">No deposits found.</p>
                  </div>

                  <!-- Recent P2P Withdrawals -->
                  <div class="space-y-sm">
                    <p class="text-[10px] font-bold uppercase tracking-wider text-secondary flex items-center gap-xs">
                      <span class="material-symbols-outlined text-xs">upload_file</span>
                      Recent Withdrawals
                    </p>
                    <div v-if="dossier.recentWithdrawals && dossier.recentWithdrawals.length > 0" class="border border-outline-variant/20 rounded-xl overflow-hidden divide-y divide-outline-variant/20 bg-background/30 text-xs">
                      <div class="grid grid-cols-4 p-xs bg-surface-container/60 font-bold text-[9px] text-on-surface-variant uppercase">
                        <div>Ticket</div>
                        <div>Method</div>
                        <div class="text-right">Amount</div>
                        <div class="text-right">Status</div>
                      </div>
                      <div v-for="wd in dossier.recentWithdrawals" :key="wd._id" class="grid grid-cols-4 p-sm items-center font-semibold">
                        <div class="text-on-surface truncate font-mono text-[10px]">{{ wd.ticketId || wd._id.slice(-6) }}</div>
                        <div class="text-on-surface-variant capitalize text-[10px]">{{ wd.method }}</div>
                        <div class="text-right text-error font-bold">${{ fmtMoney(wd.amount) }}</div>
                        <div class="text-right">
                          <span class="text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase"
                            :class="wd.status === 'approved' ? 'bg-primary/10 text-primary' : wd.status === 'rejected' ? 'bg-error/10 text-error' : 'bg-on-surface-variant/10 text-on-surface-variant'">
                            {{ wd.status }}
                          </span>
                        </div>
                      </div>
                    </div>
                    <p v-else class="text-xs text-on-surface-variant text-center py-sm italic bg-background/20 rounded-xl">No withdrawals found.</p>
                  </div>
                </div>
              </div>
            </div>
          </template>
          <div v-else class="p-xl text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-md">account_balance_wallet</span>
            <p class="text-on-surface-variant">Select a withdrawal request to review</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Configure Payout Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showPayoutModal" @click.self="showPayoutModal = false"
          class="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-sm p-md overflow-y-auto">
          <div class="glass-gold w-full max-w-2xl rounded-2xl overflow-hidden shadow-gold border border-primary/20 text-on-surface my-auto bg-[#1e192d]">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-secondary flex items-center gap-sm">
                <span class="material-symbols-outlined">settings_suggest</span>
                Configure Payout Channels (Chime / PayPal)
              </h3>
              <button @click="showPayoutModal = false" class="cursor-pointer text-on-surface-variant hover:text-error">
                <span class="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <div class="p-lg grid grid-cols-1 md:grid-cols-2 gap-lg max-h-[75vh] overflow-y-auto" style="scrollbar-width: thin;">
              <!-- Left: Current payout methods -->
              <div class="space-y-md">
                <h4 class="text-xs font-bold uppercase tracking-wider text-secondary">Active Channels</h4>
                <div v-if="loadingPayoutMethods" class="p-lg text-center flex flex-col items-center justify-center">
                  <div class="w-6 h-6 border-2 border-secondary border-t-transparent rounded-full animate-spin"></div>
                </div>
                <div v-else-if="payoutMethods.length > 0" class="space-y-sm overflow-y-auto max-h-[350px] pr-xs" style="scrollbar-width: thin;">
                  <div v-for="p in payoutMethods" :key="p._id"
                    class="p-md rounded-xl bg-surface-container border border-outline-variant/30 flex justify-between items-center">
                    <div class="flex items-center gap-sm">
                      <div class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold bg-secondary/10 text-secondary">
                        {{ p.type === 'chime' ? 'CH' : 'PP' }}
                      </div>
                      <div>
                        <p class="font-bold text-xs capitalize">{{ p.name }}</p>
                      </div>
                    </div>
                    <button @click="deletePayoutMethod(p._id)" class="text-on-surface-variant hover:text-error cursor-pointer flex items-center">
                      <span class="material-symbols-outlined text-sm">delete</span>
                    </button>
                  </div>
                </div>
                <div v-else class="text-center p-lg bg-surface-container-low rounded-xl border border-dashed border-outline-variant/30">
                  <span class="material-symbols-outlined text-on-surface-variant text-3xl block mb-xs">payments</span>
                  <p class="text-xs text-on-surface-variant">No payout channels active</p>
                </div>
              </div>

              <!-- Right: Add payout channel -->
              <div class="space-y-md border-t md:border-t-0 md:border-l border-outline-variant/30 pt-lg md:pt-0 md:pl-lg">
                <h4 class="text-xs font-bold uppercase tracking-wider text-secondary">Add Payout Channel</h4>
                <div class="space-y-sm">
                  <div>
                    <label class="text-[10px] font-bold uppercase text-on-surface-variant block mb-1">Gateway Type</label>
                    <select v-model="payoutForm.type"
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-lg p-sm text-xs text-on-surface focus:border-secondary outline-none">
                      <option value="chime">Chime</option>
                      <option value="paypal">PayPal</option>
                    </select>
                  </div>
                  <div>
                    <label class="text-[10px] font-bold uppercase text-on-surface-variant block mb-1">Display Label</label>
                    <input v-model="payoutForm.name" placeholder="e.g. Chime Instant Payout"
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-lg p-sm text-xs text-on-surface focus:border-secondary outline-none font-bold" />
                  </div>
                  <button @click="createPayoutMethod" :disabled="submittingPayout || !payoutForm.name"
                    class="w-full btn-primary py-sm text-xs rounded-lg uppercase tracking-wider flex items-center justify-center gap-xs cursor-pointer disabled:opacity-50">
                    <span v-if="submittingPayout" class="w-3.5 h-3.5 border-2 border-on-primary border-t-transparent rounded-full animate-spin"></span>
                    <span>ENABLE CHANNEL</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Global Image Lightbox -->
    <Transition name="fade">
      <div v-if="lightboxImage" 
        class="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-md p-lg"
        @click="lightboxImage = null">
        <button class="absolute top-6 right-6 text-white/80 hover:text-white transition-colors cursor-pointer bg-white/10 hover:bg-white/20 p-2 rounded-full flex items-center justify-center">
          <span class="material-symbols-outlined text-lg">close</span>
        </button>
        <img :src="lightboxImage" class="max-h-[85vh] max-w-[90vw] object-contain rounded-lg shadow-2xl border border-white/10 animate-scale-in" />
      </div>
    </Transition>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import { connectAdminSocket, getAdminSocket } from '@/composables/useAdminSocket'
import AppLayout from '@/components/layout/AppLayout.vue'
import api from '@/composables/useApi'
import { useUiStore } from '@/store/ui'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

const ui = useUiStore()

const filter            = ref('All')
const selectedRequest   = ref(null)
const reviewNotes       = ref('')
const adminProofPreview = ref(null)
const adminProofInput   = ref(null)
const requests          = ref([])
const processingRequest = ref(false)
const actionType        = ref('')

const showPayoutModal      = ref(false)
const loadingPayoutMethods = ref(false)
const submittingPayout     = ref(false)
const payoutMethods        = ref([])
const lightboxImage        = ref(null)

const activePanelTab  = ref('verification') // 'verification' or 'dossier'
const loadingDossier  = ref(false)
const loadingDetail   = ref(false)
const dossier         = ref(null)

const payoutForm = ref({
  type: 'chime',
  name: ''
})

const pollingInterval = ref(null)
let isPolling = false

// Self-hosted (public/sounds/) -- the previous CDN URL here started 403ing,
// so this chime silently never played for anyone either.
const notificationSound = new Audio('/sounds/bell.mp3')
notificationSound.volume = 0.5

function mapWithdrawal(w) {
  return {
    id: w._id || w.id,
    userId: w.userId?._id,
    user: w.userId?.name || 'Guest',
    username: w.userId?.username || 'N/A',
    vipTier: w.userId?.vipTier || 'Bronze',
    method: w.method,
    amount: w.amount.toLocaleString('en-US', { minimumFractionDigits: 2 }),
    time: new Date(w.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: ADMIN_TIMEZONE }),
    status: w.status,
    ticketId: w.ticketId,
    receiverTag: w.receiverTag,
    receiverName: w.receiverName,
    receiverQrUrl: w.receiverQrUrl,
    adminNotes: w.adminNotes,
    proofUrl: w.proofUrl,
    // Wallet withdrawals carry no fee now -- feeAmount is only ever nonzero
    // on a request from before that change, which is what hides the fee
    // tiles above for every normal request going forward.
    withdrawalFeePercent: w.withdrawalFeePercent,
    feeAmount: w.feeAmount ? w.feeAmount.toLocaleString('en-US', { minimumFractionDigits: 2 }) : w.feeAmount,
    payoutAmount: w.payoutAmount ? w.payoutAmount.toLocaleString('en-US', { minimumFractionDigits: 2 }) : w.payoutAmount
  }
}

async function fetchWithdrawalsSilent() {
  try {
    const { data } = await api.get('/withdrawals/admin/requests')
    const newList = data.data.map(mapWithdrawal)
    requests.value = newList

    if (selectedRequest.value) {
      const updated = newList.find(w => w.id === selectedRequest.value.id)
      // proofUrl isn't in the list response (see mapWithdrawal/the admin/requests
      // route) -- re-fetch the detail route instead of copying it from `updated`,
      // which would otherwise overwrite an already-loaded proof image with undefined.
      if (updated && updated.status !== selectedRequest.value.status) {
        selectedRequest.value.status = updated.status
        selectedRequest.value.adminNotes = updated.adminNotes
        try {
          const { data } = await api.get(`/withdrawals/admin/requests/${selectedRequest.value.id}`)
          if (selectedRequest.value?.id === updated.id) {
            selectedRequest.value = mapWithdrawal(data.data)
          }
        } catch (e) {
          console.error('Failed to refresh withdrawal request detail', e)
        }
      }
    }
  } catch (e) {
    console.error("Silent fetch of withdrawals queue failed", e)
  }
}

async function fetchWithdrawals() {
  try {
    const { data } = await api.get('/withdrawals/admin/requests')
    requests.value = data.data.map(mapWithdrawal)
  } catch (e) {
    console.error("Failed to fetch withdrawals queue", e)
  }
}

async function fetchPlayerDossier(userId) {
  if (!userId) return
  loadingDossier.value = true
  try {
    const { data } = await api.get(`/withdrawals/admin/user-report/${userId}`)
    dossier.value = data.data
  } catch (e) {
    console.error("Failed to fetch player dossier", e)
  } finally {
    loadingDossier.value = false
  }
}

const startPolling = () => {
  stopPolling()
  // Kept as a safety net (e.g. a socket reconnect gap, or a status change
  // made by a different admin elsewhere) -- the socket listener below is
  // what makes a brand new request show up instantly.
  pollingInterval.value = setInterval(async () => {
    if (isPolling || document.hidden) return
    isPolling = true
    try {
      await fetchWithdrawalsSilent()
    } finally {
      isPolling = false
    }
  }, 15000)
}

const stopPolling = () => {
  if (pollingInterval.value) {
    clearInterval(pollingInterval.value)
    pollingInterval.value = null
  }
}

const handleVisibility = () => {
  if (document.hidden) stopPolling()
  else startPolling()
}

// A player just submitted a new withdrawal request -- show it instantly
// instead of waiting for the next poll tick.
function handleWithdrawalSubmitted(request) {
  const mapped = mapWithdrawal(request)
  if (requests.value.some(w => w.id === mapped.id)) return
  requests.value.unshift(mapped)
  notificationSound.currentTime = 0
  notificationSound.play().catch(() => {})
  ui.success(`New withdrawal request from ${mapped.user} — $${mapped.amount}`)
}

// This page used to open its own socket.io connection; it now attaches its
// own listener to the single shared connection every admin page uses (see
// useAdminSocket.js) and detaches just that listener on unmount, leaving
// the connection itself open for the rest of the panel.
function connectSocket() {
  const socket = connectAdminSocket()
  if (!socket) return
  socket.on('withdrawal_submitted', handleWithdrawalSubmitted)
}

function disconnectSocket() {
  const socket = getAdminSocket()
  if (!socket) return
  socket.off('withdrawal_submitted', handleWithdrawalSubmitted)
}

onMounted(async () => {
  ui.startLoading('Loading Withdrawal Queue...')
  try {
    await fetchWithdrawals()
  } finally {
    ui.stopLoading()
  }
  startPolling()
  connectSocket()
  document.addEventListener('visibilitychange', handleVisibility)
})

onUnmounted(() => {
  stopPolling()
  disconnectSocket()
  document.removeEventListener('visibilitychange', handleVisibility)
})

watch(selectedRequest, (newVal) => {
  reviewNotes.value = ''
  adminProofPreview.value = null
  activePanelTab.value = 'verification'
  dossier.value = null
  if (newVal && newVal.userId) {
    fetchPlayerDossier(newVal.userId)
  }
})

// The list endpoint omits receiverQrUrl/proofUrl (base64 image data,
// excluded there to keep the list payload small) -- fetch the single-request
// detail route for the actual images once staff opens a specific row.
async function selectRequest(w) {
  selectedRequest.value = w
  loadingDetail.value = true
  try {
    const { data } = await api.get(`/withdrawals/admin/requests/${w.id}`)
    if (selectedRequest.value?.id === w.id) {
      selectedRequest.value = mapWithdrawal(data.data)
    }
  } catch (e) {
    console.error('Failed to fetch withdrawal request detail', e)
  } finally {
    if (selectedRequest.value?.id === w.id) loadingDetail.value = false
  }
}

const stats = computed(() => {
  const pendingCount = requests.value.filter(w => w.status === 'pending').length
  const totalPendingValue = requests.value.filter(w => w.status === 'pending')
    .reduce((sum, w) => sum + Number(w.amount.replace(/,/g, '')), 0)
    .toLocaleString('en-US', { minimumFractionDigits: 2 })

  return [
    { label: 'Pending Payouts', value: String(pendingCount), color: 'text-on-surface' },
    { label: 'Pending Value',    value: `$${totalPendingValue}`, color: 'text-secondary' },
    { label: 'Completed Count',  value: String(requests.value.filter(w => w.status === 'approved').length), color: 'text-primary' },
    { label: 'Declined Count',   value: String(requests.value.filter(w => w.status === 'rejected').length), color: 'text-error' },
  ]
})

const filteredRequests = computed(() => {
  if (filter.value === 'All') return requests.value
  if (filter.value === 'Pending') return requests.value.filter(w => w.status === 'pending')
  return requests.value
})

function triggerAdminProofInput() {
  if (adminProofInput.value) {
    adminProofInput.value.click()
  }
}

function onAdminProofSelected(event) {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 10 * 1024 * 1024) {
    ui.error('Image size must be less than 10MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => {
    adminProofPreview.value = e.target.result
  }
  reader.readAsDataURL(file)
}

function clearAdminProof() {
  adminProofPreview.value = null
  if (adminProofInput.value) {
    adminProofInput.value.value = ''
  }
}

async function processWithdrawal(status) {
  if (!selectedRequest.value) return
  
  if (status === 'approved' && !adminProofPreview.value) {
    ui.warning('Please upload the transaction screenshot receipt to complete and approve the payout.')
    return
  }
  
  if (status === 'rejected' && !reviewNotes.value.trim()) {
    ui.warning('Please enter internal notes/feedback to decline the request.')
    return
  }

  const id = selectedRequest.value.id
  processingRequest.value = true
  actionType.value = status
  
  try {
    const payload = { status, adminNotes: reviewNotes.value }
    if (status === 'approved') {
      payload.proofUrl = adminProofPreview.value
    }
    
    await api.patch(`/withdrawals/admin/requests/${id}`, payload)
    
    selectedRequest.value.status = status
    selectedRequest.value.adminNotes = reviewNotes.value
    if (status === 'approved') {
      selectedRequest.value.proofUrl = adminProofPreview.value
    }
    
    await fetchWithdrawals()
    selectedRequest.value = null
    reviewNotes.value = ''
    adminProofPreview.value = null
    
    ui.success(`Payout request successfully ${status === 'approved' ? 'approved and completed' : 'declined and refunded'}!`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to update withdrawal request')
  } finally {
    processingRequest.value = false
    actionType.value = ''
  }
}

// Config Payout Methods Operations
async function openPayoutModal() {
  showPayoutModal.value = true
  await fetchPayoutMethods()
}

async function fetchPayoutMethods() {
  loadingPayoutMethods.value = true
  try {
    const { data } = await api.get('/withdrawals/admin/payout-methods')
    payoutMethods.value = data.data
  } catch (e) {
    console.error("Failed to load payout methods", e)
  } finally {
    loadingPayoutMethods.value = false
  }
}

async function createPayoutMethod() {
  if (!payoutForm.value.name.trim()) return
  submittingPayout.value = true
  try {
    const { data } = await api.post('/withdrawals/admin/payout-methods', {
      type: payoutForm.value.type,
      name: payoutForm.value.name.trim()
    })
    payoutMethods.value.unshift(data.data)
    payoutForm.value.name = ''
    ui.success('Payout channel enabled!')
  } catch (e) {
    ui.error('Failed to create payout method')
  } finally {
    submittingPayout.value = false
  }
}

async function deletePayoutMethod(id) {
  try {
    await api.delete(`/withdrawals/admin/payout-methods/${id}`)
    payoutMethods.value = payoutMethods.value.filter(p => p._id !== id)
    ui.success('Payout channel removed successfully.')
  } catch (e) {
    ui.error('Failed to remove payout channel')
  }
}

function openLightbox(url) {
  lightboxImage.value = url
}

function copy(text) { navigator.clipboard.writeText(text).then(() => ui.success('Copied destination handle!', 2000)) }
function fmtMoney(v = 0) { return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.animate-scale-in { animation: scaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1); }
@keyframes scaleIn {
  from { transform: scale(0.9); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
.glass-gold {
  background: rgba(30, 25, 45, 0.95);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 215, 0, 0.15);
}
</style>
