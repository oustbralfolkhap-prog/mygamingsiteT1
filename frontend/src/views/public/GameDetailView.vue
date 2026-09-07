<template>
  <div class="min-h-screen bg-background">
    <TopNav />
    <SideNav />
    <main class="md:ml-64 min-h-screen flex flex-col pt-20">
      <!-- Hero -->
      <section class="relative w-full h-[60vh] min-h-[420px] overflow-hidden">
        <div class="absolute inset-0 z-0 bg-[#11091c]">
          <div v-if="game && getGameCover(game.id)" class="absolute inset-0 bg-cover bg-center opacity-25 blur-md scale-105"
            :style="`background-image: url(${getGameCover(game.id)})`"></div>
          <div v-else class="absolute inset-0"
            :style="`background: linear-gradient(135deg, ${game?.color1 || '#1a0a2e'} 0%, ${game?.color2 || '#2d1144'} 100%)`"></div>
        </div>
        <div class="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent z-[1]"></div>
        <div class="absolute inset-0 bg-gradient-to-r from-background via-transparent to-transparent z-[1]"></div>

        <div class="relative z-10 h-full flex flex-col sm:flex-row items-end px-margin-mobile md:px-margin-desktop pb-xl max-w-7xl mx-auto w-full">
          <!-- Game Cover Card on Left -->
          <div v-if="game && getGameCover(game.id)" class="w-44 md:w-56 aspect-[143/209] rounded-2xl overflow-hidden shadow-gold border border-primary/30 mr-xl flex-shrink-0 hidden sm:block transform hover:scale-102 transition-transform duration-300 bg-[#171324] z-10 relative flex items-center justify-center p-1.5">
            <!-- Blurred ambient background -->
            <img :src="getGameCover(game.id)" class="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-30 pointer-events-none" />
            <!-- Crisp centered cover -->
            <img :src="getGameCover(game.id)" class="w-full h-full object-contain z-10 relative" />
          </div>
          
          <div class="flex-grow flex flex-col justify-end z-10">
            <div class="flex items-center gap-sm mb-md flex-wrap">
              <span class="bg-primary text-on-primary text-xs px-2 py-0.5 rounded-full font-bold" v-if="game?.hot">HOT</span>
              <span class="bg-secondary-container text-white text-xs px-2 py-0.5 rounded-full" v-if="game?.category">{{ game?.category }}</span>
              <div class="flex items-center gap-1 sm:ml-4">
                <span class="material-symbols-outlined text-primary text-sm" style="font-variation-settings:'FILL' 1">star</span>
                <span class="font-display font-semibold text-lg text-on-surface">4.9</span>
                <span class="text-sm text-on-surface-variant">(2.4k reviews)</span>
              </div>
            </div>
            <h2 class="font-display font-extrabold text-3xl sm:text-5xl md:text-8xl text-white mb-lg tracking-tighter leading-tight">
              {{ game?.displayName }}
            </h2>
            
            <div class="flex flex-wrap gap-xs sm:gap-md">
              <!-- 4 Button Row under game name -->
              <!-- Web Play -->
              <a :href="game?.webLink || 'https://web.gamevault999.com'" target="_blank" @click="handlePlayLink($event, game?.webLink || 'https://web.gamevault999.com')"
                class="btn-primary text-xs py-2 px-4 sm:text-base sm:py-3 sm:px-6 md:text-xl md:py-4 md:px-10 flex items-center gap-2 shadow-gold no-underline">
                <span class="material-symbols-outlined text-sm sm:text-base md:text-lg">language</span>
                PLAY WEB
              </a>
              <!-- Android Download -->
              <a :href="game?.androidLink || 'https://play.google.com'" target="_blank" @click="handlePlayLink($event, game?.androidLink || 'https://play.google.com')"
                class="btn-secondary text-xs py-2 px-4 sm:text-base sm:py-3 sm:px-6 md:text-xl md:py-4 md:px-10 flex items-center gap-2 bg-[#1a2e0a] border border-[#334411] text-[#b4ffab] no-underline rounded-xl active:scale-95 transition-transform hover:brightness-110">
                <span class="material-symbols-outlined text-sm sm:text-base md:text-lg">android</span>
                ANDROID
              </a>
              <!-- iOS App Store -->
              <a :href="game?.iosLink || 'https://apps.apple.com'" target="_blank" @click="handlePlayLink($event, game?.iosLink || 'https://apps.apple.com')"
                class="btn-ghost text-xs py-2 px-4 sm:text-base sm:py-3 sm:px-6 md:text-xl md:py-4 md:px-10 flex items-center gap-2 bg-[#1a0a2e] border border-[#221144] text-[#d7a8ff] no-underline rounded-xl active:scale-95 transition-transform hover:brightness-110">
                <span class="material-symbols-outlined text-sm sm:text-base md:text-lg">phone_iphone</span>
                IOS
              </a>
              
              <!-- Create Account or Account Connected Status -->
              <button v-if="!myAccount" @click="handleCreateAccountClick" class="btn-ghost text-xs py-2 px-4 sm:text-base sm:py-3 sm:px-6 md:text-xl md:py-4 md:px-10 border border-primary/50 text-primary hover:bg-primary/10 transition-colors rounded-xl">
                CREATE ACCOUNT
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
      <section class="px-margin-mobile md:px-margin-desktop py-xl max-w-7xl mx-auto w-full">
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
                <!-- Live Sync Button -->
                <button
                  @click="syncLiveBalance(true)"
                  :disabled="loadingSync"
                  class="btn-ghost flex items-center justify-center p-2 rounded-xl border border-outline-variant/30 bg-surface-container-highest hover:bg-primary/15 transition-all text-xs font-bold text-primary gap-1 cursor-pointer"
                >
                  <span class="material-symbols-outlined text-sm" :class="{ 'animate-spin': loadingSync }">sync</span>
                  SYNC
                </button>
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

                    <!-- External Native Player ID -->
                    <div v-if="myAccount.externalId" class="flex flex-col sm:flex-row sm:items-center justify-between py-2 gap-1 sm:gap-0">
                      <div class="flex items-center gap-xs">
                        <span class="material-symbols-outlined text-xs text-on-surface-variant">tag</span>
                        <span class="text-xs text-on-surface-variant font-medium">Player ID:</span>
                      </div>
                      <span class="font-mono text-xs font-semibold text-[#8b9bb4] select-all">{{ myAccount.externalId }}</span>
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
                  <div class="mt-md pt-sm border-t border-outline-variant/20">
                    <span v-if="myAccount.activeWalletSource" 
                      :class="myAccount.activeWalletSource === 'deposit' ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-purple-500/10 border-purple-500/30 text-purple-400'"
                      class="text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full border"
                    >
                      Source: {{ myAccount.activeWalletSource }}
                    </span>
                    <span v-else class="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border border-outline-variant/30 text-on-surface-variant">
                      No Active Charge
                    </span>
                  </div>
                </div>
              </div>

              <!-- Live Redemption Progress Tracker -->
              <div v-if="myAccount.activeWalletSource" class="bg-surface-container-highest/50 rounded-xl p-md border border-outline-variant/20 space-y-sm">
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
                <div class="flex justify-between text-[11px] text-on-surface-variant font-medium">
                  <span v-if="myAccount.activeWalletSource === 'deposit'">
                    Target (3x Deposit): <strong class="text-white">${{ currentWithdrawTarget.toFixed(2) }}</strong>
                  </span>
                  <span v-else>
                    Target (Min Freeplay): <strong class="text-white">$10.00</strong> (converts 10% cash)
                  </span>
                  <span>
                    Current Score: <strong class="text-primary">${{ myAccount.balance?.toFixed(2) }}</strong>
                  </span>
                </div>
              </div>

              <!-- Redemption Rules Quick Guide -->
              <div class="bg-surface-container-highest/20 rounded-xl p-md border border-outline-variant/15 space-y-sm text-left">
                <p class="text-[10px] font-bold tracking-widest text-[#ffba75] uppercase flex items-center gap-xs">
                  <span class="material-symbols-outlined text-xs">info</span>
                  REDEMPTION RULES & TARGETS
                </p>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-sm text-[11px] text-on-surface-variant leading-relaxed">
                  <!-- Deposit Rule -->
                  <div class="bg-[#171324]/40 p-sm rounded-lg border border-outline-variant/10">
                    <span class="font-bold text-blue-400">💵 CASH DEPOSIT RULE:</span>
                    <p class="mt-0.5">Withdrawal unlocks at <strong class="text-white">3x of loaded score</strong> (e.g. load $10, reach $30). Credits <strong class="text-white">100%</strong> of score back to your platform wallet.</p>
                  </div>
                  <!-- Freeplay Rule -->
                  <div class="bg-[#171324]/40 p-sm rounded-lg border border-outline-variant/10">
                    <span class="font-bold text-purple-400">🎁 FREEPLAY PROMO RULE:</span>
                    <p class="mt-0.5">Withdrawal unlocks at <strong class="text-white">min. $10 score</strong>. Redeems and converts back at <strong class="text-white">10% rate</strong> (e.g. redeem $10, receive $1 cash in real wallet).</p>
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

            <div class="grid grid-cols-1 md:grid-cols-2 gap-lg">
              <div class="bg-surface-container-low p-lg rounded-xl glass">
                <h3 class="font-display font-semibold text-xl text-primary mb-md flex items-center gap-2">
                  <span class="material-symbols-outlined">info</span> About {{ game?.displayName }}
                </h3>
                <p class="text-on-surface-variant leading-relaxed">
                  Experience the most immersive gaming experience. Target legendary creatures to unlock massive multipliers
                  and exclusive bonus rounds. High-stakes skill meets breathtaking visuals.
                </p>
              </div>
              <div class="bg-surface-container-low p-lg rounded-xl glass">
                <h3 class="font-display font-semibold text-xl text-primary mb-md flex items-center gap-2">
                  <span class="material-symbols-outlined">military_tech</span> Game Features
                </h3>
                <ul class="space-y-sm text-on-surface-variant">
                  <li class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-secondary text-sm">check_circle</span> Multi-player Battle Mode
                  </li>
                  <li class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-secondary text-sm">check_circle</span> 5000x Maximum Multiplier
                  </li>
                  <li class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-secondary text-sm">check_circle</span> Daily Jackpots & Drops
                  </li>
                  <li class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-secondary text-sm">check_circle</span> Customizable Cannons
                  </li>
                </ul>
              </div>
            </div>

            <!-- Tabs: Reviews / Account Info / Transactions -->
            <div class="bg-surface-container-low rounded-xl overflow-hidden glass">
              <div class="flex border-b border-outline-variant px-md sm:px-lg overflow-x-auto select-none no-scrollbar">
                <button @click="activeTab = 'reviews'"
                  class="py-md px-sm sm:py-lg sm:px-md text-[10px] sm:text-xs font-bold uppercase tracking-widest transition-all cursor-pointer bg-transparent border-0 flex-shrink-0"
                  :class="activeTab === 'reviews' ? 'border-b-2 border-primary text-primary' : 'text-on-surface-variant hover:text-on-surface'">
                  REVIEWS
                </button>
                <button @click="activeTab = 'account'"
                  class="py-md px-sm sm:py-lg sm:px-md text-[10px] sm:text-xs font-bold uppercase tracking-widest transition-all cursor-pointer bg-transparent border-0 flex-shrink-0"
                  :class="activeTab === 'account' ? 'border-b-2 border-primary text-primary' : 'text-on-surface-variant hover:text-on-surface'">
                  ACCOUNT INFO
                </button>
                <button @click="activeTab = 'transactions'"
                  v-if="auth.isLoggedIn"
                  class="py-md px-sm sm:py-lg sm:px-md text-[10px] sm:text-xs font-bold uppercase tracking-widest transition-all cursor-pointer bg-transparent border-0 flex-shrink-0"
                  :class="activeTab === 'transactions' ? 'border-b-2 border-primary text-primary' : 'text-on-surface-variant hover:text-on-surface'">
                  TX HISTORY
                </button>
              </div>
              <div v-if="activeTab === 'reviews'" class="p-lg space-y-lg">
                <div v-for="r in reviews" :key="r.name" class="flex items-start gap-md p-md bg-surface-container/50 rounded-lg">
                  <div class="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center flex-shrink-0">
                    <span class="material-symbols-outlined text-on-secondary-container">person</span>
                  </div>
                  <div class="flex-grow min-w-0">
                    <div class="flex justify-between items-center mb-1 gap-sm">
                      <span class="font-bold text-on-surface text-xs sm:text-sm truncate pr-xs" :title="r.name">{{ r.name }}</span>
                      <div class="flex text-primary flex-shrink-0">
                        <span v-for="i in 5" :key="i" class="material-symbols-outlined text-[10px] sm:text-sm"
                          :style="`font-variation-settings:'FILL' ${i <= r.stars ? 1 : 0}`">star</span>
                      </div>
                    </div>
                    <p class="text-sm text-on-surface-variant italic">"{{ r.text }}"</p>
                  </div>
                </div>
              </div>
              <div v-else-if="activeTab === 'account'" class="p-lg">
                <div v-if="myAccount" class="p-lg bg-surface-container/50 rounded-lg border border-outline-variant/30">
                  <h4 class="font-display font-semibold text-xl text-white mb-md">Your Account Credentials</h4>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-sm sm:gap-md">
                    <div class="p-md bg-background rounded-lg border border-outline-variant">
                      <p class="text-xs text-on-surface-variant mb-1">USERNAME</p>
                      <p class="font-bold text-white select-all">{{ myAccount.username }}</p>
                    </div>
                    <div class="p-md bg-background rounded-lg border border-outline-variant">
                      <p class="text-xs text-on-surface-variant mb-1">PASSWORD (PLAIN TEXT)</p>
                      <p class="font-bold text-primary select-all">{{ myAccount.password }}</p>
                    </div>
                  </div>
                </div>
                <div v-else class="text-center py-lg">
                  <p class="text-on-surface-variant mb-md">No account for this game yet.</p>
                  <button @click="handleCreateAccountClick" class="btn-primary text-sm cursor-pointer border-0">Create Account</button>
                </div>
              </div>
              <div v-else-if="activeTab === 'transactions'" class="p-lg">
                <div v-if="myTransactions.length > 0" class="overflow-x-auto">
                  <table class="w-full text-left border-collapse">
                    <thead>
                      <tr class="border-b border-outline-variant/30 text-on-surface-variant text-[11px] font-bold uppercase tracking-wider">
                        <th class="pb-sm">Date</th>
                        <th class="pb-sm">Type</th>
                        <th class="pb-sm text-right">Game Score</th>
                        <th class="pb-sm">Notes</th>
                        <th class="pb-sm text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-outline-variant/15 text-xs">
                      <tr v-for="tx in myTransactions" :key="tx._id" class="text-on-surface hover:bg-surface-container/30 transition-colors">
                        <td class="py-md text-on-surface-variant">
                          {{ new Date(tx.createdAt).toLocaleDateString() }} 
                          {{ new Date(tx.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) }}
                        </td>
                        <td class="py-md font-bold uppercase">
                          <span :class="tx.type === 'deposit' ? 'text-blue-400' : 'text-emerald-400'" class="px-2 py-0.5 rounded bg-surface-container-highest border border-outline-variant/20">
                            {{ tx.type }}
                          </span>
                        </td>
                        <td :class="tx.type === 'deposit' ? 'text-blue-400' : 'text-emerald-400'" class="py-md font-mono font-bold text-right text-sm">
                          {{ tx.type === 'deposit' ? '+' : '-' }}${{ tx.amount?.toFixed(2) }}
                        </td>
                        <td class="py-md text-on-surface-variant max-w-[200px] truncate" :title="tx.notes">
                          {{ tx.notes }}
                        </td>
                        <td class="py-md text-right">
                          <span class="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                            {{ tx.status }}
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div v-else class="text-center py-lg text-on-surface-variant">
                  <span class="material-symbols-outlined text-4xl text-on-surface-variant/40 mb-sm">history</span>
                  <p>No transaction logs found for this session.</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Right: Quick Details -->
          <div class="space-y-lg">
            <div class="bg-surface-container p-lg rounded-xl glass sticky top-24">
              <h3 class="font-display font-semibold text-xl text-white mb-lg">Quick Details</h3>
              <div class="space-y-md">
                <div v-for="d in details" :key="d.label"
                  class="flex justify-between py-sm border-b border-outline-variant/50">
                  <span class="text-on-surface-variant">{{ d.label }}</span>
                  <span class="font-bold" :class="d.highlight ? 'text-primary' : 'text-white'">{{ d.value }}</span>
                </div>
              </div>
              <div class="mt-xl space-y-md">
                <button class="w-full bg-surface-container-highest text-white py-3 rounded-lg border border-outline-variant
                               hover:border-primary transition-all flex items-center justify-center gap-2 cursor-pointer">
                  <span class="material-symbols-outlined">favorite</span> Add to Favorites
                </button>
                <button class="w-full bg-surface-container-highest text-white py-3 rounded-lg border border-outline-variant
                               hover:border-secondary transition-all flex items-center justify-center gap-2 cursor-pointer">
                  <span class="material-symbols-outlined">share</span> Share Game
                </button>
              </div>
              <div class="mt-xl p-md bg-[#251b38] rounded-lg border border-secondary/20">
                <p class="text-sm text-on-surface-variant text-center leading-relaxed">
                  You have <strong>infinite spins</strong> available. Head over to the Spin Wheel to win prizes!
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- Create Account Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showCreateAccount" @click.self="showCreateAccount = false"
          class="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-md p-md">
          <div class="glass w-full max-w-md rounded-2xl overflow-hidden border border-primary/20">
            <div class="px-lg py-md border-b border-outline-variant/30 flex justify-between items-center">
              <h3 class="font-display font-semibold text-xl">Create Account for {{ game?.displayName }}</h3>
              <button @click="showCreateAccount = false" class="bg-transparent border-0 cursor-pointer">
                <span class="material-symbols-outlined text-on-surface-variant hover:text-error">close</span>
              </button>
            </div>
            
            <!-- Mode selection tabs -->
            <div class="px-lg pt-md flex gap-sm border-b border-outline-variant/30 pb-md bg-surface-container-low">
              <button
                @click="regMode = 'auto'"
                :class="regMode === 'auto' ? 'bg-primary/10 text-primary border-primary/30 font-bold' : 'text-on-surface-variant border-outline-variant/30'"
                class="flex-1 py-2 rounded-lg text-xs uppercase border transition-all cursor-pointer bg-transparent"
              >
                🔮 Auto-Generate
              </button>
              <button
                @click="regMode = 'manual'"
                :class="regMode === 'manual' ? 'bg-primary/10 text-primary border-primary/30 font-bold' : 'text-on-surface-variant border-outline-variant/30'"
                class="flex-1 py-2 rounded-lg text-xs uppercase border transition-all cursor-pointer bg-transparent"
              >
                ✍️ Manual Entry
              </button>
            </div>

            <div class="p-lg space-y-md">
              <template v-if="regMode === 'manual'">
                <div class="space-y-xs">
                  <input
                    v-model="newAcc.username"
                    @input="usernameError = ''"
                    placeholder="Username"
                    class="input-field"
                    :class="usernameError ? '!border-red-500 !focus:border-red-500 !focus:ring-red-500/50' : ''"
                  />
                  <p v-if="usernameError" class="text-xs text-red-500 font-bold mt-1 pl-1">{{ usernameError }}</p>
                </div>
                <input v-model="newAcc.nickname" placeholder="Nickname (optional)" class="input-field" />
                <div class="space-y-xs">
                  <input v-model="newAcc.password" type="password" placeholder="Password" class="input-field" />
                  <p class="text-xs text-on-surface-variant pl-1">Must be at least 7 characters and include a letter, a number, and a special character.</p>
                </div>
              </template>
              <template v-else>
                <div class="bg-[#171324] p-md rounded-xl border border-outline-variant/20 text-center space-y-md py-lg">
                  <div class="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto border border-primary/20">
                    <span class="material-symbols-outlined text-primary text-xl" style="font-variation-settings: 'FILL' 1">magic_button</span>
                  </div>
                  <div>
                    <p class="font-display font-bold text-sm text-on-surface">Auto-Generated Account Details</p>
                    <p class="text-xs text-on-surface-variant leading-relaxed mt-1">
                      We will automatically generate a secure, unique username and password for you on the {{ game?.displayName }} server.
                    </p>
                  </div>
                </div>
              </template>

              <button
                @click="createAccount"
                :disabled="creatingAccount"
                class="w-full btn-primary flex items-center justify-center gap-2 mt-md py-3 font-bold border-0 cursor-pointer"
              >
                <LoadingSpinner v-if="creatingAccount" size="sm" color="#ffffff" />
                <span>{{ creatingAccount ? 'CREATING...' : 'CREATE ACCOUNT' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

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

                  <!-- Freeplay Wallet Card -->
                  <button
                    @click="addScoreForm.walletType = 'freeplay'"
                    :disabled="auth.user?.freeplayBalance <= 0"
                    :class="addScoreForm.walletType === 'freeplay' 
                      ? 'bg-purple-500/10 border-purple-500/80 text-purple-400 font-bold' 
                      : 'border-outline-variant/30 text-on-surface-variant bg-surface-container-low hover:bg-surface-container'"
                    class="py-3 px-md border rounded-xl flex flex-col items-center gap-xs transition-all text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span class="material-symbols-outlined text-lg">redeem</span>
                    <span class="text-xs uppercase">Freeplay</span>
                    <span class="text-sm font-bold text-white">${{ auth.user?.freeplayBalance?.toFixed(2) }}</span>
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
                    :max="addScoreForm.walletType === 'deposit' ? auth.user?.depositBalance : auth.user?.freeplayBalance"
                    placeholder="Enter amount"
                    class="input-field pl-8 text-lg font-bold"
                    :class="addScoreError ? '!border-red-500 !focus:border-red-500 !focus:ring-red-500/50' : ''"
                  />
                </div>
                <p v-if="addScoreError" class="text-xs text-red-500 font-bold mt-1 pl-1 leading-relaxed">{{ addScoreError }}</p>
              </div>

              <!-- Mixing Wallet Rule Helper -->
              <div class="p-md bg-[#251b14] border border-[#443021]/30 rounded-xl space-y-sm text-left">
                <p class="text-xs text-[#ffba75] font-bold flex items-center gap-1">
                  <span class="material-symbols-outlined text-sm">gavel</span>
                  WALLET LOCKING RULE
                </p>
                <p class="text-[11px] text-on-surface-variant leading-relaxed">
                  You can only load from one wallet source at a time. The selected wallet will dictate the redemption rules for this session. You must play down the score below $1 to load again or switch wallets.
                </p>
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

              <!-- Input Amount -->
              <div class="space-y-sm">
                <div class="flex justify-between items-center">
                  <label class="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Amount to Redeem</label>
                  <button @click="withdrawAmount = myAccount?.balance" :disabled="loadingSync" class="text-xs text-primary font-bold hover:underline bg-transparent border-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">REDEEM ALL</button>
                </div>
                <div class="relative flex items-center">
                  <span class="absolute left-4 text-on-surface-variant font-bold text-lg">$</span>
                  <input
                    v-model.number="withdrawAmount"
                    type="number"
                    min="1"
                    :max="myAccount?.balance"
                    :disabled="loadingSync"
                    class="input-field pl-8 text-lg font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <!-- Redemption Output Details -->
              <div class="bg-surface-container-highest/40 rounded-xl p-md border border-outline-variant/20 space-y-sm">
                <div class="flex justify-between items-center text-xs font-medium">
                  <span class="text-on-surface-variant">Withdrawal Amount:</span>
                  <span class="text-white font-bold">${{ withdrawAmount?.toFixed(2) }}</span>
                </div>
                <div class="flex justify-between items-center text-xs font-medium border-b border-outline-variant/15 pb-sm">
                  <span class="text-on-surface-variant">Conversion Rate:</span>
                  <span class="text-white font-bold">{{ myAccount?.activeWalletSource === 'freeplay' ? '10% (Promo)' : '100% (Cash)' }}</span>
                </div>
                <div class="flex justify-between items-center pt-xs">
                  <span class="text-xs font-bold text-white flex items-center gap-xs">
                    <span class="material-symbols-outlined text-sm text-primary">account_balance_wallet</span>
                    Real Cash Credited:
                  </span>
                  <span class="text-lg font-display font-extrabold text-primary">
                    ${{ (myAccount?.activeWalletSource === 'freeplay' ? (withdrawAmount * 0.10) : withdrawAmount)?.toFixed(2) }}
                  </span>
                </div>
              </div>

              <!-- Submit button -->
              <button
                @click="handleWithdraw"
                :disabled="loadingSync || submittingWithdraw || withdrawAmount <= 0 || withdrawAmount > myAccount?.balance"
                class="w-full bg-gradient-to-r from-emerald-600 to-teal-600 border border-emerald-500/40 text-white shadow-emerald-glow hover:brightness-110 active:scale-95 flex items-center justify-center gap-2 mt-md py-3.5 text-base font-bold rounded-xl cursor-pointer border-0 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <LoadingSpinner v-if="submittingWithdraw" size="sm" color="#ffffff" />
                <span>{{ loadingSync ? 'WAITING FOR SYNC...' : (submittingWithdraw ? 'PROCESSING WITHDRAWAL...' : 'CONFIRM & REDEEM') }}</span>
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
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TopNav    from '@/components/layout/TopNav.vue'
import SideNav   from '@/components/layout/SideNav.vue'
import AppFooter from '@/components/layout/AppFooter.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'

const gamesWithCovers = [
  'orion_stars', 'game_vault', 'juwa', 'juwa_2', 'game_room', 
  'fire_kirin', 'cash_machine', 'panda_masters', 'vblink', 
  'milkyway', 'golden_treasure', 'ultra_panda', 'vegas_sweep', 'egame'
]

function getGameCover(gameId) {
  if (gameId && gamesWithCovers.includes(gameId)) {
    return `https://res.cloudinary.com/dc5lgryo3/image/upload/f_auto,q_auto/game_logos/${gameId}.png`
  }
  return ''
}

const route  = useRoute()
const router = useRouter()
const auth   = useAuthStore()
const ui     = useUiStore()

const game              = ref(null)
const myAccount         = ref(null)
const activeTab         = ref('reviews')
const showCreateAccount = ref(false)

// Wallet sync modals & forms
const showAddScore      = ref(false)
const showWithdrawModal = ref(false)
const loadingSync       = ref(false)
const submittingAdd     = ref(false)
const submittingWithdraw = ref(false)
const passwordVisible   = ref(false)

const addScoreForm = ref({ amount: 5, walletType: 'deposit' })
const withdrawAmount = ref(0)
const myTransactions = ref([])

const regMode           = ref('auto')
const usernameError     = ref('')
const creatingAccount   = ref(false)
const newAcc = ref({ username: '', nickname: '', password: '' })

const reviews = [
  { name: 'Alex_Vegas88',    stars: 5, text: 'The graphics are insane. I hit for a 1200x payout. Best game on the portal.' },
  { name: 'HighRoller_Sarah',stars: 4, text: 'Love the community events. The boss hunts are intense!' },
]

const details = computed(() => game.value ? [
  { label: 'Provider',   value: game.value.provider,                                     highlight: false },
  { label: 'Volatility', value: 'High',                                                   highlight: true  },
  { label: 'RTP',        value: `${game.value.rtp}%`,                                     highlight: false },
  { label: 'Min Bet',    value: `$${game.value.minBet}`,                                   highlight: false },
  { label: 'Category',   value: game.value.category,                                      highlight: false },
] : [])

// Computed properties for add score visibility / active source
const canAddScoreButton = computed(() => {
  if (!auth.isLoggedIn) return false
  const user = auth.user
  if (!user) return false
  return (user.depositBalance >= 5 || user.freeplayBalance >= 1)
})

const addScoreError = computed(() => {
  const amount = Number(addScoreForm.value.amount)
  const walletType = addScoreForm.value.walletType
  const user = auth.user
  if (!user) return ''

  const walletBalance = walletType === 'deposit' ? user.depositBalance : user.freeplayBalance

  if (isNaN(amount) || amount <= 0) {
    return 'Please enter a valid transfer amount.'
  }

  // 1. Minimum limit check
  if (walletType === 'deposit' && amount < 5) {
    return 'Minimum cash deposit transfer is $5.'
  }
  if (walletType === 'freeplay' && amount < 1) {
    return 'Minimum freeplay transfer is $1.'
  }

  // 2. Insufficient balance check
  if (amount > walletBalance) {
    const formattedType = walletType === 'deposit' ? 'deposit' : 'freeplay'
    return `You have $${walletBalance.toFixed(2)} in ${formattedType} wallet and you are trying to add $${amount.toFixed(2)}.`
  }

  return ''
})

const currentWithdrawTarget = computed(() => {
  if (!myAccount.value) return 0
  if (myAccount.value.activeWalletSource === 'deposit') {
    return 3 * (myAccount.value.lastChargedAmount || 0)
  }
  if (myAccount.value.activeWalletSource === 'freeplay') {
    return 10
  }
  return 0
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

onMounted(async () => {
  const { id } = route.params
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
      myAccount.value = accountsRes.data.data.find(a => a.gameName === id) || null
    } else {
      const { data } = await api.get(`/games/${id}`)
      game.value = { ...data.data, color1: '#1a0a2e', color2: '#2d1144' }
    }
    // The router only knows a generic title/description at navigation time
    // (game data hasn't loaded yet) -- refine both once we know the actual game.
    if (game.value?.displayName) {
      document.title = `Play ${game.value.displayName} Online — Uptown Slots`
      const desc = document.querySelector('meta[name="description"]')
      if (desc) desc.setAttribute('content', `Play ${game.value.displayName} online at Uptown Slots. Launch instantly on web, Android, or iOS and win real daily rewards.`)
    }
  } catch { router.push('/games') }
  finally { ui.stopLoading() }

  // Background sync (slow, calls external APIs to sync balance in background)
  if (auth.isLoggedIn && myAccount.value) {
    syncLiveBalance(true)
  }
})

function playGame() {
  if (!auth.isLoggedIn) return router.push('/login')
  ui.info(`Launching ${game.value?.displayName}...`)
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
  showCreateAccount.value = true
}

function copyToClipboard(text) {
  if (!text) return
  navigator.clipboard.writeText(text)
  ui.success('Copied to clipboard!')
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
  usernameError.value = ''
  try {
    const payload = {
      gameName: game.value.id,
      autoGenerate: regMode.value === 'auto'
    }
    if (regMode.value === 'manual') {
      payload.username = newAcc.value.username
      payload.nickname = newAcc.value.nickname
      payload.password = newAcc.value.password
    }
    const { data } = await api.post('/games/accounts', payload)
    myAccount.value = data.data
    showCreateAccount.value = false
    activeTab.value = 'account'
    ui.success('Account created!')
    await syncLiveBalance()
  } catch (e) {
    const errMsg = e.response?.data?.message || 'Failed to create account'
    const lowerMsg = errMsg.toLowerCase()
    if (
      lowerMsg.includes('login name have used') ||
      lowerMsg.includes('code: 20') ||
      lowerMsg.includes('already exists') ||
      lowerMsg.includes('already taken') ||
      lowerMsg.includes('unknownerrorcode')
    ) {
      usernameError.value = 'Username already taken, please use a different one.'
      ui.error('Username already taken. Please try a different one.')
    } else {
      ui.error(errMsg)
    }
  } finally {
    creatingAccount.value = false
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
  } else if (auth.user?.freeplayBalance > 1) {
    addScoreForm.value.walletType = 'freeplay'
  }
  addScoreForm.value.amount = 5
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
    await auth.fetchMe()
    showAddScore.value = false
    ui.success(`Successfully loaded $${addScoreForm.value.amount} to your game balance!`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to add score')
  } finally {
    submittingAdd.value = false
  }
}

function openWithdraw() {
  if (!isWithdrawSatisfied.value) {
    ui.error('Redeem criteria not yet met for this session.')
    return
  }
  withdrawAmount.value = myAccount.value.balance
  showWithdrawModal.value = true
}

async function handleWithdraw() {
  submittingWithdraw.value = true
  try {
    const { data } = await api.post(`/games/accounts/${myAccount.value._id}/withdraw`, {
      amount: withdrawAmount.value
    })
    myAccount.value = data.data.account
    await auth.fetchMe()
    showWithdrawModal.value = false
    ui.success(`Withdrawal successful! Received $${data.data.creditAmount} in your platform cash wallet.`)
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
