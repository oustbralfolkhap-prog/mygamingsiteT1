// Shared by BOTH deposit-crediting paths (routes/admin.js's PATCH
// /payments/:id and routes/clover.js's creditCloverDeposit()) so the new
// tier-upgrade + tier-based bonus logic can never diverge between them --
// those two files already duplicate the base deposit-crediting logic by
// deliberate design (see the comment in clover.js), but this piece is new
// and has exactly one implementation both call into.
const User = require('../models/User');
const { ScoreTransaction } = require('../models/index');
const { notifyUser } = require('./notifications');
const { getTierForTotal, getDepositBonusPercent } = require('./tiers');

const roundMoney = (n) => Math.round(n * 100) / 100;

// Called once per approved deposit, AFTER the base deposit/bonus credit
// has already happened. Always grows lifetimeDepositTotal and auto-upgrades
// vipTier if the new total crosses into a higher tier (never auto-downgrades
// -- totals only grow; only an admin's manual override can lower a tier).
//
// Only pays the tier-based deposit bonus when `isFirstDeposit` is false --
// a user's very first deposit ever keeps using the existing flat
// BonusSettings.depositBonusPercent mechanism, handled entirely by the
// caller, unchanged by this function.
//
// `previousVipTier` must be read by the caller BEFORE this call (the same
// fetch already used for the hasReceivedDepositBonus check), so the upgrade
// comparison isn't skewed by a write this function is about to make.
async function processTierDepositBonus({ userId, paymentAmount, method, ticketId, previousVipTier, isFirstDeposit, processedBy }) {
  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $inc: { lifetimeDepositTotal: paymentAmount, depositCount: 1 } },
    { new: true }
  ).select('lifetimeDepositTotal vipTier depositCount');

  // Spins are no longer earned on a 24h timer, nor on every single deposit --
  // 1 free spin is banked for every 3rd approved deposit (this function's
  // one call site from both deposit-crediting paths), on top of whatever's
  // already unspent.
  if (updatedUser.depositCount % 3 === 0) {
    await User.findByIdAndUpdate(userId, { $inc: { spinsAvailable: 1 } });
    await notifyUser(userId, {
      type: 'free_spin_earned',
      tone: 'success',
      title: 'Free Spin Earned!',
      message: 'Every 3rd deposit earns a free spin on the Daily Spin Wheel -- you just hit that mark!'
    });
  }

  const newTier = getTierForTotal(updatedUser.lifetimeDepositTotal);
  let tierUpgraded = false;

  if (newTier.key !== previousVipTier) {
    await User.findByIdAndUpdate(userId, { vipTier: newTier.key });
    tierUpgraded = true;
    await notifyUser(userId, {
      type: 'vip_tier_upgraded',
      tone: 'success',
      title: 'Tier Upgraded!',
      message: `Congratulations! Your lifetime deposits have unlocked ${newTier.label} tier.`
    });
  }

  let bonusAmount = 0;
  if (!isFirstDeposit) {
    const percent = getDepositBonusPercent(newTier.key, method);
    if (percent > 0) {
      bonusAmount = roundMoney(paymentAmount * percent / 100);
      // Tier-match bonus money goes to the bonus wallet, not depositBalance --
      // only the raw deposit amount itself (credited by the caller, before
      // this function runs) stays real/withdrawable.
      await User.findByIdAndUpdate(userId, { $inc: { bonusBalance: bonusAmount } });
      await ScoreTransaction.create({
        userId,
        amount: bonusAmount,
        type: 'deposit_bonus',
        reference: ticketId,
        status: 'completed',
        notes: `${newTier.label} tier deposit bonus (${percent}% of $${paymentAmount.toFixed(2)} via ${method})`,
        processedBy
      });
      await notifyUser(userId, {
        type: 'deposit_bonus',
        tone: 'success',
        title: 'Tier Deposit Bonus Credited!',
        message: `You earned a $${bonusAmount.toFixed(2)} ${newTier.label} tier bonus (${percent}% match)!`,
        amount: bonusAmount
      });
    }
  }

  return { lifetimeDepositTotal: updatedUser.lifetimeDepositTotal, tier: newTier.key, tierUpgraded, bonusAmount };
}

module.exports = { processTierDepositBonus };
