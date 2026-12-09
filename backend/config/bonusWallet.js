// Bonus wallet conversion rule: a minimum stake converts to real/withdrawable
// deposit balance at a flat rate. Single source of truth for both the manual
// convert-bonus flow (routes/users.js) and the bonus-sourced game redeem flow
// (routes/games.js) -- previously duplicated independently as two separate
// implementations that could drift out of sync.
module.exports = {
  BONUS_CONVERSION_MIN: 10,
  BONUS_CONVERSION_RATE: 0.10,
  // Bonus-sourced game redeem eligibility (routes/games.js): the game score
  // must reach this multiple of the amount loaded in before a redeem is
  // allowed at all -- deposit-sourced has its own, tier-scaled version of
  // this same idea via tierConfig.minRedeemMultiplier.
  BONUS_MIN_REDEEM_MULTIPLIER: 2
};
