<template>
  <div class="min-h-screen bg-background pb-20 md:pb-0">
    <TopNav />
    <SideNav />
    <main class="md:ml-64 min-h-screen flex flex-col pt-[calc(5rem+var(--install-banner-h))]">
      <!-- Under Update: the whole interactive page (play links, account
           creation, balance management) is blocked -- vendor maintenance
           means nothing here would actually work right now. -->
      <section v-if="game?.underUpdate" class="px-margin-mobile md:px-margin-desktop py-3xl max-w-3xl mx-auto w-full text-center">
        <div v-if="getGameCover(game.id)" class="w-32 md:w-40 aspect-[143/209] rounded-2xl overflow-hidden shadow-gold border border-primary/30 mx-auto mb-lg bg-[#171324] relative">
          <img :src="getGameCover(game.id)" class="absolute inset-0 w-full h-full object-cover grayscale opacity-60" />
        </div>
        <span v-else class="material-symbols-outlined text-primary text-6xl block mb-lg">build</span>
        <h2 class="font-display font-extrabold text-3xl md:text-5xl text-on-surface mb-md">{{ game?.displayName }} is Under Update</h2>
        <p class="text-on-surface-variant text-base md:text-lg leading-relaxed mb-xl">
          This game is currently being updated by the provider and is temporarily unavailable. Please try again later, or pick another game below.
        </p>
        <router-link to="/games" class="btn-primary inline-flex items-center gap-2 shadow-gold no-underline">
          <span class="material-symbols-outlined text-sm">sports_esports</span>
          BROWSE OTHER GAMES
        </router-link>
      </section>

      <template v-else>
      <!-- Hero -->
      <section class="relative w-full overflow-hidden sm:h-[60vh] sm:min-h-[420px]">
        <div class="absolute inset-0 z-0 bg-[#11091c]">
          <div v-if="game && getGameCover(game.id)" class="absolute inset-0 bg-cover bg-center opacity-25 blur-md scale-105"
            :style="`background-image: url(${getGameCover(game.id, 60)})`"></div>
          <div v-else class="absolute inset-0"
            :style="`background: linear-gradient(135deg, ${game?.color1 || '#1a0a2e'} 0%, ${game?.color2 || '#2d1144'} 100%)`"></div>
        </div>
        <div class="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent z-[1]"></div>
        <div class="absolute inset-0 bg-gradient-to-r from-background via-transparent to-transparent z-[1]"></div>

        <div class="relative z-10 flex flex-col items-center justify-center pt-xl sm:pt-0 sm:h-full sm:flex-row sm:items-end sm:justify-start px-margin-mobile md:px-margin-desktop pb-md sm:pb-xl max-w-7xl mx-auto w-full">
          <!-- Game Cover Card on Left -->
          <div v-if="game && getGameCover(game.id)" class="w-48 sm:w-44 md:w-56 aspect-[143/209] rounded-2xl overflow-hidden shadow-gold border border-primary/30 mb-lg sm:mb-0 sm:mr-xl flex-shrink-0 transform hover:scale-102 transition-transform duration-300 bg-[#171324] z-10 relative">
            <img :src="getGameCover(game.id)" fetchpriority="high" class="absolute inset-0 w-full h-full object-cover" />
          </div>

          <div class="flex flex-col items-center text-center sm:items-start sm:text-left sm:flex-grow sm:justify-end z-10">
            <div class="flex items-center gap-sm mb-md flex-wrap">
              <span class="bg-primary text-on-primary text-xs px-2 py-0.5 rounded-full font-bold" v-if="game?.hot">HOT</span>
              <span class="bg-secondary-container text-white text-xs px-2 py-0.5 rounded-full" v-if="game?.category">{{ game?.category }}</span>
            </div>
            <h2 class="font-display font-extrabold text-3xl sm:text-5xl md:text-8xl text-white mb-lg tracking-tighter leading-tight">
              {{ game?.displayName }}
            </h2>

            <div class="flex flex-wrap gap-xs sm:gap-md">
              <!-- 4 Button Row under game name -->
              <!-- Each link only shows up if the admin actually configured it,
                   AND only once the player has an active game account here --
                   no point sending someone to download/launch a game they
                   haven't even created login credentials for yet. -->
              <!-- Web Play -->
              <a v-if="myAccount && game?.webLink" :href="externalHref(game.webLink)" target="_blank" @click="handlePlayLink($event, game.webLink)"
                class="btn-primary text-xs py-2 px-4 sm:text-base sm:py-3 sm:px-6 md:text-xl md:py-4 md:px-10 flex items-center gap-2 shadow-gold no-underline">
                <span class="material-symbols-outlined text-sm sm:text-base md:text-lg">language</span>
                PLAY WEB
              </a>
              <!-- Android Download -->
              <a v-if="myAccount && game?.androidLink" :href="externalHref(game.androidLink)" target="_blank" @click="handlePlayLink($event, game.androidLink)"
                class="btn-secondary text-xs py-2 px-4 sm:text-base sm:py-3 sm:px-6 md:text-xl md:py-4 md:px-10 flex items-center gap-2 bg-[#1a2e0a] border border-[#334411] text-[#b4ffab] no-underline rounded-xl active:scale-95 transition-transform hover:brightness-110">
                <span class="material-symbols-outlined text-sm sm:text-base md:text-lg">android</span>
                ANDROID
              </a>
              <!-- iOS App Store -->
              <a v-if="myAccount && game?.iosLink" :href="externalHref(game.iosLink)" target="_blank" @click="handlePlayLink($event, game.iosLink)"
                class="btn-ghost text-xs py-2 px-4 sm:text-base sm:py-3 sm:px-6 md:text-xl md:py-4 md:px-10 flex items-center gap-2 bg-[#1a0a2e] border border-[#221144] text-[#d7a8ff] no-underline rounded-xl active:scale-95 transition-transform hover:brightness-110">
                <span class="material-symbols-outlined text-sm sm:text-base md:text-lg">phone_iphone</span>
                IOS
              </a>

              <!-- Create Account or Account Connected Status -->
              <button v-if="!myAccount" @click="handleCreateAccountClick" :disabled="creatingAccount"
                class="btn-ghost text-xs py-2 px-4 sm:text-base sm:py-3 sm:px-6 md:text-xl md:py-4 md:px-10 border border-primary/50 text-primary hover:bg-primary/10 transition-colors rounded-xl flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed">
                <LoadingSpinner v-if="creatingAccount" size="sm" color="currentColor" />
                <span>{{ creatingAccount ? 'CREATING...' : 'CREATE ACCOUNT' }}</span>
              </button>
              <div v-else class="flex items-center gap-2 bg-[#112415] border border-[#1b4421] text-[#7bff92] px-4 py-2 sm:px-6 sm:py-4 rounded-xl text-sm sm:text-lg font-bold">
                <span class="material-symbols-outlined text-sm sm:text-base">check_circle</span>
                ACCOUNT LINKED
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Content Grid -->
      <section class="px-margin-mobile md:px-margin-desktop pt-lg sm:pt-xl pb-xl max-w-7xl mx-auto w-full">
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-xl">
          <!-- Left -->
          <div class="lg:col-span-2 space-y-lg">

            <!-- Premium Active Game Session Credentials & Balance Card -->
            <div v-if="myAccount" class="bg-surface-container-low rounded-2xl border border-primary/20 shadow-xl relative overflow-hidden glass p-lg space-y-lg transition-all hover:border-primary/40 duration-300">
              <!-- Top Header -->
              <div class="flex justify-between items-center pb-md border-b border-outline-variant/30">
                <div class="flex items-center gap-sm">
                  <div class="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
                    <span class="material-symbols-outlined text-primary text-xl">sports_esports</span>
                  </div>
                  <div>
                    <h3 class="font-display font-bold text-xl text-white">Active Game Account</h3>
                    <p class="text-xs text-on-surface-variant flex items-center gap-1">
                      <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      {{ myAccount.gameDisplayName }} Live Synchronized Profile
                    </p>
                  </div>
                </div>
              </div>

              <!-- Main Stats & Info Row -->
              <div class="grid grid-cols-1 md:grid-cols-3 gap-md">
                <!-- Credentials Column -->
                <div class="md:col-span-2 bg-[#171324] rounded-xl p-md border border-outline-variant/25 flex flex-col justify-between space-y-sm">
                  <div>
                    <p class="text-[10px] font-bold tracking-widest text-primary uppercase mb-sm">Game Credentials</p>
                    
                    <!-- Username -->
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between py-2 border-b border-outline-variant/15 gap-1 sm:gap-0">
                      <div class="flex items-center gap-xs">
                        <span class="material-symbols-outlined text-xs text-on-surface-variant">person</span>
                        <span class="text-xs text-on-surface-variant font-medium">Username:</span>
                      </div>
                      <div class="flex items-center gap-xs justify-between sm:justify-end">
                        <span class="font-mono text-sm font-bold text-white pr-sm select-all">{{ myAccount.username }}</span>
                        <button @click="copyToClipboard(myAccount.username)" class="text-primary hover:text-white transition-colors cursor-pointer bg-transparent border-0 flex items-center" title="Copy Username">
                          <span class="material-symbols-outlined text-sm">content_copy</span>
                        </button>
                      </div>
                    </div>

                    <!-- Password -->
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between py-2 border-b border-outline-variant/15 gap-1 sm:gap-0">
                      <div class="flex items-center gap-xs">
                        <span class="material-symbols-outlined text-xs text-on-surface-variant">vpn_key</span>
                        <span class="text-xs text-on-surface-variant font-medium">Password:</span>
                      </div>
                      <div class="flex items-center gap-xs justify-between sm:justify-end">
                        <span class="font-mono text-sm font-bold text-white pr-sm select-all">
                          {{ passwordVisible ? myAccount.password : '••••••••••' }}
                        </span>
                        <div class="flex items-center gap-xs">
                          <button @click="passwordVisible = !passwordVisible" class="text-on-surface-variant hover:text-white transition-colors mr-sm cursor-pointer bg-transparent border-0 flex items-center animate-fade-in" :title="passwordVisible ? 'Hide Password' : 'Show Password'">
                            <span class="material-symbols-outlined text-sm">{{ passwordVisible ? 'visibility_off' : 'visibility' }}</span>
                          </button>
                          <button @click="copyToClipboard(myAccount.password)" class="text-primary hover:text-white transition-colors cursor-pointer bg-transparent border-0 flex items-center" title="Copy Password">
                            <span class="material-symbols-outlined text-sm">content_copy</span>
                          </button>
                        </div>
                      </div>
                    </div>

                  </div>

                  <!-- Reset password button inside credentials card -->
                  <div class="mt-sm mb-xs">
                    <button @click="openResetPasswordModal" class="w-full bg-surface-container border border-outline-variant/30 hover:border-primary/50 hover:text-primary text-on-surface text-xs font-bold py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all duration-200 active:scale-95 border-0">
                      <span class="material-symbols-outlined text-sm text-[#ff9b26]">lock_reset</span>
                      <span>RESET GAME PASSWORD</span>
                    </button>
                  </div>
                  
                  <div class="p-2 bg-[#2d1a0a]/35 border border-[#4d3215]/30 rounded-lg text-left">
                    <p class="text-[10px] text-[#ffba75] leading-relaxed">
                      💡 Use the exact credentials above to sign in on the official game download app!
                    </p>
                  </div>
                </div>

                <!-- Balanced Score Column -->
                <div class="bg-gradient-to-br from-primary/10 to-secondary/10 rounded-xl p-md border border-primary/20 flex flex-col justify-between text-center relative overflow-hidden">
                  <div class="absolute inset-0 bg-radial-gradient from-primary/5 via-transparent to-transparent pointer-events-none"></div>
                  <div>
                    <p class="text-[10px] font-bold tracking-widest text-[#d8adff] uppercase">Current Game Score</p>
                    <p v-if="loadingSync" class="font-display font-bold text-2xl text-primary/70 mt-sm tracking-tight animate-pulse flex items-center justify-center gap-1 py-1">
                      <span class="material-symbols-outlined text-sm animate-spin">sync</span>
                      Syncing...
                    </p>
                    <p v-else class="font-display font-extrabold text-4xl text-primary mt-sm tracking-tight">
                      ${{ myAccount.balance?.toFixed(2) }}
                    </p>
                  </div>
                  <div class="mt-md pt-sm border-t border-outline-variant/20 flex flex-col items-center gap-sm">
                    <span v-if="myAccount.activeWalletSource"
                      :class="myAccount.activeWalletSource === 'deposit' ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-purple-500/10 border-purple-500/30 text-purple-400'"
                      class="text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full border"
                    >
                      Source: {{ myAccount.activeWalletSource }}
                    </span>
                    <span v-else class="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border border-outline-variant/30 text-on-surface-variant">
                      No Active Charge
                    </span>
                    <!-- Live Sync Button -->
                    <button
                      @click="syncLiveBalance(true)"
                      :disabled="loadingSync"
                      class="mx-auto flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-outline-variant/30 bg-surface-container-highest hover:bg-primary/15 transition-all text-[11px] font-bold text-primary cursor-pointer disabled:opacity-50 relative z-10"
                    >
                      <span class="material-symbols-outlined text-sm" :class="{ 'animate-spin': loadingSync }">sync</span>
                      SYNC
                    </button>
                  </div>
                </div>
              </div>

              <!-- Live Redemption Progress Tracker -->
              <div v-if="myAccount.activeWalletSource && (myAccount.balance || 0) >= 1" class="bg-surface-container-highest/50 rounded-xl p-md border border-outline-variant/20 space-y-sm">
                <div class="flex justify-between items-center">
                  <div class="flex items-center gap-xs">
                    <span class="material-symbols-outlined text-sm text-[#ffbc0d]">lock_open</span>
                    <span class="text-xs font-bold text-white">Redeem Status & Target Progress</span>
                  </div>
                  <span class="text-xs font-bold text-[#ffbc0d]">
                    {{ isWithdrawSatisfied ? '✓ ELIGIBLE FOR WITHDRAWAL' : 'LOCKED' }}
                  </span>
                </div>

                <!-- Progress Bar -->
                <div class="relative w-full h-2.5 bg-background rounded-full overflow-hidden border border-outline-variant/10">
                  <div 
                    :style="`width: ${withdrawProgressPercent}%`"
                    :class="isWithdrawSatisfied ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-gradient-to-r from-amber-500 to-orange-400'"
                    class="h-full rounded-full transition-all duration-500"
                  ></div>
                </div>

                <!-- Descriptive Helper text -->
                <div class="flex justify-between text-sm text-on-surface-variant font-medium">
                  <span>
                    Minimum Redeem Target: <strong class="text-white">${{ currentWithdrawTarget.toFixed(2) }}</strong>
                  </span>
                  <span>
                    Current Score: <strong class="text-primary">${{ myAccount.balance?.toFixed(2) }}</strong>
                  </span>
                </div>
              </div>

              <!-- Redemption Rules Quick Guide -->
              <div class="bg-surface-container-highest/20 rounded-xl p-sm border border-outline-variant/15 text-left">
                <div class="flex flex-wrap items-center gap-xs text-[11px] font-medium">
                  <div v-for="rule in redemptionRules" :key="rule.key" class="relative">
                    <button type="button" @click="activeRuleTip = activeRuleTip === rule.key ? null : rule.key"
                      class="inline-flex items-center gap-1 bg-[#171324]/60 border border-outline-variant/10 rounded-full px-2.5 py-1 text-on-surface-variant cursor-pointer hover:border-primary/40">
                      <span>{{ rule.emoji }}</span>
                      <span>{{ rule.label }}</span>
                      <span class="material-symbols-outlined text-[12px] leading-none opacity-70">info</span>
                    </button>
                    <Transition name="fade">
                      <div v-if="activeRuleTip === rule.key"
                        class="absolute z-20 top-full left-0 mt-1.5 w-56 bg-surface border border-outline-variant/30 rounded-lg p-sm text-[11px] text-on-surface-variant leading-relaxed shadow-xl"
                        v-html="rule.detail">
                      </div>
                    </Transition>
                  </div>
                </div>
              </div>

              <!-- Main Card Transaction Buttons -->
              <div class="flex flex-col sm:flex-row gap-sm sm:gap-md pt-sm w-full">
                <!-- Add Score Trigger (shows when they have > $1 in either wallet) -->
                <button
                  v-if="canAddScoreButton"
                  @click="openAddScore"
                  :disabled="loadingSync"
                  class="w-full sm:flex-1 btn-primary py-3.5 flex items-center justify-center gap-2 font-display text-base font-bold shadow-gold rounded-xl transition-all cursor-pointer border-0 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span class="material-symbols-outlined">add_circle</span>
                  <span>{{ loadingSync ? 'SYNCING...' : 'ADD SCORE' }}</span>
                </button>

                <!-- Withdraw Score Trigger -->
                <button
                  @click="openWithdraw"
                  :disabled="loadingSync || !isWithdrawSatisfied"
                  :class="(isWithdrawSatisfied && !loadingSync)
                    ? 'w-full sm:flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 border border-emerald-500/40 text-white shadow-emerald-glow hover:brightness-110 active:scale-95 cursor-pointer font-bold py-3.5 rounded-xl transition-all flex items-center justify-center gap-2' 
                    : 'w-full sm:flex-1 bg-surface-container-highest border border-outline-variant/35 text-on-surface-variant/40 font-bold py-3.5 rounded-xl cursor-not-allowed opacity-40 pointer-events-none flex items-center justify-center gap-2'"
                >
                  <span class="material-symbols-outlined">{{ (isWithdrawSatisfied && !loadingSync) ? 'check_circle' : 'lock' }}</span>
                  <span>{{ loadingSync ? 'SYNCING...' : 'REDEEM SCORE' }}</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Right: Transaction History -->
          <div v-if="auth.isLoggedIn" class="space-y-lg">
            <div class="bg-surface-container-low rounded-xl overflow-hidden glass sticky top-24 h-full flex flex-col">
              <div class="px-md sm:px-lg py-md sm:py-lg border-b border-outline-variant shrink-0">
                <h3 class="text-xs font-bold uppercase tracking-widest text-on-surface">TX History</h3>
              </div>
              <div class="p-lg flex-1 overflow-y-auto">
                <div v-if="myTransactions.length > 0" class="space-y-sm">
                  <div v-for="tx in myTransactions" :key="tx._id"
                    class="p-md rounded-lg border border-outline-variant/15 bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
                    <div class="flex items-center justify-between gap-sm">
                      <span :class="tx.type === 'deposit' ? 'text-blue-400' : 'text-emerald-400'" class="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-surface-container-highest border border-outline-variant/20">
                        {{ tx.type }}
                      </span>
                      <span :class="tx.type === 'deposit' ? 'text-blue-400' : 'text-emerald-400'" class="font-mono font-bold text-sm">
                        {{ tx.type === 'deposit' ? '+' : '-' }}${{ tx.amount?.toFixed(2) }}
                      </span>
                    </div>
                    <p class="text-[11px] text-on-surface-variant mt-xs">{{ txSummary(tx) }}</p>
                    <div class="flex items-center justify-between mt-xs">
                      <span class="text-[10px] text-on-surface-variant">
                        {{ new Date(tx.createdAt).toLocaleDateString() }}
                        {{ new Date(tx.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', hour12: true}) }}
                      </span>
                      <span class="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                        {{ tx.status }}
                      </span>
                    </div>
                  </div>
                </div>
                <div v-else class="text-center py-lg text-on-surface-variant">
                  <span class="material-symbols-outlined text-4xl text-on-surface-variant/40 mb-sm">history</span>
                  <p>No transaction logs found for this session.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      </template>

      <!-- Related Games -->
      <section v-if="relatedGames.length > 0" class="px-margin-mobile md:px-margin-desktop pb-xl max-w-7xl mx-auto w-full">
        <h3 class="font-display font-semibold text-3xl text-on-surface mb-lg">Related Games</h3>
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-xl">
          <router-link v-for="rg in relatedGames" :key="rg.id" :to="`/games/${rg.id}`"
            class="glass rounded-2xl overflow-hidden group cursor-pointer hover:border-primary/40 hover:shadow-gold-sm transition-all duration-300 flex flex-col h-full bg-surface-container-low/40">

            <div v-if="getGameCover(rg.id)" class="aspect-[143/209] w-full overflow-hidden relative bg-[#171324]">
              <img :src="getGameCover(rg.id, 450)" loading="lazy" class="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <div class="absolute inset-0 bg-gradient-to-t from-[#11091c]/75 via-transparent to-[#11091c]/25 pointer-events-none z-20"></div>
            </div>
            <div v-else class="aspect-[143/209] w-full flex flex-col items-center justify-center p-lg relative"
              style="background: linear-gradient(135deg, #1a0a2e 0%, #2d1144 100%)">
              <span class="material-symbols-outlined text-primary text-7xl mb-sm">sports_esports</span>
            </div>

            <div class="p-lg flex-grow flex flex-col justify-between">
              <p class="font-display font-semibold text-lg text-on-surface leading-snug">{{ rg.displayName }}</p>
              <p class="text-sm text-primary font-bold uppercase tracking-wider mt-3 flex items-center gap-1 group-hover:text-white transition-colors">
                PLAY NOW
                <span class="material-symbols-outlined text-sm group-hover:translate-x-1 transition-transform duration-300">arrow_forward</span>
              </p>
            </div>
          </router-link>
        </div>
      </section>
    </main>

    <!-- Add Score Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showAddScore" @click.self="showAddScore = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-md rounded-2xl overflow-hidden border border-primary/20">
            <div class="px-lg py-md border-b border-outline-variant/30 flex justify-between items-center">
              <h3 class="font-display font-semibold text-xl">Add Score to Game Account</h3>
              <button @click="showAddScore = false" class="bg-transparent border-0 cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>

            <!-- Form Content -->
            <div class="p-lg space-y-lg">
              <!-- Wallet Selection boxes -->
              <div class="space-y-sm">
                <p class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Choose Platform Wallet</p>
                <div class="grid grid-cols-2 gap-sm">
                  <!-- Deposit Wallet Card -->
                  <button
                    @click="addScoreForm.walletType = 'deposit'"
                    :disabled="auth.user?.depositBalance <= 0"
                    :class="addScoreForm.walletType === 'deposit' 
                      ? 'bg-blue-500/10 border-blue-500/80 text-blue-400 font-bold' 
                      : 'border-outline-variant/30 text-on-surface-variant bg-surface-container-low hover:bg-surface-container'"
                    class="py-3 px-md border rounded-xl flex flex-col items-center gap-xs transition-all text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span class="material-symbols-outlined text-lg">account_balance_wallet</span>
                    <span class="text-xs uppercase">Cash Deposit</span>
                    <span class="text-sm font-bold text-white">${{ auth.user?.depositBalance?.toFixed(2) }}</span>
                  </button>

                  <!-- Bonus Wallet Card -->
                  <button
                    @click="addScoreForm.walletType = 'bonus'"
                    :disabled="auth.user?.bonusBalance <= 0"
                    :class="addScoreForm.walletType === 'bonus'
                      ? 'bg-purple-500/10 border-purple-500/80 text-purple-400 font-bold'
                      : 'border-outline-variant/30 text-on-surface-variant bg-surface-container-low hover:bg-surface-container'"
                    class="py-3 px-md border rounded-xl flex flex-col items-center gap-xs transition-all text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span class="material-symbols-outlined text-lg">redeem</span>
                    <span class="text-xs uppercase">Bonus</span>
                    <span class="text-sm font-bold text-white">${{ auth.user?.bonusBalance?.toFixed(2) }}</span>
                  </button>
                </div>
              </div>

              <!-- Input Amount -->
              <div class="space-y-sm">
                <div class="flex justify-between items-center">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Amount to Transfer</label>
                  <span class="text-xs text-[#ffba75] font-semibold">Min transfer: {{ addScoreForm.walletType === 'deposit' ? '$5' : '$1' }}</span>
                </div>
                <div class="relative flex items-center">
                  <span class="absolute left-4 text-on-surface-variant font-bold text-lg">$</span>
                  <input
                    v-model.number="addScoreForm.amount"
                    type="number"
                    min="1"
                    step="1"
                    :max="addScoreForm.walletType === 'deposit' ? auth.user?.depositBalance : auth.user?.bonusBalance"
                    placeholder="Enter amount"
                    class="input-field pl-8 text-lg font-bold"
                    :class="addScoreError ? '!border-red-500 !focus:border-red-500 !focus:ring-red-500/50' : ''"
                    @keydown="blockDecimalKey"
                    @input="sanitizeAddScoreAmount"
                  />
                </div>
                <p v-if="addScoreError && addScoreForm.amount !== null" class="text-xs text-red-500 font-bold mt-1 pl-1 leading-relaxed">{{ addScoreError }}</p>
              </div>

              <!-- Submit button -->
              <button
                @click="handleAddScore"
                :disabled="loadingSync || submittingAdd || !!addScoreError"
                class="w-full btn-primary flex items-center justify-center gap-2 mt-md py-3.5 text-base font-bold shadow-gold rounded-xl cursor-pointer border-0 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <LoadingSpinner v-if="submittingAdd" size="sm" color="#ffffff" />
                <span>{{ loadingSync ? 'WAITING FOR SYNC...' : (submittingAdd ? 'LOADING SCORE...' : 'CONFIRM & ADD SCORE') }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Withdraw Score Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showWithdrawModal" @click.self="showWithdrawModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-md rounded-2xl overflow-hidden border border-primary/20">
            <div class="px-lg py-md border-b border-outline-variant/30 flex justify-between items-center">
              <h3 class="font-display font-semibold text-xl">Redeem Game Score</h3>
              <button @click="showWithdrawModal = false" class="bg-transparent border-0 cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>

            <!-- Form Content -->
            <div class="p-lg space-y-lg">
              <div class="text-center bg-[#171324] border border-outline-variant/20 rounded-xl py-lg space-y-xs">
                <p class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Available Game Score</p>
                <p v-if="loadingSync" class="font-display font-bold text-2xl text-primary/70 py-1.5 animate-pulse flex items-center justify-center gap-1">
                  <span class="material-symbols-outlined text-sm animate-spin">sync</span>
                  Syncing...
                </p>
                <p v-else class="font-display font-extrabold text-4xl text-primary">${{ myAccount?.balance?.toFixed(2) }}</p>
                <div class="pt-sm">
                  <span class="bg-primary/10 border border-primary/30 text-primary px-2.5 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider">
                    Source: {{ myAccount?.activeWalletSource }}
                  </span>
                </div>
              </div>

              <!-- Capped-payout notice -->
              <div v-if="withdrawPreview?.capped" class="bg-amber-500/10 border border-amber-500/30 rounded-xl p-md space-y-xs">
                <p class="text-xs font-bold text-amber-400 flex items-center gap-xs">
                  <span class="material-symbols-outlined text-sm">info</span>
                  TIER LIMIT REACHED
                </p>
                <p class="text-xs text-on-surface-variant leading-relaxed">
                  Your {{ currentTierConfig?.label }} tier caps this redemption at ${{ (myAccount.activeWalletSource === 'bonus' ? withdrawPreview.creditAmount : withdrawPreview.cappedAmount).toFixed(2) }}.
                  The extra amount won't be credited to your wallet -- instead it's converted into <strong class="text-white">{{ withdrawPreview.voidedAmount.toFixed(0) }} Tier XP</strong>.
                </p>
              </div>

              <!-- Redemption Output Details -->
              <div class="bg-surface-container-highest/40 rounded-xl p-md border border-outline-variant/20 space-y-sm">
                <div class="flex justify-between items-center text-xs font-medium">
                  <span class="text-on-surface-variant">Redeeming from Game:</span>
                  <span class="text-white font-bold">${{ withdrawPreview?.redeemedAmount?.toFixed(2) }}</span>
                </div>
                <div v-if="withdrawPreview?.capped" class="flex justify-between items-center text-xs font-medium">
                  <span class="text-on-surface-variant">Converted to Tier XP (Tier Cap):</span>
                  <span class="text-amber-400 font-bold">+{{ withdrawPreview.voidedAmount.toFixed(0) }} XP</span>
                </div>
                <div v-if="withdrawPreview?.feeAmount > 0" class="flex justify-between items-center text-xs font-medium">
                  <span class="text-on-surface-variant">Withdrawal Fee ({{ withdrawPreview.feePercent }}%):</span>
                  <span class="text-white font-bold">-${{ withdrawPreview.feeAmount.toFixed(2) }}</span>
                </div>
                <div class="flex justify-between items-center pt-xs border-t border-outline-variant/15">
                  <span class="text-xs font-bold text-white flex items-center gap-xs">
                    <span class="material-symbols-outlined text-sm text-primary">account_balance_wallet</span>
                    Real Cash Credited:
                  </span>
                  <span class="text-lg font-display font-extrabold text-primary">
                    ${{ withdrawPreview?.creditAmount?.toFixed(2) }}
                  </span>
                </div>
              </div>

              <!-- Submit button -->
              <button
                @click="handleWithdraw"
                :disabled="loadingSync || submittingWithdraw || !withdrawPreview || !myAccount?.balance"
                class="w-full bg-gradient-to-r from-emerald-600 to-teal-600 border border-emerald-500/40 text-white shadow-emerald-glow hover:brightness-110 active:scale-95 flex items-center justify-center gap-2 mt-md py-3.5 text-base font-bold rounded-xl cursor-pointer border-0 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <LoadingSpinner v-if="submittingWithdraw" size="sm" color="#ffffff" />
                <span>{{ loadingSync ? 'WAITING FOR SYNC...' : (submittingWithdraw ? 'PROCESSING WITHDRAWAL...' : 'CONFIRM & REDEEM ALL') }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Add Score Back Modal (shown after every successful withdrawal, whether
         or not the tier cap voided part of it) -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showAddBackModal" @click.self="showAddBackModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-md rounded-2xl overflow-hidden border border-primary/20">
            <div class="px-lg py-md border-b border-outline-variant/30 flex justify-between items-center">
              <h3 class="font-display font-semibold text-xl">Add Some Back?</h3>
              <button @click="showAddBackModal = false" class="bg-transparent border-0 cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>

            <div class="p-lg space-y-lg">
              <p v-if="lastWithdrawResult?.capped" class="text-sm text-on-surface-variant leading-relaxed">
                Your tier limit was hit, so <strong class="text-white">{{ lastWithdrawResult?.voidedAmount?.toFixed(0) }} Tier XP</strong> was banked
                from the extra, and <strong class="text-primary">${{ lastWithdrawResult?.creditAmount?.toFixed(2) }}</strong> cash just landed
                in your wallet. Want to load some of it back into a game to keep playing?
              </p>
              <p v-else class="text-sm text-on-surface-variant leading-relaxed">
                <strong class="text-primary">${{ lastWithdrawResult?.creditAmount?.toFixed(2) }}</strong> cash just landed
                in your wallet. Want to load some of it back into a game to keep playing?
              </p>

              <!-- Game (fixed: always the same account just redeemed from) -->
              <div class="flex items-center justify-between bg-surface-container-low border border-outline-variant/20 rounded-xl px-md py-sm">
                <span class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Adding Score To</span>
                <span class="text-sm font-bold text-primary">{{ game?.displayName }}</span>
              </div>

              <!-- Wallet Selection boxes -->
              <div class="space-y-sm">
                <p class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Choose Platform Wallet</p>
                <div class="grid grid-cols-2 gap-sm">
                  <button
                    @click="addBackForm.walletType = 'deposit'"
                    :disabled="auth.user?.depositBalance <= 0"
                    :class="addBackForm.walletType === 'deposit'
                      ? 'bg-blue-500/10 border-blue-500/80 text-blue-400 font-bold'
                      : 'border-outline-variant/30 text-on-surface-variant bg-surface-container-low hover:bg-surface-container'"
                    class="py-3 px-md border rounded-xl flex flex-col items-center gap-xs transition-all text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span class="material-symbols-outlined text-lg">account_balance_wallet</span>
                    <span class="text-xs uppercase">Cash Deposit</span>
                    <span class="text-sm font-bold text-white">${{ auth.user?.depositBalance?.toFixed(2) }}</span>
                  </button>
                  <button
                    @click="addBackForm.walletType = 'bonus'"
                    :disabled="auth.user?.bonusBalance <= 0"
                    :class="addBackForm.walletType === 'bonus'
                      ? 'bg-purple-500/10 border-purple-500/80 text-purple-400 font-bold'
                      : 'border-outline-variant/30 text-on-surface-variant bg-surface-container-low hover:bg-surface-container'"
                    class="py-3 px-md border rounded-xl flex flex-col items-center gap-xs transition-all text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span class="material-symbols-outlined text-lg">redeem</span>
                    <span class="text-xs uppercase">Bonus</span>
                    <span class="text-sm font-bold text-white">${{ auth.user?.bonusBalance?.toFixed(2) }}</span>
                  </button>
                </div>
              </div>

              <!-- Input Amount -->
              <div class="space-y-sm">
                <div class="flex justify-between items-center">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Amount to Add Back</label>
                  <span class="text-xs text-[#ffba75] font-semibold">Min: {{ addBackForm.walletType === 'deposit' ? '$5' : '$1' }}</span>
                </div>
                <div class="relative flex items-center">
                  <span class="absolute left-4 text-on-surface-variant font-bold text-lg">$</span>
                  <input
                    v-model.number="addBackForm.amount"
                    type="number"
                    min="1"
                    placeholder="Enter amount"
                    class="input-field pl-8 text-lg font-bold"
                    :class="addBackError ? '!border-red-500 !focus:border-red-500 !focus:ring-red-500/50' : ''"
                  />
                </div>
                <p v-if="addBackError" class="text-xs text-red-500 font-bold mt-1 pl-1 leading-relaxed">{{ addBackError }}</p>
              </div>

              <button
                @click="handleAddBack"
                :disabled="submittingAddBack || !!addBackError"
                class="w-full btn-primary flex items-center justify-center gap-2 mt-md py-3.5 text-base font-bold shadow-gold rounded-xl cursor-pointer border-0 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <LoadingSpinner v-if="submittingAddBack" size="sm" color="#ffffff" />
                <span>{{ submittingAddBack ? 'LOADING SCORE...' : 'ADD SCORE BACK' }}</span>
              </button>

              <button @click="showAddBackModal = false" class="w-full text-center text-xs text-on-surface-variant hover:text-white bg-transparent border-0 cursor-pointer py-sm">
                No thanks, I'm done for now
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Reset Password Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showResetPasswordModal" @click.self="showResetPasswordModal = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-md rounded-2xl overflow-hidden border border-primary/20">
            <div class="px-lg py-md border-b border-outline-variant/30 flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl">Reset Game Password</h3>
              <button @click="showResetPasswordModal = false" class="bg-transparent border-0 cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            <div class="p-lg space-y-md">
              <p class="text-xs text-on-surface-variant leading-relaxed">
                Update your login password on the external slot game server.
              </p>

              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">New Password</label>
                <div class="relative">
                  <input v-model="resetPasswordForm.newPassword" :type="resetPasswordVisible ? 'text' : 'password'" placeholder="Enter new password" class="input-field w-full pr-10" />
                  <button @click="resetPasswordVisible = !resetPasswordVisible" type="button" class="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors bg-transparent border-0 cursor-pointer">
                    <span class="material-symbols-outlined text-sm">{{ resetPasswordVisible ? 'visibility_off' : 'visibility' }}</span>
                  </button>
                </div>
                <p class="text-xs text-on-surface-variant pl-1">Must be at least 7 characters and include a letter, a number, and a special character.</p>
              </div>

              <div class="space-y-xs">
                <label class="text-xs text-on-surface-variant uppercase tracking-wider block font-bold">Confirm Password</label>
                <div class="relative">
                  <input v-model="resetPasswordForm.confirmPassword" :type="resetPasswordVisible ? 'text' : 'password'" placeholder="Confirm new password" class="input-field w-full pr-10" />
                </div>
                <p v-if="resetPasswordError" class="text-xs text-error mt-1">⚠️ {{ resetPasswordError }}</p>
              </div>

              <button
                @click="handleResetPassword"
                :disabled="submittingReset || !!resetPasswordError || !resetPasswordForm.newPassword"
                class="w-full btn-primary flex items-center justify-center gap-2 mt-md"
              >
                <LoadingSpinner v-if="submittingReset" size="sm" color="#ffffff" />
                <span>{{ submittingReset ? 'UPDATING PASSWORD...' : 'RESET PASSWORD' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
    <AppFooter />
    <MobileBottomNav />
  </div>
</template>

<script setup>
import { ref, onMounted, watch, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TopNav          from '@/components/layout/TopNav.vue'
import SideNav         from '@/components/layout/SideNav.vue'
import AppFooter       from '@/components/layout/AppFooter.vue'
import MobileBottomNav from '@/components/layout/MobileBottomNav.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { useGamesStore } from '@/store/games'
import { useGameSyncStore } from '@/store/gameSync'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import { useTiers } from '@/composables/useTiers'

// Mirrors BONUS_MIN_REDEEM_MULTIPLIER in backend/config/bonusWallet.js --
// keep in sync if that value ever changes.
const BONUS_MIN_REDEEM_MULTIPLIER = 2

const gamesWithCovers = [
  'orion_stars', 'game_vault', 'juwa', 'juwa_2', 'game_room', 
  'fire_kirin', 'cash_machine', 'panda_masters', 'vblink', 
  'milkyway', 'golden_treasure', 'ultra_panda', 'vegas_sweep', 'egame', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'
]

// Source images are 896x1200 originals -- without a resize transform,
// Cloudinary was serving that full resolution everywhere on this page, even
// for the small cover cards (~150-250px wide) and the blurred background
// (which only needs a handful of pixels since it's blurred anyway). `width`
// lets each call site request roughly what it actually displays; c_fill,
// ar_143:209 matches the cards' own aspect-[143/209] CSS so the crop lines
// up exactly (skipped for the blurred background, which isn't cropped to
// that ratio).
function getGameCover(gameId, width = 300) {
  if (gameId && gamesWithCovers.includes(gameId)) {
    const crop = width <= 100 ? '' : ',c_fill,ar_143:209'
    return `https://res.cloudinary.com/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/image/upload/w_${width}${crop},f_auto,q_auto/game_logos/${gameId}.png`
  }
  return ''
}

const route  = useRoute()
const router = useRouter()
const auth   = useAuthStore()
const ui     = useUiStore()
const gamesStore = useGamesStore()
const gameSync = useGameSyncStore()
const { tiers, ensureTiersLoaded } = useTiers()
ensureTiersLoaded()

const game              = ref(null)
const myAccount         = ref(null)
const allMyAccounts     = ref([])

// An admin adding/withdrawing score on this player's behalf (support chat
// request) pushes a live update through gameSync (see ChatWidget.vue) --
// patch it in here if it's for the account currently open/listed so the
// score reflects the change without the player refreshing.
watch(() => gameSync.lastUpdate, (update) => {
  if (!update) return
  const patch = { balance: update.balance, activeWalletSource: update.activeWalletSource, lastChargedAmount: update.lastChargedAmount }
  if (myAccount.value?._id === update._id) {
    myAccount.value = { ...myAccount.value, ...patch }
  }
  const idx = allMyAccounts.value.findIndex(a => a._id === update._id)
  if (idx !== -1) allMyAccounts.value[idx] = { ...allMyAccounts.value[idx], ...patch }
})

// Wallet sync modals & forms
const showAddScore      = ref(false)
const showWithdrawModal = ref(false)
const showAddBackModal  = ref(false)
const loadingSync       = ref(false)
const submittingAdd     = ref(false)
const submittingWithdraw = ref(false)
const submittingAddBack = ref(false)
const passwordVisible   = ref(false)

const addScoreForm = ref({ amount: null, walletType: 'deposit' })
const addBackForm = ref({ gameAccountId: '', amount: 5, walletType: 'deposit' })
const lastWithdrawResult = ref(null)
const confirmedWithdrawBalance = ref(0)
const myTransactions = ref([])

// Current player's tier config (Min Redeem multiplier, Max Redeem cap,
// withdrawal fee) -- drives the withdraw preview below instead of the old
// hardcoded "3x" that didn't match the real per-tier backend rule.
const currentTierConfig = computed(() => tiers.value.find(t => t.key === auth.user?.vipTier) || null)

// Redemption Rules Quick Guide -- just a name + (i) per rule, full text shown
// as a hover/click tooltip instead of as permanent on-page paragraphs.
const activeRuleTip = ref(null)
const redemptionRules = computed(() => [
  {
    key: 'withdraw',
    emoji: '💵',
    label: 'Withdraw Rule',
    detail: `Withdrawal unlocks at <strong class="text-white">${currentTierConfig.value?.minRedeemMultiplier || '—'}x of loaded score</strong> for your ${currentTierConfig.value?.label || ''} tier.`
  },
  {
    key: 'bonus',
    emoji: '🎁',
    label: 'Bonus Rule',
    detail: `Withdrawal unlocks at <strong class="text-white">${BONUS_MIN_REDEEM_MULTIPLIER}x of loaded score</strong>. Redeems at <strong class="text-white">100% (real cash)</strong>, capped at your tier's Max Redeem limit.`
  },
  {
    key: 'sync',
    emoji: '🔄',
    label: 'Sync Rule',
    detail: `Always sync your score using the <strong class="text-white">SYNC</strong> button before doing anything else.`
  },
  {
    key: 'exit',
    emoji: '🚪',
    label: 'Exit Game Rule',
    detail: `Always exit the game before attempting to withdraw.`
  },
  {
    key: 'wallet-lock',
    emoji: '🔒',
    label: 'Wallet Lock Rule',
    detail: `You can only load from one wallet source at a time. The selected wallet will dictate the redemption rules for this session. You must play down the score below $1 to load again or switch wallets.`
  }
])

const creatingAccount   = ref(false)

// Prefers other games in the same category; backfills with the rest of the
// catalog if there aren't enough (e.g. a category with only one or two
// games) so the section never looks sparse.
const relatedGames = computed(() => {
  if (!game.value) return []
  // This section's whole point is "try something else" -- no reason to
  // surface another game that's also blocked right now.
  const others = gamesStore.games.filter(g => g.id !== game.value.id && !g.underUpdate)
  const sameCategory = others.filter(g => g.category === game.value.category)
  const pool = sameCategory.length >= 4
    ? sameCategory
    : [...sameCategory, ...others.filter(g => g.category !== game.value.category)]
  return pool.slice(0, 4)
})

// Computed properties for add score visibility / active source
const canAddScoreButton = computed(() => {
  if (!auth.isLoggedIn) return false
  const user = auth.user
  if (!user) return false
  return (user.depositBalance >= 5 || user.bonusBalance >= 1)
})

// Game accounts eligible to add score into (same rule the backend enforces:
// score must be under $1) -- populates the "add some back" dialog's picker
// after a capped withdrawal leaves money sitting in the real wallet.
const addBackError = computed(() => {
  const amount = Number(addBackForm.value.amount)
  const walletType = addBackForm.value.walletType
  const user = auth.user
  if (!user) return ''
  if (!addBackForm.value.gameAccountId) return 'Please choose a game.'

  const walletBalance = walletType === 'deposit' ? user.depositBalance : user.bonusBalance
  if (isNaN(amount) || amount <= 0) return 'Please enter a valid amount.'
  if (walletType === 'deposit' && amount < 5) return 'Minimum cash deposit transfer is $5.'
  if (walletType === 'bonus' && amount < 1) return 'Minimum bonus transfer is $1.'
  if (amount > walletBalance) {
    return `You have $${walletBalance.toFixed(2)} in ${walletType} wallet and you are trying to add $${amount.toFixed(2)}.`
  }
  return ''
})

const addScoreError = computed(() => {
  const amount = Number(addScoreForm.value.amount)
  const walletType = addScoreForm.value.walletType
  const user = auth.user
  if (!user) return ''

  const walletBalance = walletType === 'deposit' ? user.depositBalance : user.bonusBalance

  if (isNaN(amount) || amount <= 0) {
    return 'Please enter a valid transfer amount.'
  }

  if (!Number.isInteger(amount)) {
    return 'Amount must be a whole number (no cents).'
  }

  // 1. Minimum limit check
  if (walletType === 'deposit' && amount < 5) {
    return 'Minimum cash deposit transfer is $5.'
  }
  if (walletType === 'bonus' && amount < 1) {
    return 'Minimum bonus transfer is $1.'
  }

  // 2. Insufficient balance check
  if (amount > walletBalance) {
    const formattedType = walletType === 'deposit' ? 'deposit' : 'bonus'
    return `You have $${walletBalance.toFixed(2)} in ${formattedType} wallet and you are trying to add $${amount.toFixed(2)}.`
  }

  return ''
})

const currentWithdrawTarget = computed(() => {
  if (!myAccount.value) return 0
  if (myAccount.value.activeWalletSource === 'deposit') {
    const multiplier = currentTierConfig.value?.minRedeemMultiplier || 0
    return multiplier * (myAccount.value.lastChargedAmount || 0)
  }
  if (myAccount.value.activeWalletSource === 'bonus') {
    return BONUS_MIN_REDEEM_MULTIPLIER * (myAccount.value.lastChargedAmount || 0)
  }
  return 0
})

// What a deposit-sourced redeem would actually pay out right now, mirroring
// the backend's exact formula (routes/games.js POST /accounts/:id/withdraw)
// so the player sees the real numbers -- including a voided (not credited,
// not left in the game) cap excess -- before confirming, not just the raw
// balance. Some game vendors reject a redeem for a non-whole-dollar amount,
// so the backend always rounds the redeemed amount down to the nearest
// dollar -- any fractional remainder stays in the game, not voided.
const withdrawPreview = computed(() => {
  if (!myAccount.value || !currentTierConfig.value) return null
  const balance = Math.floor(myAccount.value.balance || 0)
  if (myAccount.value.activeWalletSource === 'deposit') {
    const minRequired = currentWithdrawTarget.value
    const effectiveCap = Math.max(minRequired, currentTierConfig.value.withdrawLimit)
    const cappedAmount = Math.min(balance, effectiveCap)
    const voidedAmount = Number((balance - cappedAmount).toFixed(2))
    const feeAmount = Number((cappedAmount * currentTierConfig.value.withdrawalFeePercent / 100).toFixed(2))
    const creditAmount = Number((cappedAmount - feeAmount).toFixed(2))
    return { redeemedAmount: balance, cappedAmount, voidedAmount, feeAmount, creditAmount, feePercent: currentTierConfig.value.withdrawalFeePercent, capped: voidedAmount > 0 }
  }
  if (myAccount.value.activeWalletSource === 'bonus') {
    const creditAmount = Math.min(balance, currentTierConfig.value.maxRedeemCap)
    const voidedAmount = Number((balance - creditAmount).toFixed(2))
    return { redeemedAmount: balance, cappedAmount: balance, voidedAmount, feeAmount: 0, creditAmount, feePercent: 0, capped: voidedAmount > 0 }
  }
  return null
})

const isWithdrawSatisfied = computed(() => {
  if (!myAccount.value) return false
  const score = myAccount.value.balance || 0
  const target = currentWithdrawTarget.value
  if (!myAccount.value.activeWalletSource) return score > 0
  return score >= target
})

const withdrawProgressPercent = computed(() => {
  if (!myAccount.value || !myAccount.value.activeWalletSource) return 0
  const score = myAccount.value.balance || 0
  const target = currentWithdrawTarget.value
  if (target === 0) return 0
  return Math.min(100, Math.floor((score / target) * 100))
})

async function loadGame(id) {
  // Reset state from whatever game was previously showing so none of its
  // data (account, transactions, modals) bleeds into the new one while
  // the new game's data is loading.
  game.value = null
  myAccount.value = null
  myTransactions.value = []
  showAddScore.value = false
  showWithdrawModal.value = false

  gamesStore.fetchGames()
  ui.startLoading('Loading Game Details...')
  try {
    if (auth.isLoggedIn) {
      // Game details, the current user, and the account list are all independent
      // lookups — fetch them concurrently instead of one after another.
      const [gameRes, , accountsRes] = await Promise.all([
        api.get(`/games/${id}`),
        auth.fetchMe(),
        api.get('/games/accounts/my')
      ])
      game.value = { ...gameRes.data.data, color1: '#1a0a2e', color2: '#2d1144' }
      allMyAccounts.value = accountsRes.data.data || []
      myAccount.value = allMyAccounts.value.find(a => a.gameName === id) || null
    } else {
      const { data } = await api.get(`/games/${id}`)
      game.value = { ...data.data, color1: '#1a0a2e', color2: '#2d1144' }
    }
    // The router only knows a generic title/description at navigation time
    // (game data hasn't loaded yet) -- refine both once we know the actual game.
    if (game.value?.displayName) {
      document.title = `Play ${game.value.displayName} Online — Fortune Palace`
      const desc = document.querySelector('meta[name="description"]')
      if (desc) desc.setAttribute('content', `Play ${game.value.displayName} online at Fortune Palace. Launch instantly on web, Android, or iOS and win real daily rewards.`)
    }
  } catch { router.push('/games') }
  finally { ui.stopLoading() }

  // Background sync (slow, calls external APIs to sync balance in background)
  if (auth.isLoggedIn && myAccount.value) {
    syncLiveBalance(true)
  }
}

onMounted(() => loadGame(route.params.id))

// Clicking a related-game card changes only the :id param -- Vue Router
// reuses this same component instance rather than remounting it, so
// onMounted alone would never fire again and the page would be stuck
// showing the previous game.
watch(() => route.params.id, (id, oldId) => {
  if (id && id !== oldId) loadGame(id)
})

function playGame() {
  if (!auth.isLoggedIn) return router.push('/login')
  ui.info(`Launching ${game.value?.displayName}...`)
}

// An admin-entered link saved without a scheme (e.g. "gamevault999.app")
// is a RELATIVE url to the browser, not an external one -- clicking it
// resolves against our own origin and the SPA's catch-all route just lands
// back on our own site instead of erroring, making the bug look like a
// broken button rather than a bad link. Force a scheme so it's always
// treated as external.
function externalHref(url) {
  if (!url) return ''
  return /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url.replace(/^\/+/, '')}`
}

function handlePlayLink(event, url) {
  if (!auth.isLoggedIn) {
    event.preventDefault()
    router.push({ path: '/login', query: { redirect: route.fullPath } })
  }
}

function handleCreateAccountClick() {
  if (!auth.isLoggedIn) {
    ui.warning('Please Sign In first to create a game account!')
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  createAccount()
}

function copyToClipboard(text) {
  if (!text) return
  navigator.clipboard.writeText(text)
  ui.success('Copied to clipboard!')
}

function txSummary(tx) {
  const walletLabel = tx.walletSource === 'bonus' ? 'Bonus Wallet' : 'Deposit Wallet'
  const amount = tx.amount?.toFixed(2)
  const gameLabel = game.value?.displayName || myAccount.value?.gameDisplayName || ''
  if (tx.type === 'deposit') {
    return `$${amount} credited from ${walletLabel} in ${gameLabel}`
  }
  return `$${amount} withdrawn from ${gameLabel} in ${walletLabel}`
}

async function syncLiveBalance(isManual = false) {
  if (!auth.isLoggedIn || !myAccount.value?._id) return
  if (isManual) {
    loadingSync.value = true
  }
  try {
    // This only ever touches the GameAccount, never the platform User/wallet
    // balances, so there's no need to also re-fetch auth.fetchMe() here.
    const detailsRes = await api.get(`/games/accounts/${myAccount.value._id}?sync=true`)
    myAccount.value = detailsRes.data.data.account
    myTransactions.value = detailsRes.data.data.transactions || []
  } catch (e) {
    console.warn("[GameAccount] Balance sync failed:", e.message)
  } finally {
    loadingSync.value = false
  }
}

async function createAccount() {
  if (!auth.isLoggedIn) return router.push('/login')
  creatingAccount.value = true
  try {
    // Manual entry has been removed entirely -- every account is now
    // auto-generated, matching the backend's own retry-on-collision handling.
    const { data } = await api.post('/games/accounts', {
      gameName: game.value.id,
      autoGenerate: true
    })
    myAccount.value = data.data
    const accIdx = allMyAccounts.value.findIndex(a => a._id === data.data._id)
    if (accIdx !== -1) allMyAccounts.value[accIdx] = data.data
    else allMyAccounts.value.push(data.data)
    ui.success('Account created!')
    await syncLiveBalance()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to create account')
  } finally {
    creatingAccount.value = false
  }
}

// Blocks '.', '-', and scientific-notation 'e'/'E' keys so a whole-dollar
// amount can't even be typed with a decimal in the first place, rather than
// relying solely on step="1" (which browsers don't enforce while typing).
function blockDecimalKey(e) {
  if (['.', '-', 'e', 'E'].includes(e.key)) {
    e.preventDefault()
  }
}

// Backstop for paste events (keydown blocking doesn't cover those) --
// truncates to a whole number immediately if a decimal slips through.
function sanitizeAddScoreAmount(e) {
  const value = e.target.value
  if (value.includes('.')) {
    const truncated = Math.trunc(Number(value))
    addScoreForm.value.amount = isNaN(truncated) ? null : truncated
  }
}

function openAddScore() {
  if (myAccount.value.balance >= 1) {
    ui.error(`Your current score ($${myAccount.value.balance.toFixed(2)}) must be less than $1 to add score.`)
    return
  }
  // Initialize with the first available wallet that has > $1
  if (auth.user?.depositBalance > 1) {
    addScoreForm.value.walletType = 'deposit'
  } else if (auth.user?.bonusBalance > 1) {
    addScoreForm.value.walletType = 'bonus'
  }
  addScoreForm.value.amount = null
  showAddScore.value = true
}

async function handleAddScore() {
  submittingAdd.value = true
  try {
    const { data } = await api.post(`/games/accounts/${myAccount.value._id}/add-score`, {
      amount: addScoreForm.value.amount,
      walletType: addScoreForm.value.walletType
    })
    myAccount.value = data.data.account
    if (data.data.transaction) myTransactions.value.unshift(data.data.transaction)
    await auth.fetchMe()
    showAddScore.value = false
    ui.success(`Successfully loaded $${addScoreForm.value.amount} to your game balance!`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to add score')
  } finally {
    submittingAdd.value = false
  }
}

function openAddBackModal() {
  // Always the same game account just redeemed from -- its balance was just
  // reset below $1 by the withdrawal, so it's always immediately eligible.
  addBackForm.value = {
    gameAccountId: myAccount.value?._id || '',
    amount: 5,
    walletType: auth.user?.depositBalance > 1 ? 'deposit' : 'bonus'
  }
  showAddBackModal.value = true
}

async function handleAddBack() {
  submittingAddBack.value = true
  try {
    const { data } = await api.post(`/games/accounts/${addBackForm.value.gameAccountId}/add-score`, {
      amount: addBackForm.value.amount,
      walletType: addBackForm.value.walletType
    })
    const accIdx = allMyAccounts.value.findIndex(a => a._id === addBackForm.value.gameAccountId)
    if (accIdx !== -1) allMyAccounts.value[accIdx] = data.data.account
    if (myAccount.value?._id === addBackForm.value.gameAccountId) {
      myAccount.value = data.data.account
      if (data.data.transaction) myTransactions.value.unshift(data.data.transaction)
    }
    await auth.fetchMe()
    showAddBackModal.value = false
    ui.success(`Successfully loaded $${addBackForm.value.amount} back into your game balance!`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to add score')
  } finally {
    submittingAddBack.value = false
  }
}

async function openWithdraw() {
  if (!isWithdrawSatisfied.value) {
    ui.error('Redeem criteria not yet met for this session.')
    return
  }
  showWithdrawModal.value = true
  // Opening the modal always shows a fresh score, not whatever was last
  // fetched (e.g. the page's background sync, or an earlier manual sync) --
  // playing more in between would otherwise show a stale, lower number.
  await syncLiveBalance(true)
  confirmedWithdrawBalance.value = myAccount.value?.balance || 0
}

async function handleWithdraw() {
  submittingWithdraw.value = true
  try {
    // Re-sync right before submitting and compare against what the player
    // last actually saw in the modal -- if they kept playing while the modal
    // was open, show them the real number instead of silently redeeming
    // something they never confirmed.
    await syncLiveBalance(true)
    const freshBalance = myAccount.value?.balance || 0
    if (Math.abs(freshBalance - confirmedWithdrawBalance.value) > 0.001) {
      confirmedWithdrawBalance.value = freshBalance
      ui.info('Your game score just updated. Please review the new amount and click Redeem again to confirm.')
      return
    }

    // Always redeems the full current balance -- for deposit-sourced accounts
    // the backend ignores this and always redeems its own tracked balance
    // anyway (tier cap applies there); for bonus-sourced, the backend
    // actually uses this client-supplied amount as-is.
    const { data } = await api.post(`/games/accounts/${myAccount.value._id}/withdraw`, {
      amount: myAccount.value.balance
    })
    myAccount.value = data.data.account
    if (data.data.transaction) myTransactions.value.unshift(data.data.transaction)
    const accIdx = allMyAccounts.value.findIndex(a => a._id === myAccount.value._id)
    if (accIdx !== -1) allMyAccounts.value[accIdx] = myAccount.value
    await auth.fetchMe()
    showWithdrawModal.value = false
    ui.success(`Withdrawal successful! Received $${data.data.creditAmount} in your platform cash wallet.`)

    // Offer to reload some of the cash just withdrawn back into a game --
    // shown after every successful withdrawal (bonus or deposit-sourced,
    // capped or not), not only when the tier cap voided part of it.
    lastWithdrawResult.value = data.data
    openAddBackModal()
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to withdraw score')
  } finally {
    submittingWithdraw.value = false
  }
}

// Reset Game Account Password
const showResetPasswordModal = ref(false)
const resetPasswordVisible = ref(false)
const submittingReset = ref(false)
const resetPasswordForm = ref({ newPassword: '', confirmPassword: '' })

const resetPasswordError = computed(() => {
  if (!resetPasswordForm.value.newPassword) return null
  const pwd = resetPasswordForm.value.newPassword
  const hasLetter = /[a-zA-Z]/.test(pwd)
  const hasNumber = /[0-9]/.test(pwd)
  const hasSpecial = /[^A-Za-z0-9]/.test(pwd)
  if (pwd.length < 7 || !hasLetter || !hasNumber || !hasSpecial) {
    return 'Password must be at least 7 characters and contain a letter, a number, and a special character.'
  }
  if (resetPasswordForm.value.newPassword !== resetPasswordForm.value.confirmPassword) {
    return 'Passwords do not match.'
  }
  return null
})

function openResetPasswordModal() {
  resetPasswordForm.value = { newPassword: '', confirmPassword: '' }
  resetPasswordVisible.value = false
  showResetPasswordModal.value = true
}

async function handleResetPassword() {
  if (resetPasswordError.value) return
  submittingReset.value = true
  try {
    const { data } = await api.post(`/games/accounts/${myAccount.value._id}/reset-password`, {
      newPassword: resetPasswordForm.value.newPassword
    })
    if (data.success) {
      myAccount.value.password = resetPasswordForm.value.newPassword
      showResetPasswordModal.value = false
      ui.success('Game account password reset successfully!')
    }
  } catch (err) {
    ui.error(err.response?.data?.message || 'Failed to reset password')
  } finally {
    submittingReset.value = false
  }
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
