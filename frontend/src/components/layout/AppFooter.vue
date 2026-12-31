<template>
  <footer class="w-full md:ml-64 md:w-[calc(100%-16rem)] bg-surface-container-lowest border-t border-outline-variant">
    <div class="max-w-7xl mx-auto px-margin-mobile md:px-margin-desktop py-xl space-y-xl">

      <div class="grid grid-cols-1 md:grid-cols-5 gap-xl">
        <!-- Brand -->
        <div class="md:col-span-2 space-y-md">
          <router-link to="/" class="flex items-center gap-sm no-underline w-fit">
            <img src="@/assets/logo.png" alt="Fortune Palace Logo" class="h-10 w-10 object-contain" />
            <span class="font-display font-bold text-xl text-primary">Fortune Palace</span>
          </router-link>
          <p class="text-sm text-on-surface-variant leading-relaxed max-w-xs">
            Your centralized platform for secure, verified access to today's top online game rooms -- one wallet, one login, every game.
          </p>
          <div class="flex flex-wrap items-center gap-md pt-xs">
            <div class="flex items-center gap-xs text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              <span class="material-symbols-outlined text-sm text-primary">shield</span>
              SSL Secured
            </div>
            <div class="flex items-center gap-xs text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              <span class="material-symbols-outlined text-sm text-primary">encrypted</span>
              Bank-Grade Encryption
            </div>
            <div class="flex items-center gap-xs text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              <span class="material-symbols-outlined text-sm text-primary">verified_user</span>
              Verified Payouts
            </div>
          </div>
        </div>

        <!-- Link Columns -->
        <div class="md:col-span-3 grid grid-cols-2 sm:grid-cols-3 gap-lg">
          <div>
            <h3 class="text-xs font-bold uppercase tracking-widest text-on-surface mb-sm">Quick Links</h3>
            <ul class="space-y-xs">
              <li v-for="link in quickLinks" :key="link.label">
                <router-link :to="link.to" class="text-sm text-on-surface-variant hover:text-primary transition-colors no-underline">
                  {{ link.label }}
                </router-link>
              </li>
            </ul>
          </div>

          <div>
            <h3 class="text-xs font-bold uppercase tracking-widest text-on-surface mb-sm">Account</h3>
            <ul class="space-y-xs">
              <li v-for="link in accountLinks" :key="link.label">
                <button v-if="link.authMode" type="button" @click="ui.openAuthModal(link.authMode)"
                  class="text-sm text-on-surface-variant hover:text-primary transition-colors bg-transparent border-none p-0 cursor-pointer">
                  {{ link.label }}
                </button>
                <router-link v-else :to="link.to" class="text-sm text-on-surface-variant hover:text-primary transition-colors no-underline">
                  {{ link.label }}
                </router-link>
              </li>
            </ul>
          </div>

          <div>
            <h3 class="text-xs font-bold uppercase tracking-widest text-on-surface mb-sm">Legal &amp; Support</h3>
            <ul class="space-y-xs">
              <li v-for="link in legalLinks" :key="link.label">
                <router-link :to="link.to" class="text-sm text-on-surface-variant hover:text-primary transition-colors no-underline">
                  {{ link.label }}
                </router-link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div class="border-t border-outline-variant/30"></div>

      <!-- Bottom Bar -->
      <div class="flex flex-col sm:flex-row items-center justify-between gap-md">
        <div class="flex flex-col sm:flex-row items-center gap-sm text-center sm:text-left">
          <p class="text-xs text-on-surface-variant">
            &copy; {{ currentYear }} Fortune Palace. All rights reserved.
          </p>
          <span class="hidden sm:inline text-on-surface-variant/30">|</span>
          <p class="text-xs text-on-surface-variant flex items-center gap-xs">
            <span class="px-1.5 py-0.5 rounded border border-outline-variant text-[10px] font-bold text-primary">18+</span>
            Please Play Responsibly
          </p>
        </div>

        <div class="flex flex-wrap items-center justify-center gap-xs">
          <div v-for="pm in paymentIcons" :key="pm.alt" class="w-10 h-7 rounded-md bg-white flex items-center justify-center shrink-0">
            <img :src="pm.src" :alt="pm.alt" class="w-7 h-4 object-contain" />
          </div>
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup>
import { computed } from 'vue'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import chimeLogoUrl from '@/assets/chime.svg'
import paypalLogoUrl from '@/assets/paypal.svg'
import googlePayLogoUrl from '@/assets/googlepay.svg'
import applePayLogoUrl from '@/assets/applepay.svg'
import visaLogoUrl from '@/assets/visa.svg'
import mastercardLogoUrl from '@/assets/mastercard.svg'

const auth = useAuthStore()
const ui = useUiStore()
const currentYear = new Date().getFullYear()

const quickLinks = [
  { label: 'Home', to: '/' },
  { label: 'Games', to: '/games' },
  { label: 'VIP Tiers', to: '/tiers' },
  { label: 'Spin Wheel', to: '/spin' },
]

// Mirrors SideNav's own auth-gating: hidden for a logged-out visitor rather
// than linking somewhere that will just bounce them to login.
const accountLinks = computed(() => auth.isLoggedIn
  ? [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Wallet', to: '/wallet' },
      { label: 'Suggestion Box', to: '/suggestions' },
    ]
  : [
      { label: 'Login', authMode: 'login' },
      { label: 'Create Account', authMode: 'register' },
    ])

const legalLinks = [
  { label: 'Terms of Service', to: '/terms' },
  { label: 'Privacy Policy', to: '/privacy-policy' },
  { label: 'Support Center', to: '/support' },
]

const paymentIcons = [
  { src: visaLogoUrl, alt: 'Visa' },
  { src: mastercardLogoUrl, alt: 'Mastercard' },
  { src: paypalLogoUrl, alt: 'PayPal' },
  { src: chimeLogoUrl, alt: 'Chime' },
  { src: googlePayLogoUrl, alt: 'Google Pay' },
  { src: applePayLogoUrl, alt: 'Apple Pay' },
]
</script>
