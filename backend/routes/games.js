const express = require('express');
const { protect } = require('../middleware/auth');
const GameAccount = require('../models/GameAccount');
const { ScoreTransaction, AuditLog, GameCredential } = require('../models/index');
const User = require('../models/User');
const GameOrchestrator = require('../config/gameOrchestrator');
const financialLimiter = require('../middleware/financialLimiter');
const { decrypt } = require('../config/encryption');
const { getTierConfig, getTierForTotal } = require('../config/tiers');
const { getCached, setCached } = require('../config/simpleCache');
const { BONUS_MIN_REDEEM_MULTIPLIER } = require('../config/bonusWallet');
const { notifyUser } = require('../config/notifications');
const router = express.Router();

// GameAccount.password is encrypted at rest (see models/GameAccount.js) — this
// decrypts it back for the one legitimate audience: the owning player. Works
// on both full Mongoose documents and .lean() plain objects.
function withDecryptedPassword(account) {
  const obj = typeof account.toObject === 'function' ? account.toObject() : account;
  return { ...obj, password: decrypt(obj.password) };
}

// Vendors report a duplicate username with inconsistent wording per game family —
// this is the one game-account creation failure that's actually user-actionable
// (pick a different username), so it's the only case we don't collapse into the
// generic "contact support" message.
function isDuplicateUsernameError(message) {
  const signals = ['login name have used', 'code: 20', 'code: 8', 'already exists', 'unKnownErrorCode', 'already taken', '已被使用'];
  return signals.some(signal => (message || '').includes(signal));
}

// Public catalog fields only -- never leak loginUsername/loginPassword/
// token/cookie/apiBaseUrl (internal vendor-panel credentials) through these
// unauthenticated routes.
const PUBLIC_GAME_FIELDS = 'gameName gameDisplayName category isHot isNewGame isUnderUpdate webLink androidLink iosLink status';

function toPublicGame(cred) {
  return {
    id: cred.gameName,
    displayName: cred.gameDisplayName,
    category: cred.category,
    hot: cred.isHot,
    isNew: cred.isNewGame,
    underUpdate: cred.isUnderUpdate,
    webLink: cred.webLink || '',
    androidLink: cred.androidLink || '',
    iosLink: cred.iosLink || ''
  };
}

// ─── List All Games ───────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { category, search } = req.query;

    // Hit by every visitor on every page load, but only ever changes via an
    // infrequent admin action (see the cache invalidation calls in
    // routes/admin.js's credentials/panels write routes) -- caching this
    // takes real, continuous load off the database instead of re-querying
    // the same catalog on every request.
    const cacheKey = `games:${category || ''}:${search || ''}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json({ success: true, data: cached });

    const query = {};
    if (category && category !== 'all') query.category = category;
    if (search) query.gameDisplayName = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    const games = await GameCredential.find(query).select(PUBLIC_GAME_FIELDS).lean();
    const data = games.map(toPublicGame);
    setCached(cacheKey, data, 60_000);
    res.json({ success: true, data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Get Single Game ──────────────────────────────────────────────────────────
router.get('/:gameId', async (req, res) => {
  try {
    const cacheKey = `game:${req.params.gameId}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json({ success: true, data: cached });

    const cred = await GameCredential.findOne({ gameName: req.params.gameId }).select(PUBLIC_GAME_FIELDS).lean();
    if (!cred) return res.status(404).json({ success: false, message: 'Game not found' });
    const data = toPublicGame(cred);
    setCached(cacheKey, data, 60_000);
    res.json({ success: true, data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Get My Game Accounts ─────────────────────────────────────────────────────
router.get('/accounts/my', protect, async (req, res) => {
  try {
    const syncRequested = req.query.sync === 'true';
    const accountsQuery = GameAccount.find({ userId: req.user._id, status: { $ne: 'closed' } });
    const accounts = syncRequested ? await accountsQuery : await accountsQuery.lean();
    if (syncRequested) {
      // Each account syncs against a different (or independent) external game API —
      // run them concurrently instead of one at a time.
      await Promise.allSettled(accounts.map(async (acc) => {
        if (!['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'].includes(acc.gameName)) return;
        try {
          const liveDetails = await GameOrchestrator.fetchExternalUserDetails(acc.gameName, acc.username, acc);
          acc.externalId = liveDetails.user_id;
          acc.balance = liveDetails.balance;
          await acc.save();
        } catch (e) {
          console.warn(`[GameAccount] Failed to auto-sync balance on fetch list for ${acc.gameName}:`, e.message);
        }
      }));
    }
    res.json({ success: true, data: accounts.map(withDecryptedPassword) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Create Game Account ──────────────────────────────────────────────────────
router.post('/accounts', protect, async (req, res) => {
  try {
    if (!req.user.isEmailVerified) {
      return res.status(403).json({ success: false, message: 'Please verify your email before creating a game account.' });
    }

    const { gameName, username, nickname, password, notes, autoGenerate } = req.body;

    const game = await GameCredential.findOne({ gameName }).select('gameDisplayName isUnderUpdate').lean();
    if (!game) return res.status(404).json({ success: false, message: 'Game not found' });
    // Frontend already blocks the whole detail page while this is set, but
    // enforce it here too -- that's just a UI gate, not something a direct
    // API call would respect on its own.
    if (game.isUnderUpdate) {
      return res.status(400).json({ success: false, message: `${game.gameDisplayName} is currently under update. Please try another game.` });
    }

    const existing = await GameAccount.findOne({ userId: req.user._id, gameName }, '_id').lean();
    if (existing) {
      return res.status(400).json({ success: false, message: 'You already have an account for this game' });
    }

    let finalUsername = username;
    let finalPassword = password;
    let finalExternalId = null;

    if (autoGenerate) {
      // Auto-generated password format for every game: "Zxcv" + 3 random digits
      // (e.g. Zxcv321). Verified live against every integrated vendor --
      // Orion Stars/Milky Way/Fire Kirin/Panda Masters and the whole Game
      // Room family reject special characters outright ("pass word should
      // be compose with letters letters, underscore & numbers." /
      // "Password can only be letters and numbers"), so the previous
      // trailing "@" made account creation fail on 10 of the 23 games every
      // single time autoGenerate was used. Blue Dragon separately requires
      // at least one uppercase letter ("Please reset your password." if the
      // password is all-lowercase) -- the leading capital covers that too.
      // GameVault/Egame/Dcat families tolerate this format fine (confirmed
      // live), same as they did the old one.
      const randomDigits = `${Math.floor(Math.random() * 10)}${Math.floor(Math.random() * 10)}${Math.floor(Math.random() * 10)}`;
      finalPassword = `Zxcv${randomDigits}`;

      // 2. Retry loop for unique username generation
      let success = false;
      let attempts = 0;
      const maxAttempts = 15;

      while (!success && attempts < maxAttempts) {
        attempts++;
        
        // Generate compliant username: first name or first 5 letters + 3 digit random + suffix
        const rawName = req.user.name || 'player';
        const cleanedName = rawName.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
        const nameBase = cleanedName.slice(0, 5) || 'play';
        const randNum = Math.floor(100 + Math.random() * 900); // 3 digit number (100-999)
        const suffixes = {
          vegas_sweep: 'vs',
          game_vault: 'gv',
          juwa: 'jw',
          juwa_2: 'jw2',
          egame: 'eg',
          ultra_panda: 'up',
          vblink: 'vb',
          golden_treasure: 'gt',
          milkyway: 'mw',
          orion_stars: 'os',
          fire_kirin: 'fk',
          panda_masters: 'pm',
          game_room: 'gr',
          cash_machine: 'cm',
          dragon_fury: 'df',
          ultra_thunder: 'ut',
          royal_treasure: 'rt',
          noble_777: 'n7',
          mr_all_in_one: 'ma',
          mafia_panda: 'mp',
          lucky_stars: 'ls',
          yolo_777: 'yo',
          blue_dragon: 'bd'
        };
        const suffix = suffixes[gameName] || 'acc';
        finalUsername = `${nameBase}${randNum}${suffix}`;

        if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'].includes(gameName)) {
          try {
            const externalAcc = await GameOrchestrator.createExternalAccount(
              gameName,
              req.user,
              finalUsername,
              finalPassword
            );
            finalUsername = externalAcc.username;
            finalPassword = externalAcc.password;
            finalExternalId = externalAcc.externalId || null;
            success = true;
          } catch (err) {
            if (isDuplicateUsernameError(err.message)) {
              console.log(`[GameAccount] Username conflict for ${finalUsername}, retrying... (Attempt ${attempts}/${maxAttempts})`);
              continue;
            } else {
              // Fail fast for other API errors — these aren't user-actionable
              console.error(`[GameAccount] Account creation failed for ${gameName}:`, err.message);
              return res.status(400).json({ success: false, message: 'An error occurred. Please contact support.' });
            }
          }
        } else {
          // Non-GameVault: simply verify we don't have this username globally in our local db
          const dbExists = await GameAccount.findOne({ gameName, username: finalUsername }, '_id').lean();
          if (dbExists) {
            continue;
          }
          success = true;
        }
      }

      if (!success) {
        // lastError is only ever set on a duplicate-username retry, so this is always
        // that case exhausted after maxAttempts, not an unmapped/unknown failure.
        return res.status(400).json({
          success: false,
          message: 'Failed to generate a unique auto-provisioned username after multiple attempts. Please try manual entry.'
        });
      }
    } else {
      // Manual entry validation
      if (!username || !password) {
        return res.status(400).json({ success: false, message: 'Username and password are required for manual setup.' });
      }

      // Alphanumeric only, no special characters -- several vendors (Orion
      // Stars family, the whole Game Room family) reject them outright on
      // their own account-creation API, so a password that passes this
      // check but contains one would still fail externally.
      const hasLetter = /[a-zA-Z]/.test(password);
      const hasNumber = /[0-9]/.test(password);
      const isAlphanumeric = /^[A-Za-z0-9]+$/.test(password);
      if (password.length < 7 || !hasLetter || !hasNumber || !isAlphanumeric) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 7 characters and contain only letters and numbers.'
        });
      }

      if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'].includes(gameName)) {
        try {
          const externalAcc = await GameOrchestrator.createExternalAccount(
            gameName,
            req.user,
            username,
            password
          );
          finalUsername = externalAcc.username;
          finalPassword = externalAcc.password;
          finalExternalId = externalAcc.externalId || null;
        } catch (err) {
          let errorMsg = 'An error occurred. Please contact support.';
          if (isDuplicateUsernameError(err.message)) {
            errorMsg = 'Username already exists. Please choose a different username.';
          } else {
            console.error(`[GameAccount] Manual account creation failed for ${gameName}:`, err.message);
          }
          return res.status(400).json({ success: false, message: errorMsg });
        }
      }
    }

    const account = await GameAccount.create({
      userId: req.user._id,
      gameName,
      gameDisplayName: game.gameDisplayName,
      username: finalUsername,
      nickname: nickname || finalUsername,
      password: finalPassword,
      externalId: finalExternalId,
      notes
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'CREATE_GAME_ACCOUNT',
      entityType: 'GameAccount',
      entityId: account._id,
      metadata: { gameName, gameDisplayName: game.gameDisplayName, autoGenerated: !!autoGenerate },
      status: 'success'
    });

    res.status(201).json({ success: true, data: withDecryptedPassword(account) });
  } catch (error) {
    console.error('[GameAccount] Create account failed:', error.message);
    res.status(500).json({ success: false, message: 'An error occurred. Please contact support.' });
  }
});

// ─── Get Single Game Account ──────────────────────────────────────────────────
router.get('/accounts/:id', protect, async (req, res) => {
  try {
    const account = await GameAccount.findOne({ _id: req.params.id, userId: req.user._id });
    if (!account) return res.status(404).json({ success: false, message: 'Account not found' });

    if (req.query.sync === 'true' && ['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'].includes(account.gameName)) {
      try {
        const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
        account.externalId = liveDetails.user_id;
        account.balance = liveDetails.balance;
        await account.save();
      } catch (e) {
        console.warn(`[GameAccount] Failed to auto-sync balance on fetch single for ${account.gameName}:`, e.message);
      }
    }

    const transactions = await ScoreTransaction.find({ gameAccountId: account._id })
      .sort({ createdAt: -1 }).limit(20).lean();

    res.json({ success: true, data: { account: withDecryptedPassword(account), transactions } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Reset Game Password ──────────────────────────────────────────────────────
router.post('/accounts/:id/reset-password', protect, async (req, res) => {
  try {
    const { newPassword } = req.body;
    // Alphanumeric only -- see the matching comment on the manual-entry
    // validation above; a password with a special character would pass this
    // check but still get rejected by Orion Stars/Game Room-family vendors.
    const hasLetter = /[a-zA-Z]/.test(newPassword || '');
    const hasNumber = /[0-9]/.test(newPassword || '');
    const isAlphanumeric = /^[A-Za-z0-9]+$/.test(newPassword || '');
    if (!newPassword || newPassword.length < 7 || !hasLetter || !hasNumber || !isAlphanumeric) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 7 characters and contain only letters and numbers.'
      });
    }

    const account = await GameAccount.findOne({ _id: req.params.id, userId: req.user._id });
    if (!account) return res.status(404).json({ success: false, message: 'Game account not found.' });

    // Sync to external API if active integration
    if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'].includes(account.gameName)) {
      if (!account.externalId) {
        try {
          const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
          account.externalId = liveDetails.user_id;
        } catch (e) {
          console.warn(`[GameAccount] Failed to resolve external user_id before password reset:`, e.message);
        }
      }

      if (account.externalId) {
        await GameOrchestrator.resetExternalPassword(
          account.gameName,
          account.externalId,
          account.username,
          newPassword
        );
      } else {
        console.warn(`[GameAccount] External ID not resolved, resetting password locally only.`);
      }
    }

    account.password = newPassword;
    await account.save();

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'RESET_GAME_PASSWORD',
      entityType: 'GameAccount',
      entityId: account._id,
      metadata: { gameName: account.gameName, username: account.username },
      status: 'success'
    });

    res.json({ success: true, message: 'Game password reset successfully.', data: withDecryptedPassword(account) });
  } catch (error) {
    console.error('[GameAccount] Reset password failed:', error.message);
    res.status(500).json({ success: false, message: 'An error occurred. Please contact support.' });
  }
});

// ─── Add Score ────────────────────────────────────────────────────────────────
router.post('/accounts/:id/add-score', protect, financialLimiter, async (req, res) => {
  try {
    if (!req.user.isEmailVerified) {
      return res.status(403).json({ success: false, message: 'Please verify your email before adding score.' });
    }

    let { amount, notes, walletType } = req.body;
    amount = Number(amount);

    // Accepts both the legacy 'freeplay' wire value and the current 'bonus'
    // value during the rename rollout -- a cached old frontend bundle can
    // still send 'freeplay' for a while after the backend deploys. Normalize
    // immediately; everything below only ever uses `walletType` (now always
    // 'deposit' or 'bonus'), never the raw request value again.
    if (!walletType || !['deposit', 'freeplay', 'bonus'].includes(walletType)) {
      return res.status(400).json({ success: false, message: 'Please select a valid wallet type (deposit or bonus).' });
    }
    if (walletType === 'freeplay') walletType = 'bonus';

    if (walletType === 'deposit') {
      if (isNaN(amount) || amount < 5) {
        return res.status(400).json({ success: false, message: 'Minimum deposit transfer amount is $5.' });
      }
    } else {
      if (isNaN(amount) || amount < 1) {
        return res.status(400).json({ success: false, message: 'Minimum bonus transfer amount is $1.' });
      }
    }

    const account = await GameAccount.findOne({ _id: req.params.id, userId: req.user._id });
    if (!account) return res.status(404).json({ success: false, message: 'Account not found' });

    // Frontend only blocks this at page-load time -- a player already sitting
    // on the page when an admin flips this flag (or a direct API call) would
    // otherwise sail right through, same gap the account-creation route
    // already closes.
    const game = await GameCredential.findOne({ gameName: account.gameName }).select('gameDisplayName isUnderUpdate').lean();
    if (game?.isUnderUpdate) {
      return res.status(400).json({ success: false, message: `${game.gameDisplayName} is currently under update. Please try another game.` });
    }

    // Sync live balance first
    if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'].includes(account.gameName)) {
      try {
        const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
        account.externalId = liveDetails.user_id;
        account.balance = liveDetails.balance;
        await account.save();
      } catch (e) {
        console.error(`[GameAccount] Balance sync failed before add-score for ${account.gameName}:`, e.message);
        return res.status(400).json({
          success: false,
          message: `Failed to synchronize game balance before adding score: ${e.message || e}. Please try again.`
        });
      }
    }

    // Enforce Rule: Score must be less than $1
    if (account.balance >= 1) {
      return res.status(400).json({ 
        success: false, 
        message: `Your game account score must be less than $1 before adding new score. Current balance: $${account.balance.toFixed(2)}.` 
      });
    }

    // Enforce Rule: Only show/allow if they have enough balance (at least $5 in deposit or $1 in bonus)
    if (req.user.depositBalance < 5 && req.user.bonusBalance < 1) {
      return res.status(400).json({ success: false, message: 'You must have at least $5 in Deposit or $1 in Bonus wallet to add score.' });
    }

    const balanceField = walletType === 'deposit' ? 'depositBalance' : 'bonusBalance';

    // Atomically check-and-deduct in one conditional update so two concurrent
    // requests can't both read the same starting balance and both pass the
    // check (which would recharge the game account twice off one balance).
    let user = await User.findOneAndUpdate(
      { _id: req.user._id, [balanceField]: { $gte: amount } },
      { $inc: { [balanceField]: -amount } },
      { new: true }
    );
    if (!user) {
      return res.status(400).json({ success: false, message: `Insufficient ${walletType === 'deposit' ? 'Deposit' : 'Bonus'} wallet balance.` });
    }

    try {
      // Call game external API recharge
      if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'].includes(account.gameName)) {
        if (!account.externalId) {
          const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
          account.externalId = liveDetails.user_id;
        }

        const success = await GameOrchestrator.rechargeExternalScore(
          account.gameName,
          account.externalId,
          account.username,
          account.balance,
          amount
        );
        if (!success) {
          throw new Error(`${account.gameDisplayName} server recharge transaction failed.`);
        }
      }
    } catch (rechargeError) {
      // Refund the atomically-deducted amount since the external recharge didn't go through
      user = await User.findByIdAndUpdate(req.user._id, { $inc: { [balanceField]: amount } }, { new: true });
      return res.status(500).json({ success: false, message: rechargeError.message });
    }

    // Update balances
    account.balance += amount;
    account.activeWalletSource = walletType;
    account.lastChargedAmount = amount;
    await account.save();

    const transaction = await ScoreTransaction.create({
      userId: req.user._id,
      gameAccountId: account._id,
      gameName: account.gameName,
      amount: amount,
      type: 'deposit',
      walletSource: walletType,
      notes: notes || `Loaded $${amount} from ${walletType} wallet to ${account.gameDisplayName}`,
      status: 'completed'
    });

    res.json({ success: true, data: { account: withDecryptedPassword(account), transaction, userBalances: { depositBalance: user.depositBalance, bonusBalance: user.bonusBalance } } });
  } catch (error) {
    console.error('[GameAccount] Add score failed:', error.message);
    res.status(500).json({ success: false, message: 'An error occurred. Please contact support.' });
  }
});

// ─── Withdraw Score ───────────────────────────────────────────────────────────
// Deposit-sourced redeems always take the FULL game balance (the frontend no
// longer offers a partial-amount input) and are tier-gated three ways:
//   - Min Redeem: balance must reach tierConfig.minRedeemMultiplier x the
//     charged-in amount before ANY redeem is allowed at all (eligibility gate,
//     unchanged from before this rewrite other than the field's honest name).
//   - Max Redeem: the real payout is capped at tierConfig.withdrawLimit --
//     UNLESS the min-redeem target itself exceeds that cap, in which case the
//     cap rises to match it (a player is never capped below what they were
//     required to reach to qualify). Anything above the effective cap is left
//     behind as the account's remaining game balance, not paid out.
//   - Withdrawal Fee: tierConfig.withdrawalFeePercent is deducted from the
//     capped payout before crediting the wallet.
// Bonus-sourced redeems pay out at 100% (no fee), gated by
// BONUS_MIN_REDEEM_MULTIPLIER x the charged-in amount, capped at the tier's
// flat maxRedeemCap -- none of the three deposit-sourced gates above apply.
//
// Either path, whenever the tier cap actually bites, the voided (not
// credited) portion is banked as `lifetimeXP` instead of just disappearing --
// that's the sole driver of vipTier auto-upgrades now (deposits no longer
// move tier, see config/depositBonus.js).
router.post('/accounts/:id/withdraw', protect, financialLimiter, async (req, res) => {
  try {
    let { amount, notes } = req.body;
    amount = Number(amount);

    const account = await GameAccount.findOne({ _id: req.params.id, userId: req.user._id });
    if (!account) return res.status(404).json({ success: false, message: 'Account not found' });

    // A capped deposit-redeem locks EVERY game account from withdrawing (not
    // just this one) for 24h -- checked up front, before the (slow) external
    // balance sync, so a locked player fails fast.
    if (req.user.lastCappedWithdrawalAt) {
      const unlocksAt = new Date(req.user.lastCappedWithdrawalAt).getTime() + 24 * 60 * 60 * 1000;
      const msRemaining = unlocksAt - Date.now();
      if (msRemaining > 0) {
        const hoursRemaining = Math.ceil(msRemaining / (60 * 60 * 1000));
        return res.status(400).json({
          success: false,
          message: `Your last redemption hit the tier limit, so withdrawals are locked for 24 hours. Please try again in about ${hoursRemaining} hour${hoursRemaining === 1 ? '' : 's'}.`
        });
      }
    }

    // Sync live balance first
    if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'].includes(account.gameName)) {
      try {
        const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
        account.externalId = liveDetails.user_id;
        account.balance = liveDetails.balance;
        await account.save();
      } catch (e) {
        console.error(`[GameAccount] Balance sync failed before withdraw for ${account.gameName}:`, e.message);
        return res.status(400).json({
          success: false,
          message: `Failed to synchronize game balance before withdrawal: ${e.message || e}. Please try again.`
        });
      }
    }

    const tierConfig = getTierConfig(req.user.vipTier);
    const walletSource = account.activeWalletSource;
    // 'freeplay' is a tolerated legacy value on this enum (see
    // models/GameAccount.js) for any pre-rename doc the migration somehow
    // missed -- treat it identically to 'bonus' everywhere below.
    const isBonusSourced = walletSource === 'bonus' || walletSource === 'freeplay';
    // Anything that isn't explicitly bonus-sourced is treated as
    // deposit-sourced (the strictest path: min-redeem gate, tier cap, fee) --
    // deliberately including `null`/unset, not just the literal 'deposit'
    // string. `activeWalletSource` can end up null with a positive balance
    // through a path that never touches it (e.g. an admin correcting
    // GameAccount.balance after a vendor sync issue via
    // PATCH /admin/players/:id/game-accounts/:accountId) -- matching only
    // the exact string 'deposit' let that state redeem 100%, fee-free,
    // uncapped, with no min-redeem gate at all.
    const isDepositSourced = !isBonusSourced;

    // Deposit-sourced always redeems the entire current balance -- the client
    // no longer sends (or controls) a partial amount; bonus keeps the
    // existing client-supplied `amount` behavior untouched.
    if (isDepositSourced) {
      amount = account.balance;
    }

    // Some game vendors reject a redeem for a non-whole-dollar amount, so the
    // actual redeemed/deducted amount is always rounded down to the nearest
    // dollar -- any fractional remainder (always under $1) is left behind in
    // the game's balance rather than redeemed or voided.
    amount = Math.floor(amount);

    if (isNaN(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Your game score must be at least $1 to redeem.' });
    }

    if (account.balance < amount) {
      return res.status(400).json({ success: false, message: `Insufficient game balance. You have $${account.balance.toFixed(2)}.` });
    }

    // Check withdrawal / redeem rules based on activeWalletSource
    let minRequired = 0;
    if (isDepositSourced) {
      minRequired = tierConfig.minRedeemMultiplier * account.lastChargedAmount;
      if (account.balance < minRequired) {
        return res.status(400).json({
          success: false,
          message: `Withdrawal locked. For deposits, your game score must be at least ${tierConfig.minRedeemMultiplier}x the charged amount ($${minRequired.toFixed(2)}) at your ${tierConfig.label} tier. Your current score is $${account.balance.toFixed(2)}.`
        });
      }
    } else if (isBonusSourced) {
      minRequired = BONUS_MIN_REDEEM_MULTIPLIER * account.lastChargedAmount;
      if (account.balance < minRequired) {
        return res.status(400).json({
          success: false,
          message: `Withdrawal locked. For bonus-sourced accounts, your game score must be at least ${BONUS_MIN_REDEEM_MULTIPLIER}x the charged amount ($${minRequired.toFixed(2)}). Your current score is $${account.balance.toFixed(2)}.`
        });
      }
    }

    // The FULL balance always comes out of the game account (and the external
    // game, below) -- redeeming never leaves a playable remainder behind.
    // For deposit-sourced, the tier's Max Redeem Cap instead limits how much
    // of that is actually CREDITED: anything above the cap is voided (kept
    // server-side, not paid out and not returned to the game). Bonus-sourced
    // has no equivalent pre-redeem cap on `cappedAmount` here -- its own Max
    // Redeem Cap is applied directly to `creditAmount` below instead, with
    // `voidedAmount` set there too if that cap bites.
    let cappedAmount = amount;
    let voidedAmount = 0;
    if (isDepositSourced) {
      const effectiveCap = Math.max(minRequired, tierConfig.withdrawLimit);
      cappedAmount = Math.min(amount, effectiveCap);
      voidedAmount = Number((amount - cappedAmount).toFixed(2));
    }

    // Captured before the atomic deduction below overwrites account.balance --
    // this is the real pre-withdraw balance the external game vendor still has
    // on record, which GameRoom-family vendors (game_room, cash_machine, etc.)
    // require as `customer_balance` to validate the redeem server-side. Passing
    // the already-decremented balance there instead made every GameRoom-family
    // withdrawal fail with a generic error, since the vendor received 0 (or
    // whatever was left) instead of the balance it actually expected to see.
    const preWithdrawBalance = account.balance;

    // Atomically check-and-deduct the game account balance so two concurrent
    // withdraw requests against the same account can't both pass the balance
    // check above and both redeem (and both credit the user) off one balance.
    const lockedAccount = await GameAccount.findOneAndUpdate(
      { _id: account._id, balance: { $gte: amount } },
      { $inc: { balance: -amount } },
      { new: true }
    );
    if (!lockedAccount) {
      return res.status(400).json({ success: false, message: `Insufficient game balance. You have $${account.balance.toFixed(2)}.` });
    }
    account.balance = lockedAccount.balance;

    // Calculate real credit amount -- based on the capped amount, not the
    // full redeemed amount.
    let feeAmount = 0;
    let creditAmount = cappedAmount;
    if (isBonusSourced) {
      // Bonus-sourced redeems pay out at 100% (no fee, no conversion haircut)
      // -- the old 10% rate here double-penalized bonus money that was
      // actually played through a game, since the same 10% rate already
      // applies to a raw, unplayed bonus balance converted directly via
      // /users/convert-bonus (config/bonusWallet.js's BONUS_CONVERSION_RATE).
      // That manual path is now the only place the 10% rate applies. Still
      // capped at the tier's Max Redeem Cap per redeem, same ceiling
      // deposit-sourced redeems get via withdrawLimit.
      creditAmount = Math.min(cappedAmount, tierConfig.maxRedeemCap);
      voidedAmount = Number((cappedAmount - creditAmount).toFixed(2));
    } else if (isDepositSourced) {
      feeAmount = Number((cappedAmount * tierConfig.withdrawalFeePercent / 100).toFixed(2));
      creditAmount = Number((cappedAmount - feeAmount).toFixed(2));
    }

    // Call game external API redeem -- the FULL `amount` is pulled from the
    // external game regardless of capping, matching the internal deduction
    // above (nothing is left playable there).
    try {
      if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine', 'dragon_fury', 'ultra_thunder', 'royal_treasure', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon'].includes(account.gameName)) {
        if (!account.externalId) {
          const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
          account.externalId = liveDetails.user_id;
        }

        const success = await GameOrchestrator.redeemExternalScore(
          account.gameName,
          account.externalId,
          account.username,
          preWithdrawBalance,
          amount
        );
        if (!success) {
          throw new Error(`${account.gameDisplayName} server redeem transaction failed.`);
        }
      }
    } catch (redeemError) {
      // Refund the atomically-deducted game balance since the external redeem didn't go through
      await GameAccount.findByIdAndUpdate(account._id, { $inc: { balance: amount } });
      return res.status(500).json({ success: false, message: redeemError.message });
    }

    // The full amount was just redeemed, so the account's score is always
    // back under $1 after this -- reset the active source every time.
    account.activeWalletSource = null;
    account.lastChargedAmount = 0;
    await account.save();

    // Credit platform user balance atomically, and if any of this redeem got
    // voided by the tier cap: start the 24h platform-wide withdraw lock AND
    // bank the voided amount as lifetimeXP instead of letting it disappear.
    const userUpdate = { $inc: { depositBalance: creditAmount } };
    if (voidedAmount > 0) {
      userUpdate.$inc.lifetimeXP = voidedAmount;
      userUpdate.$set = { lastCappedWithdrawalAt: new Date() };
    }
    const user = await User.findByIdAndUpdate(req.user._id, userUpdate, { new: true });

    // A capped redeem can push lifetimeXP into a new tier -- check and
    // auto-upgrade right away (mirrors the pattern config/depositBonus.js
    // used to have for deposit-driven upgrades, before XP replaced deposits
    // as the sole driver). Never auto-downgrades.
    if (voidedAmount > 0) {
      const newTier = getTierForTotal(user.lifetimeXP);
      if (newTier.key !== req.user.vipTier) {
        await User.findByIdAndUpdate(req.user._id, { vipTier: newTier.key });
        await notifyUser(req.user._id, {
          type: 'vip_tier_upgraded',
          tone: 'success',
          title: 'Tier Upgraded!',
          message: `Congratulations! Your tier XP has unlocked ${newTier.label} tier.`
        });
      }
    }

    const transaction = await ScoreTransaction.create({
      userId: req.user._id,
      gameAccountId: account._id,
      gameName: account.gameName,
      amount: amount,
      type: 'withdrawal',
      walletSource: isBonusSourced ? 'bonus' : 'deposit',
      notes: notes || (
        voidedAmount > 0
          ? `Redeemed $${amount} from ${account.gameDisplayName}. Tier-capped at $${cappedAmount}, fee $${feeAmount}, received $${creditAmount} cash. $${voidedAmount} of score converted to ${voidedAmount} tier XP.`
          : `Redeemed $${amount} from ${account.gameDisplayName} to platform wallet${feeAmount > 0 ? ` (fee $${feeAmount})` : ''} (received $${creditAmount} cash).`
      ),
      status: 'completed'
    });

    res.json({
      success: true,
      data: {
        account: withDecryptedPassword(account),
        transaction,
        userBalances: {
          depositBalance: user.depositBalance,
          bonusBalance: user.bonusBalance
        },
        creditAmount,
        cappedAmount,
        feeAmount,
        capped: voidedAmount > 0,
        voidedAmount,
        xpGained: voidedAmount
      }
    });
  } catch (error) {
    console.error('[GameAccount] Withdraw failed:', error.message);
    res.status(500).json({ success: false, message: 'An error occurred. Please contact support.' });
  }
});

module.exports = router;
