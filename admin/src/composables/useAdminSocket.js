import { io } from 'socket.io-client'

// A true singleton: one socket connection per browser tab, shared by
// AppLayout.vue's global notification listeners and every page that used
// to open its own connection (PaymentQueue.vue, WithdrawalQueue.vue,
// AdminKyc.vue, AdminSupport.vue, LinkPayments.vue). Rooms are joined
// server-side on connect based on the account's actual permissions (see
// backend/config/socket.js) -- no client-side 'join_admin_lobby' needed.
let socket = null

function getSocketUrl() {
  return import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
    : (window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin)
}

// Idempotent -- safe to call from every page's onMounted (AppLayout.vue is
// re-mounted on every navigation since it's used as a per-page wrapper, not
// a persistent router layout). Only actually opens a connection once.
export function connectAdminSocket() {
  if (socket) return socket
  const token = localStorage.getItem('us_token')
  if (!token) return null

  socket = io(getSocketUrl(), {
    auth: { token },
    // Backend runs on more than 1 Railway replica with no sticky-session
    // routing, so HTTP long-polling (the default first transport) kept
    // landing on a different replica than the one that owned the session
    // and getting rejected -- forcing straight to WebSocket sidesteps that
    // entirely since it's one persistent connection, not repeated requests.
    transports: ['websocket']
  })
  return socket
}

export function getAdminSocket() {
  return socket
}

// Only call this on logout -- not on page/component unmount, since the
// connection is meant to persist across navigation within the panel.
export function disconnectAdminSocket() {
  if (socket) {
    socket.disconnect()
    socket = null
  }
}
