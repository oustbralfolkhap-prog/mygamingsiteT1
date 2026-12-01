import { useRouter, useRoute } from 'vue-router'

// Shared by every "Deposit" entry point (top bar, sidebar, dashboard, mobile
// bottom nav): if already on the wallet page, a router-link to the same
// route+query is a no-op in Vue Router (nothing re-fires), so clicking
// Deposit again after scrolling away from the methods list did nothing.
// Scrolling directly here instead -- and only navigating when we're
// actually somewhere else -- makes every click work the same way regardless
// of where it's clicked from.
export function useDepositLink() {
  const router = useRouter()
  const route = useRoute()

  function goToDeposit() {
    if (route.path === '/wallet') {
      document.getElementById('deposit-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      router.push('/wallet?deposit=1')
    }
  }

  return { goToDeposit }
}
