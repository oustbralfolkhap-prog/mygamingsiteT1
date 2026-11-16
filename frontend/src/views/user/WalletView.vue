<template>
  <AppLayout>
    <div class="mb-xl">
      <h1 class="font-display font-bold text-5xl text-on-surface">Wallet</h1>
      <p class="text-on-surface-variant text-lg mt-1">Securely manage your funds and track all transactions.</p>
    </div>

    <!-- Balance Row -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-lg mb-xl">
      <div class="glass rounded-2xl p-lg relative overflow-hidden">
        <div class="absolute -right-8 -top-8 w-32 h-32 bg-primary/10 rounded-full blur-2xl"></div>
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Deposit Balance</p>
        <h3 class="font-display font-bold text-4xl text-primary">${{ fmtMoney(auth.user?.depositBalance) }}</h3>
        <p class="text-xs text-on-surface-variant mt-1">Available for games</p>
      </div>
      <div class="glass rounded-2xl p-lg relative overflow-hidden">
        <div class="absolute -right-8 -top-8 w-32 h-32 bg-secondary/10 rounded-full blur-2xl"></div>
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Freeplay Balance</p>
        <h3 class="font-display font-bold text-4xl text-secondary">${{ fmtMoney(auth.user?.freeplayBalance) }}</h3>
        <p class="text-xs text-on-surface-variant mt-1">From spins & bonuses</p>

        <!-- Convert to Deposit -->
        <div class="mt-md pt-md border-t border-outline-variant/20">
          <button v-if="!showConvertForm" @click="openConvertForm"
            :disabled="(auth.user?.freeplayBalance || 0) < 10"
            class="w-full btn-secondary text-xs py-sm rounded-xl font-bold uppercase tracking-wider flex items-center justify-center gap-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
            <span class="material-symbols-outlined text-sm">currency_exchange</span>
            Convert to Deposit
          </button>
          <p v-if="!showConvertForm && (auth.user?.freeplayBalance || 0) < 10" class="text-[10px] text-on-surface-variant mt-1.5 text-center">
            Minimum $10 freeplay balance required to convert.
          </p>

          <div v-else class="space-y-sm animate-fade-in">
            <label class="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block">Amount to Convert (min $10)</label>
            <div class="relative">
              <span class="absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant font-bold text-sm">$</span>
              <input v-model="convertAmount" type="number" min="10" :max="auth.user?.freeplayBalance"
                class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl py-sm pl-8 pr-3 text-sm text-on-surface focus:border-secondary outline-none font-bold" />
            </div>
            <p class="text-[10px] text-on-surface-variant">
              You'll receive <span class="text-secondary font-bold">${{ fmtMoney(convertPreview) }}</span> deposit balance (10% rate).
            </p>
            <p v-if="convertError" class="text-[10px] text-error font-semibold">{{ convertError }}</p>
            <div class="flex gap-xs">
              <button @click="submitConvert" :disabled="convertingFreeplay"
                class="flex-1 btn-primary text-xs py-sm rounded-xl font-bold uppercase tracking-wider flex items-center justify-center gap-xs cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="convertingFreeplay" size="sm" color="#ffffff" />
                <span>{{ convertingFreeplay ? 'Converting...' : 'Confirm' }}</span>
              </button>
              <button @click="closeConvertForm" :disabled="convertingFreeplay"
                class="px-md btn-secondary text-xs py-sm rounded-xl font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50">
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-xl">
      <!-- Deposit / Withdrawal Methods Panel -->
      <div class="lg:col-span-7 glass rounded-2xl p-lg">
        <!-- Tabs Header -->
        <div class="flex gap-lg border-b border-outline-variant/30 pb-md mb-lg">
          <button @click="activeTab = 'deposit'"
            :class="activeTab === 'deposit' ? 'text-primary border-b-2 border-primary' : 'text-on-surface-variant hover:text-white'"
            class="pb-sm font-display font-bold text-xl uppercase flex items-center gap-xs cursor-pointer transition-all">
            <span class="material-symbols-outlined text-base">add_circle</span>
            Deposit
          </button>
          <button @click="activeTab = 'withdraw'"
            :class="activeTab === 'withdraw' ? 'text-secondary border-b-2 border-secondary' : 'text-on-surface-variant hover:text-white'"
            class="pb-sm font-display font-bold text-xl uppercase flex items-center gap-xs cursor-pointer transition-all">
            <span class="material-symbols-outlined text-base">arrow_circle_down</span>
            Withdrawal
          </button>
        </div>

        <!-- Tab 1: DEPOSIT FUNDS -->
        <div v-if="activeTab === 'deposit'" class="space-y-lg animate-fade-in">
          <!-- Deposit Methods Grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-lg mb-md">
            <!-- Chime Card -->
            <div @click="openDepositModal('chime')"
              class="glass border border-primary/20 hover:border-primary/50 rounded-2xl p-lg flex flex-col items-center text-center cursor-pointer transition-all duration-300 hover:shadow-gold group active:scale-98">
              <div class="w-16 h-16 rounded-full bg-[#112419] border border-green-500/20 flex items-center justify-center mb-md group-hover:scale-110 transition-transform duration-300 p-3">
                <img :src="chimeLogoUrl" alt="Chime Logo" class="w-full h-full object-contain" />
              </div>
              <h4 class="font-display font-bold text-lg text-on-surface">Deposit via Chime</h4>
              <p class="text-xs text-on-surface-variant mt-sm leading-relaxed">Instant manual credit using secure Chime tags and QR transfers.</p>
              <span class="mt-md text-xs font-bold text-primary flex items-center gap-xs uppercase tracking-wider group-hover:text-white transition-colors">
                SELECT METHOD
                <span class="material-symbols-outlined text-xs">arrow_forward</span>
              </span>
            </div>

            <!-- PayPal Card -->
            <div @click="openDepositModal('paypal')"
              class="glass border border-secondary/20 hover:border-secondary/50 rounded-2xl p-lg flex flex-col items-center text-center cursor-pointer transition-all duration-300 hover:shadow-purple group active:scale-98">
              <div class="w-16 h-16 rounded-full bg-[#0a152e] border border-blue-500/20 flex items-center justify-center mb-md group-hover:scale-110 transition-transform duration-300 p-3">
                <img :src="paypalLogoUrl" alt="PayPal Logo" class="w-full h-full object-contain" />
              </div>
              <h4 class="font-display font-bold text-lg text-on-surface">Deposit via PayPal</h4>
              <p class="text-xs text-on-surface-variant mt-sm leading-relaxed">Fast manual credit via PayPal tags and secure link transfers.</p>
              <span class="mt-md text-xs font-bold text-secondary flex items-center gap-xs uppercase tracking-wider group-hover:text-white transition-colors">
                SELECT METHOD
                <span class="material-symbols-outlined text-xs">arrow_forward</span>
              </span>
            </div>

            <!-- Google Pay Card -->
            <div @click="openCloverDeposit('google_pay')"
              class="glass border border-outline-variant hover:border-primary/50 rounded-2xl p-lg flex flex-col items-center text-center cursor-pointer transition-all duration-300 hover:shadow-gold group active:scale-98">
              <div class="w-16 h-16 rounded-full bg-[#0a0e14] border border-outline-variant flex items-center justify-center mb-md p-4 group-hover:scale-110 transition-transform duration-300">
                <img :src="googlePayLogoUrl" alt="Google Pay" class="w-full h-full object-contain" />
              </div>
              <h4 class="font-display font-bold text-lg text-on-surface">Google Pay</h4>
              <p class="text-xs text-on-surface-variant mt-sm leading-relaxed">Instant card deposit via Google Pay, powered by Clover.</p>
              <span class="mt-md text-xs font-bold text-primary flex items-center gap-xs uppercase tracking-wider group-hover:text-white transition-colors">
                SELECT METHOD
                <span class="material-symbols-outlined text-xs">arrow_forward</span>
              </span>
            </div>

            <!-- Apple Pay Card -->
            <div @click="openCloverDeposit('apple_pay')"
              class="glass border border-outline-variant hover:border-primary/50 rounded-2xl p-lg flex flex-col items-center text-center cursor-pointer transition-all duration-300 hover:shadow-gold group active:scale-98">
              <div class="w-16 h-16 rounded-full bg-black border border-outline-variant flex items-center justify-center mb-md p-4 group-hover:scale-110 transition-transform duration-300">
                <img :src="applePayLogoUrl" alt="Apple Pay" class="w-full h-full object-contain" />
              </div>
              <h4 class="font-display font-bold text-lg text-on-surface">Apple Pay</h4>
              <p class="text-xs text-on-surface-variant mt-sm leading-relaxed">Instant card deposit via Apple Pay, powered by Clover.</p>
              <span class="mt-md text-xs font-bold text-primary flex items-center gap-xs uppercase tracking-wider group-hover:text-white transition-colors">
                SELECT METHOD
                <span class="material-symbols-outlined text-xs">arrow_forward</span>
              </span>
            </div>

            <!-- Card Card -->
            <div @click="openCloverDeposit('card')"
              class="glass border border-outline-variant hover:border-primary/50 rounded-2xl p-lg flex flex-col items-center text-center cursor-pointer transition-all duration-300 hover:shadow-gold group active:scale-98">
              <div class="w-16 h-16 rounded-full bg-white border border-outline-variant flex items-center justify-center gap-1 mb-md p-2.5 group-hover:scale-110 transition-transform duration-300">
                <img :src="visaLogoUrl" alt="Visa" class="w-1/2 h-1/2 object-contain" />
                <img :src="mastercardLogoUrl" alt="Mastercard" class="w-1/2 h-1/2 object-contain" />
              </div>
              <h4 class="font-display font-bold text-lg text-on-surface">Pay with Card</h4>
              <p class="text-xs text-on-surface-variant mt-sm leading-relaxed">Instant deposit with your debit or credit card, powered by Clover.</p>
              <span class="mt-md text-xs font-bold text-primary flex items-center gap-xs uppercase tracking-wider group-hover:text-white transition-colors">
                SELECT METHOD
                <span class="material-symbols-outlined text-xs">arrow_forward</span>
              </span>
            </div>
          </div>
        </div>

        <!-- Tab 2: WITHDRAW FUNDS -->
        <div v-else class="space-y-lg animate-fade-in">
          <!-- KYC Gate -->
          <div v-if="auth.user?.kycStatus !== 'approved'" class="text-center p-xl glass rounded-2xl border border-secondary/20">
            <span class="material-symbols-outlined text-secondary text-5xl mb-sm block">badge</span>
            <p class="text-on-surface font-bold">Identity Verification Required</p>
            <p class="text-xs text-on-surface-variant mt-xs max-w-sm mx-auto">
              <template v-if="auth.user?.kycStatus === 'pending'">
                Your verification is under review. You'll be able to withdraw once it's approved.
              </template>
              <template v-else>
                Please verify your identity before requesting a withdrawal. Deposits and gameplay are unaffected.
              </template>
            </p>
            <router-link v-if="auth.user?.kycStatus !== 'pending'" to="/kyc"
              class="inline-flex items-center gap-xs mt-md btn-primary px-lg py-sm rounded-xl text-xs font-bold uppercase tracking-wider">
              <span class="material-symbols-outlined text-sm">verified_user</span>
              Verify My Identity
            </router-link>
          </div>

          <!-- Withdrawal Methods Grid -->
          <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-lg mb-md">
            <!-- Dynamic Payout Card -->
            <div v-for="method in activePayoutMethods" :key="method._id || method.id"
              @click="openWithdrawModal(method.type)"
              class="glass border rounded-2xl p-lg flex flex-col items-center text-center cursor-pointer transition-all duration-300 hover:shadow-lg group active:scale-98"
              :class="method.type === 'chime' ? 'border-green-500/20 hover:border-green-500/50 hover:shadow-green-500/15' : 'border-blue-500/20 hover:border-blue-500/50 hover:shadow-blue-500/15'">
              <div class="w-16 h-16 rounded-full flex items-center justify-center mb-md group-hover:scale-110 transition-transform duration-300 p-3"
                :class="method.type === 'chime' ? 'bg-[#112419] border border-green-500/20' : 'bg-[#0a152e] border border-blue-500/20'">
                <img :src="method.type === 'chime' ? chimeLogoUrl : paypalLogoUrl" :alt="method.name" class="w-full h-full object-contain" />
              </div>
              <h4 class="font-display font-bold text-lg text-on-surface capitalize">Payout to {{ method.name }}</h4>
              <p class="text-xs text-on-surface-variant mt-sm leading-relaxed">
                Secure manual payout direct to your {{ method.name }} details.
              </p>
              <span class="mt-md text-xs font-bold flex items-center gap-xs uppercase tracking-wider group-hover:text-white transition-colors"
                :class="method.type === 'chime' ? 'text-green-400' : 'text-blue-400'">
                REQUEST WITHDRAWAL
                <span class="material-symbols-outlined text-xs">arrow_forward</span>
              </span>
            </div>

            <!-- Fallback if no withdrawal methods are enabled -->
            <div v-if="activePayoutMethods.length === 0" class="col-span-2 text-center p-xl glass rounded-2xl border border-outline-variant/20">
              <span class="material-symbols-outlined text-on-surface-variant text-5xl mb-sm block">money_off</span>
              <p class="text-on-surface font-bold">No payout methods currently available</p>
              <p class="text-xs text-on-surface-variant mt-xs">Please contact support or check back later.</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Transaction History -->
      <div class="lg:col-span-5 glass rounded-2xl overflow-hidden flex flex-col h-full">
        <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center shrink-0">
          <h3 class="font-display font-semibold text-xl text-on-surface">Transaction History</h3>
          <div class="flex gap-xs">
            <button v-for="f in txFilters" :key="f"
              @click="txFilter = f"
              :class="txFilter === f ? 'bg-primary text-on-primary' : 'glass text-on-surface-variant'"
              class="px-md py-xs rounded-full text-xs font-bold uppercase transition-all">{{ f }}</button>
          </div>
        </div>
        <div class="flex-1 overflow-y-auto min-h-[300px]" style="scrollbar-width: thin;">
          <div v-if="unifiedTransactions.length === 0" class="p-xl text-center">
            <span class="material-symbols-outlined text-on-surface-variant text-5xl block mb-sm">receipt_long</span>
            <p class="text-on-surface-variant">No transactions yet</p>
          </div>
          <div v-for="tx in unifiedTransactions" :key="tx.key"
            class="flex items-center justify-between p-md border-b border-outline-variant/20 hover:bg-surface-variant/20 transition-all">
            <div class="flex items-center gap-md">
              <div class="w-10 h-10 rounded-lg flex items-center justify-center"
                :class="tx.displayStatus === 'approved' ? 'bg-primary/10 text-primary' : (tx.displayStatus === 'rejected' || tx.displayStatus === 'expired') ? 'bg-error/10 text-error' : 'bg-on-surface-variant/10 text-on-surface-variant'">
                <span class="material-symbols-outlined text-sm">{{ tx.displayStatus === 'approved' ? 'check_circle' : tx.displayStatus === 'rejected' ? 'cancel' : tx.displayStatus === 'expired' ? 'event_busy' : 'schedule' }}</span>
              </div>
              <div>
                <p class="font-bold text-on-surface capitalize text-sm">{{ tx.method?.replace('_', ' ') }} {{ tx.txType === 'deposit' ? 'Deposit' : 'Withdrawal' }}</p>
                <p class="text-[11px] text-on-surface-variant mt-0.5">{{ tx.ticketId }} · {{ formatDate(tx.createdAt) }}</p>
                
                <!-- Notes Visibility -->
                <p v-if="tx.txType === 'deposit' && tx.internalNotes" class="text-[10px] text-error/90 italic mt-1 leading-normal max-w-[200px] sm:max-w-[300px] truncate" :title="tx.internalNotes">
                  Feedback: "{{ tx.internalNotes }}"
                </p>
                <p v-if="tx.txType === 'withdrawal' && tx.adminNotes" class="text-[10px] text-error/90 italic mt-1 leading-normal max-w-[200px] sm:max-w-[300px] truncate" :title="tx.adminNotes">
                  Feedback: "{{ tx.adminNotes }}"
                </p>

                <!-- Payment Proof Receipt Image Visibility -->
                <div v-if="tx.txType === 'withdrawal' && tx.status === 'approved' && tx.proofUrl" class="mt-1">
                  <button @click="openLightbox(tx.proofUrl)" 
                    class="text-[10px] text-primary font-bold flex items-center gap-xs hover:text-white transition-colors cursor-pointer bg-primary/10 px-2 py-1 rounded-md border border-primary/20">
                    <span class="material-symbols-outlined text-[12px]">image</span> View Payout Receipt
                  </button>
                </div>
              </div>
            </div>
            <div class="text-right">
              <p class="font-bold text-sm" :class="tx.txType === 'deposit' ? 'text-primary' : 'text-error'">
                {{ tx.txType === 'deposit' ? '+' : '-' }}${{ fmtMoney(tx.amount) }}
              </p>
              <span class="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase inline-block mt-1"
                :class="{
                  'bg-on-surface-variant/10 text-on-surface-variant': tx.displayStatus === 'pending',
                  'bg-primary/10 text-primary': tx.displayStatus === 'approved',
                  'bg-error/10 text-error': tx.displayStatus === 'rejected',
                  'bg-secondary/10 text-secondary': tx.displayStatus === 'under_review',
                  'bg-outline-variant/20 text-on-surface-variant': tx.displayStatus === 'expired',
                }">{{ tx.displayStatus }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Deposit Popup Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showDepositModal" @click.self="closeDepositModal"
          class="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-md overflow-y-auto">
          <div class="glass-gold w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-primary/20 text-on-surface my-auto">
            <!-- Modal Header -->
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-primary flex items-center gap-sm capitalize">
                <img :src="depositMethod === 'chime' ? chimeLogoUrl : paypalLogoUrl" :alt="depositMethod" class="w-6 h-6 object-contain shrink-0" />
                Deposit via {{ depositMethod }}
              </h3>
              <button @click="closeDepositModal" class="cursor-pointer text-on-surface-variant hover:text-error transition-colors">
                <span class="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <!-- Loading state if fetching accounts -->
            <div v-if="loadingAccounts" class="p-xl text-center flex flex-col items-center justify-center space-y-sm bg-background/90">
              <div class="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
              <p class="text-xs text-on-surface-variant">Loading accounts...</p>
            </div>

            <!-- Main form when loaded -->
            <div v-else-if="receivingAccounts.length > 0" class="p-lg space-y-lg max-h-[75vh] overflow-y-auto bg-background/90" style="scrollbar-width: thin;">
              <!-- Select target receiving account -->
              <div class="space-y-xs">
                <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Select Receiving {{ depositMethod }} Account</label>
                <select v-model="selectedAccountId"
                  class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-primary outline-none transition-all text-sm">
                  <option v-for="acc in filteredAccounts" :key="acc._id" :value="acc._id">
                    {{ acc.name }} ({{ acc.tag }})
                  </option>
                </select>
              </div>

              <!-- Display Chosen Account Details -->
              <div v-if="activeReceivingAccount" class="bg-surface-container-low rounded-2xl p-lg border border-outline-variant/30 space-y-md">
                <p class="text-xs font-bold uppercase tracking-wider text-primary">Receiving Account Details</p>
                
                <div class="flex flex-col gap-md bg-[#0F0A1A] p-lg rounded-2xl border border-outline-variant/30 items-center">
                  <!-- QR Code Display (Massive Direct scanning frame) -->
                  <div v-if="activeReceivingAccount.qrCodeUrl" class="flex flex-col items-center justify-center p-md bg-[#1B152A]/80 rounded-2xl border border-primary/20 w-full max-w-[280px]">
                    <img :src="activeReceivingAccount.qrCodeUrl" class="w-56 h-56 object-contain rounded-xl border border-white/10 hover:scale-105 transition-transform duration-300" />
                    <button @click="downloadQrCode(activeReceivingAccount.qrCodeUrl, activeReceivingAccount.name)" 
                      class="mt-sm text-xs text-primary font-bold flex items-center gap-xs hover:text-white transition-colors cursor-pointer bg-primary/10 px-md py-2 rounded-xl w-full justify-center border border-primary/10">
                      <span class="material-symbols-outlined text-sm">download</span> Download QR Code
                    </button>
                  </div>

                  <!-- Details Row -->
                  <div class="w-full space-y-md text-left border-t border-outline-variant/20 pt-md mt-xs">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
                      <div>
                        <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Account Name</p>
                        <p class="font-bold text-base text-on-surface mt-0.5">{{ activeReceivingAccount.name }}</p>
                      </div>
                      <div>
                        <p class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Account Tag / Handle</p>
                        <div class="flex items-center justify-between gap-xs mt-1 bg-[#0F0A1A]/80 px-md py-2 rounded-xl border border-outline-variant/30">
                          <span class="font-mono text-sm text-primary truncate select-all">{{ activeReceivingAccount.tag }}</span>
                          <button @click="copy(activeReceivingAccount.tag)" class="text-primary hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-primary/10 rounded-lg">
                            <span class="material-symbols-outlined text-sm">content_copy</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="text-[10px] text-on-surface-variant/80 border-t border-outline-variant/20 pt-sm leading-relaxed">
                  📢 Please copy the tag or scan the QR code above to complete your transaction on the external {{ depositMethod === 'chime' ? 'Chime' : 'PayPal' }} app before submitting below.
                </div>
              </div>

              <!-- User Sender Info Form -->
              <div class="border-t border-outline-variant/30 pt-md space-y-md">
                <p class="text-xs font-bold uppercase tracking-wider text-on-surface">Submit Payment Confirmation</p>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  <div class="space-y-xs">
                    <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Your {{ depositMethod === 'chime' ? 'Chime Tag' : 'PayPal Email/Name' }}</label>
                    <input v-model="senderTag" :placeholder="depositMethod === 'chime' ? 'e.g. $yourtag' : 'e.g. yourpayal@email.com'"
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-sm text-on-surface focus:border-primary outline-none" />
                  </div>
                  <div class="space-y-xs">
                    <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Amount Sent (USD)</label>
                    <div class="relative">
                      <span class="absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant font-bold">$</span>
                      <input v-model="depositAmount" type="number" placeholder="0.00"
                        class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-8 text-sm text-on-surface focus:border-primary outline-none font-bold" />
                    </div>
                    <p class="text-[10px] text-primary/95 leading-normal mt-1 flex items-center gap-xs">
                      <span class="material-symbols-outlined text-xs text-primary">info</span>
                      Deposits under $5.00 are considered promo/free and credited as Freeplay instead of Cash upon approval.
                    </p>
                  </div>
                </div>

                <!-- Upload Screenshot Proof -->
                <div class="space-y-xs">
                  <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Upload Payment Screenshot Proof</label>
                  <div class="flex gap-md items-center">
                    <div v-if="proofPreview" class="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-primary/30 shadow">
                      <img :src="proofPreview" class="w-full h-full object-cover" />
                      <button @click="clearProof" class="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity text-error cursor-pointer">
                        <span class="material-symbols-outlined text-sm font-bold">delete</span>
                      </button>
                    </div>
                    <button @click="triggerFileInput" class="btn-secondary text-xs px-md py-sm flex items-center gap-xs cursor-pointer">
                      <span class="material-symbols-outlined text-sm">photo_camera</span>
                      {{ proofPreview ? 'Change Screenshot' : 'Choose File' }}
                    </button>
                    <input type="file" ref="fileInput" class="hidden" accept="image/*" @change="onFileSelected" />
                  </div>
                </div>
              </div>

              <!-- Submit Button -->
              <button @click="submitDeposit" :disabled="submittingDeposit || !senderTag.trim() || !depositAmount || !proofPreview"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="submittingDeposit" size="sm" color="#ffffff" />
                <span>{{ submittingDeposit ? 'Submitting Deposit...' : 'Submit Deposit Confirmation' }}</span>
              </button>
            </div>

            <div v-else class="p-xl text-center space-y-sm bg-background/90">
              <span class="material-symbols-outlined text-on-surface-variant text-5xl">warning</span>
              <p class="text-on-surface-variant text-sm font-semibold">No active receiving accounts found for {{ depositMethod }}.</p>
              <p class="text-xs text-on-surface-variant">Please contact support to complete your deposit.</p>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Clover (Card/Google Pay/Apple Pay) Deposit Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showCloverModal" @click.self="closeCloverModal"
          class="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-md overflow-y-auto">
          <div class="glass-gold w-full max-w-md rounded-2xl overflow-hidden shadow-2xl border border-primary/20 text-on-surface my-auto">
            <!-- Modal Header -->
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-primary flex items-center gap-sm">
                <span class="w-6 h-6 rounded-full flex items-center justify-center shrink-0 p-1"
                  :class="cloverMethod === 'apple_pay' ? 'bg-black' : cloverMethod === 'google_pay' ? 'bg-[#0a0e14]' : 'bg-white'">
                  <img :src="cloverMethodLogoUrl" :alt="cloverMethodLabel" class="w-full h-full object-contain" />
                </span>
                {{ cloverMethodLabel }}
              </h3>
              <button @click="closeCloverModal" class="cursor-pointer text-on-surface-variant hover:text-error transition-colors">
                <span class="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <!-- Step 1: Amount entry -->
            <div v-if="cloverStep === 'amount'" class="p-lg space-y-md bg-background/90">
              <div class="space-y-xs">
                <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Deposit Amount (USD)</label>
                <div class="relative">
                  <span class="absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant font-bold">$</span>
                  <input v-model="cloverAmount" type="number" placeholder="0.00"
                    class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-8 text-sm text-on-surface focus:border-primary outline-none font-bold" />
                </div>
                <p class="text-[10px] text-on-surface-variant mt-1">Min ${{ CLOVER_MIN_DEPOSIT }} &middot; Max ${{ CLOVER_MAX_DEPOSIT }}</p>
              </div>
              <p v-if="cloverError" class="text-[11px] text-error font-semibold">{{ cloverError }}</p>
              <button @click="submitCloverDeposit" :disabled="cloverSubmitting || !cloverAmountValid"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="cloverSubmitting" size="sm" color="#ffffff" />
                <span>{{ cloverSubmitting ? 'Starting Payment...' : 'Continue to Payment' }}</span>
              </button>
            </div>

            <!-- Step 2: Payment opened in a new tab -->
            <div v-else class="p-xl text-center space-y-md bg-background/90">
              <template v-if="cloverManualHref">
                <span class="material-symbols-outlined text-secondary text-5xl">open_in_new</span>
                <p class="font-bold text-on-surface">Your browser blocked the new tab</p>
                <p class="text-xs text-on-surface-variant leading-relaxed">Tap below to open your payment page manually.</p>
                <a :href="cloverManualHref" target="_blank" rel="noopener"
                  class="btn-primary inline-flex px-lg py-sm rounded-xl text-xs font-bold uppercase tracking-wider">
                  Open Payment Page
                </a>
              </template>
              <template v-else>
                <span class="material-symbols-outlined text-primary text-5xl">task_alt</span>
                <p class="font-bold text-on-surface">Payment page opened in a new tab</p>
                <p class="text-xs text-on-surface-variant leading-relaxed">
                  Complete your ${{ cloverAmount }} payment there. You don't need to keep this window open --
                  we'll notify you here the instant it's confirmed and your balance will update automatically.
                </p>
              </template>
              <button @click="closeCloverModal" class="btn-secondary px-lg py-sm rounded-xl text-xs font-bold uppercase tracking-wider">
                Done
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Withdrawal Popup Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showWithdrawModal" @click.self="closeWithdrawModal"
          class="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-md overflow-y-auto">
          <div class="glass-gold w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-primary/20 text-on-surface my-auto">
            <!-- Modal Header -->
            <div class="px-lg py-md border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 class="font-display font-semibold text-xl text-secondary flex items-center gap-sm capitalize">
                <img :src="withdrawMethod === 'chime' ? chimeLogoUrl : paypalLogoUrl" :alt="withdrawMethod" class="w-6 h-6 object-contain shrink-0" />
                Withdraw to {{ withdrawMethod }}
              </h3>
              <button @click="closeWithdrawModal" class="cursor-pointer text-on-surface-variant hover:text-error transition-colors">
                <span class="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <!-- Withdrawal Form -->
            <div class="p-lg space-y-lg max-h-[75vh] overflow-y-auto bg-background/90" style="scrollbar-width: thin;">
              
              <!-- Available Balance Guide Box -->
              <div class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30 text-center">
                <p class="text-[10px] text-on-surface-variant uppercase font-bold tracking-wider">Available Deposit Wallet Balance</p>
                <p class="font-display font-black text-2xl text-secondary mt-1">${{ fmtMoney(auth.user?.depositBalance) }}</p>
              </div>

              <!-- Inputs -->
              <div class="space-y-md">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  <div class="space-y-xs">
                    <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Your {{ withdrawMethod === 'chime' ? 'Chime Tag' : 'PayPal Email/Name' }}</label>
                    <input v-model="receiverTag" :placeholder="withdrawMethod === 'chime' ? 'e.g. $yourtag' : 'e.g. yourpaypal@email.com'"
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-sm text-on-surface focus:border-secondary outline-none font-bold" />
                  </div>
                  <div class="space-y-xs">
                    <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Account Holder Name</label>
                    <input v-model="receiverName" placeholder="e.g. Hammad Maqsood"
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-sm text-on-surface focus:border-secondary outline-none font-bold" />
                  </div>
                </div>

                <div class="space-y-xs">
                  <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Withdrawal Amount (USD)</label>
                  <div class="relative">
                    <span class="absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant font-bold">$</span>
                    <input v-model="withdrawAmount" type="number" placeholder="0.00" :max="auth.user?.depositBalance"
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-8 text-sm text-on-surface focus:border-secondary outline-none font-bold" />
                  </div>
                  <p v-if="Number(withdrawAmount) > (auth.user?.depositBalance || 0)" class="text-[10px] text-error font-semibold mt-1">
                    ❌ Requested amount exceeds your available deposit balance.
                  </p>
                </div>

                <!-- User QR Code screenshot (optional) -->
                <div class="space-y-xs">
                  <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Your Payment QR Code (Optional)</label>
                  <div class="flex gap-md items-center">
                    <div v-if="receiverQrPreview" class="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-secondary/30 shadow">
                      <img :src="receiverQrPreview" class="w-full h-full object-cover" />
                      <button @click="clearWithdrawQr" class="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity text-error cursor-pointer">
                        <span class="material-symbols-outlined text-sm font-bold">delete</span>
                      </button>
                    </div>
                    <button @click="triggerWithdrawQrInput" class="btn-secondary text-xs px-md py-sm flex items-center gap-xs cursor-pointer">
                      <span class="material-symbols-outlined text-sm">qr_code_scanner</span>
                      {{ receiverQrPreview ? 'Change QR Image' : 'Upload payout QR' }}
                    </button>
                    <input type="file" ref="withdrawQrInput" class="hidden" accept="image/*" @change="onWithdrawQrSelected" />
                  </div>
                  <p class="text-[9px] text-on-surface-variant/80 mt-1">Uploading your QR screenshot speeds up manual payout processing!</p>
                </div>
              </div>

              <!-- Submit button -->
              <button @click="submitWithdrawal" 
                :disabled="submittingWithdraw || !receiverTag.trim() || !receiverName.trim() || !withdrawAmount || Number(withdrawAmount) <= 0 || Number(withdrawAmount) > (auth.user?.depositBalance || 0)"
                class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                <LoadingSpinner v-if="submittingWithdraw" size="sm" color="#ffffff" />
                <span>{{ submittingWithdraw ? 'Submitting Request...' : 'Submit Payout Request' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Image Lightbox Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showLightbox" @click="closeLightbox"
          class="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-md p-md cursor-zoom-out animate-fade-in">
          <div class="relative max-w-4xl max-h-[90vh] flex flex-col items-center justify-center" @click.stop>
            <!-- Close Button -->
            <button @click="closeLightbox" 
              class="absolute -top-12 right-0 cursor-pointer text-white hover:text-error transition-colors flex items-center gap-xs font-bold text-xs bg-black/40 px-sm py-1.5 rounded-lg">
              <span class="material-symbols-outlined text-sm">close</span> CLOSE
            </button>
            <img :src="lightboxImageUrl" class="max-w-full max-h-[80vh] object-contain rounded-xl border border-white/10 shadow-2xl" />
            <p class="text-xs text-on-surface-variant mt-sm">Admin Payment Proof Receipt</p>
          </div>
        </div>
      </Transition>
    </Teleport>
  </AppLayout>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { useNotificationsStore } from '@/store/notifications'
import api from '@/composables/useApi'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import chimeLogoUrl from '@/assets/chime.svg'
import paypalLogoUrl from '@/assets/paypal.svg'
import googlePayLogoUrl from '@/assets/googlepay.svg'
import applePayLogoUrl from '@/assets/applepay.svg'
import visaLogoUrl from '@/assets/visa.svg'
import mastercardLogoUrl from '@/assets/mastercard.svg'

const auth               = useAuthStore()
const ui                 = useUiStore()
const notifications      = useNotificationsStore()

const activeTab          = ref('deposit') // 'deposit' or 'withdraw'
const depositAmount      = ref('')
const senderTag          = ref('')
const payments           = ref([])
const txFilter           = ref('All')
const txFilters          = ['All', 'Pending', 'Approved']
const submittingDeposit  = ref(false)

const showDepositModal   = ref(false)
const depositMethod      = ref('chime') // 'chime' or 'paypal'
const loadingAccounts    = ref(false)
const receivingAccounts  = ref([])
const selectedAccountId  = ref('')
const proofPreview       = ref(null)
const fileInput          = ref(null)

// Withdrawal specific refs
const showWithdrawModal  = ref(false)
const withdrawMethod     = ref('chime') // 'chime' or 'paypal'
const withdrawAmount     = ref('')
const receiverTag        = ref('')
const receiverName       = ref('')
const receiverQrPreview  = ref(null)
const withdrawQrInput    = ref(null)
const submittingWithdraw = ref(false)
const withdrawalRequests = ref([])

// Clover (card/Google Pay/Apple Pay) deposit -- all three buttons hit the
// exact same backend session-creation endpoint and open the exact same kind
// of Clover-hosted page; `cloverMethod` only drives this modal's own label/
// icon, since Clover's Hosted Checkout API has no way to force which payment
// method shows on its page (it shows whatever the merchant account has
// enabled, auto-detected by browser/device -- Apple Pay only on Safari/iOS
// etc). No in-page polling here: the balance update + toast on approval/
// decline already arrive for free via the app-wide socket handling in
// ChatWidget.vue (`notification`/`balance_update` events), which the
// backend webhook triggers through the same notifyUser() helper used by
// every other deposit method -- works even if this modal/tab is closed by
// then, and even after a refresh, since the webhook credits the balance
// server-side regardless of what the frontend is doing.
const CLOVER_MIN_DEPOSIT = 5
const CLOVER_MAX_DEPOSIT = 2000
const showCloverModal    = ref(false)
const cloverMethod       = ref('card') // 'google_pay' | 'apple_pay' | 'card'
const cloverStep         = ref('amount') // 'amount' | 'opened'
const cloverAmount       = ref('')
const cloverSubmitting   = ref(false)
const cloverError        = ref('')
const cloverManualHref   = ref('') // fallback link if the new tab was blocked outright

const CLOVER_METHOD_META = {
  google_pay: { label: 'Deposit via Google Pay', logo: googlePayLogoUrl },
  apple_pay:  { label: 'Deposit via Apple Pay',  logo: applePayLogoUrl },
  card:       { label: 'Pay with Card',          logo: visaLogoUrl }
}
const cloverMethodLabel   = computed(() => CLOVER_METHOD_META[cloverMethod.value]?.label || 'Pay Online')
const cloverMethodLogoUrl = computed(() => CLOVER_METHOD_META[cloverMethod.value]?.logo || visaLogoUrl)
const cloverAmountValid = computed(() => {
  const amt = Number(cloverAmount.value)
  return Number.isFinite(amt) && amt >= CLOVER_MIN_DEPOSIT && amt <= CLOVER_MAX_DEPOSIT
})

function openCloverDeposit(method) {
  cloverMethod.value = method
  cloverAmount.value = ''
  cloverError.value = ''
  cloverManualHref.value = ''
  cloverStep.value = 'amount'
  showCloverModal.value = true
}

function closeCloverModal() {
  showCloverModal.value = false
}

async function submitCloverDeposit() {
  if (!cloverAmountValid.value) return
  cloverSubmitting.value = true
  cloverError.value = ''

  // window.open() must run synchronously inside the click handler to count
  // as "triggered by a user gesture" -- calling it only after the
  // api.post() below resolves gets silently blocked by the browser's popup
  // blocker (confirmed live: the request succeeded but no tab opened).
  // Opening a blank tab now and later pointing it at the real href once we
  // have it keeps it inside the gesture while still letting the amount be
  // validated server-side first.
  const newTab = window.open('', '_blank')
  // Writing this while the tab is still about:blank (same-origin, before the
  // cross-origin navigate to Clover below) replaces the few seconds of a
  // bare white page -- which otherwise looks broken/stalled -- with a
  // branded "redirecting" screen for however long the session-creation
  // request takes.
  if (newTab) {
    newTab.document.write(`
      <!doctype html><html><head><title>Redirecting to secure payment...</title>
      <style>
        body { margin:0; min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center;
               background:#16130b; color:#eae1d4; font-family:system-ui,-apple-system,sans-serif; gap:16px; }
        .spinner { width:40px; height:40px; border:4px solid rgba(242,202,80,0.15); border-top-color:#f2ca50;
                   border-radius:50%; animation:spin .8s linear infinite; }
        @keyframes spin { to { transform:rotate(360deg); } }
        p { font-size:14px; color:#d0c5af; }
      </style></head>
      <body><div class="spinner"></div><p>Redirecting you to secure payment...</p></body></html>
    `)
    newTab.document.close()
  }

  try {
    const { data } = await api.post('/payments/clover/checkout-session', { amount: Number(cloverAmount.value), method: cloverMethod.value })
    if (newTab) {
      newTab.location.href = data.data.href
    } else {
      // Popup blocked outright (blocker set to always-block) -- fall back
      // to a manual link rather than leaving the customer stuck.
      cloverManualHref.value = data.data.href
    }
    cloverStep.value = 'opened'
    // The new pending deposit otherwise doesn't show in Transaction History
    // until the next full page load -- payments.value is only populated on
    // mount/poll, nothing here was pushing this fresh record into it.
    fetchMyPayments(true)
  } catch (e) {
    if (newTab) newTab.close()
    cloverError.value = e.response?.data?.message || 'Could not start payment. Please try again.'
  } finally {
    cloverSubmitting.value = false
  }
}

// Freeplay -> Deposit conversion
const showConvertForm    = ref(false)
const convertAmount      = ref('')
const convertingFreeplay = ref(false)
const convertError       = ref('')

const convertPreview = computed(() => {
  const amt = Number(convertAmount.value)
  return Number.isFinite(amt) && amt > 0 ? amt * 0.10 : 0
})

const filteredAccounts = computed(() => {
  return receivingAccounts.value.filter(acc => acc.type === depositMethod.value)
})

const activeReceivingAccount = computed(() => {
  return receivingAccounts.value.find(acc => acc._id === selectedAccountId.value)
})

// Clover sessions expire 15 minutes after creation (Clover's own docs) -- a
// deposit that's still 'pending' well past that was never completed and
// never will be via this session. Doesn't touch the real stored status
// (still genuinely 'pending' in the DB, since a very late webhook should
// still be able to credit it correctly) -- this is purely a nicer label so
// an abandoned attempt doesn't sit looking perpetually "in progress".
const CLOVER_METHODS = ['clover', 'card', 'google_pay', 'apple_pay']
const CLOVER_SESSION_EXPIRY_MS = 20 * 60 * 1000
function displayStatusFor(tx) {
  if (tx.txType === 'deposit' && tx.status === 'pending' && CLOVER_METHODS.includes(tx.method)) {
    if (Date.now() - new Date(tx.createdAt).getTime() > CLOVER_SESSION_EXPIRY_MS) return 'expired'
  }
  return tx.status
}

const unifiedTransactions = computed(() => {
  const depositList = payments.value.map(p => ({
    ...p,
    txType: 'deposit',
    key: `dep-${p._id || p.id}`
  }))
  const withdrawalList = withdrawalRequests.value.map(w => ({
    ...w,
    txType: 'withdrawal',
    key: `wd-${w._id || w.id}`
  }))

  const merged = [...depositList, ...withdrawalList].map(tx => ({ ...tx, displayStatus: displayStatusFor(tx) }))
  merged.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  if (txFilter.value === 'All') return merged
  return merged.filter(t => t.status === txFilter.value.toLowerCase())
})

const pollingInterval       = ref(null)
let isWalletPolling         = false
const activePayoutMethods   = ref([])
const showLightbox          = ref(false)
const lightboxImageUrl      = ref('')

function openLightbox(url) {
  if (!url) return
  lightboxImageUrl.value = url
  showLightbox.value = true
}

function closeLightbox() {
  showLightbox.value = false
  lightboxImageUrl.value = ''
}

async function fetchMyPayments(silent = false) {
  if (!silent) ui.startLoading('Loading history...')
  try {
    const [depRes, wdRes, payoutRes] = await Promise.all([
      api.get('/payments/my'),
      api.get('/withdrawals/my'),
      api.get('/withdrawals/payout-methods')
    ])
    payments.value = depRes.data.data
    withdrawalRequests.value = wdRes.data.data
    activePayoutMethods.value = payoutRes.data.data
    await auth.fetchMe()
  } catch {}
  finally {
    if (!silent) ui.stopLoading()
  }
}

// The notification socket event (see ChatWidget.vue, which owns the shared
// connection) already tells us the moment admin approves/rejects a deposit
// or withdrawal -- react to it immediately instead of waiting for the next
// 30s poll tick, so the transaction list's status stops showing "pending"
// the moment it's resolved, not just the balance (which already updates
// live independently of this page via auth.user mutation).
watch(() => notifications.items[0], (newest) => {
  if (!newest) return
  if (newest.type.startsWith('deposit_') || newest.type.startsWith('withdrawal_')) {
    fetchMyPayments(true)
  }
  // The "complete your payment in the other tab" modal has nothing left to
  // wait for once the deposit is actually resolved -- the toast from this
  // same notification already told the player the outcome, so leaving the
  // modal sitting open on top of it would just be redundant.
  if (showCloverModal.value && (newest.type === 'deposit_approved' || newest.type === 'deposit_rejected')) {
    closeCloverModal()
  }
})

function stopWalletPolling() {
  if (pollingInterval.value) {
    clearInterval(pollingInterval.value)
    pollingInterval.value = null
  }
}

function startWalletPolling() {
  stopWalletPolling()
  pollingInterval.value = setInterval(async () => {
    if (isWalletPolling || document.hidden) return
    isWalletPolling = true
    try {
      await fetchMyPayments(true)
    } finally {
      isWalletPolling = false
    }
  }, 30000)
}

const handleWalletVisibility = () => {
  if (document.hidden) stopWalletPolling()
  else startWalletPolling()
}

onMounted(async () => {
  await fetchMyPayments(false)
  startWalletPolling()
  document.addEventListener('visibilitychange', handleWalletVisibility)
})

onUnmounted(() => {
  stopWalletPolling()
  document.removeEventListener('visibilitychange', handleWalletVisibility)
})

async function openDepositModal(method) {
  depositMethod.value = method
  showDepositModal.value = true
  loadingAccounts.value = true
  senderTag.value = ''
  depositAmount.value = ''
  proofPreview.value = null
  selectedAccountId.value = ''
  
  try {
    const { data } = await api.get('/payments/receiving-accounts')
    receivingAccounts.value = data.data
    const matching = data.data.find(acc => acc.type === method)
    if (matching) {
      selectedAccountId.value = matching._id
    }
  } catch (e) {
    console.error("Failed to load receiving accounts", e)
  } finally {
    loadingAccounts.value = false
  }
}

function closeDepositModal() {
  showDepositModal.value = false
}

function triggerFileInput() {
  if (fileInput.value) {
    fileInput.value.click()
  }
}

function onFileSelected(event) {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    ui.error('Image size must be less than 5MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => {
    proofPreview.value = e.target.result
  }
  reader.readAsDataURL(file)
}

function clearProof() {
  proofPreview.value = null
  if (fileInput.value) {
    fileInput.value.value = ''
  }
}

function downloadQrCode(url, name) {
  const a = document.createElement('a')
  a.href = url
  a.download = `${depositMethod.value}_qr_${name.toLowerCase().replace(/ /g, '_')}.png`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  ui.success('QR Code download started!')
}

async function submitDeposit() {
  if (!depositAmount.value || Number(depositAmount.value) <= 0) {
    ui.warning('Please enter a valid amount.'); return
  }
  if (!senderTag.value.trim()) {
    ui.warning('Please enter your sender tag.'); return
  }
  if (!proofPreview.value) {
    ui.warning('Please select a payment proof screenshot.'); return
  }

  submittingDeposit.value = true
  try {
    const { data } = await api.post('/payments/submit', {
      amount: depositAmount.value,
      method: depositMethod.value,
      proofUrl: proofPreview.value,
      senderTag: senderTag.value.trim(),
      receivingAccountId: selectedAccountId.value
    })
    payments.value.unshift(data.data)
    showDepositModal.value = false
    depositAmount.value = ''
    senderTag.value = ''
    proofPreview.value = null
    ui.success(`Deposit submitted successfully! Ticket ID: ${data.data.ticketId}`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to submit deposit confirmation')
  } finally {
    submittingDeposit.value = false
  }
}

function openWithdrawModal(method) {
  withdrawMethod.value = method
  showWithdrawModal.value = true
  withdrawAmount.value = ''
  receiverTag.value = ''
  receiverName.value = ''
  receiverQrPreview.value = null
}

function closeWithdrawModal() {
  showWithdrawModal.value = false
}

function triggerWithdrawQrInput() {
  if (withdrawQrInput.value) {
    withdrawQrInput.value.click()
  }
}

function onWithdrawQrSelected(event) {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    ui.error('Image size must be less than 5MB')
    return
  }
  const reader = new FileReader()
  reader.onload = (e) => {
    receiverQrPreview.value = e.target.result
  }
  reader.readAsDataURL(file)
}

function clearWithdrawQr() {
  receiverQrPreview.value = null
  if (withdrawQrInput.value) {
    withdrawQrInput.value.value = ''
  }
}

async function submitWithdrawal() {
  const amt = Number(withdrawAmount.value)
  if (isNaN(amt) || amt <= 0) {
    ui.warning('Please enter a valid amount to withdraw.'); return
  }
  if (amt > (auth.user?.depositBalance || 0)) {
    ui.warning('Insufficient deposit balance.'); return
  }
  if (!receiverTag.value.trim()) {
    ui.warning('Please enter your payout destination tag.'); return
  }
  if (!receiverName.value.trim()) {
    ui.warning('Please enter your payout account name.'); return
  }

  submittingWithdraw.value = true
  try {
    const { data } = await api.post('/withdrawals/request', {
      amount: amt,
      method: withdrawMethod.value,
      receiverTag: receiverTag.value.trim(),
      receiverName: receiverName.value.trim(),
      receiverQrUrl: receiverQrPreview.value || ''
    })
    
    withdrawalRequests.value.unshift(data.data)
    if (auth.user) {
      auth.user.depositBalance = data.currentBalance
    }
    
    showWithdrawModal.value = false
    ui.success(`Withdrawal request submitted! Ticket ID: ${data.data.ticketId}`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to submit withdrawal request')
  } finally {
    submittingWithdraw.value = false
  }
}

function openConvertForm() {
  convertError.value = ''
  convertAmount.value = String(auth.user?.freeplayBalance ? Math.floor(auth.user.freeplayBalance) : 10)
  showConvertForm.value = true
}

function closeConvertForm() {
  showConvertForm.value = false
  convertAmount.value = ''
  convertError.value = ''
}

async function submitConvert() {
  const amt = Number(convertAmount.value)
  convertError.value = ''

  if (!Number.isFinite(amt) || amt < 10) {
    convertError.value = 'Minimum $10 freeplay balance required to convert.'
    return
  }
  if (amt > (auth.user?.freeplayBalance || 0)) {
    convertError.value = 'Amount exceeds your available freeplay balance.'
    return
  }

  convertingFreeplay.value = true
  try {
    const { data } = await api.post('/users/convert-freeplay', { amount: amt })
    if (auth.user) {
      auth.user.depositBalance = data.data.depositBalance
      auth.user.freeplayBalance = data.data.freeplayBalance
    }
    closeConvertForm()
    ui.success(`Converted! $${fmtMoney(data.data.creditedAmount)} added to your deposit balance.`)
  } catch (e) {
    convertError.value = e.response?.data?.message || 'Failed to convert freeplay balance.'
  } finally {
    convertingFreeplay.value = false
  }
}

function copy(text) { navigator.clipboard.writeText(text).then(() => ui.success('Copied to clipboard!', 2000)) }
function fmtMoney(v = 0) { return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
function formatDate(d) { return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) }
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.glass-gold {
  background: rgba(30, 25, 45, 0.95);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 215, 0, 0.15);
}
</style>
