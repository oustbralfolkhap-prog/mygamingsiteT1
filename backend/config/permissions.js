// Single source of truth for the granular staff permission system. `role`
// stays a 3-value field (user / staff / superadmin) -- superadmin always has
// every permission implicitly and can't be edited; a `staff` account's real
// access is entirely defined by which of these keys are in their
// `permissions` array, assignable and changeable at any time by a superadmin
// (or by another staff member holding the `staffManagement` permission,
// subject to the escalation guards in routes/admin.js).
const PERMISSIONS = [
  { key: 'dashboard',       label: 'Dashboard',        description: 'View KPI dashboard (revenue, active users, pending queues).' },
  { key: 'players',         label: 'Players',          description: 'View/edit player profiles, balances, and their game accounts.' },
  { key: 'deleteUsers',     label: 'Delete Players',   description: 'Permanently delete a player account. Kept separate from general player editing since it\'s irreversible.' },
  { key: 'chat',            label: 'Live Chat',        description: 'View and respond to support chat threads; assign/close/reopen them.' },
  { key: 'payments',        label: 'Payments',         description: 'Review and approve/reject deposit payment confirmations; manage receiving accounts.' },
  { key: 'withdrawals',     label: 'Withdrawals',      description: 'Review and approve/reject withdrawal requests; manage payout methods.' },
  { key: 'kyc',             label: 'KYC Verification', description: 'Review and approve/reject player identity verification submissions.' },
  { key: 'gameCredentials', label: 'Game Credentials', description: 'View and edit vendor game panel login credentials (sensitive -- includes decrypted passwords).' },
  { key: 'panels',          label: 'Panels',           description: 'Toggle each configured game\'s Hot/New badges and put it into/out of vendor-update maintenance mode.' },
  { key: 'bonuses',         label: 'Bonuses',          description: 'Configure the deposit and referral bonus rules, and review referral activity.' },
  { key: 'spinWheel',       label: 'Spin Wheel',      description: 'View daily Spin Wheel stats -- total spins, total won, and the list of players and their prizes.' },
  { key: 'signupLimit',     label: 'Signup Protection', description: 'Configure how many accounts one device or IP can create, and review signups blocked by that cap.' },
  { key: 'suggestions',     label: 'Suggestion Box',   description: 'Review player suggestions and complaint/bug reports; approving a suggestion grants the player a free spin.' },
  { key: 'reports',         label: 'Reports',          description: 'View and export daily/weekly/monthly business reports.' },
  { key: 'analytics',       label: 'Analytics',        description: 'View site traffic (pageviews/visitors) pulled from Vercel Web Analytics.' },
  { key: 'auditLogs',       label: 'Audit Logs',       description: 'View the full staff action audit trail.' },
  { key: 'emailTemplates',  label: 'Email Marketing',  description: 'Customize every automated/custom email template and send them to a chosen player segment or a specific player.' },
  { key: 'staffManagement', label: 'Staff Management', description: 'Create/edit staff accounts and assign their permissions. Cannot grant this permission itself, promote to superadmin, or edit your own access -- only a superadmin can do those.' }
];

const PERMISSION_KEYS = PERMISSIONS.map(p => p.key);

module.exports = { PERMISSIONS, PERMISSION_KEYS };
