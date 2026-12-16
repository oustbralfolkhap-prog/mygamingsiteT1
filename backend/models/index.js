const mongoose = require('mongoose');

// ─── Spin Reward ─────────────────────────────────────────────────────────────
const spinRewardSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  rewardType: { type: String, enum: ['points', 'freeplay', 'jackpot', 'bonus', 'no_prize'], default: 'points' },
  rewardValue: { type: Number, required: true },
  segmentLabel: { type: String },
  spinDate: { type: Date, default: Date.now },
  status: { type: String, enum: ['pending', 'credited', 'expired'], default: 'credited' }
}, { timestamps: true });

// ─── Score Transaction ────────────────────────────────────────────────────────
const scoreTransactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  gameAccountId: { type: mongoose.Schema.Types.ObjectId, ref: 'GameAccount' },
  gameName: { type: String },
  amount: { type: Number, required: true },
  type: { type: String, enum: ['deposit', 'withdrawal', 'win', 'loss', 'bonus', 'spin_reward', 'admin_credit', 'admin_debit', 'deposit_bonus', 'referral_bonus'], required: true },
  walletSource: { type: String, enum: ['deposit', 'bonus'] },
  reference: { type: String },
  status: { type: String, enum: ['pending', 'completed', 'failed', 'reversed'], default: 'completed' },
  notes: { type: String },
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

// ─── Game Credential (Admin) ──────────────────────────────────────────────────
const gameCredentialSchema = new mongoose.Schema({
  gameName: { type: String, required: true, unique: true },
  gameDisplayName: { type: String, required: true },
  gameId: { type: String, required: true, unique: true },
  loginUsername: { type: String, required: true },
  loginPassword: { type: String, required: true },
  token: { type: String },
  tokenExpiresAt: { type: Date },
  cookie: { type: String },
  status: { type: String, enum: ['active', 'inactive', 'expiring', 'expired'], default: 'active' },
  apiBaseUrl: { type: String },
  webLink: { type: String, default: '' },
  androidLink: { type: String, default: '' },
  iosLink: { type: String, default: '' },
  // Public catalog metadata, admin-editable via the Credentials screen --
  // replaces what used to be a hardcoded GAME_CATALOG array in routes/games.js.
  category: { type: String, enum: ['fish', 'slots'], default: 'slots' },
  isHot: { type: Boolean, default: false },
  // Named isNewGame, not isNew -- `isNew` is a reserved Mongoose document
  // property (tracks whether the document itself is unsaved) and defining a
  // schema path with that exact name silently corrupts saves on some
  // documents. Learned this the hard way: 4 of 14 seeded games ended up with
  // category/isHot/isNewGame all undefined after a migration that should
  // have backfilled every document.
  isNewGame: { type: Boolean, default: false },
  // Vendor-side maintenance flag, toggled from the admin Panels screen (not
  // the Credentials screen -- this is about player-facing availability, not
  // login config). While true, the customer-facing game detail page blocks
  // access with a maintenance message instead of showing play/account UI.
  isUnderUpdate: { type: Boolean, default: false },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

gameCredentialSchema.methods.isTokenValid = function () {
  if (!this.token || !this.tokenExpiresAt) return false;
  return new Date() < new Date(this.tokenExpiresAt);
};

// ─── Chat Thread ──────────────────────────────────────────────────────────────
const chatThreadSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  assignedAgentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  subject: { type: String },
  status: { type: String, enum: ['open', 'assigned', 'resolved', 'closed'], default: 'open' },
  priority: { type: String, enum: ['low', 'standard', 'high', 'urgent'], default: 'standard' },
  caseNumber: { type: String, unique: true },
  lastMessageAt: { type: Date, default: Date.now },
  // Denormalized preview of the thread's most recent message -- lets the
  // admin inbox list show real content without a join/lookup per row.
  // senderRole mirrors ChatMessage.senderRole so the inbox can label it
  // "You: ..." when staff sent it, same as every real chat app's thread list.
  lastMessage: { type: String, default: '' },
  lastMessageSenderRole: { type: String, enum: ['user', 'staff', 'superadmin', 'system'] },
  // Unread count for STAFF (incremented on a player message, cleared when
  // staff reads the thread) -- see userUnreadCount below for the mirror of
  // this on the player's side.
  unreadCount: { type: Number, default: 0 },
  // Unread count for the PLAYER (incremented on a staff reply, cleared when
  // the player reads the thread) -- drives the unread dot on the mobile bottom
  // nav's Chat icon, including on page load/reconnect, not just a live socket
  // push the player's device happened to be connected for when it was sent.
  userUnreadCount: { type: Number, default: 0 },
  userHasMessaged: { type: Boolean, default: false }
}, { timestamps: true });

// ─── Chat Message ─────────────────────────────────────────────────────────────
const chatMessageSchema = new mongoose.Schema({
  threadId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatThread', required: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  senderRole: { type: String, enum: ['user', 'staff', 'superadmin', 'system'] },
  message: { type: String, default: '' },
  attachments: [{ type: String }],
  isRead: { type: Boolean, default: false },
  readAt: { type: Date }
}, { timestamps: true });

// ─── Payment Confirmation ─────────────────────────────────────────────────────
const paymentConfirmationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  ticketId: { type: String, unique: true, required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  // 'clover' kept for backward compatibility with records created before
  // the three specific Clover-routed methods below existed (and as a
  // fallback if an unrecognized value is ever sent) -- card/google_pay/
  // apple_pay are what the Wallet deposit buttons actually send now, so
  // transaction history shows which one the player picked instead of a
  // generic "Clover Deposit" for all three.
  method: { type: String, enum: ['chime', 'paypal', 'usdt_erc20', 'usdt_trc20', 'bitcoin', 'mastercard', 'visa', 'bank_transfer', 'clover', 'card', 'google_pay', 'apple_pay'], required: true },
  senderTag: { type: String },
  // Optional, player-supplied -- e.g. the external app's own transaction ID,
  // so admin reviewing the proof screenshot has something to cross-reference
  // without having to zoom into the image. Never required.
  referenceNote: { type: String },
  receivingAccountId: { type: mongoose.Schema.Types.ObjectId, ref: 'ReceivingAccount' },
  proofUrl: { type: String },
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'under_review'], default: 'pending' },
  priority: { type: String, enum: ['standard', 'urgent'], default: 'standard' },
  internalNotes: { type: String },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: { type: Date },
  kycVerified: { type: Boolean, default: false },
  riskLevel: { type: String, enum: ['low', 'medium', 'high'], default: 'low' },
  // Clover Hosted Checkout correlation -- set when a 'clover' method record is
  // created (before the customer is ever redirected), so the webhook (which
  // only carries this session id, not our internal ticketId) can find its
  // way back to the right PaymentConfirmation + user to credit.
  cloverCheckoutSessionId: { type: String, index: true, sparse: true },
  cloverPaymentId: { type: String }
}, { timestamps: true });

// ─── Receiving Account ────────────────────────────────────────────────────────
const receivingAccountSchema = new mongoose.Schema({
  type: { type: String, enum: ['chime', 'paypal'], required: true },
  name: { type: String, required: true },
  tag: { type: String, required: true },
  qrCodeUrl: { type: String }, // Base64 data URL
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

// ─── Audit Log ────────────────────────────────────────────────────────────────
const auditLogSchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  actorEmail: { type: String },
  action: { type: String, required: true },
  entityType: { type: String },
  entityId: { type: mongoose.Schema.Types.ObjectId },
  metadata: { type: mongoose.Schema.Types.Mixed },
  ipAddress: { type: String },
  userAgent: { type: String },
  status: { type: String, enum: ['success', 'failure'], default: 'success' }
}, { timestamps: true });

// ─── Payout Method ────────────────────────────────────────────────────────────
const payoutMethodSchema = new mongoose.Schema({
  type: { type: String, enum: ['chime', 'paypal'], required: true },
  name: { type: String, required: true },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

// ─── Withdrawal Request ───────────────────────────────────────────────────────
const withdrawalRequestSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  ticketId: { type: String, unique: true, required: true },
  amount: { type: Number, required: true }, // full amount debited from depositBalance -- unchanged by the tier fee below
  method: { type: String, enum: ['chime', 'paypal'], required: true },
  receiverTag: { type: String, required: true },
  receiverName: { type: String, required: true },
  receiverQrUrl: { type: String }, // Optional Base64
  // Tier-driven withdrawal fee, snapshotted at request time (see
  // config/tiers.js) so a later change to the tier matrix never retroactively
  // alters a historical request's numbers. The player's depositBalance is
  // still debited the full `amount` above; feeAmount is platform revenue kept
  // from the payout, payoutAmount is what should actually be sent.
  vipTierAtRequest: { type: String },
  withdrawalFeePercent: { type: Number, default: 0 },
  feeAmount: { type: Number, default: 0 },
  payoutAmount: { type: Number, default: 0 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  proofUrl: { type: String }, // Admin payment proof Base64 uploader
  adminNotes: { type: String },
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  processedAt: { type: Date }
}, { timestamps: true });

// ─── Counter (atomic sequence generator, e.g. chat case numbers) ──────────────
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 }
});

// ─── Notification ─────────────────────────────────────────────────────────────
// Persisted record of an account event worth surfacing to the player (deposit/
// withdrawal approved or rejected, etc.) -- backs both the notification bell's
// history and the unread count. Delivered live via a socket event (see
// config/notifications.js) when the player is connected; this record is what
// lets them still see it later if they weren't.
const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    enum: [
      'deposit_approved', 'deposit_rejected',
      'withdrawal_approved', 'withdrawal_rejected',
      'game_account_created', 'game_account_updated',
      'account_suspended', 'account_banned', 'account_reactivated',
      'vip_tier_upgraded', 'vip_tier_downgraded',
      'chat_reply', 'balance_credited',
      'kyc_approved', 'kyc_rejected',
      'deposit_bonus', 'referral_bonus', 'free_spin_earned',
      'game_score_added', 'game_score_withdrawn'
    ],
    required: true
  },
  // Decided server-side at creation time (not inferred from `type` on the
  // frontend) -- drives the banner color/icon and which sound plays.
  tone: { type: String, enum: ['success', 'error', 'info'], default: 'info' },
  title: { type: String, required: true },
  message: { type: String, required: true },
  amount: { type: Number },
  isRead: { type: Boolean, default: false }
}, { timestamps: true });

// ─── Saved Reply (canned chat response) ───────────────────────────────────────
// Shared team-wide across every agent (not per-staff-member) -- typed as
// /shortcut in the message box to insert `message` in full. See
// AdminSupport.vue's slash-command dropdown.
const savedReplySchema = new mongoose.Schema({
  shortcut: { type: String, required: true, unique: true, lowercase: true, trim: true },
  message: { type: String, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

// ─── KYC Submission ────────────────────────────────────────────────────────────
// A player's identity verification submission. Deposits are never gated by
// this; withdrawals require User.kycStatus === 'approved' (see
// routes/withdrawals.js). ID document images are uploaded via Cloudinary's
// "authenticated"/signed delivery (sensitive=true), same treatment as
// payment proofs -- never a permanent public URL for a government ID photo.
const kycSubmissionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  legalFirstName: { type: String, required: true },
  legalMiddleName: { type: String },
  legalLastName: { type: String, required: true },
  dateOfBirth: { type: Date, required: true },
  nationality: { type: String, required: true },
  gender: { type: String, enum: ['male', 'female', 'other', ''], default: '' },
  address: {
    street: { type: String, required: true },
    apartmentUnit: { type: String },
    city: { type: String, required: true },
    state: { type: String, required: true },
    zip: { type: String, required: true },
    country: { type: String, required: true, default: 'United States' }
  },
  idType: { type: String, enum: ['passport', 'national_id', 'drivers_license'], required: true },
  idNumber: { type: String, required: true },
  idFrontUrl: { type: String, required: true },
  // Required going forward (see routes/kyc.js's /submit validation) --
  // existing older submissions made before this was mandatory can still
  // have none; this only enforces it on new document creation/saves.
  idBackUrl: { type: String, required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  rejectionReason: { type: String },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: { type: Date }
}, { timestamps: true });

// ─── Bonus Settings (singleton) ────────────────────────────────────────────────
// A single config document (fixed _id) the admin edits to control the two
// global bonus rules. Both are expressed as "percent of the deposit amount"
// to match how the admin described them: a 100% deposit bonus on a $10
// deposit credits $10 more; a 100% referral bonus pays the referrer $10 when
// their friend's $10 deposit is approved. Kept deliberately flat for now --
// per-payment-method or tiered rates are a later iteration, not built here.
const bonusSettingsSchema = new mongoose.Schema({
  _id: { type: String, default: 'singleton' },
  depositBonusEnabled: { type: Boolean, default: true },
  depositBonusPercent: { type: Number, default: 100, min: 0 },
  referralBonusEnabled: { type: Boolean, default: true },
  referralBonusPercent: { type: Number, default: 100, min: 0 },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

bonusSettingsSchema.statics.getSettings = async function () {
  let settings = await this.findById('singleton');
  if (!settings) settings = await this.create({ _id: 'singleton' });
  return settings;
};

// ─── Clover Settings (singleton) ───────────────────────────────────────────────
// Admin-managed Clover Ecommerce (Hosted Checkout) credentials, configured
// from the same admin Credentials screen as game-vendor credentials rather
// than .env, so they can be rotated without a server redeploy. privateToken
// and webhookSecret are encrypted at rest (config/encryption.js) and are
// deliberately never sent back to any frontend once saved -- routes/admin.js
// only ever reports whether each is configured, same write-only convention
// already used for GameCredential.loginPassword on this same screen, just
// with encryption added on top given a leaked Clover private token can
// directly authorize real card charges against the live merchant account.
const cloverSettingsSchema = new mongoose.Schema({
  _id: { type: String, default: 'singleton' },
  merchantId: { type: String, default: '' },
  privateToken: { type: String, default: '' },
  webhookSecret: { type: String, default: '' },
  apiBaseUrl: { type: String, default: '' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

cloverSettingsSchema.statics.getSettings = async function () {
  let settings = await this.findById('singleton');
  if (!settings) settings = await this.create({ _id: 'singleton' });
  return settings;
};

// ─── Referral ───────────────────────────────────────────────────────────────
// One document per referred signup (created at registration time, see
// routes/auth.js). Stays 'pending' until the referred user's first deposit
// is approved (routes/admin.js's PATCH /payments/:id), at which point the
// referral bonus -- if enabled -- is paid to the referrer and this flips to
// 'completed'. A referred user who never deposits simply stays 'pending'
// forever, which is also how this doubles as an admin-facing referral list.
const referralSchema = new mongoose.Schema({
  referrerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  referredUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  referralCode: { type: String, required: true },
  status: { type: String, enum: ['pending', 'completed'], default: 'pending' },
  bonusAmount: { type: Number },
  completedAt: { type: Date }
}, { timestamps: true });

// ─── Indexes ──────────────────────────────────────────────────────────────────
spinRewardSchema.index({ userId: 1, spinDate: -1 });
// Backs GET /spin/eligibility's "best spin ever" lookup (sort by rewardValue,
// not spinDate) -- without this it falls back to an in-memory sort over
// every one of the player's spin records, which only gets slower as their
// history grows.
spinRewardSchema.index({ userId: 1, rewardValue: -1 });
scoreTransactionSchema.index({ userId: 1, createdAt: -1 });
scoreTransactionSchema.index({ gameAccountId: 1, createdAt: -1 });
chatThreadSchema.index({ userId: 1, status: 1 });
chatThreadSchema.index({ userHasMessaged: 1, lastMessageAt: -1 });
chatMessageSchema.index({ threadId: 1, createdAt: 1 });
paymentConfirmationSchema.index({ userId: 1, status: 1 });
paymentConfirmationSchema.index({ status: 1, createdAt: -1 });
withdrawalRequestSchema.index({ userId: 1, createdAt: -1 });
withdrawalRequestSchema.index({ status: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
kycSubmissionSchema.index({ userId: 1, createdAt: -1 });
kycSubmissionSchema.index({ status: 1, createdAt: -1 });
// Covers the admin submissions list's cross-account duplicate-ID-number scan
// (routes/kyc.js), which does .find().select('idNumber userId') over the
// WHOLE collection on every page load -- without this, Mongo has to read
// every full document (including the large base64 idFrontUrl/idBackUrl
// fields) just to pull those two small fields back out. With it, the query
// is answered entirely from the index, never touching the documents.
kycSubmissionSchema.index({ idNumber: 1, userId: 1 });
referralSchema.index({ referrerId: 1, createdAt: -1 });
referralSchema.index({ status: 1, createdAt: -1 });

// ─── Email Templates ───────────────────────────────────────────────────────
// Either an admin-editable override of one of the fixed system emails
// backend/config/mail.js sends (see config/emailTemplateDefs.js for that key
// list and hardcoded fallback content), or a fully admin-authored broadcast
// template (isCustom: true, named by the admin, no fixed def/trigger --
// sent on demand to a chosen player segment via routes/emailTemplates.js's
// POST /send). One doc per key, created lazily on first save for system
// keys -- unlike BonusSettings/CloverSettings above, this isn't a singleton
// since there are several independent templates rather than one shared
// settings blob.
const emailTemplateSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  name: { type: String, default: '' },
  isCustom: { type: Boolean, default: false },
  subject: { type: String, required: true },
  bodyHtml: { type: String, required: true },
  ctaText: { type: String, default: '' },
  ctaUrl: { type: String, default: '' },
  footerText: { type: String, default: '' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

// ─── Analytics Visitor ──────────────────────────────────────────────────────
// One document per anonymous visitor (identified by a long-lived id the
// frontend generates into localStorage -- see frontend/src/composables/
// useAnalytics.js), created on their very first tracked page view. The UTM/
// referrer/landing page fields are first-touch attribution: set once here
// and never overwritten by a later visit, so a visitor who first arrived via
// a paid ad and came back later via a direct bookmark still counts toward
// that ad's signup/deposit numbers -- which is what "is this ad working"
// actually needs to answer.
const analyticsVisitorSchema = new mongoose.Schema({
  visitorId: { type: String, required: true, unique: true },
  firstSeenAt: { type: Date, default: Date.now },
  lastSeenAt: { type: Date, default: Date.now },
  utmSource: { type: String, default: '' },
  utmMedium: { type: String, default: '' },
  utmCampaign: { type: String, default: '' },
  utmContent: { type: String, default: '' },
  utmTerm: { type: String, default: '' },
  referrer: { type: String, default: '' },
  landingPage: { type: String, default: '' },
  deviceType: { type: String, enum: ['mobile', 'tablet', 'desktop'], default: 'desktop' },
  // Resolved from the request IP via a self-hosted lookup (no third-party
  // geolocation API call per visitor -- see routes/analytics.js) at
  // first-touch, same as the UTM/device fields above.
  country: { type: String, default: '' },
  region: { type: String, default: '' },
  city: { type: String, default: '' },
  pageViewCount: { type: Number, default: 0 },
  // Set once this visitor registers an account -- links the anonymous
  // traffic history to a real user for the signup/deposit funnel. Sparse so
  // the unique-ish lookup-by-userId path (admin campaign breakdown) stays
  // cheap without penalizing the many visitors who never convert.
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  convertedAt: { type: Date }
}, { timestamps: true });
analyticsVisitorSchema.index({ userId: 1 }, { sparse: true });
analyticsVisitorSchema.index({ utmSource: 1, utmCampaign: 1, firstSeenAt: -1 });

// ─── Analytics Page View ────────────────────────────────────────────────────
// One document per page navigation. Kept separate from AnalyticsVisitor
// (rather than an embedded array) since it's the higher-volume, append-only
// side of tracking -- querying "top pages this week" is a simple grouped
// aggregate here instead of unwinding every visitor's history.
const analyticsPageViewSchema = new mongoose.Schema({
  visitorId: { type: String, required: true },
  path: { type: String, required: true }
}, { timestamps: true });
analyticsPageViewSchema.index({ createdAt: -1 });
analyticsPageViewSchema.index({ path: 1, createdAt: -1 });

module.exports = {
  SpinReward: mongoose.model('SpinReward', spinRewardSchema),
  ScoreTransaction: mongoose.model('ScoreTransaction', scoreTransactionSchema),
  GameCredential: mongoose.model('GameCredential', gameCredentialSchema),
  ChatThread: mongoose.model('ChatThread', chatThreadSchema),
  ChatMessage: mongoose.model('ChatMessage', chatMessageSchema),
  PaymentConfirmation: mongoose.model('PaymentConfirmation', paymentConfirmationSchema),
  ReceivingAccount: mongoose.model('ReceivingAccount', receivingAccountSchema),
  AuditLog: mongoose.model('AuditLog', auditLogSchema),
  PayoutMethod: mongoose.model('PayoutMethod', payoutMethodSchema),
  WithdrawalRequest: mongoose.model('WithdrawalRequest', withdrawalRequestSchema),
  Counter: mongoose.model('Counter', counterSchema),
  Notification: mongoose.model('Notification', notificationSchema),
  SavedReply: mongoose.model('SavedReply', savedReplySchema),
  KycSubmission: mongoose.model('KycSubmission', kycSubmissionSchema),
  BonusSettings: mongoose.model('BonusSettings', bonusSettingsSchema),
  Referral: mongoose.model('Referral', referralSchema),
  CloverSettings: mongoose.model('CloverSettings', cloverSettingsSchema),
  EmailTemplate: mongoose.model('EmailTemplate', emailTemplateSchema),
  AnalyticsVisitor: mongoose.model('AnalyticsVisitor', analyticsVisitorSchema),
  AnalyticsPageView: mongoose.model('AnalyticsPageView', analyticsPageViewSchema)
};
