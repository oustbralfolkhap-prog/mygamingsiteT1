const express = require('express');
const { protect } = require('../middleware/auth');
const GameAccount = require('../models/GameAccount');
const { ScoreTransaction, AuditLog } = require('../models/index');
const User = require('../models/User');
const GameOrchestrator = require('../config/gameOrchestrator');
const router = express.Router();

const GAME_CATALOG = [
  { id: 'fire_kirin',      displayName: 'Fire Kirin',        category: 'fish',  rtp: 97.2, minBet: 0.10, provider: 'Ocean Gaming',   hot: true,  isNew: false },
  { id: 'orion_stars',     displayName: 'Orion Stars',       category: 'fish',  rtp: 96.5, minBet: 0.10, provider: 'Orion Gaming',   hot: false, isNew: true  },
  { id: 'juwa',            displayName: 'Juwa',              category: 'slots', rtp: 95.8, minBet: 0.05, provider: 'Juwa Studios',   hot: false, isNew: false },
  { id: 'juwa_2',          displayName: 'Juwa 2.0',          category: 'slots', rtp: 96.1, minBet: 0.05, provider: 'Juwa Studios',   hot: false, isNew: true  },
  { id: 'game_vault',      displayName: 'Game Vault',        category: 'slots', rtp: 96.8, minBet: 0.10, provider: 'Vault Gaming',   hot: false, isNew: false },
  { id: 'vegas_sweep',     displayName: 'Vegas Sweep',       category: 'slots', rtp: 95.5, minBet: 0.05, provider: 'Vegas Corp',     hot: false, isNew: false },
  { id: 'panda_masters',   displayName: 'Panda Masters',     category: 'fish',  rtp: 97.0, minBet: 0.10, provider: 'Panda Gaming',   hot: false, isNew: false },
  { id: 'golden_treasure', displayName: 'Golden Treasure',   category: 'slots', rtp: 96.3, minBet: 0.10, provider: 'Gold Studios',   hot: false, isNew: false },
  { id: 'vblink',          displayName: 'Vblink',            category: 'table', rtp: 97.5, minBet: 1.00, provider: 'Vblink Inc',     hot: false, isNew: false },
  { id: 'milkyway',        displayName: 'Milky Way',         category: 'fish',  rtp: 96.9, minBet: 0.10, provider: 'Galaxy Gaming',  hot: false, isNew: false },
  { id: 'ultra_panda',     displayName: 'Ultra Panda',       category: 'fish',  rtp: 97.1, minBet: 0.10, provider: 'Ultra Gaming',   hot: false, isNew: false },
  { id: 'egame',           displayName: 'Egame',             category: 'table', rtp: 96.0, minBet: 0.50, provider: 'E-Gaming Ltd',   hot: false, isNew: false },
  { id: 'cash_machine',    displayName: 'Cash Machine',      category: 'slots', rtp: 95.9, minBet: 0.05, provider: 'Cash Gaming',    hot: false, isNew: false },
  { id: 'game_room',       displayName: 'Game Room',         category: 'table', rtp: 96.7, minBet: 0.25, provider: 'Room Gaming',    hot: false, isNew: false }
];

// ─── List All Games ───────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  const { category, search } = req.query;
  let games = GAME_CATALOG;

  if (category && category !== 'all') {
    games = games.filter(g => g.category === category);
  }
  if (search) {
    games = games.filter(g => g.displayName.toLowerCase().includes(search.toLowerCase()));
  }

  res.json({ success: true, data: games });
});

// ─── Get Single Game ──────────────────────────────────────────────────────────
router.get('/:gameId', async (req, res) => {
  const game = GAME_CATALOG.find(g => g.id === req.params.gameId);
  if (!game) return res.status(404).json({ success: false, message: 'Game not found' });

  try {
    // Dynamically query GameCredential to resolve admin-configured play/download links
    const { GameCredential } = require('../models/index');
    const cred = await GameCredential.findOne({ gameName: req.params.gameId });

    const gameData = {
      ...game,
      webLink: cred?.webLink || '',
      androidLink: cred?.androidLink || '',
      iosLink: cred?.iosLink || ''
    };

    res.json({ success: true, data: gameData });
  } catch (err) {
    res.json({ success: true, data: { ...game, webLink: '', androidLink: '', iosLink: '' } });
  }
});

// ─── Get My Game Accounts ─────────────────────────────────────────────────────
router.get('/accounts/my', protect, async (req, res) => {
  try {
    const accounts = await GameAccount.find({ userId: req.user._id, status: { $ne: 'closed' } });
    if (req.query.sync === 'true') {
      for (let acc of accounts) {
        if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine'].includes(acc.gameName)) {
          try {
            const liveDetails = await GameOrchestrator.fetchExternalUserDetails(acc.gameName, acc.username, acc);
            acc.externalId = liveDetails.user_id;
            acc.balance = liveDetails.balance;
            await acc.save();
          } catch (e) {
            console.warn(`[GameAccount] Failed to auto-sync balance on fetch list for ${acc.gameName}:`, e.message);
          }
        }
      }
    }
    res.json({ success: true, data: accounts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Create Game Account ──────────────────────────────────────────────────────
router.post('/accounts', protect, async (req, res) => {
  try {
    const { gameName, username, nickname, password, notes, autoGenerate } = req.body;

    const game = GAME_CATALOG.find(g => g.id === gameName);
    if (!game) return res.status(404).json({ success: false, message: 'Game not found' });

    const existing = await GameAccount.findOne({ userId: req.user._id, gameName });
    if (existing) {
      return res.status(400).json({ success: false, message: 'You already have an account for this game' });
    }

    let finalUsername = username;
    let finalPassword = password;
    let finalExternalId = null;

    if (autoGenerate) {
      if (['orion_stars', 'milkyway', 'fire_kirin', 'panda_masters'].includes(gameName)) {
        // Orion Stars password rules: 6-16 chars, combination of letters, numbers, and underscores
        const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const numbers = '0123456789';
        const underscores = '_';
        const allChars = letters + numbers + underscores;
        
        let pwd = '';
        pwd += letters.charAt(Math.floor(Math.random() * letters.length));
        pwd += numbers.charAt(Math.floor(Math.random() * numbers.length));
        pwd += underscores.charAt(Math.floor(Math.random() * underscores.length));
        for (let i = 3; i < 10; i++) {
          pwd += allChars.charAt(Math.floor(Math.random() * allChars.length));
        }
        finalPassword = pwd.split('').sort(() => 0.5 - Math.random()).join('');
      } else if (['egame', 'ultra_panda', 'vblink', 'golden_treasure'].includes(gameName)) {
        // Egame password rules: 6-16 chars, mix of letters/numbers, allowed special characters
        const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const numbers = '0123456789';
        const specials = '!@#$%^/.,()';
        const allChars = letters + numbers + specials;
        
        let pwd = '';
        pwd += letters.charAt(Math.floor(Math.random() * letters.length));
        pwd += numbers.charAt(Math.floor(Math.random() * numbers.length));
        pwd += specials.charAt(Math.floor(Math.random() * specials.length));
        for (let i = 3; i < 10; i++) {
          pwd += allChars.charAt(Math.floor(Math.random() * allChars.length));
        }
        // Shuffle the characters
        finalPassword = pwd.split('').sort(() => 0.5 - Math.random()).join('');
      } else {
        // 1. Generate strong secure random password
        const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let generatedPass = '';
        for (let i = 0; i < 10; i++) {
          generatedPass += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        finalPassword = generatedPass;
      }

      // 2. Retry loop for unique username generation
      let success = false;
      let attempts = 0;
      const maxAttempts = 15;
      let lastError = null;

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
          cash_machine: 'cm'
        };
        const suffix = suffixes[gameName] || 'acc';
        finalUsername = `${nameBase}${randNum}${suffix}`;

        if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine'].includes(gameName)) {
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
            lastError = err;
            // Retry if the error indicates duplicate username
            if (
              err.message.includes('login name have used') ||
              err.message.includes('code: 20') ||
              err.message.includes('code: 8') ||
              err.message.includes('already exists') ||
              err.message.includes('unKnownErrorCode') ||
              err.message.includes('already taken') ||
              err.message.includes('已被使用')
            ) {
              console.log(`[GameAccount] Username conflict for ${finalUsername}, retrying... (Attempt ${attempts}/${maxAttempts})`);
              continue;
            } else {
              // Fail fast for other API errors
              return res.status(400).json({ success: false, message: err.message });
            }
          }
        } else {
          // Non-GameVault: simply verify we don't have this username globally in our local db
          const dbExists = await GameAccount.findOne({ gameName, username: finalUsername });
          if (dbExists) {
            continue;
          }
          success = true;
        }
      }

      if (!success) {
        return res.status(400).json({
          success: false,
          message: lastError ? lastError.message : 'Failed to generate a unique auto-provisioned username. Please try manual entry.'
        });
      }
    } else {
      // Manual entry validation
      if (!username || !password) {
        return res.status(400).json({ success: false, message: 'Username and password are required for manual setup.' });
      }

      if (['egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters'].includes(gameName)) {
        const hasLetter = /[a-zA-Z]/.test(password);
        const hasNumber = /[0-9]/.test(password);
        if (password.length < 6 || !hasLetter || !hasNumber) {
          const gameLabel = gameName === 'egame' ? 'Egame' : (gameName === 'ultra_panda' ? 'Ultra Panda' : (gameName === 'vblink' ? 'Vblink' : (gameName === 'golden_treasure' ? 'Golden Treasure' : (gameName === 'milkyway' ? 'Milky Way' : (gameName === 'fire_kirin' ? 'Fire Kirin' : (gameName === 'panda_masters' ? 'Panda Masters' : 'Orion Stars'))))));
          return res.status(400).json({
            success: false,
            message: `${gameLabel} password must be at least 6 characters and contain a combination of letters and numbers.`
          });
        }
      }

      if (gameName === 'game_room' || gameName === 'cash_machine') {
        const gameLabel = gameName === 'cash_machine' ? 'Cash Machine' : 'Game Room';
        if (password.length < 6 || password.length > 12 || !/^[a-zA-Z0-9]+$/.test(password)) {
          return res.status(400).json({
            success: false,
            message: `${gameLabel} password must contain only letters and numbers (alphanumeric, no special characters), and must be between 6 and 12 characters long.`
          });
        }
      }

      if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine'].includes(gameName)) {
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
          let errorMsg = err.message;
          if (
            err.message.includes('login name have used') ||
            err.message.includes('code: 20') ||
            err.message.includes('code: 8') ||
            err.message.includes('already exists') ||
            err.message.includes('unKnownErrorCode') ||
            err.message.includes('already taken') ||
            err.message.includes('已被使用')
          ) {
            errorMsg = 'Username already exists. Please choose a different username.';
          }
          return res.status(400).json({ success: false, message: errorMsg });
        }
      }
    }

    const account = await GameAccount.create({
      userId: req.user._id,
      gameName,
      gameDisplayName: game.displayName,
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
      metadata: { gameName, gameDisplayName: game.displayName, autoGenerated: !!autoGenerate },
      status: 'success'
    });

    res.status(201).json({ success: true, data: account });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Get Single Game Account ──────────────────────────────────────────────────
router.get('/accounts/:id', protect, async (req, res) => {
  try {
    const account = await GameAccount.findOne({ _id: req.params.id, userId: req.user._id });
    if (!account) return res.status(404).json({ success: false, message: 'Account not found' });

    if (req.query.sync === 'true' && ['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine'].includes(account.gameName)) {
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
      .sort({ createdAt: -1 }).limit(20);

    res.json({ success: true, data: { account, transactions } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Reset Game Password ──────────────────────────────────────────────────────
router.post('/accounts/:id/reset-password', protect, async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const account = await GameAccount.findOne({ _id: req.params.id, userId: req.user._id });
    if (!account) return res.status(404).json({ success: false, message: 'Game account not found.' });

    // Validate password rules for Egame compatible games
    if (['egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters'].includes(account.gameName)) {
      const hasLetter = /[a-zA-Z]/.test(newPassword);
      const hasNumber = /[0-9]/.test(newPassword);
      if (newPassword.length < 6 || !hasLetter || !hasNumber) {
        const gameLabel = account.gameName === 'egame' ? 'Egame' : (account.gameName === 'ultra_panda' ? 'Ultra Panda' : (account.gameName === 'vblink' ? 'Vblink' : (account.gameName === 'golden_treasure' ? 'Golden Treasure' : (account.gameName === 'milkyway' ? 'Milky Way' : (account.gameName === 'fire_kirin' ? 'Fire Kirin' : (account.gameName === 'panda_masters' ? 'Panda Masters' : 'Orion Stars'))))));
        return res.status(400).json({
          success: false,
          message: `${gameLabel} password must be at least 6 characters and contain a combination of letters and numbers.`
        });
      }
    }

    if (account.gameName === 'game_room' || account.gameName === 'cash_machine') {
      const gameLabel = account.gameName === 'cash_machine' ? 'Cash Machine' : 'Game Room';
      const hasUpper = /[A-Z]/.test(newPassword);
      const hasLower = /[a-z]/.test(newPassword);
      const hasNumber = /[0-9]/.test(newPassword);
      const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
      if (newPassword.length < 6 || newPassword.length > 12 || !hasUpper || !hasLower || !hasNumber || !hasSpecial) {
        return res.status(400).json({
          success: false,
          message: `${gameLabel} password must contain uppercase and lowercase letters, numbers, and special symbols, and must be between 6 and 12 characters long.`
        });
      }
    }

    // Sync to external API if active integration
    if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine'].includes(account.gameName)) {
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

    res.json({ success: true, message: 'Game password reset successfully.', data: account });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Add Score ────────────────────────────────────────────────────────────────
router.post('/accounts/:id/add-score', protect, async (req, res) => {
  try {
    let { amount, notes, walletType } = req.body;
    amount = Number(amount);

    if (!walletType || !['deposit', 'freeplay'].includes(walletType)) {
      return res.status(400).json({ success: false, message: 'Please select a valid wallet type (deposit or freeplay).' });
    }

    if (walletType === 'deposit') {
      if (isNaN(amount) || amount < 5) {
        return res.status(400).json({ success: false, message: 'Minimum deposit transfer amount is $5.' });
      }
    } else {
      if (isNaN(amount) || amount < 1) {
        return res.status(400).json({ success: false, message: 'Minimum freeplay transfer amount is $1.' });
      }
    }

    const account = await GameAccount.findOne({ _id: req.params.id, userId: req.user._id });
    if (!account) return res.status(404).json({ success: false, message: 'Account not found' });

    // Sync live balance first
    if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine'].includes(account.gameName)) {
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

    const user = await User.findById(req.user._id);

    // Enforce Rule: Only show/allow if they have enough balance (at least $5 in deposit or $1 in freeplay)
    if (user.depositBalance < 5 && user.freeplayBalance < 1) {
      return res.status(400).json({ success: false, message: 'You must have at least $5 in Deposit or $1 in Freeplay wallet to add score.' });
    }

    if (walletType === 'deposit') {
      if (user.depositBalance < amount) {
        return res.status(400).json({ success: false, message: 'Insufficient Deposit wallet balance.' });
      }
      user.depositBalance -= amount;
    } else {
      if (user.freeplayBalance < amount) {
        return res.status(400).json({ success: false, message: 'Insufficient Freeplay wallet balance.' });
      }
      user.freeplayBalance -= amount;
    }

    // Call game external API recharge
    if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine'].includes(account.gameName)) {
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
        return res.status(500).json({ success: false, message: `${account.gameDisplayName} server recharge transaction failed.` });
      }
    }

    // Update balances
    account.balance += amount;
    account.activeWalletSource = walletType;
    account.lastChargedAmount = amount;
    await account.save();
    await user.save();

    const transaction = await ScoreTransaction.create({
      userId: req.user._id,
      gameAccountId: account._id,
      gameName: account.gameName,
      amount: amount,
      type: 'deposit',
      notes: notes || `Loaded $${amount} from ${walletType} wallet to ${account.gameDisplayName}`,
      status: 'completed'
    });

    res.json({ success: true, data: { account, transaction, userBalances: { depositBalance: user.depositBalance, freeplayBalance: user.freeplayBalance } } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ─── Withdraw Score ───────────────────────────────────────────────────────────
router.post('/accounts/:id/withdraw', protect, async (req, res) => {
  try {
    let { amount, notes } = req.body;
    amount = Number(amount);
    
    const account = await GameAccount.findOne({ _id: req.params.id, userId: req.user._id });
    if (!account) return res.status(404).json({ success: false, message: 'Account not found' });

    // Sync live balance first
    if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine'].includes(account.gameName)) {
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

    if (isNaN(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Please specify a valid withdrawal amount.' });
    }

    if (account.balance < amount) {
      return res.status(400).json({ success: false, message: `Insufficient game balance. You have $${account.balance.toFixed(2)}.` });
    }

    // Check withdrawal / redeem rules based on activeWalletSource
    const walletSource = account.activeWalletSource;
    if (walletSource === 'deposit') {
      const requiredTarget = 3 * account.lastChargedAmount;
      if (account.balance < requiredTarget) {
        return res.status(400).json({
          success: false,
          message: `Withdrawal locked. For deposits, your game score must be at least 3x the charged amount ($${requiredTarget.toFixed(2)}). Your current score is $${account.balance.toFixed(2)}.`
        });
      }
    } else if (walletSource === 'freeplay') {
      if (account.balance < 10) {
        return res.status(400).json({
          success: false,
          message: `Withdrawal locked. For freeplay, your game score must be at least $10 to redeem. Your current score is $${account.balance.toFixed(2)}.`
        });
      }
    }

    // Call game external API redeem
    if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2', 'egame', 'ultra_panda', 'vblink', 'golden_treasure', 'orion_stars', 'milkyway', 'fire_kirin', 'panda_masters', 'game_room', 'cash_machine'].includes(account.gameName)) {
      if (!account.externalId) {
        const liveDetails = await GameOrchestrator.fetchExternalUserDetails(account.gameName, account.username, account);
        account.externalId = liveDetails.user_id;
      }

      const success = await GameOrchestrator.redeemExternalScore(
        account.gameName,
        account.externalId,
        account.username,
        account.balance,
        amount
      );
      if (!success) {
        return res.status(500).json({ success: false, message: `${account.gameDisplayName} server redeem transaction failed.` });
      }
    }

    // Calculate real credit amount
    // If freeplay: only 10% is redeemable (credited to depositBalance as real cash)
    let creditAmount = amount;
    if (walletSource === 'freeplay') {
      creditAmount = Number((amount * 0.10).toFixed(2));
    }

    // Deduct from game account balance
    account.balance -= amount;
    
    // If balance is now < 1, reset active source
    if (account.balance < 1) {
      account.activeWalletSource = null;
      account.lastChargedAmount = 0;
    }
    await account.save();

    // Credit platform user balance
    const user = await User.findById(req.user._id);
    user.depositBalance += creditAmount;
    await user.save();

    const transaction = await ScoreTransaction.create({
      userId: req.user._id,
      gameAccountId: account._id,
      gameName: account.gameName,
      amount: amount,
      type: 'withdrawal',
      notes: notes || `Redeemed $${amount} from ${account.gameDisplayName} to platform wallet (received $${creditAmount} cash).`,
      status: 'completed'
    });

    res.json({
      success: true,
      data: {
        account,
        transaction,
        userBalances: {
          depositBalance: user.depositBalance,
          freeplayBalance: user.freeplayBalance
        },
        creditAmount
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
