<template>
  <!-- Replaces the old dedicated /login and /register pages -- opens over
       whatever page the user is already on instead of navigating away, so
       there's no separate atmospheric background scene anymore, just a dim
       backdrop over the real page sitting behind it. -->
  <div class="fixed inset-0 z-[60] flex items-start sm:items-center justify-center overflow-y-auto bg-black/70 backdrop-blur-sm p-md py-8"
    @click.self="ui.closeAuthModal()">
    <div class="relative w-full max-w-lg glass-gold rounded-xl overflow-hidden shadow-2xl my-auto">
      <!-- Gold top accent -->
      <div class="h-1 gold-gradient w-full opacity-70"></div>

      <!-- Branding Header -->
      <div class="p-sm flex flex-col items-center justify-center border-b border-outline-variant/30 bg-transparent relative">
        <button @click="ui.closeAuthModal()" type="button"
          class="absolute top-2 right-2 text-on-surface-variant hover:text-white transition-colors cursor-pointer p-1 bg-transparent border-none">
          <span class="material-symbols-outlined text-xl">close</span>
        </button>
        <img src="@/assets/logo.png" alt="Fortune Palace Logo" class="w-12 h-12 object-contain mb-1" />
        <h1 class="font-display font-extrabold text-xl tracking-tight mb-0.5">
          <span class="text-on-surface">FORTUNE</span> <span class="text-primary">PALACE</span>
        </h1>
      </div>

      <!-- Content -->
      <div class="p-md space-y-sm">

        <!-- Sign In / Create Account tabs -->
        <div class="flex bg-surface-container-low/60 rounded-xl p-1 gap-1">
          <button type="button" @click="switchMode('login')"
            :class="mode === 'login' ? 'gold-gradient text-on-primary shadow-gold-sm' : 'text-on-surface-variant hover:text-white'"
            class="flex-1 text-center py-sm rounded-lg font-bold text-sm transition-all cursor-pointer bg-transparent border-none">
            Sign In
          </button>
          <button type="button" @click="switchMode('register')"
            :class="mode === 'register' ? 'gold-gradient text-on-primary shadow-gold-sm' : 'text-on-surface-variant hover:text-white'"
            class="flex-1 text-center py-sm rounded-lg font-bold text-sm transition-all cursor-pointer bg-transparent border-none">
            Create Account
          </button>
        </div>

        <!-- Google OAuth (only on the two base views) -->
        <div v-if="viewMode === 'login' || viewMode === 'register'" class="space-y-sm animate-fade-in">
          <button @click="loginGoogle"
            :disabled="loading"
            class="w-full bg-white text-[#1F1F1F] py-sm px-lg rounded-xl font-medium flex items-center justify-center gap-md border border-[#747775]
                   hover:bg-[#f8f8f8] active:scale-95 transition-all shadow-sm disabled:opacity-50 cursor-pointer">
            <svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23.52 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.44c-.28 1.48-1.13 2.73-2.4 3.58v2.84h3.86c2.26-2.08 3.62-5.16 3.62-8.66z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-2.84c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v2.93C3.26 21.3 7.31 24 12 24z"/>
              <path fill="#FBBC05" d="M5.27 14.45c-.24-.72-.38-1.49-.38-2.28s.14-1.56.38-2.28V6.96H1.29A11.94 11.94 0 000 12.17c0 1.93.46 3.76 1.29 5.38l3.98-3.1z"/>
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.63l3.98 3.1c.95-2.85 3.6-4.98 6.73-4.98z"/>
            </svg>
            <span class="text-base font-medium">Continue with Google</span>
          </button>

          <div class="relative flex items-center py-xs">
            <div class="flex-grow border-t border-outline-variant/20"></div>
            <span class="flex-shrink mx-md text-[10px] uppercase tracking-widest text-on-surface-variant">
              {{ viewMode === 'login' ? 'OR EMAIL LOGIN' : 'OR EMAIL REGISTRATION' }}
            </span>
            <div class="flex-grow border-t border-outline-variant/20"></div>
          </div>
        </div>

        <!-- Forms -->
        <form @submit.prevent="handleSubmit" novalidate class="space-y-sm">
          <!-- General Error Block -->
          <div v-if="formErrors.general" class="bg-error-container/20 border border-error/30 text-error p-md rounded-xl text-xs flex items-center gap-sm animate-fade-in text-left">
            <span class="material-symbols-outlined text-lg shrink-0">error</span>
            <span>{{ formErrors.general }}</span>
          </div>

          <!-- OTP Verification (login or register) -->
          <div v-if="viewMode === 'loginVerify' || viewMode === 'registerVerify'" class="space-y-md animate-fade-in text-center">
            <div class="w-16 h-16 rounded-full bg-[#1b152a] border border-primary/30 flex items-center justify-center mx-auto mb-sm shadow-gold">
              <span class="material-symbols-outlined text-primary text-3xl">mark_email_unread</span>
            </div>
            <span class="flex items-center justify-center gap-xs text-[10px] font-bold text-primary uppercase tracking-widest">
              <span class="material-symbols-outlined text-sm">shield</span> Two-Factor Auth
            </span>
            <h2 class="font-display font-bold text-xl text-on-surface -mt-xs">Security Verification</h2>
            <p class="text-xs text-on-surface-variant leading-relaxed px-md">
              We sent a 6-digit verification code to
              <br />
              <span class="inline-flex items-center gap-xs mt-1 bg-[#1b152a] border border-outline-variant/30 rounded-full px-md py-1">
                <strong class="text-primary font-body font-semibold">{{ emailInput }}</strong>
              </span>
            </p>

            <div class="pt-sm">
              <p class="text-[10px] text-on-surface-variant uppercase tracking-widest font-bold mb-sm">Enter 6-Digit Verification Code</p>
              <OtpInput v-model="otpInput" />
              <p v-if="formErrors.otp" class="text-[10px] text-error font-semibold mt-2 animate-fade-in flex items-center justify-center gap-xs">
                <span>⚠️ {{ formErrors.otp }}</span>
              </p>
            </div>

            <button type="submit" :disabled="loading || otpInput.trim().length !== 6"
              class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
              <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
              <span>{{ loading ? 'Verifying OTP...' : 'Activate My Account' }}</span>
              <span v-if="!loading" class="material-symbols-outlined text-lg">arrow_forward</span>
            </button>

            <div class="text-xs text-on-surface-variant pt-sm">
              Didn't get the code?
              <button v-if="resendCooldown === 0" @click="resendOtp" type="button"
                class="text-primary font-bold hover:underline cursor-pointer bg-transparent border-none p-0 inline">
                Resend Code
              </button>
              <span v-else class="text-on-surface-variant/70 font-semibold">
                Resend available in {{ resendCooldown }}s
              </span>
            </div>

            <div class="pt-xs">
              <button @click="switchMode('login')" type="button"
                class="text-[10px] text-on-surface-variant/80 hover:text-white cursor-pointer bg-transparent border-none">
                ← Back to Sign In
              </button>
            </div>
          </div>

          <!-- Login View -->
          <div v-else-if="viewMode === 'login'" class="space-y-sm animate-fade-in">
            <div>
              <label class="text-xs font-bold text-on-surface uppercase tracking-wider block mb-1">Email</label>
              <div class="relative">
                <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">alternate_email</span>
                <input v-model="emailInput" type="text" placeholder="Email" required
                  :class="formErrors.email ? 'border-error' : 'border-outline-variant'"
                  class="w-full bg-[#0F0A1A] border rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm" />
              </div>
              <p v-if="formErrors.email" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center text-left gap-xs">
                <span>⚠️ {{ formErrors.email }}</span>
              </p>
            </div>

            <div>
              <label class="text-xs font-bold text-on-surface uppercase tracking-wider block mb-1">Password</label>
              <div class="relative">
                <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">lock</span>
                <input v-model="passwordInput" :type="showPassword ? 'text' : 'password'" placeholder="Password" required
                  :class="formErrors.password ? 'border-error' : 'border-outline-variant'"
                  class="w-full bg-[#0F0A1A] border rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm pr-12" />
                <button @click="showPassword = !showPassword" type="button"
                  class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                  <span class="material-symbols-outlined text-base">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>
              <p v-if="formErrors.password" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center text-left gap-xs">
                <span>⚠️ {{ formErrors.password }}</span>
              </p>
            </div>

            <div class="text-right animate-fade-in">
              <button @click="goToForgot" type="button"
                class="text-[10px] text-primary font-bold hover:underline cursor-pointer bg-transparent border-none p-0 inline">
                Forgot Password?
              </button>
            </div>

            <button type="submit" :disabled="loading"
              class="w-full btn-primary py-md rounded-xl font-display font-bold flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
              <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
              <span>{{ loading ? 'Signing In...' : 'Login' }}</span>
              <span v-if="!loading" class="material-symbols-outlined text-lg">arrow_forward</span>
            </button>
          </div>

          <!-- Register View -->
          <div v-else-if="viewMode === 'register'" class="space-y-sm animate-fade-in">
            <div>
              <label class="text-xs font-bold text-on-surface uppercase tracking-wider block mb-1">Username</label>
              <div class="relative">
                <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">alternate_email</span>
                <input v-model="usernameInput" type="text" placeholder="Username" required
                  :class="formErrors.username ? 'border-error' : 'border-outline-variant'"
                  class="w-full bg-[#0F0A1A] border rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm" />
              </div>
              <p v-if="formErrors.username" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                <span>⚠️ {{ formErrors.username }}</span>
              </p>
              <p v-else class="text-[10px] text-on-surface-variant mt-1 px-xs">
                Letters and numbers only, no spaces or symbols
              </p>
            </div>

            <div>
              <label class="text-xs font-bold text-on-surface uppercase tracking-wider block mb-1">Email Address</label>
              <div class="relative">
                <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">mail</span>
                <input v-model="emailInput" type="email" placeholder="Email Address" required
                  :class="formErrors.email ? 'border-error' : 'border-outline-variant'"
                  class="w-full bg-[#0F0A1A] border rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm" />
              </div>
              <p v-if="formErrors.email" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                <span>⚠️ {{ formErrors.email }}</span>
              </p>
            </div>

            <div>
              <label class="text-xs font-bold text-on-surface uppercase tracking-wider block mb-1">Password</label>
              <div class="relative">
                <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">lock</span>
                <input v-model="passwordInput" :type="showPassword ? 'text' : 'password'" placeholder="Password" required
                  :class="formErrors.password ? 'border-error' : 'border-outline-variant'"
                  class="w-full bg-[#0F0A1A] border rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm pr-12" />
                <button @click="showPassword = !showPassword" type="button"
                  class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                  <span class="material-symbols-outlined text-base">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>
              <p v-if="formErrors.password" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                <span>⚠️ {{ formErrors.password }}</span>
              </p>
              <p v-else class="text-[10px] text-on-surface-variant mt-1 px-xs">
                8+ characters, with a letter, a number, and a symbol
              </p>
            </div>

            <div>
              <label class="text-xs font-bold text-on-surface uppercase tracking-wider block mb-1">Confirm Password</label>
              <div class="relative">
                <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">lock</span>
                <input v-model="confirmPasswordInput" :type="showConfirmPassword ? 'text' : 'password'" placeholder="Confirm Password" required
                  :class="formErrors.confirmPassword ? 'border-error' : 'border-outline-variant'"
                  class="w-full bg-[#0F0A1A] border rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm pr-12" />
                <button @click="showConfirmPassword = !showConfirmPassword" type="button"
                  class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                  <span class="material-symbols-outlined text-base">{{ showConfirmPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>
              <p v-if="formErrors.confirmPassword" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                <span>⚠️ {{ formErrors.confirmPassword }}</span>
              </p>
            </div>

            <button type="submit" :disabled="loading"
              class="w-full btn-primary py-md rounded-xl font-display font-bold flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
              <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
              <span>{{ loading ? 'Creating Account...' : 'Register' }}</span>
              <span v-if="!loading" class="material-symbols-outlined text-lg">arrow_forward</span>
            </button>
          </div>

          <!-- Forgot Password View -->
          <div v-else-if="viewMode === 'forgot'" class="space-y-md animate-fade-in text-center">
            <div class="w-16 h-16 rounded-full bg-[#1b152a] border border-primary/30 flex items-center justify-center mx-auto mb-sm shadow-gold">
              <span class="material-symbols-outlined text-primary text-3xl">lock_reset</span>
            </div>
            <span class="flex items-center justify-center gap-xs text-[10px] font-bold text-primary uppercase tracking-widest">
              <span class="material-symbols-outlined text-sm">verified_user</span> Security Access
            </span>
            <h2 class="font-display font-bold text-xl text-on-surface -mt-xs">Reset Password</h2>
            <p class="text-xs text-on-surface-variant leading-relaxed px-md">
              Enter your registered email address and we'll dispatch a 6-digit reset code.
            </p>

            <div class="text-left pt-sm">
              <div class="relative">
                <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">mail</span>
                <input v-model="emailInput" type="email" placeholder="Registered Email" required
                  :class="formErrors.email ? 'border-error' : 'border-outline-variant'"
                  class="w-full bg-[#0F0A1A] border rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm" />
              </div>
              <p v-if="formErrors.email" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                <span>⚠️ {{ formErrors.email }}</span>
              </p>
            </div>

            <button type="submit" :disabled="loading"
              class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
              <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
              <span>{{ loading ? 'Sending Reset Code...' : 'Send Reset Code' }}</span>
              <span v-if="!loading" class="material-symbols-outlined text-lg">arrow_forward</span>
            </button>

            <div class="pt-xs">
              <button @click="switchMode('login')" type="button"
                class="text-[10px] text-on-surface-variant/80 hover:text-white cursor-pointer bg-transparent border-none">
                ← Back to Sign In
              </button>
            </div>
          </div>

          <!-- Forgot Password OTP View -->
          <div v-else-if="viewMode === 'forgotOtp'" class="space-y-md animate-fade-in text-center">
            <div class="w-16 h-16 rounded-full bg-[#1b152a] border border-primary/30 flex items-center justify-center mx-auto mb-sm shadow-gold">
              <span class="material-symbols-outlined text-primary text-3xl">mark_email_unread</span>
            </div>
            <span class="flex items-center justify-center gap-xs text-[10px] font-bold text-primary uppercase tracking-widest">
              <span class="material-symbols-outlined text-sm">shield</span> Two-Factor Auth
            </span>
            <h2 class="font-display font-bold text-xl text-on-surface -mt-xs">Enter Reset Code</h2>
            <p class="text-xs text-on-surface-variant leading-relaxed px-md">
              We sent a 6-digit reset code to:<br />
              <strong class="text-primary font-body font-semibold">{{ emailInput }}</strong>
            </p>

            <div class="pt-sm">
              <p class="text-[10px] text-on-surface-variant uppercase tracking-widest font-bold mb-sm">Enter 6-Digit Reset Code</p>
              <OtpInput v-model="otpInput" />
              <p v-if="formErrors.otp" class="text-[10px] text-error font-semibold mt-2 animate-fade-in flex items-center justify-center gap-xs">
                <span>⚠️ {{ formErrors.otp }}</span>
              </p>
            </div>

            <button type="submit" :disabled="loading || otpInput.trim().length !== 6"
              class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
              <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
              <span>{{ loading ? 'Verifying...' : 'Verify Code' }}</span>
              <span v-if="!loading" class="material-symbols-outlined text-lg">arrow_forward</span>
            </button>

            <div class="text-xs text-on-surface-variant pt-sm">
              Didn't get the code?
              <button v-if="resendCooldown === 0" @click="handleSendForgotOtp" type="button"
                class="text-primary font-bold hover:underline cursor-pointer bg-transparent border-none p-0 inline">
                Resend Code
              </button>
              <span v-else class="text-on-surface-variant/70 font-semibold">
                Resend available in {{ resendCooldown }}s
              </span>
            </div>

            <div class="pt-xs">
              <button @click="switchMode('login')" type="button"
                class="text-[10px] text-on-surface-variant/80 hover:text-white cursor-pointer bg-transparent border-none">
                ← Cancel & Back to Sign In
              </button>
            </div>
          </div>

          <!-- Reset Password View -->
          <div v-else-if="viewMode === 'resetPassword'" class="space-y-md animate-fade-in text-center">
            <div class="w-16 h-16 rounded-full bg-[#1b152a] border border-primary/30 flex items-center justify-center mx-auto mb-sm shadow-gold">
              <span class="material-symbols-outlined text-primary text-3xl">lock_open</span>
            </div>
            <span class="flex items-center justify-center gap-xs text-[10px] font-bold text-primary uppercase tracking-widest">
              <span class="material-symbols-outlined text-sm">verified_user</span> Code Verified
            </span>
            <h2 class="font-display font-bold text-xl text-on-surface -mt-xs">Set New Password</h2>
            <p class="text-xs text-on-surface-variant leading-relaxed px-md">
              Choose a new password for:<br />
              <strong class="text-primary font-body font-semibold">{{ emailInput }}</strong>
            </p>

            <div class="text-left pt-sm">
              <div class="relative">
                <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">lock</span>
                <input v-model="passwordInput" :type="showPassword ? 'text' : 'password'" placeholder="New Password" required
                  :class="formErrors.password ? 'border-error' : 'border-outline-variant'"
                  class="w-full bg-[#0F0A1A] border rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm pr-12" />
                <button @click="showPassword = !showPassword" type="button"
                  class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                  <span class="material-symbols-outlined text-base">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>
              <p v-if="formErrors.password" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                <span>⚠️ {{ formErrors.password }}</span>
              </p>
              <p v-else class="text-[10px] text-on-surface-variant mt-1 px-xs">
                8+ characters, with a letter, a number, and a symbol
              </p>
            </div>

            <div class="text-left">
              <div class="relative">
                <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg pointer-events-none">lock</span>
                <input v-model="confirmPasswordInput" :type="showConfirmPassword ? 'text' : 'password'" placeholder="Confirm Password" required
                  :class="formErrors.confirmPassword ? 'border-error' : 'border-outline-variant'"
                  class="w-full bg-[#0F0A1A] border rounded-xl p-md pl-12 text-on-surface focus:border-secondary outline-none transition-all text-sm pr-12" />
                <button @click="showConfirmPassword = !showConfirmPassword" type="button"
                  class="absolute right-md top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white transition-colors cursor-pointer flex items-center p-1 bg-transparent border-none">
                  <span class="material-symbols-outlined text-base">{{ showConfirmPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>
              <p v-if="formErrors.confirmPassword" class="text-[10px] text-error font-semibold mt-1 px-xs animate-fade-in flex items-center gap-xs">
                <span>⚠️ {{ formErrors.confirmPassword }}</span>
              </p>
            </div>

            <button type="submit" :disabled="loading"
              class="w-full btn-primary py-md rounded-xl font-display font-bold uppercase tracking-wider flex items-center justify-center gap-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50">
              <LoadingSpinner v-if="loading" size="sm" color="#ffffff" />
              <span>{{ loading ? 'Updating Password...' : 'Save New Password' }}</span>
              <span v-if="!loading" class="material-symbols-outlined text-lg">arrow_forward</span>
            </button>

            <div class="pt-xs">
              <button @click="switchMode('login')" type="button"
                class="text-[10px] text-on-surface-variant/80 hover:text-white cursor-pointer bg-transparent border-none">
                ← Cancel & Back to Sign In
              </button>
            </div>
          </div>
        </form>
      </div>
      <div class="h-1 gold-gradient w-full opacity-50"></div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import api, { getGuestToken, clearGuestToken } from '@/composables/useApi'
import { getAnalyticsVisitorId } from '@/composables/useAnalytics'
import LoadingSpinner from '@/components/ui/LoadingSpinner.vue'
import OtpInput from '@/components/ui/OtpInput.vue'

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Only used when SETTING a password (reset flow) -- logging in with an
// existing password must accept whatever policy was in effect when that
// password was originally created, so this is never applied there.
function validatePasswordComplexity(password) {
  if (password.length < 8) return 'Password must be at least 8 characters long.'
  if (!/[a-zA-Z]/.test(password)) return 'Password must contain at least one letter.'
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number.'
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must contain at least one special character.'
  return null
}

const route  = useRoute()
const router = useRouter()
const auth   = useAuthStore()
const ui     = useUiStore()
const adminUrl = import.meta.env.VITE_ADMIN_URL || 'http://localhost:5174'

// Surfaces the reason when Google OAuth's callback redirects back to
// /login?error=... after rejecting a banned/suspended account (see
// routes/auth.js's /google/callback) -- otherwise that redirect lands
// silently with no visible explanation. Still reachable here since /login
// still resolves to this modal opening (see router/index.js + App.vue).
if (route.query.error === 'account_banned' || route.query.error === 'account_suspended') {
  ui.error(route.query.error === 'account_banned'
    ? 'This account has been banned.'
    : 'This account has been suspended. Contact support for assistance.')
  router.replace({ query: { ...route.query, error: undefined } })
}

const loading       = ref(false)
const showPassword  = ref(false)
const showConfirmPassword = ref(false)

// Form Fields
const usernameInput        = ref('')
const emailInput           = ref('')
const passwordInput        = ref('')
const confirmPasswordInput = ref('')
const otpInput              = ref('')

const formErrors = ref({
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  otp: '',
  general: ''
})

// Cooldown Management
const resendCooldown = ref(0)
let resendTimer = null

// 'login' | 'register' | 'loginVerify' | 'registerVerify' | 'forgot' | 'forgotOtp' | 'resetPassword'
const viewMode = ref(ui.authModalMode === 'register' ? 'register' : 'login')
// Which tab is highlighted -- tracks the login/register "family" viewMode is
// currently in, not the exact sub-state (verify/forgot/etc).
const mode = ref(viewMode.value)

// Only re-seed when the modal transitions closed -> open, never while it's
// already open -- an in-modal tab click already updates these directly, and
// re-seeding on every store mutation would stomp an in-progress OTP/forgot
// flow if something else touched ui.authModalMode while this is mounted.
watch(() => ui.authModalOpen, (open) => {
  if (!open) return
  mode.value = ui.authModalMode === 'register' ? 'register' : 'login'
  viewMode.value = mode.value
  formErrors.value = { username: '', email: '', password: '', confirmPassword: '', otp: '', general: '' }
}, { immediate: true })

function switchMode(target) {
  mode.value = target
  viewMode.value = target
  formErrors.value = { username: '', email: '', password: '', confirmPassword: '', otp: '', general: '' }
}

function goToForgot() {
  viewMode.value = 'forgot'
  passwordInput.value = ''
  confirmPasswordInput.value = ''
  formErrors.value = { username: '', email: '', password: '', confirmPassword: '', otp: '', general: '' }
}

function loginGoogle() {
  loading.value = true

  let redirectPath = ''
  if (ui.authModalRedirect) {
    redirectPath = `/auth/callback?redirect=${encodeURIComponent(ui.authModalRedirect)}`
  }

  // Referrals are a registration-only concern -- a login never passes a
  // referral code through, even if one is present, so an existing account
  // logging back in can never trigger a referral bonus.
  auth.loginWithGoogle(redirectPath, mode.value === 'register' ? ui.authModalRef : '')
}

async function handleSubmit() {
  if (viewMode.value === 'login') {
    await loginEmail()
  } else if (viewMode.value === 'register') {
    await registerEmail()
  } else if (viewMode.value === 'loginVerify' || viewMode.value === 'registerVerify') {
    await verifyOtpCode()
  } else if (viewMode.value === 'forgot') {
    await handleSendForgotOtp()
  } else if (viewMode.value === 'forgotOtp') {
    await verifyForgotOtp()
  } else if (viewMode.value === 'resetPassword') {
    await handleResetPassword()
  }
}

function resetErrors() {
  formErrors.value = { username: '', email: '', password: '', confirmPassword: '', otp: '', general: '' }
}

function finishAuthSuccess(data, welcomeMsg) {
  clearGuestToken()
  auth.setToken(data.token)
  auth.user = data.user
  ui.success(welcomeMsg)
  ui.closeAuthModal()
  if (auth.isStaff) {
    window.location.href = adminUrl
  } else {
    router.push(ui.authModalRedirect || '/')
  }
}

async function loginEmail() {
  resetErrors()

  let hasErrors = false
  if (!emailInput.value.trim()) {
    formErrors.value.email = 'Email address is required.'
    hasErrors = true
  } else if (!emailRegex.test(emailInput.value.trim())) {
    formErrors.value.email = 'Please enter a valid email address.'
    hasErrors = true
  }
  if (!passwordInput.value) {
    formErrors.value.password = 'Password is required.'
    hasErrors = true
  }

  if (hasErrors) return

  loading.value = true
  try {
    const { data } = await api.post('/auth/login', {
      email: emailInput.value.trim(),
      password: passwordInput.value,
      guestToken: getGuestToken()
    })

    if (data.pendingVerification) {
      ui.success('Verification OTP code sent to your email!')
      viewMode.value = 'loginVerify'
      startResendCooldown()
    } else {
      finishAuthSuccess(data, `Welcome back, ${data.user.name}!`)
    }
  } catch (e) {
    const errMsg = e.response?.data?.message || 'Invalid email or password.'
    if (errMsg.toLowerCase().includes('email')) {
      formErrors.value.email = errMsg
    } else if (errMsg.toLowerCase().includes('password')) {
      formErrors.value.password = errMsg
    } else {
      formErrors.value.general = errMsg
    }
  } finally {
    loading.value = false
  }
}

async function registerEmail() {
  resetErrors()

  let hasErrors = false
  if (!usernameInput.value.trim()) {
    formErrors.value.username = 'Username is required.'
    hasErrors = true
  } else if (usernameInput.value.trim().length < 3) {
    formErrors.value.username = 'Username must be at least 3 characters long.'
    hasErrors = true
  } else if (!/^[a-zA-Z0-9]+$/.test(usernameInput.value.trim())) {
    formErrors.value.username = 'Username can only contain letters and numbers.'
    hasErrors = true
  }
  if (!emailInput.value.trim()) {
    formErrors.value.email = 'Email address is required.'
    hasErrors = true
  } else if (!emailRegex.test(emailInput.value.trim())) {
    formErrors.value.email = 'Please enter a valid email address.'
    hasErrors = true
  }
  if (!passwordInput.value) {
    formErrors.value.password = 'Password is required.'
    hasErrors = true
  } else {
    const passwordError = validatePasswordComplexity(passwordInput.value)
    if (passwordError) {
      formErrors.value.password = passwordError
      hasErrors = true
    }
  }
  if (passwordInput.value !== confirmPasswordInput.value) {
    formErrors.value.confirmPassword = 'Passwords do not match.'
    hasErrors = true
  }
  if (hasErrors) return

  loading.value = true
  try {
    await api.post('/auth/register', {
      username: usernameInput.value.trim(),
      email: emailInput.value.trim(),
      password: passwordInput.value,
      confirmPassword: confirmPasswordInput.value,
      referralCode: ui.authModalRef,
      visitorId: getAnalyticsVisitorId()
    })

    ui.success('Verification OTP code sent to your email!')
    viewMode.value = 'registerVerify'
    startResendCooldown()
  } catch (e) {
    const errMsg = e.response?.data?.message || 'Failed to create account.'
    if (errMsg.toLowerCase().includes('username')) {
      formErrors.value.username = errMsg
    } else if (errMsg.toLowerCase().includes('email')) {
      formErrors.value.email = errMsg
    } else if (errMsg.toLowerCase().includes('password')) {
      formErrors.value.password = errMsg
    } else {
      formErrors.value.general = errMsg
    }
  } finally {
    loading.value = false
  }
}

async function verifyOtpCode() {
  resetErrors()

  if (otpInput.value.trim().length !== 6) {
    formErrors.value.otp = 'Please enter the 6-digit OTP verification code.'
    return
  }

  loading.value = true
  try {
    const { data } = await api.post('/auth/verify-otp', {
      email: emailInput.value.trim(),
      otp: otpInput.value.trim(),
      guestToken: getGuestToken()
    })
    finishAuthSuccess(data, `Registration complete! Welcome, ${data.user.name}!`)
  } catch (e) {
    formErrors.value.otp = e.response?.data?.message || 'Invalid or expired OTP code.'
  } finally {
    loading.value = false
  }
}

async function resendOtp() {
  formErrors.value.general = ''
  try {
    await api.post('/auth/resend-otp', { email: emailInput.value.trim() })
    ui.success('Verification OTP code resent successfully!')
    startResendCooldown()
  } catch (e) {
    formErrors.value.general = 'Failed to resend verification code.'
  }
}

function startResendCooldown() {
  resendCooldown.value = 30
  if (resendTimer) clearInterval(resendTimer)
  resendTimer = setInterval(() => {
    if (resendCooldown.value > 0) {
      resendCooldown.value--
    } else {
      clearInterval(resendTimer)
    }
  }, 1000)
}

async function handleSendForgotOtp() {
  resetErrors()

  if (!emailInput.value.trim()) {
    formErrors.value.email = 'Please enter your email address.'
    return
  } else if (!emailRegex.test(emailInput.value.trim())) {
    formErrors.value.email = 'Please enter a valid email address.'
    return
  }

  loading.value = true
  try {
    const { data } = await api.post('/auth/forgot-password', {
      email: emailInput.value.trim()
    })
    ui.success(data.message || 'OTP reset code sent successfully!')
    viewMode.value = 'forgotOtp'
    otpInput.value = ''
    passwordInput.value = ''
    confirmPasswordInput.value = ''
    startResendCooldown()
  } catch (e) {
    formErrors.value.email = e.response?.data?.message || 'Failed to send password reset code.'
  } finally {
    loading.value = false
  }
}

async function verifyForgotOtp() {
  resetErrors()

  if (otpInput.value.trim().length !== 6) {
    formErrors.value.otp = 'Please enter the 6-digit reset code.'
    return
  }

  loading.value = true
  try {
    await api.post('/auth/verify-reset-otp', {
      email: emailInput.value.trim(),
      otp: otpInput.value.trim()
    })
    viewMode.value = 'resetPassword'
  } catch (e) {
    formErrors.value.otp = e.response?.data?.message || 'Invalid or expired reset code.'
  } finally {
    loading.value = false
  }
}

async function handleResetPassword() {
  resetErrors()

  let hasErrors = false
  if (otpInput.value.trim().length !== 6) {
    formErrors.value.otp = 'Please enter the 6-digit verification code.'
    hasErrors = true
  }
  if (!passwordInput.value) {
    formErrors.value.password = 'Password is required.'
    hasErrors = true
  } else {
    const passwordError = validatePasswordComplexity(passwordInput.value)
    if (passwordError) {
      formErrors.value.password = passwordError
      hasErrors = true
    }
  }
  if (passwordInput.value !== confirmPasswordInput.value) {
    formErrors.value.confirmPassword = 'Passwords do not match.'
    hasErrors = true
  }
  if (hasErrors) return

  loading.value = true
  try {
    const { data } = await api.post('/auth/reset-password', {
      email: emailInput.value.trim(),
      otp: otpInput.value.trim(),
      password: passwordInput.value,
      confirmPassword: confirmPasswordInput.value
    })
    ui.success(data.message || 'Password reset successfully!')
    switchMode('login')
    passwordInput.value = ''
    confirmPasswordInput.value = ''
  } catch (e) {
    const errMsg = e.response?.data?.message || 'Failed to reset password.'
    if (errMsg.toLowerCase().includes('code') || errMsg.toLowerCase().includes('otp')) {
      formErrors.value.otp = errMsg
    } else {
      formErrors.value.general = errMsg
    }
  } finally {
    loading.value = false
  }
}

onUnmounted(() => {
  if (resendTimer) clearInterval(resendTimer)
})
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
