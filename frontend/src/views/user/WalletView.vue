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
        <p class="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-xs">Bonus Balance</p>
        <h3 class="font-display font-bold text-4xl text-secondary">${{ fmtMoney(auth.user?.bonusBalance) }}</h3>
        <p class="text-xs text-on-surface-variant mt-1">From spins & bonuses</p>

        <!-- Convert to Deposit -->
        <div class="mt-md pt-md border-t border-outline-variant/20">
          <button @click="submitConvert" :disabled="(auth.user?.bonusBalance || 0) < 10 || convertingBonus"
            class="w-full btn-secondary text-xs py-sm rounded-xl font-bold uppercase tracking-wider flex items-center justify-center gap-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
            <LoadingSpinner v-if="convertingBonus" size="sm" color="#ffffff" />
            <span v-else class="material-symbols-outlined text-sm">currency_exchange</span>
            <span>{{ convertingBonus ? 'Converting...' : 'Convert to Deposit' }}</span>
          </button>
          <p v-if="(auth.user?.bonusBalance || 0) < 10" class="text-[10px] text-on-surface-variant mt-1.5 text-center">
            Minimum $10 bonus balance required to convert.
          </p>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-xl">
      <!-- Deposit / Withdrawal Methods Panel -->
      <div id="deposit-panel" class="lg:col-span-7 glass rounded-2xl p-sm sm:p-lg flex flex-col h-full scroll-mt-[calc(6rem+var(--install-banner-h))]">
        <!-- Tabs Header -->
        <div class="flex gap-sm sm:gap-lg border-b border-outline-variant/30 pb-md mb-lg">
          <button @click="activeTab = 'deposit'"
            :class="activeTab === 'deposit' ? 'text-primary border-b-2 border-primary' : 'text-on-surface-variant hover:text-white'"
            class="pb-sm font-display font-bold text-base sm:text-xl uppercase flex items-center gap-xs cursor-pointer transition-all">
            <span class="material-symbols-outlined text-sm sm:text-base">add_circle</span>
            Deposit
          </button>
          <button @click="activeTab = 'withdraw'"
            :class="activeTab === 'withdraw' ? 'text-secondary border-b-2 border-secondary' : 'text-on-surface-variant hover:text-white'"
            class="pb-sm font-display font-bold text-base sm:text-xl uppercase flex items-center gap-xs cursor-pointer transition-all">
            <span class="material-symbols-outlined text-sm sm:text-base">arrow_circle_down</span>
            Withdrawal
          </button>
        </div>

        <!-- Tab 1: DEPOSIT FUNDS -->
        <div v-if="activeTab === 'deposit'" class="space-y-lg animate-fade-in flex-grow flex flex-col min-h-0">
          <Transition name="expand-method" mode="out-in">
            <!-- Deposit Methods List -->
            <div v-if="!expandedDepositMethod" key="list" class="space-y-sm mb-md">
              <div v-for="method in DEPOSIT_METHODS" :key="method.key" @click="method.action"
                class="glass border border-outline-variant/30 hover:border-primary/50 rounded-2xl p-sm sm:p-md flex items-center gap-sm sm:gap-md cursor-pointer transition-all duration-300 hover:shadow-gold-sm active:scale-99">
                <div class="w-11 h-11 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center flex-shrink-0 p-2 sm:p-2.5" :class="method.iconBg">
                  <template v-if="method.dualIcons">
                    <img :src="method.dualIcons[0]" alt="Visa" class="w-1/2 h-1/2 object-contain" />
                    <img :src="method.dualIcons[1]" alt="Mastercard" class="w-1/2 h-1/2 object-contain" />
                  </template>
                  <img v-else :src="method.icon" :alt="method.name" class="w-full h-full object-contain" />
                </div>
                <div class="flex-grow min-w-0">
                  <h4 class="font-display font-bold text-sm sm:text-lg text-on-surface truncate">{{ method.name }}</h4>
                  <p class="text-[10px] sm:text-xs text-on-surface-variant flex items-center gap-1 mt-0.5 truncate">
                    <span class="material-symbols-outlined text-[10px] sm:text-xs flex-shrink-0">bolt</span>
                    <span class="truncate">{{ method.creditLabel }}</span>
                  </p>
                </div>
                <div class="flex items-center gap-xs sm:gap-sm flex-shrink-0">
                  <span v-if="bonusPercentFor(method.key) > 0" class="px-1.5 py-1 sm:px-3 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-bold bg-primary/15 text-primary border border-primary/30 flex items-center gap-1 whitespace-nowrap">
                    <span class="material-symbols-outlined text-xs hidden sm:inline">stars</span>
                    <span>+{{ bonusPercentFor(method.key) }}%<span class="hidden sm:inline"> BONUS</span></span>
                  </span>
                  <span class="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-surface-container-highest border border-outline-variant flex items-center justify-center flex-shrink-0">
                    <span class="material-symbols-outlined text-sm sm:text-base text-on-surface-variant">arrow_forward</span>
                  </span>
                </div>
              </div>

              <div v-if="DEPOSIT_METHODS.length === 0" class="text-center py-xl text-sm text-on-surface-variant">
                No deposit methods are available right now. Please contact support.
              </div>
            </div>

            <!-- Expanded deposit panel (all 5 methods) -- replaces the list in
                 place, instead of a popup, while a method is selected. -->
            <div v-else key="expanded" class="space-y-lg flex-grow flex flex-col min-h-0">
              <div class="flex items-center gap-sm">
                <button @click="goBackDepositStep" class="w-9 h-9 rounded-full bg-surface-container-highest border border-outline-variant flex items-center justify-center flex-shrink-0 cursor-pointer hover:border-primary/50 transition-colors">
                  <span class="material-symbols-outlined text-base text-on-surface-variant">arrow_back</span>
                </button>
                <template v-if="isCloverMethod">
                  <span class="w-6 h-6 rounded-full flex items-center justify-center shrink-0 p-1"
                    :class="cloverMethod === 'apple_pay' ? 'bg-black' : cloverMethod === 'google_pay' ? 'bg-[#0a0e14]' : 'bg-white'">
                    <img :src="cloverMethodLogoUrl" :alt="cloverMethodLabel" class="w-full h-full object-contain" />
                  </span>
                  <h3 class="font-display font-semibold text-xl text-on-surface">{{ cloverMethodLabel }}</h3>
                </template>
                <template v-else>
                  <img :src="depositMethod === 'chime' ? chimeLogoUrl : paypalLogoUrl" :alt="depositMethod" class="w-6 h-6 object-contain shrink-0" />
                  <h3 class="font-display font-semibold text-xl text-on-surface capitalize">Deposit via {{ depositMethod }}</h3>
                </template>
              </div>

              <!-- ===== Google Pay / Apple Pay / Card (Clover) ===== -->
              <template v-if="isCloverMethod">
                <!-- STEP 1: Amount selection -->
                <template v-if="cloverStep === 'amount'">
                  <div class="space-y-sm">
                    <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Select Amount</label>
                    <div class="grid grid-cols-4 gap-sm">
                      <button v-for="amt in CLOVER_QUICK_AMOUNTS" :key="amt" @click="cloverAmount = String(amt)"
                        class="py-md rounded-xl text-sm font-bold border transition-all cursor-pointer"
                        :class="Number(cloverAmount) === amt ? 'border-primary text-primary bg-primary/10' : 'border-outline-variant text-on-surface-variant bg-[#0F0A1A] hover:border-primary/30'">
                        ${{ amt }}
                      </button>
                    </div>
                    <div class="relative">
                      <span class="absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant font-bold">$</span>
                      <input v-model="cloverAmount" type="number" placeholder="0.00"
                        class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-8 text-sm text-on-surface focus:border-primary outline-none font-bold" />
                    </div>
                    <p class="text-[10px] text-on-surface-variant">Min ${{ CLOVER_MIN_DEPOSIT }} &middot; Max ${{ CLOVER_MAX_DEPOSIT }}</p>
                  </div>

                  <div class="bg-surface-container-low rounded-xl border border-outline-variant/30 p-md space-y-xs text-sm">
                    <div class="flex justify-between">
                      <span class="text-on-surface-variant">Deposit Wallet:</span>
                      <span class="font-bold text-on-surface">${{ cloverAmountValid ? Number(cloverAmount).toFixed(2) : '0.00' }}</span>
                    </div>
                    <div v-if="cloverAmountValid && bonusPercentFor(expandedDepositMethod) > 0" class="flex justify-between">
                      <span class="text-primary">Bonus Wallet (+{{ bonusPercentFor(expandedDepositMethod) }}%):</span>
                      <span class="font-bold text-primary">+${{ (Number(cloverAmount) * bonusPercentFor(expandedDepositMethod) / 100).toFixed(2) }}</span>
                    </div>
                    <div class="border-t border-outline-variant/30 pt-xs flex justify-between">
                      <span class="font-bold text-on-surface">Total:</span>
                      <span class="font-display font-extrabold text-lg text-primary">${{ cloverAmountValid ? (Number(cloverAmount) * (1 + bonusPercentFor(expandedDepositMethod) / 100)).toFixed(2) : '0.00' }}</span>
                    </div>
                  </div>

                  <p v-if="cloverError" class="text-[11px] text-error font-semibold">{{ cloverError }}</p>
                  <button @click="submitCloverDeposit" :disabled="cloverSubmitting || !cloverAmountValid"
                    class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50 !mt-auto">
                    <LoadingSpinner v-if="cloverSubmitting" size="sm" color="#ffffff" />
                    <span>{{ cloverSubmitting ? 'Starting Payment...' : 'Pay' }}</span>
                    <span v-if="!cloverSubmitting" class="material-symbols-outlined text-lg">arrow_forward</span>
                  </button>
                  <p class="text-center text-[10px] text-on-surface-variant flex items-center justify-center gap-xs">
                    <span class="material-symbols-outlined text-xs">lock</span> 256-Bit SSL Encrypted Gateway Direct Access
                  </p>
                </template>

                <!-- STEP 2: Payment opened in a new tab -->
                <div v-else class="p-xl text-center space-y-md">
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
                  <button @click="closeDepositModal" class="btn-secondary px-lg py-sm rounded-xl text-xs font-bold uppercase tracking-wider">
                    Done
                  </button>
                </div>
              </template>

              <!-- ===== Chime / PayPal ===== -->
              <template v-else>

              <!-- Loading state -->
              <div v-if="loadingAccounts" class="p-xl text-center flex flex-col items-center justify-center space-y-sm">
                <div class="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                <p class="text-xs text-on-surface-variant">Loading accounts...</p>
              </div>

              <!-- STEP 1: Instructions -->
              <template v-else-if="depositStep === 'instructions' && receivingAccounts.length > 0">
                <div v-if="filteredAccounts.length > 1" class="space-y-xs">
                  <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Select Receiving {{ depositMethod }} Account</label>
                  <select v-model="selectedAccountId"
                    class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-on-surface focus:border-primary outline-none transition-all text-sm">
                    <option v-for="acc in filteredAccounts" :key="acc._id" :value="acc._id">{{ acc.name }} ({{ acc.tag }})</option>
                  </select>
                </div>

                <div v-if="activeReceivingAccount" class="space-y-lg flex-grow flex flex-col min-h-0">
                  <div class="flex flex-col sm:flex-row gap-lg items-start">
                    <!-- QR Code -->
                    <div v-if="activeReceivingAccount.qrCodeUrl" class="flex flex-col items-center flex-shrink-0 mx-auto sm:mx-0">
                      <div @click="openLightbox(activeReceivingAccount.qrCodeUrl, `Scan to pay via ${depositMethod === 'chime' ? 'Chime' : 'PayPal'}`, true)"
                        class="relative bg-white rounded-2xl p-md w-[180px] h-[180px] flex items-center justify-center border border-outline-variant/30 cursor-pointer">
                        <img :src="activeReceivingAccount.qrCodeUrl" class="w-full h-full object-contain" />
                        <span class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase text-white"
                          :class="depositMethod === 'chime' ? 'bg-green-600' : 'bg-blue-600'">{{ depositMethod }}</span>
                        <button @click.stop="openLightbox(activeReceivingAccount.qrCodeUrl, `Scan to pay via ${depositMethod === 'chime' ? 'Chime' : 'PayPal'}`, true)"
                          class="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-surface-container-highest border border-outline-variant flex items-center justify-center cursor-pointer hover:border-primary/50 transition-colors shadow-lg">
                          <span class="material-symbols-outlined text-sm text-on-surface-variant">zoom_in</span>
                        </button>
                      </div>
                    </div>

                    <div class="flex-grow w-full space-y-md">
                      <div class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30">
                        <p class="text-[10px] uppercase tracking-wider text-on-surface-variant font-bold mb-1">Official {{ depositMethod }} Tag</p>
                        <div class="flex items-center justify-between gap-sm">
                          <span class="font-display font-bold text-xl text-primary truncate select-all">{{ activeReceivingAccount.tag }}</span>
                          <button @click="copy(activeReceivingAccount.tag)" aria-label="Copy tag" title="Copy tag"
                            class="btn-secondary w-9 h-9 rounded-full flex items-center justify-center cursor-pointer flex-shrink-0">
                            <span class="material-symbols-outlined text-sm">content_copy</span>
                          </button>
                        </div>
                      </div>
                      <div class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30">
                        <p class="text-[10px] uppercase tracking-wider text-on-surface-variant font-bold mb-1">Recipient Account Name</p>
                        <p class="font-bold text-base text-on-surface">{{ activeReceivingAccount.name }}</p>
                      </div>
                    </div>
                  </div>

                  <div class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30 text-xs text-on-surface-variant leading-relaxed">
                    <p class="font-bold text-on-surface mb-1 flex items-center gap-xs"><span class="material-symbols-outlined text-sm">info</span> Instructions:</p>
                    Send your exact deposit amount via {{ depositMethod === 'chime' ? 'Chime' : 'PayPal' }} using the tag or QR code above. Once completed, proceed to submit verification proof. Minimum deposit amount is $5 -- do not deposit below $5.
                  </div>

                  <button @click="depositStep = 'verify'; scrollDepositPanelIntoView()"
                    class="w-full py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer text-on-primary"
                    :class="depositMethod === 'chime' ? 'bg-gradient-to-r from-green-600 to-green-500 hover:brightness-110' : 'bg-gradient-to-r from-blue-600 to-blue-500 hover:brightness-110'">
                    I Have Sent The Payment <span class="material-symbols-outlined text-lg">arrow_forward</span>
                  </button>
                </div>
              </template>

              <!-- STEP 2: Verify / submit proof -->
              <template v-else-if="depositStep === 'verify'">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  <div class="space-y-xs">
                    <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Your {{ depositMethod === 'chime' ? 'Chime Tag' : 'PayPal Email/Name' }} *</label>
                    <input v-model="senderTag" :placeholder="depositMethod === 'chime' ? 'e.g. $yourtag' : 'e.g. yourpaypal@email.com'"
                      class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-sm text-on-surface focus:border-primary outline-none" />
                  </div>
                  <div class="space-y-xs">
                    <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Deposit Amount Sent ($) *</label>
                    <div class="relative">
                      <span class="absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant font-bold">$</span>
                      <input v-model="depositAmount" type="number" min="5" placeholder="0.00"
                        class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-8 text-sm text-on-surface focus:border-primary outline-none font-bold" />
                    </div>
                    <p v-if="Number(depositAmount) > 0 && Number(depositAmount) < 5" class="text-[11px] text-error font-semibold mt-1 flex items-center gap-xs">
                      <span class="material-symbols-outlined text-xs">error</span>
                      Minimum deposit amount is $5.
                    </p>
                    <p v-else class="text-[10px] text-on-surface-variant leading-normal mt-1">
                      Minimum deposit amount is $5.
                    </p>
                  </div>
                </div>

                <div class="bg-surface-container-low rounded-xl border border-outline-variant/30 p-md space-y-xs text-sm">
                  <div class="flex justify-between">
                    <span class="text-on-surface-variant">Deposit Wallet:</span>
                    <span class="font-bold text-on-surface">${{ (Number(depositAmount) || 0).toFixed(2) }}</span>
                  </div>
                  <div v-if="bonusPercentFor(depositMethod) > 0" class="flex justify-between">
                    <span class="text-primary">Bonus Wallet (+{{ bonusPercentFor(depositMethod) }}%):</span>
                    <span class="font-bold text-primary">+${{ ((Number(depositAmount) || 0) * bonusPercentFor(depositMethod) / 100).toFixed(2) }}</span>
                  </div>
                  <div class="border-t border-outline-variant/30 pt-xs flex justify-between">
                    <span class="font-bold text-on-surface">Total:</span>
                    <span class="font-display font-extrabold text-lg text-primary">${{ ((Number(depositAmount) || 0) * (1 + bonusPercentFor(depositMethod) / 100)).toFixed(2) }}</span>
                  </div>
                </div>

                <div class="space-y-xs">
                  <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Upload Screenshot / Proof of Payment *</label>
                  <div v-if="!proofPreview" @click="triggerFileInput"
                    class="border-2 border-dashed border-outline-variant rounded-xl p-xl text-center cursor-pointer hover:border-primary/50 transition-colors">
                    <span class="material-symbols-outlined text-3xl text-on-surface-variant block mb-xs">photo_camera</span>
                    <p class="text-sm font-bold text-on-surface">Browse Screenshot or Drop Receipt File</p>
                    <p class="text-[11px] text-on-surface-variant mt-xs">Accepts PNG or JPG (Max 10MB)</p>
                  </div>
                  <div v-else class="flex items-center gap-md">
                    <div class="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-primary/30 shadow flex-shrink-0">
                      <img :src="proofPreview" class="w-full h-full object-cover" />
                      <button @click="clearProof" class="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity text-error cursor-pointer">
                        <span class="material-symbols-outlined text-sm font-bold">delete</span>
                      </button>
                    </div>
                    <button @click="triggerFileInput" class="btn-secondary text-xs px-md py-sm flex items-center gap-xs cursor-pointer">
                      <span class="material-symbols-outlined text-sm">photo_camera</span> Change Screenshot
                    </button>
                  </div>
                  <input type="file" ref="fileInput" class="hidden" accept="image/*" @change="onFileSelected" />
                </div>

                <div class="space-y-xs">
                  <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Transaction ID / Reference Note <span class="normal-case font-normal text-on-surface-variant/70">(optional)</span></label>
                  <input v-model="referenceNote" placeholder="e.g. #CHM-98319-X"
                    class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-sm text-on-surface focus:border-primary outline-none" />
                </div>

                <button @click="submitDeposit" :disabled="submittingDeposit || !senderTag.trim() || !depositAmount || Number(depositAmount) < 5 || !proofPreview"
                  class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
                  <LoadingSpinner v-if="submittingDeposit" size="sm" color="#ffffff" />
                  <span>{{ submittingDeposit ? 'Submitting...' : 'Submit' }}</span>
                  <span v-if="!submittingDeposit" class="material-symbols-outlined text-lg">arrow_forward</span>
                </button>
              </template>

              <!-- No receiving accounts configured -->
              <div v-else-if="!loadingAccounts" class="p-xl text-center space-y-sm">
                <span class="material-symbols-outlined text-on-surface-variant text-5xl">warning</span>
                <p class="text-on-surface-variant text-sm font-semibold">No active receiving accounts found for {{ depositMethod }}.</p>
                <p class="text-xs text-on-surface-variant">Please contact support to complete your deposit.</p>
              </div>
              </template>
            </div>
          </Transition>
        </div>

        <!-- Tab 2: WITHDRAW FUNDS -->
        <div v-else class="space-y-lg animate-fade-in flex-grow flex flex-col min-h-0">
          <!-- Balance Eligibility Gate -- checked first, before KYC, so a
               player with too little balance sees why right away instead of
               being sent to verify identity for a withdrawal they couldn't
               submit anyway. -->
          <div v-if="!canShowWithdrawMethods" class="text-center p-xl glass rounded-2xl border border-secondary/20">
            <span class="material-symbols-outlined text-secondary text-5xl mb-sm block">account_balance_wallet</span>
            <p class="text-on-surface font-bold">Not Eligible for Withdrawal Yet</p>
            <p class="text-xs text-on-surface-variant mt-xs max-w-sm mx-auto">
              <template v-if="(auth.user?.depositBalance || 0) <= 0">
                You don't have any funds in your deposit wallet yet. Make a deposit or play through your winnings to build a withdrawable balance.
              </template>
              <template v-else>
                The scores in your wallet aren't enough for withdrawal yet. At your {{ currentTierConfig?.label }} tier, your balance must reach ${{ walletUnlockTarget.toFixed(2) }} before you can withdraw -- play it through a game and redeem to grow your balance.
              </template>
            </p>
          </div>

          <!-- KYC Gate -->
          <div v-else-if="auth.user?.kycStatus !== 'approved'" class="text-center p-xl glass rounded-2xl border border-secondary/20">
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

          <!-- Withdrawal Methods: list + inline expand (Chime only, for now) -->
          <div v-else class="flex-grow flex flex-col min-h-0">
            <Transition name="expand-method" mode="out-in">
              <!-- List (single Chime row) -->
              <div v-if="!expandedWithdrawMethod" key="wd-list" class="space-y-sm">
                <div @click="openChimeWithdraw"
                  class="glass border border-outline-variant/30 hover:border-primary/50 rounded-2xl p-sm sm:p-md flex items-center gap-sm sm:gap-md cursor-pointer transition-all duration-300 hover:shadow-gold-sm active:scale-99">
                  <div class="w-11 h-11 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center flex-shrink-0 p-2 sm:p-2.5 bg-[#112419] border border-green-500/20">
                    <img :src="chimeLogoUrl" alt="Chime" class="w-full h-full object-contain" />
                  </div>
                  <div class="flex-grow min-w-0">
                    <h4 class="font-display font-bold text-sm sm:text-lg text-on-surface truncate">Chime</h4>
                    <p class="text-[10px] sm:text-xs text-on-surface-variant flex items-center gap-1 mt-0.5 truncate">
                     
                    </p>
                  </div>
                  <span class="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-surface-container-highest border border-outline-variant flex items-center justify-center flex-shrink-0">
                    <span class="material-symbols-outlined text-sm sm:text-base text-on-surface-variant">arrow_forward</span>
                  </span>
                </div>
              </div>

              <!-- Expanded Chime withdrawal panel -->
              <div v-else key="wd-expanded" class="space-y-lg flex-grow flex flex-col min-h-0">
                <div class="flex items-center gap-sm">
                  <button @click="expandedWithdrawMethod = null" class="w-9 h-9 rounded-full bg-surface-container-highest border border-outline-variant flex items-center justify-center flex-shrink-0 cursor-pointer hover:border-primary/50 transition-colors">
                    <span class="material-symbols-outlined text-base text-on-surface-variant">arrow_back</span>
                  </button>
                  <img :src="chimeLogoUrl" alt="Chime" class="w-6 h-6 object-contain shrink-0" />
                  <h3 class="font-display font-semibold text-xl text-on-surface">Withdraw via Chime</h3>
                </div>

                <!-- Available Balance Guide Box -->
                <div class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30 text-center">
                  <p class="text-[10px] text-on-surface-variant uppercase font-bold tracking-wider">Available Deposit Wallet Balance</p>
                  <p class="font-display font-black text-2xl text-secondary mt-1">${{ fmtMoney(auth.user?.depositBalance) }}</p>
                </div>

                <!-- Wallet Unlock Progress -- only shown while some deposit
                     still needs to be played through before it's withdrawable -->
                <div v-if="walletWithdrawPrincipal > 0" class="bg-surface-container-low rounded-xl p-md border border-outline-variant/30 space-y-sm">
                  <div class="flex justify-between items-center">
                    <div class="flex items-center gap-xs">
                      <span class="material-symbols-outlined text-sm text-[#ffbc0d]">lock_open</span>
                      <span class="text-xs font-bold text-on-surface">Withdrawal Unlock Progress</span>
                    </div>
                    <span class="text-xs font-bold" :class="isWalletWithdrawEligible ? 'text-emerald-400' : 'text-amber-400'">
                      {{ isWalletWithdrawEligible ? '✓ UNLOCKED' : 'LOCKED' }}
                    </span>
                  </div>
                  <div class="relative w-full h-2.5 bg-background rounded-full overflow-hidden border border-outline-variant/10">
                    <div :style="`width: ${walletUnlockProgressPercent}%`"
                      :class="isWalletWithdrawEligible ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-gradient-to-r from-amber-500 to-orange-400'"
                      class="h-full rounded-full transition-all duration-500"></div>
                  </div>
                  <div class="flex justify-between text-xs text-on-surface-variant font-medium">
                    <span>Unlock Target: <strong class="text-white">${{ walletUnlockTarget.toFixed(2) }}</strong></span>
                    <span>Current Balance: <strong class="text-primary">${{ fmtMoney(auth.user?.depositBalance) }}</strong></span>
                  </div>
                  <p class="text-[10px] text-on-surface-variant leading-relaxed">
                    ${{ walletWithdrawPrincipal.toFixed(2) }} of your balance is unplayed deposit. At your {{ currentTierConfig?.label }} tier ({{ currentTierConfig?.minRedeemMultiplier }}x), your balance must reach ${{ walletUnlockTarget.toFixed(2) }} before you can withdraw -- play it through a game and redeem to grow your balance.
                  </p>
                </div>

                <!-- Inputs -->
                <div class="space-y-md">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-md">
                    <div class="space-y-xs">
                      <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Your Chime Tag</label>
                      <input v-model="receiverTag" placeholder="e.g. $yourtag"
                        class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-sm text-on-surface focus:border-secondary outline-none font-bold" />
                    </div>
                    <div class="space-y-xs">
                      <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Account Holder Name</label>
                      <input v-model="receiverName" placeholder="e.g. John Smith"
                        class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md text-sm text-on-surface focus:border-secondary outline-none font-bold" />
                    </div>
                  </div>

                  <div class="space-y-xs">
                    <label class="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">Withdrawal Amount (USD)</label>
                    <div class="relative">
                      <span class="absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant font-bold">$</span>
                      <input v-model="withdrawAmount" type="number" placeholder="0.00" :max="auth.user?.depositBalance || 0"
                        class="w-full bg-[#0F0A1A] border border-outline-variant rounded-xl p-md pl-8 text-sm text-on-surface focus:border-secondary outline-none font-bold" />
                    </div>
                    <p v-if="Number(withdrawAmount) > (auth.user?.depositBalance || 0)" class="text-[10px] text-error font-semibold mt-1">
                      Requested amount exceeds your available deposit balance.
                    </p>
                    <p v-else-if="!isWalletWithdrawEligible" class="text-[10px] text-error font-semibold mt-1">
                      Withdrawal locked until your balance reaches ${{ walletUnlockTarget.toFixed(2) }} (see unlock progress above).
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

                <button @click="submitWithdrawal"
                  :disabled="submittingWithdraw || !receiverTag.trim() || !receiverName.trim() || !withdrawAmount || Number(withdrawAmount) <= 0 || Number(withdrawAmount) > (auth.user?.depositBalance || 0) || !isWalletWithdrawEligible"
                  class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50 !mt-auto">
                  <LoadingSpinner v-if="submittingWithdraw" size="sm" color="#ffffff" />
                  <span>{{ submittingWithdraw ? 'Submitting Request...' : 'Submit Payout Request' }}</span>
                </button>
              </div>
            </Transition>
          </div>
        </div>
      </div>

      <!-- Transaction History -->
      <div class="lg:col-span-5 glass rounded-2xl overflow-hidden flex flex-col h-full max-h-[700px]">
        <div class="px-lg py-md border-b border-outline-variant flex flex-col sm:flex-row sm:justify-between sm:items-center gap-sm shrink-0">
          <h3 class="font-display font-semibold text-xl text-on-surface">Transaction History</h3>
          <div class="flex gap-xs">
            <button v-for="f in txFilters" :key="f"
              @click="txFilter = f"
              :class="txFilter === f ? 'bg-primary text-on-primary' : 'glass text-on-surface-variant'"
              class="px-md py-xs rounded-full text-xs font-bold uppercase transition-all">{{ f }}</button>
          </div>
        </div>
        <div class="flex-1 overflow-y-auto min-h-[300px]" style="scrollbar-width: thin;" @scroll="onTransactionHistoryScroll">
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

          <div v-if="loadingMoreTx" class="p-md flex justify-center">
            <LoadingSpinner size="sm" />
          </div>
          <p v-else-if="!hasMoreTransactions && unifiedTransactions.length > 0" class="p-md text-center text-[10px] text-on-surface-variant/70">
            No more transactions
          </p>
        </div>
      </div>
    </div>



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
            <img :src="lightboxImageUrl" class="max-w-full max-h-[80vh] object-contain rounded-xl border border-white/10 shadow-2xl" :class="lightboxIsQr ? 'bg-white p-lg' : ''" />
            <p class="text-xs text-on-surface-variant mt-sm">{{ lightboxCaption }}</p>
          </div>
        </div>
      </Transition>
    </Teleport>
  </AppLayout>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useRoute } from 'vue-router'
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
import { useTiers } from '@/composables/useTiers'

const auth               = useAuthStore()
const ui                 = useUiStore()
const notifications      = useNotificationsStore()
const route              = useRoute()

const activeTab          = ref('deposit') // 'deposit' or 'withdraw'
const depositAmount      = ref('')
const senderTag          = ref('')
const payments           = ref([])
const txFilter           = ref('All')
const txFilters          = ['All', 'Pending', 'Approved']
const submittingDeposit  = ref(false)

// Transaction History pagination -- both /payments/my and /withdrawals/my
// are real paginated endpoints now (page+limit+total), but rather than
// tracking separate page cursors for two collections that get merged into
// one list, it's simpler and just as cheap at this scale to keep a single
// growing "how many of each am I currently showing" window and always
// refetch page 1 at that window size. That one mechanism also doubles as
// the silent-refresh path (poll/notification-triggered) picking up status
// changes without losing whatever depth the user already scrolled to.
const paymentsLimit      = ref(20)
const withdrawalsLimit   = ref(20)
const paymentsTotal      = ref(0)
const withdrawalsTotal   = ref(0)
const loadingMoreTx      = ref(false)
const hasMoreTransactions = computed(() =>
  payments.value.length < paymentsTotal.value || withdrawalRequests.value.length < withdrawalsTotal.value
)

// Replaces the old popup-modal flow: clicking Chime/PayPal expands this
// inline, in place of the method list, instead of opening an overlay.
// null = showing the method list; 'chime'/'paypal' = which method is
// expanded. depositStep tracks which of the two screens within that
// expanded view is showing.
const expandedDepositMethod = ref(null)
const depositStep        = ref('instructions') // 'instructions' | 'verify'
const depositMethod      = ref('chime') // 'chime' or 'paypal'
const loadingAccounts    = ref(false)
const receivingAccounts  = ref([])
const selectedAccountId  = ref('')
const proofPreview       = ref(null)
const fileInput          = ref(null)
const referenceNote      = ref('')

// Withdrawal specific refs -- Chime is the only withdrawal method offered
// platform-wide right now. expandedWithdrawMethod mirrors the deposit flow's
// expandedDepositMethod: null shows the method list (one row), 'chime'
// replaces it in place with the inline form (same animation, no popup).
const expandedWithdrawMethod = ref(null)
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
const CLOVER_QUICK_AMOUNTS = [25, 50, 100, 250]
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
// All three Clover-routed methods now expand inline the same way Chime/
// PayPal do (see expandedDepositMethod), rather than their own popup.
const isCloverMethod = computed(() => ['google_pay', 'apple_pay', 'card'].includes(expandedDepositMethod.value))

function openCloverDeposit(method) {
  cloverMethod.value = method
  cloverAmount.value = ''
  cloverError.value = ''
  cloverManualHref.value = ''
  cloverStep.value = 'amount'
  expandedDepositMethod.value = method
}

function closeCloverModal() {
  expandedDepositMethod.value = null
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

// Bonus -> Deposit conversion
const convertingBonus = ref(false)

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
const showLightbox          = ref(false)
const lightboxImageUrl      = ref('')
const lightboxCaption       = ref('Admin Payment Proof Receipt')
const lightboxIsQr          = ref(false)

function openLightbox(url, caption = 'Admin Payment Proof Receipt', isQr = false) {
  if (!url) return
  lightboxImageUrl.value = url
  lightboxCaption.value = caption
  lightboxIsQr.value = isQr
  showLightbox.value = true
}

function closeLightbox() {
  showLightbox.value = false
  lightboxImageUrl.value = ''
}

async function fetchMyPayments(silent = false) {
  if (!silent) ui.startLoading('Loading wallet...')
  try {
    const [depRes, wdRes] = await Promise.all([
      api.get(`/payments/my?page=1&limit=${paymentsLimit.value}`),
      api.get(`/withdrawals/my?page=1&limit=${withdrawalsLimit.value}`)
    ])
    payments.value = depRes.data.data
    paymentsTotal.value = depRes.data.pagination?.total ?? depRes.data.data.length
    withdrawalRequests.value = wdRes.data.data
    withdrawalsTotal.value = wdRes.data.pagination?.total ?? wdRes.data.data.length
    await auth.fetchMe()
  } catch {}
  finally {
    if (!silent) ui.stopLoading()
  }
}

// Scroll-triggered: grows the "window" size for whichever source(s) still
// have more left, then refetches page 1 at that new size via
// fetchMyPayments -- see its definition for why this reuses the same
// refresh path instead of true cursor-based pagination.
async function loadMoreTransactions() {
  if (loadingMoreTx.value || !hasMoreTransactions.value) return
  loadingMoreTx.value = true
  try {
    if (payments.value.length < paymentsTotal.value) paymentsLimit.value += 20
    if (withdrawalRequests.value.length < withdrawalsTotal.value) withdrawalsLimit.value += 20
    await fetchMyPayments(true)
  } finally {
    loadingMoreTx.value = false
  }
}

// Fires on the Transaction History panel's own scroll container -- loads
// the next window once the user nears the bottom.
function onTransactionHistoryScroll(event) {
  const el = event.target
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 150) {
    loadMoreTransactions()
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
  // The "complete your payment in the other tab" panel has nothing left to
  // wait for once the deposit is actually resolved -- the toast from this
  // same notification already told the player the outcome, so leaving it
  // expanded would just be redundant. Scoped to the Clover methods only --
  // Chime/PayPal's instructions/verify steps are an active, unsubmitted
  // form, not a "waiting on an external webhook" state, so an unrelated
  // deposit resolving shouldn't collapse a form the player is mid-filling.
  if (isCloverMethod.value && (newest.type === 'deposit_approved' || newest.type === 'deposit_rejected')) {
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

// Bonus rate shown against each deposit method in the list below: the
// user's very first deposit ever uses the flat admin-configured global rate
// (same for every method), every deposit after that uses the tier-based
// rate (Chime gets its own rate, every other method shares the "other
// gateway" rate) -- see config/tiers.js and config/depositBonus.js on the
// backend, which this mirrors for display purposes only.
const bonusSettings = ref({ depositBonusEnabled: false, depositBonusPercent: 0 })
const { tiers: tierList, ensureTiersLoaded } = useTiers()

const currentTierConfig = computed(() => {
  return tierList.value.find(t => t.key === auth.user?.vipTier) || tierList.value[0] || null
})

// Wallet withdrawal has no per-request cap and no fee (both only apply to
// the separate in-game score redeem) -- instead, depositBalance must reach
// tierConfig.minRedeemMultiplier x walletWithdrawPrincipal (the cumulative
// not-yet-played-through raw deposit amount -- bonus money lives in the
// separate bonusBalance and never factors into this) before ANY withdrawal
// is allowed. Mirrors POST /withdrawals/request's server-side gate exactly.
const walletWithdrawPrincipal = computed(() => auth.user?.walletWithdrawPrincipal || 0)
const walletUnlockTarget = computed(() => Number((walletWithdrawPrincipal.value * (currentTierConfig.value?.minRedeemMultiplier || 0)).toFixed(2)))
const isWalletWithdrawEligible = computed(() => (auth.user?.depositBalance || 0) >= walletUnlockTarget.value)
// Gate for showing the withdrawal methods list at all -- isWalletWithdrawEligible
// alone can read as "eligible" for a brand new $0 balance with no unplayed
// principal (0 >= 0), which is technically true but meaningless since there's
// nothing to actually withdraw. Requiring a positive balance too avoids
// showing methods to someone with nothing in their wallet.
const canShowWithdrawMethods = computed(() => (auth.user?.depositBalance || 0) > 0 && isWalletWithdrawEligible.value)
const walletUnlockProgressPercent = computed(() => {
  if (walletUnlockTarget.value <= 0) return 100
  return Math.min(100, Math.floor(((auth.user?.depositBalance || 0) / walletUnlockTarget.value) * 100))
})

function bonusPercentFor(methodKey) {
  if (!auth.user?.hasReceivedDepositBonus) {
    return bonusSettings.value.depositBonusEnabled ? bonusSettings.value.depositBonusPercent : 0
  }
  if (!currentTierConfig.value) return 0
  return methodKey === 'chime' ? currentTierConfig.value.chimeBonusPercent : currentTierConfig.value.otherGatewayBonusPercent
}

// creditLabel reflects how each method actually gets credited: Chime/PayPal
// are P2P transfers an admin has to manually review and approve (see
// routes/admin.js PATCH /payments/:id), while Google Pay/Apple Pay/Card all
// route through Clover and auto-credit the instant the webhook fires.
const ALL_DEPOSIT_METHODS = [
  { key: 'chime', name: 'Chime', icon: chimeLogoUrl, iconBg: 'bg-[#112419] border border-green-500/20', creditLabel: 'Instant Manual Credit', action: () => openDepositModal('chime') },
  { key: 'paypal', name: 'PayPal', icon: paypalLogoUrl, iconBg: 'bg-[#0a152e] border border-blue-500/20', creditLabel: 'Instant Manual Credit', action: () => openDepositModal('paypal') },
  { key: 'google_pay', name: 'Google Pay', icon: googlePayLogoUrl, iconBg: 'bg-[#0a0e14] border border-outline-variant', creditLabel: 'Instant Automated Credit', action: () => openCloverDeposit('google_pay') },
  { key: 'apple_pay', name: 'Apple Pay', icon: applePayLogoUrl, iconBg: 'bg-black border border-outline-variant', creditLabel: 'Instant Automated Credit', action: () => openCloverDeposit('apple_pay') },
  { key: 'card', name: 'Pay with Card', icon: null, dualIcons: [visaLogoUrl, mastercardLogoUrl], iconBg: 'bg-white border border-outline-variant', creditLabel: 'Instant Automated Credit', action: () => openCloverDeposit('card') }
]

// Both account for admin not having actually configured these yet -- Chime/
// PayPal need a matching active ReceivingAccount, Google Pay/Apple Pay/Card
// all route through the same Clover credentials, so one flag covers all
// three. Default to hiding rather than showing until each check resolves,
// so a half-loaded page never offers a method that would just fail at
// checkout.
const cloverConfigured = ref(false)
const DEPOSIT_METHODS = computed(() => ALL_DEPOSIT_METHODS.filter(m => {
  if (m.key === 'chime' || m.key === 'paypal') {
    return receivingAccounts.value.some(acc => acc.type === m.key)
  }
  return cloverConfigured.value
}))

onMounted(async () => {
  ensureTiersLoaded()
  api.get('/bonuses/public-settings').then(({ data }) => { bonusSettings.value = data.data }).catch(() => {})
  api.get('/payments/receiving-accounts').then(({ data }) => { receivingAccounts.value = data.data }).catch(() => {})
  api.get('/payments/clover/status').then(({ data }) => { cloverConfigured.value = data.data.configured }).catch(() => {})
  await fetchMyPayments(false)
  startWalletPolling()
  document.addEventListener('visibilitychange', handleWalletVisibility)

  // Every "Deposit" button/link across the app (top bar, sidebar, mobile
  // bottom nav, dashboard) points here with ?deposit=1 so arriving from any
  // of them scrolls straight to the deposit methods list, instead of
  // landing on the balance cards up top. activeTab already defaults to
  // 'deposit' and expandedDepositMethod already defaults to null, so the
  // methods list (not a specific method's expanded form) is what's visible
  // here to scroll to. Router's own scrollBehavior resets to top first;
  // this runs after mount, so it has the final say.
  if (route.query.deposit) {
    await nextTick()
    document.getElementById('deposit-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
})

// Covers navigating here from elsewhere while WalletView is already mounted
// (Vue Router updates the route in place for a same-route query change --
// no remount, so onMounted above never re-runs). Clicking Deposit while
// already sitting on /wallet is handled separately by useDepositLink, which
// scrolls directly instead of relying on a query change at all.
watch(() => route.query.deposit, async (val) => {
  if (val) {
    await nextTick()
    document.getElementById('deposit-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
})

onUnmounted(() => {
  stopWalletPolling()
  document.removeEventListener('visibilitychange', handleWalletVisibility)
})

async function openDepositModal(method) {
  depositMethod.value = method
  expandedDepositMethod.value = method
  depositStep.value = 'instructions'
  loadingAccounts.value = true
  senderTag.value = ''
  depositAmount.value = ''
  proofPreview.value = null
  referenceNote.value = ''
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
  expandedDepositMethod.value = null
}

// The instructions screen is much taller than the verify-proof screen that
// replaces it in place -- on mobile, switching while scrolled down into the
// instructions left the shorter verify screen's content above the fold,
// looking blank/empty until the user manually scrolled back up themselves.
function scrollDepositPanelIntoView() {
  nextTick(() => {
    document.getElementById('deposit-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

// Back arrow inside the expanded panel: steps back one screen (verify ->
// instructions, or opened -> amount), or collapses to the method list if
// already on the first screen.
function goBackDepositStep() {
  if (isCloverMethod.value) {
    if (cloverStep.value === 'opened') {
      cloverStep.value = 'amount'
    } else {
      closeDepositModal()
    }
    return
  }
  if (depositStep.value === 'verify') {
    depositStep.value = 'instructions'
    scrollDepositPanelIntoView()
  } else {
    closeDepositModal()
  }
}

function triggerFileInput() {
  if (fileInput.value) {
    fileInput.value.click()
  }
}

function onFileSelected(event) {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 10 * 1024 * 1024) {
    ui.error('Image size must be less than 10MB')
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

async function submitDeposit() {
  if (!depositAmount.value || Number(depositAmount.value) <= 0) {
    ui.warning('Please enter a valid amount.'); return
  }
  if (Number(depositAmount.value) < 5) {
    ui.warning('Minimum deposit amount is $5.'); return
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
      referenceNote: referenceNote.value.trim(),
      receivingAccountId: selectedAccountId.value
    })
    payments.value.unshift(data.data)
    closeDepositModal()
    depositAmount.value = ''
    senderTag.value = ''
    referenceNote.value = ''
    proofPreview.value = null
    ui.success(`Deposit submitted successfully! Ticket ID: ${data.data.ticketId}`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to submit deposit confirmation')
  } finally {
    submittingDeposit.value = false
  }
}

function openChimeWithdraw() {
  expandedWithdrawMethod.value = 'chime'
  withdrawAmount.value = ''
  receiverTag.value = ''
  receiverName.value = ''
  receiverQrPreview.value = null
}

function triggerWithdrawQrInput() {
  if (withdrawQrInput.value) {
    withdrawQrInput.value.click()
  }
}

function onWithdrawQrSelected(event) {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 10 * 1024 * 1024) {
    ui.error('Image size must be less than 10MB')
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
  if (!isWalletWithdrawEligible.value) {
    ui.warning(`Withdrawal locked. Your balance must reach $${walletUnlockTarget.value.toFixed(2)} before you can withdraw.`); return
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
      method: 'chime',
      receiverTag: receiverTag.value.trim(),
      receiverName: receiverName.value.trim(),
      receiverQrUrl: receiverQrPreview.value || ''
    })

    withdrawalRequests.value.unshift(data.data)
    if (auth.user) {
      auth.user.depositBalance = data.currentBalance
    }

    expandedWithdrawMethod.value = null
    ui.success(`Withdrawal request submitted! Ticket ID: ${data.data.ticketId}`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to submit withdrawal request')
  } finally {
    submittingWithdraw.value = false
  }
}

async function submitConvert() {
  const amt = Number(auth.user?.bonusBalance || 0)
  if (!Number.isFinite(amt) || amt < 10) return

  convertingBonus.value = true
  try {
    const { data } = await api.post('/users/convert-bonus', { amount: amt })
    if (auth.user) {
      auth.user.depositBalance = data.data.depositBalance
      auth.user.bonusBalance = data.data.bonusBalance
    }
    ui.success(`Converted! $${fmtMoney(data.data.creditedAmount)} added to your deposit balance.`)
  } catch (e) {
    ui.error(e.response?.data?.message || 'Failed to convert bonus balance.')
  } finally {
    convertingBonus.value = false
  }
}

function copy(text) { navigator.clipboard.writeText(text).then(() => ui.success('Copied to clipboard!', 2000)) }
function fmtMoney(v = 0) { return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
function formatDate(d) { return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) }
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

/* Deposit method list <-> expanded panel, in place of the old popup modal */
.expand-method-enter-active, .expand-method-leave-active { transition: opacity 0.25s ease, transform 0.25s ease; }
.expand-method-enter-from { opacity: 0; transform: scale(0.98) translateY(8px); }
.expand-method-leave-to { opacity: 0; transform: scale(0.98) translateY(-8px); }

.glass-gold {
  background: rgba(30, 25, 45, 0.95);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 215, 0, 0.15);
}
</style>
