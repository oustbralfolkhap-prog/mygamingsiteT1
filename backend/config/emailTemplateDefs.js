// Single source of truth for every admin-customizable email template: its
// metadata (for the admin UI) and its default content (the fallback used
// whenever no EmailTemplate doc exists in the DB for that key, and the seed
// shown the first time an admin opens the editor). Defaults reproduce the
// previously-hardcoded emails in backend/config/mail.js as closely as a
// rich-text-editable body allows -- decorative boxes/tables that a WYSIWYG
// editor can't preserve are expressed as plain rich text instead.
//
// `variant` selects which fixed wrapper mail.js renders the body inside:
// 'simple' (dark card, logo image, used by the 4 transactional/offer
// emails) or 'premium' (gold-bordered card, text header, welcome only).

const EMAIL_TEMPLATE_DEFS = {
  otp: {
    label: 'Signup Verification Code',
    description: 'Sent when a player registers with email/password, to verify their email address.',
    variant: 'simple',
    requiredPlaceholders: ['otp'],
    availablePlaceholders: ['otp'],
    defaultSubject: '\u{1F451} Verify Your Fortune Palace Account — Code: {{otp}}',
    defaultBodyHtml: `<h2>Verify your email</h2><p>Please use the code below to verify your email and activate your Fortune Palace account.</p><p>{{otp}}</p><p>This code expires in 15 minutes.</p>`,
    defaultCtaText: '',
    defaultCtaUrl: '',
    defaultFooterText: `If you didn't request this, you can safely ignore this email -- no account will be created. Fortune Palace will never ask for this code by phone, chat, or email.`
  },

  passwordReset: {
    label: 'Password Reset Code',
    description: 'Sent when a player requests a password reset.',
    variant: 'simple',
    requiredPlaceholders: ['otp'],
    availablePlaceholders: ['otp'],
    defaultSubject: '\u{1F451} Reset Your Fortune Palace Password — Code: {{otp}}',
    defaultBodyHtml: `<h2>Reset your password</h2><p>Use the code below to reset your Fortune Palace account password.</p><p>{{otp}}</p><p>This code expires in 15 minutes.</p>`,
    defaultCtaText: '',
    defaultCtaUrl: '',
    defaultFooterText: `If you didn't request a password reset, you can safely ignore this email -- your password will not be changed. Fortune Palace will never ask for this code by phone, chat, or email.`
  },

  welcome: {
    label: 'Welcome Email',
    description: 'Sent right after a player verifies their email (or signs up with Google) and their account becomes active.',
    variant: 'premium',
    requiredPlaceholders: [],
    availablePlaceholders: ['username'],
    defaultSubject: '\u{1F451} Welcome to Fortune Palace — Your Account is Ready!',
    defaultBodyHtml: `<h2>Welcome to the Inner Circle, {{username}}!</h2><p>Your player profile is officially active. Prepare to experience premium online arcade fish tables, high-limit slots, and instant payouts.</p><p><strong>\u{1F381} 100% SIGNUP BONUS</strong> -- plus free spins every day! Your daily spin wheel is active, claim your spins and bonuses right now in the lobby.</p><h3>Supported Premium Game Systems</h3><ul><li>Fire Kirin</li><li>Orion Stars</li><li>Juwa</li><li>Juwa 2.0</li><li>Game Vault</li><li>Milky Way</li><li>Panda Masters</li><li>Game Room</li><li>Cash Machine</li><li>Dragon Fury</li><li>Ultra Thunder</li><li>Royal Treasure</li><li>Noble 777</li><li>Mr All In One</li><li>Mafia Panda</li><li>Lucky Stars</li><li>Yolo 777</li><li>Blue Dragon</li></ul><ul><li><strong>Instant Wallet Transactions:</strong> Cash out your scores securely.</li><li><strong>Synced Accounts:</strong> View balances &amp; copy play credentials instantly.</li><li><strong>Support Concierge:</strong> Chat in real-time with our 24/7 support.</li></ul>`,
    defaultCtaText: 'Access Player Dashboard',
    defaultCtaUrl: 'https://www.fortunepalace.us/dashboard',
    defaultFooterText: `\u{1F451} Play Responsibly · Fortune Palace Lounge -- You received this email because you signed up on fortunepalace.us`
  },

  signupBonusReminder: {
    label: 'Signup Bonus Reminder',
    description: 'Offers tab: sent to registered players who have never made a deposit.',
    variant: 'simple',
    requiredPlaceholders: [],
    availablePlaceholders: ['username'],
    defaultSubject: '\u{1F451} Your 100% Signup Bonus Is Still Waiting, {{username}}',
    defaultBodyHtml: `<h2>Your bonus hasn't been claimed yet</h2><p>Hey {{username}}, your Fortune Palace account is all set up, but your <strong>100% signup bonus</strong> is still sitting there unclaimed. Make your first deposit and we'll match it dollar for dollar.</p><p><strong>\u{1F381} 100% DEPOSIT BONUS</strong></p>`,
    defaultCtaText: 'Claim Your Bonus',
    defaultCtaUrl: 'https://www.fortunepalace.us/wallet',
    defaultFooterText: `You're receiving this because you signed up on fortunepalace.us. If you'd rather not get reminders like this, just ignore it -- we won't chase you about it.`
  },

  reengagement: {
    label: 'Re-engagement Reminder',
    description: "Offers tab: sent to players who deposited and played, then went quiet for a while.",
    variant: 'simple',
    requiredPlaceholders: [],
    availablePlaceholders: ['username'],
    defaultSubject: '\u{1F451} We Miss You, {{username}} -- The Games Are Hitting',
    defaultBodyHtml: `<h2>It's been quiet without you</h2><p>Hey {{username}}, we noticed you stepped away for a bit. The tables and slots have been hitting -- come back and see what you've been missing.</p>`,
    defaultCtaText: 'Back To The Games',
    defaultCtaUrl: 'https://www.fortunepalace.us/games',
    defaultFooterText: `You're receiving this because you have an account on fortunepalace.us. If you'd rather not get reminders like this, just ignore it -- we won't chase you about it.`
  }
};

module.exports = { EMAIL_TEMPLATE_DEFS };
