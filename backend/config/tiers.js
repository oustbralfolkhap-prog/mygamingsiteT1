// Hardcoded 7-tier deposit-based VIP matrix. Not admin-editable for now (see
// BonusSettings/CloverSettings for the pattern this WOULD follow if runtime
// configurability is ever wanted instead) -- changing a number here requires
// a deploy, same tradeoff as MIN_DEPOSIT_USD in routes/clover.js.
//
// `key` is the exact string stored in User.vipTier; `label` is cosmetic only.
// `tagline`/`bonusLabel` are display-only flavor text (card subtitle + the
// name shown on the headline bonus stat) -- purely cosmetic, no business
// logic reads them. Order matters: every helper below assumes ascending
// order by `min`.
// ctaLabel/isPremiumCta drive the front-face button -- every tier gets a
// plain "Click me for details" outline button except the top tier, which
// gets a filled, name-specific call to action (matches the provided design).
const TIERS = [
  { key: 'bronze',   label: 'Bronze',   tagline: 'Welcome Rewards',      bonusLabel: 'Bronze Boost',        min: 1,     max: 50,       chimeBonusPercent: 55, otherGatewayBonusPercent: 40, withdrawLimit: 100, minRedeemMultiplier: 4.0,  maxRedeemCap: 300, withdrawalFeePercent: 3, ctaLabel: 'Click me for details', isPremiumCta: false },
  { key: 'silver',   label: 'Silver',   tagline: 'Rising Player',        bonusLabel: 'Silver Surge',        min: 51,    max: 150,      chimeBonusPercent: 55, otherGatewayBonusPercent: 42, withdrawLimit: 150, minRedeemMultiplier: 4.5,  maxRedeemCap: 300, withdrawalFeePercent: 3, ctaLabel: 'Click me for details', isPremiumCta: false },
  { key: 'platinum', label: 'Platinum', tagline: 'Premium Access',         bonusLabel: 'Platinum Power',      min: 151,   max: 1000,     chimeBonusPercent: 60, otherGatewayBonusPercent: 45, withdrawLimit: 200, minRedeemMultiplier: 5.0,  maxRedeemCap: 300, withdrawalFeePercent: 3, ctaLabel: 'Click me for details', isPremiumCta: false },
  { key: 'diamond',  label: 'Diamond',  tagline: 'Diamond Prestige',     bonusLabel: 'Diamond Boost',       min: 1001,  max: 4500,     chimeBonusPercent: 62, otherGatewayBonusPercent: 48, withdrawLimit: 300, minRedeemMultiplier: 5.5,  maxRedeemCap: 300, withdrawalFeePercent: 3, ctaLabel: 'Click me for details', isPremiumCta: false },
  { key: 'crown',    label: 'Crown',    tagline: 'Royal Sovereignty',    bonusLabel: 'Royal Match Boost',   min: 4501,  max: 18000,    chimeBonusPercent: 68, otherGatewayBonusPercent: 53, withdrawLimit: 350, minRedeemMultiplier: 7.0,  maxRedeemCap: 300, withdrawalFeePercent: 1, ctaLabel: 'Click me for details', isPremiumCta: false },
  { key: 'ace',      label: 'Ace',      tagline: 'High Roller Royalty',  bonusLabel: 'Ace Supercharge',     min: 18001, max: 36000,    chimeBonusPercent: 70, otherGatewayBonusPercent: 50, withdrawLimit: 400, minRedeemMultiplier: 8.0,  maxRedeemCap: 300, withdrawalFeePercent: 1, ctaLabel: 'Click me for details', isPremiumCta: false },
  { key: 'legend',   label: 'Legend',   tagline: 'Ultimate Mythic Status', bonusLabel: 'Mythic Match Boost', min: 36000, max: Infinity, chimeBonusPercent: 80, otherGatewayBonusPercent: 70, withdrawLimit: 500, minRedeemMultiplier: 10.0, maxRedeemCap: 300, withdrawalFeePercent: 0, ctaLabel: 'Inspect Mythic Privileges', isPremiumCta: true }
];

const TIER_ORDER = TIERS.map(t => t.key);

// Only 'chime' counts as Chime; every other PaymentConfirmation.method value
// (paypal, usdt_erc20, usdt_trc20, bitcoin, mastercard, visa, bank_transfer,
// card, google_pay, apple_pay) is an "other gateway" for bonus purposes.
function isChimeMethod(method) {
  return method === 'chime';
}

// Tier config for a given lifetime deposit total. Scans highest-to-lowest so
// the min/max overlap at exactly $36,000 (Ace's max, Legend's min) resolves
// to Legend. Floors at Bronze for anything below $1 (e.g. a brand-new
// account with lifetimeDepositTotal === 0).
function getTierForTotal(total) {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (total >= TIERS[i].min) return TIERS[i];
  }
  return TIERS[0];
}

// Looks up a tier by its `key` (e.g. User.vipTier). Falls back to Bronze for
// an unrecognized/missing key rather than throwing, so a stale value can
// never crash a withdraw/redeem/bonus request.
function getTierConfig(tierKey) {
  return TIERS.find(t => t.key === tierKey) || TIERS[0];
}

// The next tier up from `tierKey`, or null if already at the top (Legend).
function getNextTier(tierKey) {
  const idx = TIER_ORDER.indexOf(tierKey);
  if (idx === -1 || idx === TIERS.length - 1) return null;
  return TIERS[idx + 1];
}

// The deposit-bonus percent this tier pays for a given payment method.
function getDepositBonusPercent(tierKey, method) {
  const tier = getTierConfig(tierKey);
  return isChimeMethod(method) ? tier.chimeBonusPercent : tier.otherGatewayBonusPercent;
}

module.exports = { TIERS, TIER_ORDER, isChimeMethod, getTierForTotal, getTierConfig, getNextTier, getDepositBonusPercent };
