<template>
  <AppLayout>
    <div class="space-y-6">
      <!-- Breadcrumbs & Back Button -->
      <div class="flex items-center gap-2 text-xs text-on-surface-variant">
        <router-link to="/players" class="hover:text-primary transition-colors flex items-center gap-1 font-bold">
          <span class="material-symbols-outlined text-sm">arrow_back</span>
          <span>BACK TO USERS</span>
        </router-link>
        <span class="text-outline-variant">/</span>
        <span class="font-mono text-primary font-bold">@{{ dossier.player?.username || 'player_dossier' }}</span>
      </div>

      <!-- Loading State -->
      <div v-if="loadingDossier" class="flex flex-col items-center justify-center py-20">
        <LoadingSpinner size="lg" color="#ffd700" />
        <p class="text-on-surface-variant mt-4 text-sm font-semibold">Retrieving player dossier...</p>
      </div>

      <div v-else-if="!dossier.player" class="text-center py-20 bg-surface-container rounded-2xl border border-outline-variant/30">
        <span class="material-symbols-outlined text-error text-5xl mb-3 block">error</span>
        <p class="text-on-surface text-lg font-bold">Player Not Found</p>
        <p class="text-on-surface-variant text-xs mt-1">The requested user does not exist or has been removed.</p>
      </div>

      <div v-else class="space-y-6">
        <!-- Unverified Email Warning -->
        <div v-if="!dossier.player.isEmailVerified" class="bg-error-container/20 border border-error/30 text-error p-4 rounded-xl text-sm font-semibold flex items-center gap-2">
          <span class="material-symbols-outlined">warning</span>
          <span>This player's email has not been verified. Account creation, score transfers, and other restricted actions are blocked until verification is complete.</span>
        </div>

        <!-- Player Overview Summary Header Card -->
        <div class="glass rounded-2xl p-6 border border-outline-variant/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-xl relative overflow-hidden">
          <div class="absolute -right-20 -bottom-20 w-60 h-60 bg-primary/5 blur-3xl rounded-full pointer-events-none"></div>
          <div class="flex items-center gap-4">
            <div class="w-16 h-16 rounded-2xl bg-surface-container-highest border border-outline-variant/40 flex items-center justify-center">
              <span class="material-symbols-outlined text-4xl text-primary">account_circle</span>
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h1 class="font-display font-bold text-2xl md:text-3xl text-on-surface">{{ dossier.player.name }}</h1>
                <span :class="getStatusClass(dossier.player.status)" class="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider border border-current/10">
                  {{ dossier.player.status }}
                </span>
                <span :class="getKycBadgeClass(dossier.player.kycStatus)" class="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider border border-current/10">
                  {{ getKycBadgeLabel(dossier.player.kycStatus) }}
                </span>
              </div>
              <p class="text-sm font-mono text-primary mt-0.5">@{{ dossier.player.username }}</p>
              <div class="flex items-center gap-3 mt-2">
                <span class="badge-vip uppercase text-[10px]">{{ dossier.player.vipTier }}</span>
                <span class="text-xs text-on-surface-variant font-medium">XP: {{ dossier.player.lifetimeXP }}</span>
              </div>
            </div>
          </div>

          <!-- Quick Balances -->
          <div class="flex gap-4 w-full md:w-auto">
            <div class="bg-surface-container-high/40 border border-outline-variant/20 rounded-xl p-3 flex-1 md:w-36 text-center shadow-inner relative">
              <button @click="openBalanceAdjustModal('deposit')" title="Add/Subtract Cash Balance"
                class="absolute top-1.5 right-1.5 text-on-surface-variant hover:text-primary transition-colors cursor-pointer">
                <span class="material-symbols-outlined text-sm">exposure</span>
              </button>
              <span class="text-[10px] text-on-surface-variant uppercase font-bold tracking-wider block">Cash Balance</span>
              <span class="text-xl font-bold text-primary font-mono block mt-1">${{ fmtMoney(dossier.player.depositBalance) }}</span>
            </div>
            <div class="bg-surface-container-high/40 border border-outline-variant/20 rounded-xl p-3 flex-1 md:w-36 text-center shadow-inner relative">
              <button @click="openBalanceAdjustModal('bonus')" title="Add/Subtract Bonus Balance"
                class="absolute top-1.5 right-1.5 text-on-surface-variant hover:text-secondary transition-colors cursor-pointer">
                <span class="material-symbols-outlined text-sm">exposure</span>
              </button>
              <span class="text-[10px] text-on-surface-variant uppercase font-bold tracking-wider block">Bonus Balance</span>
              <span class="text-xl font-bold text-secondary font-mono block mt-1">${{ fmtMoney(dossier.player.bonusBalance) }}</span>
            </div>
            <div class="bg-surface-container-high/40 border border-outline-variant/20 rounded-xl p-3 flex-1 md:w-36 text-center shadow-inner relative">
              <button @click="openGrantSpinsModal()" title="Grant Free Spins"
                class="absolute top-1.5 right-1.5 text-on-surface-variant hover:text-tertiary transition-colors cursor-pointer">
                <span class="material-symbols-outlined text-sm">add_circle</span>
              </button>
              <span class="text-[10px] text-on-surface-variant uppercase font-bold tracking-wider block">Free Spins</span>
              <span class="text-xl font-bold text-tertiary font-mono block mt-1">{{ dossier.player.spinsAvailable || 0 }}</span>
            </div>
          </div>
        </div>

        <!-- Custom Styled Tabs -->
        <div class="flex border-b border-outline-variant/30 gap-1 bg-surface-container/30 p-1.5 rounded-xl border">
          <button
            v-for="t in tabs"
            :key="t.id"
            @click="activeTab = t.id"
            :class="activeTab === t.id ? 'bg-primary text-on-primary font-bold shadow-gold-sm' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/40'"
            class="flex-1 md:flex-none px-6 py-2.5 rounded-lg text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer font-semibold flex items-center justify-center gap-2"
          >
            <span class="material-symbols-outlined text-base">{{ t.icon }}</span>
            <span>{{ t.label }}</span>
          </button>
        </div>

        <!-- ── TAB 1: Game Accounts ── -->
        <div v-if="activeTab === 'games'" class="space-y-6">
          <div class="flex justify-between items-center">
            <div>
              <h2 class="font-display font-bold text-xl text-on-surface">Registered Game Systems</h2>
              <p class="text-on-surface-variant text-xs mt-0.5">Edit, delete, or register new game client credentials for this user.</p>
            </div>
            <button v-if="availableGameCatalog.length" @click="openAddGameAccount" class="bg-primary/10 hover:bg-primary text-primary hover:text-white px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all flex items-center gap-1 cursor-pointer border border-primary/20">
              <span class="material-symbols-outlined text-xs">add</span> Register Game Account
            </button>
          </div>

          <!-- New Game Account Form Card (Collapsible) -->
          <div v-if="showAddGameAccount" class="bg-surface-container p-5 rounded-2xl border border-primary/30 space-y-4 shadow-lg">
            <div class="flex justify-between items-center border-b border-outline-variant/30 pb-2">
              <h4 class="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1">
                <span class="material-symbols-outlined text-sm">sports_esports</span>
                <span>Register New Game Credential</span>
              </h4>
              <button @click="showAddGameAccount = false" class="text-on-surface-variant hover:text-error transition-colors cursor-pointer">
                <span class="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
            <form @submit.prevent="createGameAccount" class="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div class="space-y-1 sm:col-span-2">
                <label class="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block">Game System</label>
                <select v-model="newGameForm.gameName" required class="input-field-dark bg-[#110e07]">
                  <option v-for="g in availableGameCatalog" :key="g.id" :value="g.id">{{ g.name }}</option>
                </select>
                <p class="text-[10px] text-on-surface-variant">Username and password are generated and registered with the game vendor automatically.</p>
              </div>
              <div class="flex justify-end gap-2">
                <button type="button" @click="showAddGameAccount = false" class="px-4 py-2 bg-surface-container-high border border-outline-variant text-on-surface rounded-lg text-xs font-bold uppercase transition-all cursor-pointer">
                  Cancel
                </button>
                <button type="submit" :disabled="creatingGameAccount" class="px-6 py-2 bg-primary text-on-primary rounded-lg text-xs font-bold uppercase transition-all flex items-center gap-1 cursor-pointer">
                  <span v-if="creatingGameAccount" class="w-3 h-3 border-2 border-on-primary border-t-transparent rounded-full animate-spin"></span>
                  <span>Create Account</span>
                </button>
              </div>
            </form>
          </div>

          <!-- Empty State -->
          <div v-if="dossier.gameAccounts?.length === 0" class="text-center py-16 bg-surface-container rounded-2xl border border-outline-variant/20 shadow-sm">
            <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-3">sports_esports</span>
            <p class="text-on-surface-variant text-base font-semibold">No game system accounts registered.</p>
            <p class="text-on-surface-variant/70 text-xs mt-1">Register a game account to configure credentials and track system statistics.</p>
          </div>

          <!-- Credentials Cards Grid (Matching CredentialsView layout) -->
          <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            <div v-for="acc in dossier.gameAccounts" :key="acc._id"
              class="glass rounded-xl overflow-hidden group hover:border-primary/45 hover:shadow-gold-sm transition-all duration-300 flex flex-col justify-between">
              <div>
                <!-- Card Header -->
                <div class="p-4 border-b border-outline-variant flex justify-between items-start gap-2">
                  <div class="flex items-center gap-3 min-w-0">
                    <div class="w-10 h-10 rounded-xl bg-surface-container-highest flex items-center justify-center flex-shrink-0">
                      <span class="material-symbols-outlined text-primary text-xl">sports_esports</span>
                    </div>
                    <div class="min-w-0">
                      <h3 class="font-display font-semibold text-base text-on-surface truncate">{{ acc.gameDisplayName }}</h3>
                      <p class="text-[9px] text-on-surface-variant uppercase font-mono truncate">
                        DB REF: {{ acc._id }}
                      </p>
                    </div>
                  </div>
                  <!-- Status Pill Badge -->
                  <span class="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border flex-shrink-0"
                    :class="{
                      'border-success/30 text-success bg-success/10': acc.status === 'active',
                      'border-error/30 text-error bg-error/10': acc.status === 'suspended' || acc.status === 'closed'
                    }">
                    {{ acc.status }}
                  </span>
                </div>

                <!-- Credential Fields -->
                <div class="p-4 space-y-3">
                  <div>
                    <label class="text-[10px] text-on-surface-variant uppercase tracking-wider block mb-1 font-bold">Game Username</label>
                    <div class="flex items-center gap-2 bg-surface-container-low border border-outline-variant rounded-lg px-3 py-1.5 min-w-0">
                      <span class="text-xs text-on-surface font-mono flex-grow truncate">{{ acc.username }}</span>
                      <button @click="copy(acc.username)" class="text-on-surface-variant hover:text-primary transition-colors flex-shrink-0 cursor-pointer">
                        <span class="material-symbols-outlined text-sm">content_copy</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label class="text-[10px] text-on-surface-variant uppercase tracking-wider block mb-1 font-bold">Password</label>
                    <div class="flex items-center gap-2 bg-surface-container-low border border-outline-variant rounded-lg px-3 py-1.5 min-w-0">
                      <span class="text-xs text-on-surface font-mono flex-grow truncate">
                        {{ acc.showPass ? acc.password : '••••••••••••' }}
                      </span>
                      <button @click="acc.showPass = !acc.showPass" class="text-on-surface-variant hover:text-primary transition-colors flex-shrink-0 cursor-pointer">
                        <span class="material-symbols-outlined text-sm">{{ acc.showPass ? 'visibility_off' : 'visibility' }}</span>
                      </button>
                    </div>
                  </div>

                  <div class="flex justify-between items-center bg-[#110e07] px-3 py-2 rounded-lg border border-outline-variant/10 text-xs">
                    <span class="text-on-surface-variant uppercase font-bold text-[9px] tracking-wider">Live Score</span>
                    <div class="flex items-center gap-2">
                      <span class="font-bold text-primary font-mono">
                        <span v-if="acc.syncingBalance" class="text-on-surface-variant">Syncing...</span>
                        <span v-else-if="acc.showBalance">${{ fmtMoney(acc.balance) }}</span>
                        <span v-else class="text-on-surface-variant">••••••</span>
                      </span>
                      <button @click="revealGameAccountBalance(acc)" :disabled="acc.syncingBalance"
                        class="text-on-surface-variant hover:text-primary transition-colors flex-shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                        <span class="material-symbols-outlined text-sm">{{ acc.showBalance ? 'visibility_off' : 'visibility' }}</span>
                      </button>
                    </div>
                  </div>

                  <div v-if="acc.notes" class="p-2 bg-[#110e07]/60 rounded-lg text-on-surface-variant text-[10px] italic border border-outline-variant/5">
                    💡 {{ acc.notes }}
                  </div>
                </div>
              </div>

              <!-- Card Actions -->
              <div class="p-4 pt-0 border-t border-outline-variant/10 mt-3 flex flex-col gap-2">
                <div class="flex gap-2">
                  <button @click="openEditGameAccount(acc)" class="flex-1 bg-surface-container border border-outline-variant hover:border-primary/40 hover:text-primary text-on-surface text-xs font-bold py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all duration-200 active:scale-95">
                    <span class="material-symbols-outlined text-sm">edit</span> EDIT
                  </button>
                  <button @click="deleteGameAccount(acc._id)" class="flex-1 bg-surface-container border border-outline-variant hover:border-error/40 hover:text-error text-on-surface-variant text-xs font-bold py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all duration-200 active:scale-95">
                    <span class="material-symbols-outlined text-sm">delete</span> DELETE
                  </button>
                </div>
                <div class="flex gap-2">
                  <button @click="openAddGameScore(acc)" class="flex-1 bg-primary/10 border border-primary/30 hover:bg-primary/20 text-primary text-xs font-bold py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all duration-200 active:scale-95">
                    <span class="material-symbols-outlined text-sm">add_circle</span> ADD SCORE
                  </button>
                  <button @click="confirmWithdrawGameScore(acc)" :disabled="!acc.balance || acc.balance < 1"
                    class="flex-1 bg-secondary/10 border border-secondary/30 hover:bg-secondary/20 text-secondary text-xs font-bold py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all duration-200 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed">
                    <span class="material-symbols-outlined text-sm">account_balance_wallet</span> WITHDRAW
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ── TAB 2: Wallet Transactions & Financials ── -->
        <div v-if="activeTab === 'transactions'" class="space-y-6">
          <div>
            <h2 class="font-display font-bold text-xl text-on-surface">Wallet Financial Metrics</h2>
            <p class="text-on-surface-variant text-xs mt-0.5">Real-time summaries and transactional logs for P2P cashier processes.</p>
          </div>

          <!-- Metrics KPI Grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <!-- Total Deposits -->
            <div class="glass rounded-xl p-5 border border-outline-variant/30 flex flex-col justify-between shadow-md relative overflow-hidden">
              <span class="material-symbols-outlined text-primary text-3xl absolute right-4 top-4 opacity-20">payments</span>
              <div>
                <span class="text-xs text-on-surface-variant uppercase font-bold tracking-wider block">Total Deposits</span>
                <span class="text-2xl font-bold text-primary font-mono block mt-2">${{ fmtMoney(walletMetrics.totalDeposits) }}</span>
              </div>
              <p class="text-[10px] text-on-surface-variant/80 mt-3">Sum of all approved cashier loads</p>
            </div>

            <!-- Total Withdrawals -->
            <div class="glass rounded-xl p-5 border border-outline-variant/30 flex flex-col justify-between shadow-md relative overflow-hidden">
              <span class="material-symbols-outlined text-secondary text-3xl absolute right-4 top-4 opacity-20">account_balance_wallet</span>
              <div>
                <span class="text-xs text-on-surface-variant uppercase font-bold tracking-wider block">Total Withdrawals</span>
                <span class="text-2xl font-bold text-secondary font-mono block mt-2">${{ fmtMoney(walletMetrics.totalWithdrawals) }}</span>
              </div>
              <p class="text-[10px] text-on-surface-variant/80 mt-3">Sum of all approved payout requests</p>
            </div>

            <!-- Last Withdrawal -->
            <div class="glass rounded-xl p-5 border border-outline-variant/30 flex flex-col justify-between shadow-md relative overflow-hidden">
              <span class="material-symbols-outlined text-tertiary text-3xl absolute right-4 top-4 opacity-20">history</span>
              <div>
                <span class="text-xs text-on-surface-variant uppercase font-bold tracking-wider block">Last Withdrawal</span>
                <span class="text-xs font-bold text-on-surface block mt-2 whitespace-normal break-words" :title="walletMetrics.lastWithdrawalFormatted">
                  {{ walletMetrics.lastWithdrawalFormatted }}
                </span>
              </div>
              <p class="text-[10px] text-on-surface-variant/80 mt-3">Date & amount of last approved payout</p>
            </div>

            <!-- Deposit After Last Withdrawal -->
            <div class="glass rounded-xl p-5 border border-outline-variant/30 flex flex-col justify-between shadow-md relative overflow-hidden">
              <span class="material-symbols-outlined text-success text-3xl absolute right-4 top-4 opacity-20 font-bold">trending_up</span>
              <div>
                <span class="text-xs text-on-surface-variant uppercase font-bold tracking-wider block">Deposit After Last Withdrawal</span>
                <span class="text-2xl font-bold text-success font-mono block mt-2">${{ fmtMoney(walletMetrics.depositAfterLastWithdrawal) }}</span>
              </div>
              <p class="text-[10px] text-on-surface-variant/80 mt-3">Approved deposits made after last payout</p>
            </div>
          </div>

          <!-- Transaction Tables -->
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <!-- P2P Deposits Log -->
            <div class="glass rounded-2xl border border-outline-variant/30 overflow-hidden shadow-lg flex flex-col">
              <div class="p-4 bg-surface-container border-b border-outline-variant flex justify-between items-center">
                <h3 class="font-display font-semibold text-sm text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-lg">arrow_downward</span>
                  <span>Approved & Recent Deposits</span>
                </h3>
              </div>
              <div class="flex-1 overflow-x-auto">
                <table class="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr class="bg-surface-container-high border-b border-outline-variant/40 font-bold text-on-surface-variant uppercase tracking-wider">
                      <th class="p-3">Ticket ID</th>
                      <th class="p-3">Method</th>
                      <th class="p-3 text-right">Amount</th>
                      <th class="p-3">Date</th>
                      <th class="p-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-outline-variant/10">
                    <tr v-if="dossier.deposits?.length === 0">
                      <td colspan="5" class="p-8 text-center text-on-surface-variant italic">No deposit logs found.</td>
                    </tr>
                    <tr v-for="d in dossier.deposits" :key="d._id" class="hover:bg-background/20 transition-colors">
                      <td class="p-3 font-mono text-[10px] text-on-surface">{{ d.ticketId }}</td>
                      <td class="p-3 text-on-surface uppercase">{{ d.method }}</td>
                      <td class="p-3 text-right font-bold text-primary">${{ fmtMoney(d.amount) }}</td>
                      <td class="p-3 text-[10px] text-on-surface-variant">{{ formatDate(d.createdAt) }}</td>
                      <td class="p-3 text-center">
                        <span :class="getStatusClass(d.status)" class="px-2 py-0.5 rounded-full text-[9px] uppercase font-bold tracking-wider">
                          {{ d.status }}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- P2P Withdrawals Log -->
            <div class="glass rounded-2xl border border-outline-variant/30 overflow-hidden shadow-lg flex flex-col">
              <div class="p-4 bg-surface-container border-b border-outline-variant flex justify-between items-center">
                <h3 class="font-display font-semibold text-sm text-secondary uppercase tracking-wider flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-lg">arrow_upward</span>
                  <span>Approved & Recent Withdrawals</span>
                </h3>
              </div>
              <div class="flex-1 overflow-x-auto">
                <table class="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr class="bg-surface-container-high border-b border-outline-variant/40 font-bold text-on-surface-variant uppercase tracking-wider">
                      <th class="p-3">Ticket ID</th>
                      <th class="p-3">Method</th>
                      <th class="p-3 text-right">Amount</th>
                      <th class="p-3">Date</th>
                      <th class="p-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-outline-variant/10">
                    <tr v-if="dossier.withdrawals?.length === 0">
                      <td colspan="5" class="p-8 text-center text-on-surface-variant italic">No withdrawal logs found.</td>
                    </tr>
                    <tr v-for="w in dossier.withdrawals" :key="w._id" class="hover:bg-background/20 transition-colors">
                      <td class="p-3 font-mono text-[10px] text-on-surface">{{ w.ticketId }}</td>
                      <td class="p-3 text-on-surface uppercase">{{ w.method }}</td>
                      <td class="p-3 text-right font-bold text-secondary">${{ fmtMoney(w.amount) }}</td>
                      <td class="p-3 text-[10px] text-on-surface-variant">{{ formatDate(w.createdAt) }}</td>
                      <td class="p-3 text-center">
                        <span :class="getStatusClass(w.status)" class="px-2 py-0.5 rounded-full text-[9px] uppercase font-bold tracking-wider">
                          {{ w.status }}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <!-- ── TAB 3: Game Logs ── -->
        <div v-if="activeTab === 'gamelogs'" class="space-y-6">
          <div class="flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 class="font-display font-bold text-xl text-on-surface">Game Activity Log</h2>
              <p class="text-on-surface-variant text-xs mt-0.5">Every score transfer to/from a game account, win/loss, and admin adjustment for this player.</p>
            </div>
            <select v-model="gameLogTypeFilter" class="bg-[#110e07] border border-outline-variant rounded-lg px-3 py-2 text-on-surface outline-none focus:border-primary text-xs min-w-[160px]">
              <option value="">All Activity Types</option>
              <option v-for="t in gameLogTypes" :key="t" :value="t">{{ txMeta(t).label }}</option>
            </select>
          </div>

          <div class="glass rounded-2xl border border-outline-variant/30 overflow-hidden shadow-lg">
            <div class="overflow-x-auto">
              <table class="w-full border-collapse text-left text-xs">
                <thead>
                  <tr class="bg-surface-container-high border-b border-outline-variant/40 font-bold text-on-surface-variant uppercase tracking-wider">
                    <th class="p-3">Date</th>
                    <th class="p-3">Game</th>
                    <th class="p-3">Activity</th>
                    <th class="p-3 text-right">Amount</th>
                    <th class="p-3">Notes</th>
                    <th class="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-outline-variant/10">
                  <tr v-if="filteredGameLogs.length === 0">
                    <td colspan="6" class="p-8 text-center text-on-surface-variant italic">No game activity found.</td>
                  </tr>
                  <tr v-for="tx in filteredGameLogs" :key="tx._id" class="hover:bg-background/20 transition-colors">
                    <td class="p-3 text-[10px] text-on-surface-variant whitespace-nowrap">{{ formatDate(tx.createdAt) }}</td>
                    <td class="p-3 text-on-surface font-semibold">{{ gameLabelFor(tx) }}</td>
                    <td class="p-3">
                      <span class="inline-flex items-center gap-1 font-bold text-[11px]" :class="txMeta(tx.type).class">
                        <span class="material-symbols-outlined text-sm">{{ txMeta(tx.type).icon }}</span>
                        {{ txMeta(tx.type).label }}
                      </span>
                    </td>
                    <td class="p-3 text-right font-bold font-mono" :class="txMeta(tx.type).class">${{ fmtMoney(tx.amount) }}</td>
                    <td class="p-3 text-on-surface-variant text-[11px] max-w-[260px] truncate" :title="tx.notes">{{ tx.notes || '--' }}</td>
                    <td class="p-3 text-center">
                      <span :class="getStatusClass(tx.status)" class="px-2 py-0.5 rounded-full text-[9px] uppercase font-bold tracking-wider">
                        {{ tx.status }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- ── TAB 4: Settings & Profile ── -->
        <div v-if="activeTab === 'profile'" class="space-y-6">
          <div>
            <h2 class="font-display font-bold text-xl text-on-surface">Update Player Profile Settings</h2>
            <p class="text-on-surface-variant text-xs mt-0.5">View identity details, and manage tier, XP, account status, and password.</p>
          </div>

          <div class="glass p-6 rounded-2xl border border-outline-variant/30 shadow-md">
            <form @submit.prevent="updatePlayerProfile" class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="space-y-1">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Username</label>
                <input :value="dossier.player?.username" disabled readonly class="input-field-dark bg-surface-container-high text-on-surface-variant cursor-not-allowed opacity-70" />
              </div>
              <div class="space-y-1">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Email</label>
                <input :value="dossier.player?.email" disabled readonly class="input-field-dark bg-surface-container-high text-on-surface-variant cursor-not-allowed opacity-70" />
              </div>
              <div class="space-y-1">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Tier</label>
                <select v-model="editProfileForm.vipTier" class="input-field-dark bg-[#110e07]">
                  <option value="bronze">Bronze</option>
                  <option value="silver">Silver</option>
                  <option value="platinum">Platinum</option>
                  <option value="diamond">Diamond</option>
                  <option value="crown">Crown</option>
                  <option value="ace">Ace</option>
                  <option value="legend">Legend</option>
                </select>
              </div>
              <div class="space-y-1">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Lifetime XP</label>
                <input v-model.number="editProfileForm.lifetimeXP" type="number" step="0.01" class="input-field-dark font-mono" />
                <p class="text-[10px] text-on-surface-variant leading-relaxed">Drives auto tier-upgrade on future capped/voided game redeems -- edit this too if manually downgrading Tier above, or a future capped redeem may silently re-upgrade them.</p>
              </div>
              <div class="space-y-1">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Account Status</label>
                <select v-model="editProfileForm.status" class="input-field-dark bg-[#110e07]">
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="banned">Banned</option>
                </select>
              </div>
              <div class="space-y-1">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Reset Platform Password</label>
                <input v-model="editProfileForm.password" type="password" placeholder="8+ chars, a letter, a number, a symbol" class="input-field-dark" />
              </div>

              <div class="md:col-span-2 pt-4 flex flex-col sm:flex-row gap-3">
                <button type="submit" :disabled="savingProfile" class="flex-1 btn-primary py-3 rounded-xl font-bold uppercase flex items-center justify-center gap-2 cursor-pointer">
                  <span v-if="savingProfile" class="w-4 h-4 border-2 border-on-primary border-t-transparent rounded-full animate-spin"></span>
                  <span>{{ savingProfile ? 'Saving Changes...' : 'Save Profile Details' }}</span>
                </button>
                <button v-if="auth.hasPermission('deleteUsers')" type="button" @click="handleDeletePlayer" :disabled="deletingPlayer" class="px-6 bg-error hover:bg-error-container hover:text-on-error-container text-white py-3 rounded-xl font-bold uppercase transition-all flex items-center justify-center gap-1 cursor-pointer">
                  <span v-if="deletingPlayer" class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span class="material-symbols-outlined text-sm">delete</span>
                  <span>Delete Player Account</span>
                </button>
              </div>
            </form>
          </div>

          <!-- KYC Verification Details -- only once a submission has actually
               been approved; pending/rejected/never-submitted players have
               nothing verified to show here (the KYC tab elsewhere handles
               review of those). -->
          <div v-if="dossier.player.kycStatus === 'approved' && dossier.kycSubmission" class="glass p-6 rounded-2xl border border-outline-variant/30 shadow-md space-y-4">
            <h3 class="font-display font-bold text-lg text-on-surface flex items-center gap-2">
              <span class="material-symbols-outlined text-success">verified</span>
              KYC Verification Details
            </h3>
            <div class="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">Legal Name</p>
                <p class="text-on-surface font-semibold mt-0.5">{{ dossier.kycSubmission.legalFirstName }} {{ dossier.kycSubmission.legalMiddleName }} {{ dossier.kycSubmission.legalLastName }}</p>
              </div>
              <div>
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">Date of Birth</p>
                <p class="text-on-surface font-semibold mt-0.5">{{ formatDate(dossier.kycSubmission.dateOfBirth) }}</p>
              </div>
              <div>
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">Nationality</p>
                <p class="text-on-surface font-semibold mt-0.5">{{ dossier.kycSubmission.nationality || '—' }}</p>
              </div>
              <div>
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">Gender</p>
                <p class="text-on-surface font-semibold mt-0.5 capitalize">{{ dossier.kycSubmission.gender || 'Not specified' }}</p>
              </div>
              <div class="col-span-2">
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">Address</p>
                <p class="text-on-surface font-semibold mt-0.5">{{ dossier.kycSubmission.address?.street }}{{ dossier.kycSubmission.address?.apartmentUnit ? ', ' + dossier.kycSubmission.address.apartmentUnit : '' }}, {{ dossier.kycSubmission.address?.city }}, {{ dossier.kycSubmission.address?.state }} {{ dossier.kycSubmission.address?.zip }}, {{ dossier.kycSubmission.address?.country }}</p>
              </div>
              <div>
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">ID Type</p>
                <p class="text-on-surface font-semibold mt-0.5">{{ formatIdType(dossier.kycSubmission.idType) }}</p>
              </div>
              <div>
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px]">ID Number</p>
                <p class="text-on-surface font-semibold mt-0.5 font-mono">{{ dossier.kycSubmission.idNumber }}</p>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-4">
              <a v-if="dossier.kycSubmission.idFrontUrl" :href="dossier.kycSubmission.idFrontUrl" target="_blank" rel="noopener">
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px] mb-1">Front of ID</p>
                <img :src="dossier.kycSubmission.idFrontUrl" class="w-full h-32 object-cover rounded-xl border border-outline-variant/30 cursor-pointer hover:opacity-90" />
              </a>
              <a v-if="dossier.kycSubmission.idBackUrl" :href="dossier.kycSubmission.idBackUrl" target="_blank" rel="noopener">
                <p class="text-on-surface-variant uppercase tracking-wider font-bold text-[10px] mb-1">Back of ID</p>
                <img :src="dossier.kycSubmission.idBackUrl" class="w-full h-32 object-cover rounded-xl border border-outline-variant/30 cursor-pointer hover:opacity-90" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Game Account Edit Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showEditGameModal" @click.self="showEditGameModal = false" class="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-md p-md">
          <div class="bg-surface w-full max-w-md rounded-2xl border border-outline-variant/30 overflow-hidden shadow-2xl">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-lg text-primary flex items-center gap-sm">
                <span class="material-symbols-outlined">edit</span>
                <span>Edit Game Account Credentials</span>
              </h3>
              <button @click="showEditGameModal = false" class="cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <form @submit.prevent="updateGameAccount" class="p-lg space-y-md">
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Game System</label>
                <input :value="editGameForm.gameDisplayName" disabled readonly class="w-full bg-[#110e07]/40 border border-outline-variant/30 rounded-lg p-md text-xs text-on-surface-variant cursor-not-allowed outline-none font-bold" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Game Username</label>
                <input v-model="editGameForm.username" required class="input-field-dark" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Game Password</label>
                <input v-model="editGameForm.password" required class="input-field-dark" />
                <p class="text-[10px] text-on-surface-variant">Must be at least 7 characters, letters and numbers only.</p>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Game Balance ($)</label>
                <input v-model.number="editGameForm.balance" type="number" step="0.01" class="input-field-dark font-mono" />
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Account Status</label>
                <select v-model="editGameForm.status" class="input-field-dark bg-[#110e07]">
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Internal Notes</label>
                <textarea v-model="editGameForm.notes" rows="2" class="input-field-dark text-xs" placeholder="Add optional balance/playtime logs..."></textarea>
              </div>
              <div class="flex gap-md pt-md">
                <button type="button" @click="showEditGameModal = false" class="flex-1 bg-surface-container border border-outline-variant text-on-surface font-bold py-2 rounded-xl transition-all cursor-pointer">
                  Cancel
                </button>
                <button type="submit" :disabled="savingGameAccount" class="flex-1 bg-primary text-on-primary font-bold py-2 rounded-xl transition-all flex items-center justify-center gap-sm cursor-pointer shadow-gold-sm">
                  <span v-if="savingGameAccount" class="w-4 h-4 border-2 border-on-primary border-t-transparent rounded-full animate-spin"></span>
                  <span>Save changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Adjust Balance Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showBalanceAdjustModal" @click.self="showBalanceAdjustModal = false" class="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-md p-md">
          <div class="bg-surface w-full max-w-sm rounded-2xl border border-outline-variant/30 overflow-hidden shadow-2xl">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-lg text-primary flex items-center gap-sm">
                <span class="material-symbols-outlined">exposure</span>
                <span>Adjust {{ balanceAdjustForm.walletType === 'deposit' ? 'Cash' : 'Bonus' }} Balance</span>
              </h3>
              <button @click="showBalanceAdjustModal = false" class="cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <form @submit.prevent="submitBalanceAdjustment" class="p-lg space-y-md">
              <p class="text-xs text-on-surface-variant">
                Current balance: <span class="font-mono font-bold text-on-surface">${{ fmtMoney(balanceAdjustForm.walletType === 'deposit' ? dossier.player.depositBalance : dossier.player.bonusBalance) }}</span>
              </p>

              <div class="flex gap-sm">
                <button type="button" @click="balanceAdjustForm.direction = 'add'"
                  :class="balanceAdjustForm.direction === 'add' ? 'bg-primary text-on-primary shadow-gold-sm' : 'bg-surface-container border border-outline-variant text-on-surface-variant'"
                  class="flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-xs">
                  <span class="material-symbols-outlined text-sm">add</span> Add
                </button>
                <button type="button" @click="balanceAdjustForm.direction = 'subtract'"
                  :class="balanceAdjustForm.direction === 'subtract' ? 'bg-error text-white shadow-md' : 'bg-surface-container border border-outline-variant text-on-surface-variant'"
                  class="flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-xs">
                  <span class="material-symbols-outlined text-sm">remove</span> Subtract
                </button>
              </div>

              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Amount ($)</label>
                <input v-model.number="balanceAdjustForm.amount" type="number" step="0.01" min="0.01" required
                  class="input-field-dark font-mono font-bold" />
              </div>

              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Reason (optional)</label>
                <input v-model="balanceAdjustForm.reason" placeholder="e.g. Compensation for downtime" class="input-field-dark text-xs" />
              </div>

              <p class="text-[10px] text-on-surface-variant leading-relaxed">
                <template v-if="balanceAdjustForm.direction === 'add'">
                  The player will get a notification letting them know their balance was credited.
                </template>
                <template v-else>
                  The player will <strong class="text-on-surface">not</strong> be notified -- their balance just updates silently.
                </template>
              </p>

              <div class="flex gap-md pt-md">
                <button type="button" @click="showBalanceAdjustModal = false" class="flex-1 bg-surface-container border border-outline-variant text-on-surface font-bold py-2 rounded-xl transition-all cursor-pointer">
                  Cancel
                </button>
                <button type="submit" :disabled="savingBalanceAdjustment || !balanceAdjustForm.amount"
                  class="flex-1 font-bold py-2 rounded-xl transition-all flex items-center justify-center gap-sm cursor-pointer disabled:opacity-50"
                  :class="balanceAdjustForm.direction === 'add' ? 'bg-primary text-on-primary shadow-gold-sm' : 'bg-error text-white shadow-md'">
                  <span v-if="savingBalanceAdjustment" class="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></span>
                  <span>{{ balanceAdjustForm.direction === 'add' ? 'Add Funds' : 'Subtract Funds' }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Add Game Score Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showAddGameScoreModal" @click.self="showAddGameScoreModal = false" class="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-md p-md">
          <div class="bg-surface w-full max-w-sm rounded-2xl border border-outline-variant/30 overflow-hidden shadow-2xl">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-lg text-primary flex items-center gap-sm">
                <span class="material-symbols-outlined">add_circle</span>
                <span>Add Score to {{ addGameScoreForm.gameDisplayName }}</span>
              </h3>
              <button @click="showAddGameScoreModal = false" class="cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <form @submit.prevent="submitAddGameScore" class="p-lg space-y-md">
              <p class="text-xs text-on-surface-variant">
                Deposit wallet: <span class="font-mono font-bold text-on-surface">${{ fmtMoney(dossier.player.depositBalance) }}</span>
                &middot; Bonus wallet: <span class="font-mono font-bold text-on-surface">${{ fmtMoney(dossier.player.bonusBalance) }}</span>
              </p>

              <div class="flex gap-sm">
                <button type="button" @click="addGameScoreForm.walletType = 'deposit'"
                  :class="addGameScoreForm.walletType === 'deposit' ? 'bg-primary text-on-primary shadow-gold-sm' : 'bg-surface-container border border-outline-variant text-on-surface-variant'"
                  class="flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer">
                  Deposit Wallet
                </button>
                <button type="button" @click="addGameScoreForm.walletType = 'bonus'"
                  :class="addGameScoreForm.walletType === 'bonus' ? 'bg-secondary text-on-secondary shadow-md' : 'bg-surface-container border border-outline-variant text-on-surface-variant'"
                  class="flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer">
                  Bonus Wallet
                </button>
              </div>

              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Amount ($)</label>
                <input v-model.number="addGameScoreForm.amount" type="number" step="1"
                  :min="addGameScoreForm.walletType === 'deposit' ? 5 : 1" required
                  class="input-field-dark font-mono font-bold" />
                <p class="text-[10px] text-on-surface-variant">
                  Minimum {{ addGameScoreForm.walletType === 'deposit' ? '$5 from Deposit wallet' : '$1 from Bonus wallet' }}.
                </p>
              </div>

              <p class="text-[10px] text-on-surface-variant leading-relaxed">
                This pulls real funds from the player's {{ addGameScoreForm.walletType === 'deposit' ? 'Deposit' : 'Bonus' }} wallet and loads them onto the live game account, exactly like the player adding score themselves. They'll get a notification confirming it.
              </p>

              <div class="flex gap-md pt-md">
                <button type="button" @click="showAddGameScoreModal = false" class="flex-1 bg-surface-container border border-outline-variant text-on-surface font-bold py-2 rounded-xl transition-all cursor-pointer">
                  Cancel
                </button>
                <button type="submit" :disabled="savingAddGameScore || !addGameScoreForm.amount"
                  class="flex-1 bg-primary text-on-primary shadow-gold-sm font-bold py-2 rounded-xl transition-all flex items-center justify-center gap-sm cursor-pointer disabled:opacity-50">
                  <span v-if="savingAddGameScore" class="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></span>
                  <span>Add Score</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Grant Free Spins Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showGrantSpinsModal" @click.self="showGrantSpinsModal = false" class="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-md p-md">
          <div class="bg-surface w-full max-w-sm rounded-2xl border border-outline-variant/30 overflow-hidden shadow-2xl">
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-lg text-primary flex items-center gap-sm">
                <span class="material-symbols-outlined">casino</span>
                <span>Grant Free Spins</span>
              </h3>
              <button @click="showGrantSpinsModal = false" class="cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <form @submit.prevent="submitGrantSpins" class="p-lg space-y-md">
              <p class="text-xs text-on-surface-variant">
                Currently banked: <span class="font-mono font-bold text-on-surface">{{ dossier.player.spinsAvailable || 0 }} spin{{ (dossier.player.spinsAvailable || 0) === 1 ? '' : 's' }}</span>
              </p>

              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Spins to Grant</label>
                <input v-model.number="grantSpinsForm.amount" type="number" step="1" min="1" required
                  class="input-field-dark font-mono font-bold" />
              </div>

              <div class="space-y-xs">
                <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider block">Reason (optional)</label>
                <input v-model="grantSpinsForm.reason" placeholder="e.g. Compensation for downtime" class="input-field-dark text-xs" />
              </div>

              <p class="text-[10px] text-on-surface-variant leading-relaxed">
                The player will get a notification letting them know they've been granted free spin(s).
              </p>

              <div class="flex gap-md pt-md">
                <button type="button" @click="showGrantSpinsModal = false" class="flex-1 bg-surface-container border border-outline-variant text-on-surface font-bold py-2 rounded-xl transition-all cursor-pointer">
                  Cancel
                </button>
                <button type="submit" :disabled="savingGrantSpins || !grantSpinsForm.amount"
                  class="flex-1 bg-primary text-on-primary shadow-gold-sm font-bold py-2 rounded-xl transition-all flex items-center justify-center gap-sm cursor-pointer disabled:opacity-50">
                  <span v-if="savingGrantSpins" class="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></span>
                  <span>Grant Spins</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Custom Theme Confirmation Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showConfirmModal" @click.self="cancelConfirm" class="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 backdrop-blur-sm p-md animate-fade-in text-on-surface">
          <div class="bg-surface w-full max-w-sm rounded-2xl border border-outline-variant/30 overflow-hidden shadow-2xl p-6 space-y-4">
            <div class="flex items-center gap-3">
              <span class="material-symbols-outlined text-4xl" :class="confirmType === 'danger' ? 'text-error animate-pulse' : 'text-primary'">
                {{ confirmType === 'danger' ? 'warning' : 'help' }}
              </span>
              <div>
                <h3 class="font-display font-semibold text-lg text-on-surface">{{ confirmTitle }}</h3>
              </div>
            </div>
            
            <p class="text-xs text-on-surface-variant leading-relaxed">
              {{ confirmMessage }}
            </p>

            <div class="flex gap-3 pt-2">
              <button type="button" @click="cancelConfirm" class="flex-1 bg-surface-container border border-outline-variant hover:border-outline text-on-surface text-xs font-bold py-2.5 rounded-xl transition-all cursor-pointer">
                Cancel
              </button>
              <button type="button" @click="executeConfirm" class="flex-1 text-xs font-bold py-2.5 rounded-xl transition-all cursor-pointer shadow-md"
                :class="confirmType === 'danger' ? 'bg-error text-white hover:bg-error-container' : 'bg-primary text-on-primary hover:bg-primary/95'">
                Confirm
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </AppLayout>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import { ADMIN_TIMEZONE } from '@/utils/timezone'

const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()

// Custom Confirmation States
const showConfirmModal = ref(false)
const confirmTitle = ref('')
const confirmMessage = ref('')
const confirmType = ref('warning')
let confirmCallback = null

function triggerConfirm({ title, message, type = 'warning', onConfirm }) {
  confirmTitle.value = title
  confirmMessage.value = message
  confirmType.value = type
  confirmCallback = onConfirm
  showConfirmModal.value = true
}

function cancelConfirm() {
  showConfirmModal.value = false
  confirmCallback = null
}

function executeConfirm() {
  showConfirmModal.value = false
  if (confirmCallback) {
    confirmCallback()
  }
}

// View State
const loadingDossier = ref(true)
const activeTab = ref('games')
const dossier = ref({
  player: null,
  gameAccounts: [],
  transactions: [],
  deposits: [],
  withdrawals: []
})

const tabs = [
  { id: 'games', label: 'Game Accounts', icon: 'sports_esports' },
  { id: 'transactions', label: 'Wallet Transactions', icon: 'account_balance_wallet' },
  { id: 'gamelogs', label: 'Game Logs', icon: 'receipt_long' },
  { id: 'profile', label: 'Profile & Settings', icon: 'settings' }
]

// Edit Profile Form State
const savingProfile = ref(false)
const editProfileForm = ref({
  vipTier: 'bronze',
  lifetimeXP: 0,
  status: 'active',
  password: ''
})

// Delete Player State
const deletingPlayer = ref(false)

// Game Account Addition State
const showAddGameAccount = ref(false)
const creatingGameAccount = ref(false)
const newGameForm = ref({
  gameName: 'fire_kirin'
})

// Only games the player doesn't already have a credential for -- creating
const gameCatalog = [
  { id: 'fire_kirin', name: 'Fire Kirin' },
  { id: 'orion_stars', name: 'Orion Stars' },
  { id: 'juwa', name: 'Juwa' },
  { id: 'juwa_2', name: 'Juwa 2.0' },
  { id: 'game_vault', name: 'Game Vault' },
  { id: 'vegas_sweep', name: 'Vegas Sweep' },
  { id: 'panda_masters', name: 'Panda Masters' },
  { id: 'golden_treasure', name: 'Golden Treasure' },
  { id: 'vblink', name: 'Vblink' },
  { id: 'milkyway', name: 'Milky Way' },
  { id: 'ultra_panda', name: 'Ultra Panda' },
  { id: 'egame', name: 'Egame' },
  { id: 'cash_machine', name: 'Cash Machine' },
  { id: 'game_room', name: 'Game Room' },
  { id: 'dragon_fury', name: 'Dragon Fury' },
  { id: 'ultra_thunder', name: 'Ultra Thunder' },
  { id: 'royal_treasure', name: 'Royal Treasure' },
  { id: 'noble_777', name: 'Noble 777' },
  { id: 'mr_all_in_one', name: 'MRALLINONE' },
  { id: 'mafia_panda', name: 'MAFIA Panda' },
  { id: 'lucky_stars', name: 'Lucky Stars' },
  { id: 'yolo_777', name: 'Yolo 777' },
  { id: 'blue_dragon', name: 'Blue Dragon' }
]

// Only games the player doesn't already have a credential for -- creating
// a second account for the same game is rejected server-side anyway (see
// routes/admin.js), so there's no point offering it here.
const availableGameCatalog = computed(() => {
  const registered = new Set((dossier.value.gameAccounts || []).map(a => a.gameName))
  return gameCatalog.filter(g => !registered.has(g.id))
})

// Game Account Editing State
const showEditGameModal = ref(false)
const savingGameAccount = ref(false)
const editGameForm = ref({
  id: '',
  gameDisplayName: '',
  username: '',
  password: '',
  balance: 0,
  status: 'active',
  notes: ''
})

// Adjust Balance (add/subtract) State
const showBalanceAdjustModal = ref(false)
const savingBalanceAdjustment = ref(false)
const balanceAdjustForm = ref({
  walletType: 'deposit',
  direction: 'add',
  amount: null,
  reason: ''
})

function openBalanceAdjustModal(walletType) {
  balanceAdjustForm.value = { walletType, direction: 'add', amount: null, reason: '' }
  showBalanceAdjustModal.value = true
}

async function submitBalanceAdjustment() {
  if (!balanceAdjustForm.value.amount || balanceAdjustForm.value.amount <= 0) return
  savingBalanceAdjustment.value = true
  try {
    const userId = dossier.value.player._id
    const { data } = await api.post(`/admin/players/${userId}/balance-adjustment`, balanceAdjustForm.value)
    dossier.value.player.depositBalance = data.data.depositBalance
    dossier.value.player.bonusBalance = data.data.bonusBalance
    showBalanceAdjustModal.value = false
    ui.success(
      balanceAdjustForm.value.direction === 'add'
        ? `$${balanceAdjustForm.value.amount.toFixed(2)} added to player's balance.`
        : `$${balanceAdjustForm.value.amount.toFixed(2)} subtracted from player's balance.`
    )
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to adjust balance.')
  } finally {
    savingBalanceAdjustment.value = false
  }
}

// Add Game Score State -- lets an admin credit a game account with score
// pulled from the player's own deposit/bonus wallet, mirroring the player's
// own Add Score action, for when a player asks for this over chat support.
const showAddGameScoreModal = ref(false)
const savingAddGameScore = ref(false)
const addGameScoreForm = ref({ accountId: '', gameDisplayName: '', walletType: 'deposit', amount: null })

function openAddGameScore(acc) {
  if (acc.balance >= 1) {
    ui.error(`This account's score ($${fmtMoney(acc.balance)}) must be less than $1 before adding new score.`)
    return
  }
  addGameScoreForm.value = {
    accountId: acc._id,
    gameDisplayName: acc.gameDisplayName,
    walletType: dossier.value.player.depositBalance >= 5 ? 'deposit' : 'bonus',
    amount: null
  }
  showAddGameScoreModal.value = true
}

async function submitAddGameScore() {
  if (!addGameScoreForm.value.amount || addGameScoreForm.value.amount <= 0) return
  savingAddGameScore.value = true
  try {
    const userId = dossier.value.player._id
    const { data } = await api.post(
      `/admin/players/${userId}/game-accounts/${addGameScoreForm.value.accountId}/add-score`,
      { amount: addGameScoreForm.value.amount, walletType: addGameScoreForm.value.walletType }
    )
    const accIdx = dossier.value.gameAccounts.findIndex(a => a._id === addGameScoreForm.value.accountId)
    if (accIdx !== -1) dossier.value.gameAccounts[accIdx] = { ...data.data.account, showPass: false, showBalance: true, syncingBalance: false }
    dossier.value.player.depositBalance = data.data.userBalances.depositBalance
    dossier.value.player.bonusBalance = data.data.userBalances.bonusBalance
    showAddGameScoreModal.value = false
    ui.success(`$${addGameScoreForm.value.amount} added to ${addGameScoreForm.value.gameDisplayName}.`)
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to add score.')
  } finally {
    savingAddGameScore.value = false
  }
}

function confirmWithdrawGameScore(acc) {
  triggerConfirm({
    title: 'Redeem Game Score',
    message: `Redeem the full current score from ${acc.gameDisplayName} back to this player's Deposit wallet? The real-time game balance will be synced and any tier caps/fees applied automatically, same as if the player redeemed it themselves.`,
    type: 'warning',
    onConfirm: () => withdrawGameScore(acc)
  })
}

async function withdrawGameScore(acc) {
  try {
    const userId = dossier.value.player._id
    const { data } = await api.post(
      `/admin/players/${userId}/game-accounts/${acc._id}/withdraw-score`,
      { amount: acc.balance }
    )
    const accIdx = dossier.value.gameAccounts.findIndex(a => a._id === acc._id)
    if (accIdx !== -1) dossier.value.gameAccounts[accIdx] = { ...data.data.account, showPass: false, showBalance: true, syncingBalance: false }
    dossier.value.player.depositBalance = data.data.userBalances.depositBalance
    dossier.value.player.bonusBalance = data.data.userBalances.bonusBalance
    ui.success(`Redeemed $${data.data.creditAmount} to the player's Deposit wallet.`)
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to withdraw score.')
  }
}

// Grant Free Spins State
const showGrantSpinsModal = ref(false)
const savingGrantSpins = ref(false)
const grantSpinsForm = ref({ amount: 1, reason: '' })

function openGrantSpinsModal() {
  grantSpinsForm.value = { amount: 1, reason: '' }
  showGrantSpinsModal.value = true
}

async function submitGrantSpins() {
  if (!grantSpinsForm.value.amount || grantSpinsForm.value.amount <= 0) return
  savingGrantSpins.value = true
  try {
    const userId = dossier.value.player._id
    const { data } = await api.post(`/admin/players/${userId}/grant-spins`, grantSpinsForm.value)
    dossier.value.player.spinsAvailable = data.data.spinsAvailable
    showGrantSpinsModal.value = false
    ui.success(`${grantSpinsForm.value.amount} free spin${grantSpinsForm.value.amount === 1 ? '' : 's'} granted to player.`)
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to grant spins.')
  } finally {
    savingGrantSpins.value = false
  }
}

// --- GAME LOGS (per-game score transfers, wins/losses, admin adjustments) ---
const gameLogTypeFilter = ref('')

// ScoreTransaction.type covers both game-account activity (deposit/withdrawal/
// win/loss) and wallet-level events that don't touch a game account at all
// (deposit_bonus, referral_bonus) -- dropdown options are built from what the
// player's own records actually contain rather than the full enum, so the
// filter never offers a type this player has zero rows for.
const gameLogTypes = computed(() => {
  const seen = new Set((dossier.value.transactions || []).map(tx => tx.type))
  return Array.from(seen)
})

const filteredGameLogs = computed(() => {
  const all = dossier.value.transactions || []
  if (!gameLogTypeFilter.value) return all
  return all.filter(tx => tx.type === gameLogTypeFilter.value)
})

function gameLabelFor(tx) {
  if (!tx.gameName) return '--'
  const acc = dossier.value.gameAccounts?.find(a => a.gameName === tx.gameName)
  return acc?.gameDisplayName || tx.gameName
}

// Icon names are limited to the self-hosted Material Symbols subset
// (admin/public/fonts/material-symbols-outlined.woff2) -- a ligature that
// isn't in that subset silently falls back to rendering as literal text
// (e.g. "trending_down"/"remove_circle" are NOT in the subset, unlike
// "trending_up"/"add_circle"). Only icons already used elsewhere in this
// codebase are safe to reuse here without regenerating the font file.
const TX_META = {
  deposit:         { label: 'Transfer to Game', icon: 'arrow_upward',     class: 'text-secondary' },
  withdrawal:      { label: 'Redeem from Game', icon: 'arrow_downward',   class: 'text-primary' },
  win:             { label: 'Win',              icon: 'trending_up',     class: 'text-success' },
  loss:            { label: 'Loss',             icon: 'arrow_circle_down', class: 'text-error' },
  bonus:           { label: 'Bonus',            icon: 'redeem',          class: 'text-tertiary' },
  spin_reward:     { label: 'Spin Reward',      icon: 'casino',          class: 'text-tertiary' },
  admin_credit:    { label: 'Admin Credit',     icon: 'add_circle',      class: 'text-success' },
  admin_debit:     { label: 'Admin Debit',      icon: 'remove',          class: 'text-error' },
  deposit_bonus:   { label: 'Deposit Bonus',    icon: 'redeem',          class: 'text-tertiary' },
  referral_bonus:  { label: 'Referral Bonus',   icon: 'redeem',          class: 'text-tertiary' }
}

function txMeta(type) {
  return TX_META[type] || { label: type, icon: 'receipt_long', class: 'text-on-surface-variant' }
}

// --- REAL-TIME WALLET METRICS COMPUTED ---
const walletMetrics = computed(() => {
  const approvedDeposits = dossier.value.deposits?.filter(d => d.status === 'approved') || []
  const approvedWithdrawals = dossier.value.withdrawals?.filter(w => w.status === 'approved') || []

  // 1. Total deposits
  const totalDeposits = approvedDeposits.reduce((sum, d) => sum + d.amount, 0)

  // 2. Total withdrawals
  const totalWithdrawals = approvedWithdrawals.reduce((sum, w) => sum + w.amount, 0)

  // 3. Last withdrawal
  let lastWithdrawal = null
  let lastWithdrawalFormatted = 'None'
  if (approvedWithdrawals.length > 0) {
    // Already sorted by createdAt: -1 in database/fetched data
    lastWithdrawal = approvedWithdrawals[0]
    lastWithdrawalFormatted = `${formatDateShort(lastWithdrawal.createdAt)} - $${fmtMoney(lastWithdrawal.amount)}`
  }

  // 4. Deposit after last withdrawal
  let depositAfterLastWithdrawal = 0
  if (lastWithdrawal) {
    const lastWithdrawalTime = new Date(lastWithdrawal.createdAt).getTime()
    const matchingDeposits = approvedDeposits.filter(d => new Date(d.createdAt).getTime() > lastWithdrawalTime)
    depositAfterLastWithdrawal = matchingDeposits.reduce((sum, d) => sum + d.amount, 0)
  } else {
    // If no withdrawals, it is the sum of all deposits
    depositAfterLastWithdrawal = totalDeposits
  }

  return {
    totalDeposits,
    totalWithdrawals,
    lastWithdrawalFormatted,
    depositAfterLastWithdrawal
  }
})

// Methods
async function fetchPlayerDossier() {
  loadingDossier.value = true
  const userId = route.params.id
  try {
    const { data } = await api.get(`/admin/players/${userId}`)
    // Ensure reactivity with showPass properties
    const resData = data.data
    if (resData.gameAccounts) {
      resData.gameAccounts = resData.gameAccounts.map(acc => ({
        ...acc,
        showPass: false,
        // Score isn't shown by default -- the dossier fetch above is a plain
        // DB read with no live sync, so acc.balance here can be stale. The
        // eye button below fetches the real number on demand instead.
        showBalance: false,
        syncingBalance: false
      }))
    }
    dossier.value = resData

    // Populate profile form
    if (dossier.value.player) {
      editProfileForm.value = {
        vipTier: dossier.value.player.vipTier || 'bronze',
        lifetimeXP: dossier.value.player.lifetimeXP || 0,
        status: dossier.value.player.status || 'active',
        password: ''
      }
    }
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to retrieve player dossier details.')
  } finally {
    loadingDossier.value = false
  }
}

onMounted(() => {
  fetchPlayerDossier()
  startBalancePolling()
  document.addEventListener('visibilitychange', handleBalanceVisibility)
})

onUnmounted(() => {
  stopBalancePolling()
  document.removeEventListener('visibilitychange', handleBalanceVisibility)
})

// Cash/bonus balance and free spins can change from elsewhere (the player
// depositing, redeeming in-game, a spin reward, another admin's action)
// while this dossier is sitting open -- poll the three headline numbers
// lightly instead of making the admin refresh the page to see them update.
const balancePollInterval = ref(null)
let isBalancePolling = false

function startBalancePolling() {
  stopBalancePolling()
  balancePollInterval.value = setInterval(async () => {
    if (isBalancePolling || document.hidden || !dossier.value.player) return
    isBalancePolling = true
    try {
      const { data } = await api.get(`/admin/players/${dossier.value.player._id}/live-balances`)
      dossier.value.player.depositBalance = data.data.depositBalance
      dossier.value.player.bonusBalance = data.data.bonusBalance
      dossier.value.player.spinsAvailable = data.data.spinsAvailable
    } catch {
      // Silent -- this is a background refresh, not a user-initiated action.
    } finally {
      isBalancePolling = false
    }
  }, 10000)
}

function stopBalancePolling() {
  if (balancePollInterval.value) {
    clearInterval(balancePollInterval.value)
    balancePollInterval.value = null
  }
}

function handleBalanceVisibility() {
  if (document.hidden) stopBalancePolling()
  else startBalancePolling()
}

// Update profile details
async function updatePlayerProfile() {
  savingProfile.value = true
  try {
    const userId = dossier.value.player._id
    const { data } = await api.patch(`/admin/players/${userId}`, editProfileForm.value)
    dossier.value.player = data.data
    editProfileForm.value.password = ''
    ui.success('Player profile details updated successfully!')
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to update player profile details.')
  } finally {
    savingProfile.value = false
  }
}

// Delete Player
function handleDeletePlayer() {
  triggerConfirm({
    title: 'Delete Player Account',
    message: 'WARNING: Are you absolutely sure you want to permanently delete this player account and all their registered game credentials? This action is irreversible.',
    type: 'danger',
    onConfirm: async () => {
      deletingPlayer.value = true
      try {
        const userId = dossier.value.player._id
        await api.delete(`/admin/players/${userId}`)
        ui.success('Player account and associated credentials successfully deleted.')
        router.push('/players')
      } catch (error) {
        ui.error(error.response?.data?.message || 'Failed to delete player account.')
      } finally {
        deletingPlayer.value = false
      }
    }
  })
}

function openAddGameAccount() {
  newGameForm.value.gameName = availableGameCatalog.value[0]?.id
  showAddGameAccount.value = true
}

// Add Game Account
async function createGameAccount() {
  creatingGameAccount.value = true
  try {
    const userId = dossier.value.player._id
    const payload = {
      gameName: newGameForm.value.gameName,
      gameDisplayName: gameCatalog.find(g => g.id === newGameForm.value.gameName)?.name || 'External System',
      autoGenerate: true
    }
    const { data } = await api.post(`/admin/players/${userId}/game-accounts`, payload)
    dossier.value.gameAccounts.unshift({ ...data.data, showPass: false, showBalance: false, syncingBalance: false })
    showAddGameAccount.value = false
    newGameForm.value.gameName = availableGameCatalog.value[0]?.id
    ui.success('Game account created and registered with the vendor!')
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to register game credentials.')
  } finally {
    creatingGameAccount.value = false
  }
}

// Fetches the real live score from the game vendor on demand -- the
// dossier's own list is a plain DB read with no sync, so this is the only
// place that actually asks the vendor for the current truth. Shared by the
// eye-reveal button and by openEditGameAccount below (so an admin editing a
// balance is always working from a fresh number, not a stale cached one).
async function syncGameAccountBalance(acc) {
  acc.syncingBalance = true
  try {
    const userId = dossier.value.player._id
    const { data } = await api.get(`/admin/players/${userId}/game-accounts/${acc._id}/sync`)
    Object.assign(acc, data.data)
    return data.data
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to fetch live score.')
    return null
  } finally {
    acc.syncingBalance = false
  }
}

async function revealGameAccountBalance(acc) {
  if (acc.showBalance) {
    acc.showBalance = false
    return
  }
  await syncGameAccountBalance(acc)
  acc.showBalance = true
}

// Edit Game Account
async function openEditGameAccount(acc) {
  const fresh = await syncGameAccountBalance(acc)
  editGameForm.value = {
    id: acc._id,
    gameDisplayName: acc.gameDisplayName,
    username: acc.username,
    password: acc.password,
    balance: (fresh || acc).balance || 0,
    status: acc.status || 'active',
    notes: acc.notes || ''
  }
  showEditGameModal.value = true
}

async function updateGameAccount() {
  savingGameAccount.value = true
  try {
    const userId = dossier.value.player._id
    const accountId = editGameForm.value.id
    const { data } = await api.patch(`/admin/players/${userId}/game-accounts/${accountId}`, editGameForm.value)

    const index = dossier.value.gameAccounts.findIndex(a => a._id === accountId)
    if (index !== -1) {
      dossier.value.gameAccounts[index] = { ...data.data, showPass: false, showBalance: true, syncingBalance: false }
    }
    showEditGameModal.value = false
    ui.success('Game account credentials saved successfully!')
  } catch (error) {
    ui.error(error.response?.data?.message || 'Failed to save game account credentials.')
  } finally {
    savingGameAccount.value = false
  }
}

// Delete Game Account
function deleteGameAccount(accountId) {
  triggerConfirm({
    title: 'Delete Game Account',
    message: 'Are you sure you want to permanently delete this game account? This will clear all configuration and connection details for this system.',
    type: 'danger',
    onConfirm: async () => {
      try {
        const userId = dossier.value.player._id
        await api.delete(`/admin/players/${userId}/game-accounts/${accountId}`)
        dossier.value.gameAccounts = dossier.value.gameAccounts.filter(a => a._id !== accountId)
        ui.success('Game account credentials removed successfully.')
      } catch (error) {
        ui.error(error.response?.data?.message || 'Failed to remove game account.')
      }
    }
  })
}

// Helpers
function getStatusClass(status) {
  if (status === 'active' || status === 'approved') return 'bg-success/20 text-success'
  if (status === 'pending') return 'bg-warning/20 text-warning'
  return 'bg-error/20 text-error'
}

function getKycBadgeClass(kycStatus) {
  if (kycStatus === 'approved') return 'bg-success/20 text-success'
  if (kycStatus === 'pending') return 'bg-warning/20 text-warning'
  if (kycStatus === 'rejected') return 'bg-error/20 text-error'
  return 'bg-surface-container-highest text-on-surface-variant'
}

function getKycBadgeLabel(kycStatus) {
  if (kycStatus === 'approved') return 'KYC Verified'
  if (kycStatus === 'pending') return 'KYC Pending'
  if (kycStatus === 'rejected') return 'KYC Rejected'
  return 'KYC Unverified'
}

function fmtMoney(v = 0) {
  return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Formatting dates
function formatDate(dateStr) {
  if (!dateStr) return 'N/A'
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: ADMIN_TIMEZONE
  })
}

const KYC_ID_TYPE_LABELS = { passport: 'Passport', national_id: 'National ID', drivers_license: "Driver's License" }
function formatIdType(type) {
  return KYC_ID_TYPE_LABELS[type] || type
}

function formatDateShort(dateStr) {
  if (!dateStr) return 'N/A'
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: ADMIN_TIMEZONE
  })
}

function copy(text) {
  navigator.clipboard.writeText(text)
    .then(() => ui.success('Copied to clipboard!'))
    .catch(() => ui.error('Failed to copy.'))
}
</script>

<style scoped>
.glass {
  background: rgba(30, 26, 17, 0.45);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 215, 0, 0.08);
}
.input-field-dark {
  width: 100%;
  background: #110e07;
  border: 1px solid rgba(255, 215, 0, 0.15);
  border-radius: 8px;
  padding: 12px;
  color: #fff;
  outline: none;
  transition: all 0.2s;
  font-size: 0.875rem;
}
.input-field-dark:focus {
  border-color: var(--color-primary, #ffd700);
  box-shadow: 0 0 8px rgba(255, 215, 0, 0.15);
}
.badge-vip {
  background: linear-gradient(135deg, #ffd700 0%, #b8860b 100%);
  color: #000;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 4px;
  letter-spacing: 0.05em;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.25);
}
</style>
