// Shared by BOTH deposit-crediting paths (routes/admin.js's PATCH
// /payments/:id and routes/clover.js's creditCloverDeposit()) so the
// tier-based deposit bonus logic can never diverge between them -- those
// two files already duplicate the base deposit-crediting logic by
// deliberate design (see the comment in clover.js), but this piece has
// exactly one implementation both call into.
const User = require('../models/User');
const { ScoreTransaction } = require('../models/index');
const { notifyUser } = require('./notifications');
const { getDepositBonusPercent, getTierConfig } = require('./tiers');

const roundMoney = (n) => Math.round(n * 100) / 100;

// Called once per approved deposit, AFTER the base deposit/bonus credit
// has already happened. Always grows lifetimeDepositTotal (a historical
// reporting stat only -- deposits no longer drive vipTier; see
// routes/games.js's withdraw route for the XP-based mechanic that does).
//
// Only pays the tier-based deposit bonus when `isFirstDeposit` is false --
// a user's very first deposit ever keeps using the existing flat
// BonusSettings.depositBonusPercent mechanism, handled entirely by the
// caller, unchanged by this function.
//
// `previousVipTier` must be read by the caller BEFORE this call (the same
// fetch already used for the hasReceivedDepositBonus check) -- it's the
// tier this deposit's own tier-match bonus percent is based on, since a
// deposit can no longer change vipTier mid-function.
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

  const currentTier = getTierConfig(previousVipTier);

  let bonusAmount = 0;
  if (!isFirstDeposit) {
    const percent = getDepositBonusPercent(currentTier.key, method);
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
        notes: `${currentTier.label} tier deposit bonus (${percent}% of $${paymentAmount.toFixed(2)} via ${method})`,
        processedBy
      });
      await notifyUser(userId, {
        type: 'deposit_bonus',
        tone: 'success',
        title: 'Tier Deposit Bonus Credited!',
        message: `You earned a $${bonusAmount.toFixed(2)} ${currentTier.label} tier bonus (${percent}% match)!`,
        amount: bonusAmount
      });
    }
  }

  return { lifetimeDepositTotal: updatedUser.lifetimeDepositTotal, bonusAmount };
}

module.exports = { processTierDepositBonus };
