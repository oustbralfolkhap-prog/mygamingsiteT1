// Mirrors backend/config/permissions.js exactly -- keep both in sync. This is
// a static, code-level list of the admin panel's feature areas, not
// per-deployment configurable data, so it's duplicated here rather than
// fetched from an API.
export const PERMISSIONS = [
  { key: 'dashboard',       label: 'Dashboard',        icon: 'dashboard',      description: 'View KPI dashboard (revenue, active users, pending queues).' },
  { key: 'players',         label: 'Players',          icon: 'group',          description: 'View/edit player profiles, balances, and their game accounts.' },
  { key: 'deleteUsers',     label: 'Delete Players',   icon: 'person_remove',  description: 'Permanently delete a player account. Separate from general player editing since it\'s irreversible.' },
  { key: 'chat',            label: 'Live Chat',        icon: 'headset_mic',    description: 'View and respond to support chat threads; assign/close/reopen them.' },
  { key: 'payments',        label: 'Payments',         icon: 'payments',       description: 'Review and approve/reject deposit payment confirmations; manage receiving accounts.' },
  { key: 'withdrawals',     label: 'Withdrawals',      icon: 'account_balance_wallet', description: 'Review and approve/reject withdrawal requests; manage payout methods.' },
  { key: 'kyc',             label: 'KYC Verification', icon: 'badge',          description: 'Review and approve/reject player identity verification submissions.' },
  { key: 'gameCredentials', label: 'Game Credentials', icon: 'key',            description: 'View and edit vendor game panel login credentials (sensitive).' },
  { key: 'panels',          label: 'Panels',           icon: 'dashboard_customize', description: 'Toggle each configured game\'s Hot/New badges and put it into/out of vendor-update maintenance mode.' },
  { key: 'bonuses',         label: 'Bonuses',          icon: 'redeem',         description: 'Configure the deposit and referral bonus rules, and review referral activity.' },
  { key: 'spinWheel',       label: 'Spin Wheel',      icon: 'casino',         description: 'View daily Spin Wheel stats -- total spins, total won, and the list of players and their prizes.' },
  { key: 'signupLimit',     label: 'Signup Protection', icon: 'shield',       description: 'Configure how many accounts one device or IP can create, and review signups blocked by that cap.' },
  { key: 'suggestions',     label: 'Suggestion Box',   icon: 'report',        description: 'Review player suggestions and complaint/bug reports; approving a suggestion grants the player a free spin.' },
  { key: 'reports',         label: 'Reports',          icon: 'analytics',      description: 'View and export daily/weekly/monthly business reports.' },
  { key: 'analytics',       label: 'Analytics',        icon: 'trending_up',    description: 'View site traffic (pageviews/visitors) pulled from Vercel Web Analytics.' },
  { key: 'auditLogs',       label: 'Audit Logs',       icon: 'history',        description: 'View the full staff action audit trail.' },
  { key: 'emailTemplates',  label: 'Email Marketing',  icon: 'mail',           description: 'Customize every automated/custom email template and send them to a chosen player segment or a specific player.' },
  { key: 'staffManagement', label: 'Staff Management', icon: 'admin_panel_settings', description: 'Create/edit staff accounts and assign their permissions. Cannot self-grant, promote to superadmin, or edit own access -- only a superadmin can.' }
]

export const PERMISSION_KEYS = PERMISSIONS.map(p => p.key)
