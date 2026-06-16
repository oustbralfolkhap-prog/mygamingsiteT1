const axios = require('axios');
const { GameCredential } = require('../models/index');

class GameOrchestrator {
  /**
   * Generates GameVault-compliant global parameters (agent_id, timestamp, token).
   * token = MD5(agent_id:timestamp:secret_key)
   */
  static getGameVaultAuthParams(credential) {
    const agent_id = credential.gameId;
    const secret_key = credential.loginPassword;
    const timestamp = Math.floor(Date.now() / 1000);
    
    const crypto = require('crypto');
    const signature = crypto.createHash('md5')
      .update(`${agent_id}:${timestamp}:${secret_key}`)
      .digest('hex')
      .toLowerCase();

    return {
      agent_id: String(agent_id),
      timestamp: String(timestamp),
      token: signature
    };
  }

  /**
   * Queries the player's external ID (user_id) using their login name.
   */
  static async getGameVaultPlayerId(credential, username) {
    const fallbackUrl = credential.gameName === 'vegas_sweep' 
      ? 'https://agent.lasvegassweeps.com' 
      : (['juwa', 'juwa_2'].includes(credential.gameName) 
        ? 'https://agent.juwa999.com' 
        : 'https://agent.gamevault999.com');
    const baseUrl = credential.apiBaseUrl || fallbackUrl;
    const url = `${baseUrl}/api/external/getUserID`;
    const authParams = this.getGameVaultAuthParams(credential);

    const formData = new FormData();
    formData.append('agent_id', authParams.agent_id);
    formData.append('timestamp', authParams.timestamp);
    formData.append('token', authParams.token);
    formData.append('account_name', username);

    console.log(`[GameOrchestrator] Querying player ID for ${username} on ${credential.gameName}...`);
    const response = await axios.post(url, formData, {
      headers: {
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36'
      }
    });

    const resData = response.data || {};
    if ((resData.code === 0 || resData.msg === 'Success') && resData.data && resData.data.user_id) {
      return String(resData.data.user_id);
    }
    throw new Error(resData.msg || `Failed to fetch player ID (code: ${resData.code})`);
  }

  /**
   * Provisions a player account on the external game server.
   * @param {string} gameName - Name of the game, e.g. 'game_vault' or 'vegas_sweep'
   * @param {object} user - The platform user model
   * @param {string} requestedUsername - The player username to register
   * @param {string} requestedPassword - The player password to set
   */
  static async createExternalAccount(gameName, user, requestedUsername, requestedPassword) {
    if (!['game_vault', 'vegas_sweep', 'juwa', 'juwa_2'].includes(gameName)) {
      throw new Error(`Game '${gameName}' integration is not yet active.`);
    }

    // 1. Fetch credentials from the database for the specific game
    let credential = await GameCredential.findOne({ gameName });
    if (!credential) {
      throw new Error(`API credentials (GameCredential) not found in database for ${gameName}.`);
    }

    // Both GameVault and Vegas Sweep use signature-based API
    const authParams = this.getGameVaultAuthParams(credential);
    const fallbackUrl = gameName === 'vegas_sweep' 
      ? 'https://agent.lasvegassweeps.com' 
      : (gameName === 'juwa' || gameName === 'juwa_2') 
        ? 'https://agent.juwa999.com' 
        : 'https://agent.gamevault999.com';
    const baseUrl = credential.apiBaseUrl || fallbackUrl;
    const url = `${baseUrl}/api/external/addUser`;

    const formData = new FormData();
    formData.append('agent_id', authParams.agent_id);
    formData.append('timestamp', authParams.timestamp);
    formData.append('token', authParams.token);
    formData.append('account', requestedUsername);
    formData.append('login_pwd', requestedPassword);

    console.log(`[GameOrchestrator] Requesting account creation for ${requestedUsername} on ${gameName} (Signature)...`);
    try {
      const response = await axios.post(url, formData, {
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36'
        }
      });

      console.log(`[GameOrchestrator] ${gameName} Response:`, response.data);
      const resData = response.data || {};
      if (resData.code === 0 || resData.msg === 'Success') {
        return {
          username: requestedUsername,
          password: requestedPassword,
          externalId: resData.data ? String(resData.data.user_id) : undefined
        };
      } else {
        let errorMsg = resData.msg || resData.message || `${gameName} registration failed with code: ${resData.code}`;
        if (resData.code === 20 || resData.msg === 'unKnownErrorCode') {
          errorMsg = `Username already exists on the ${gameName} server.`;
        }
        throw new Error(`${errorMsg} (code: ${resData.code})`);
      }
    } catch (error) {
      // If it's an error we threw manually above, check if it indicates duplicate username
      if (error.message && (error.message.includes('Username already exists') || error.message.includes('code: 20') || error.message.includes('unKnownErrorCode'))) {
        throw error;
      }

      // Check response body for axios errors indicating duplicate username (code: 20 or unKnownErrorCode)
      const resData = error.response?.data || {};
      if (resData.code === 20 || resData.msg === 'unKnownErrorCode') {
        const errMsg = `Username already exists on the ${gameName} server. (code: 20)`;
        console.error(`[GameOrchestrator] ${gameName} API Error:`, errMsg);
        throw new Error(errMsg);
      }

      const errorMsg = resData.msg || resData.message || error.message;
      console.error(`[GameOrchestrator] ${gameName} API Error:`, errorMsg);
      throw new Error(errorMsg);
    }
  }

  /**
   * Retrieves a cached token or executes login to obtain a new one.
   */
  static async getValidToken(credential) {
    if (credential.token && credential.tokenExpiresAt && new Date() < new Date(credential.tokenExpiresAt)) {
      return credential.token;
    }

    console.log(`[GameOrchestrator] Session token is invalid or expired for ${credential.gameName}. Renewing session...`);
    return await this.loginExternalGame(credential);
  }

  /**
   * Logs in to the external API to renew token.
   */
  static async loginExternalGame(credential) {
    const fallbackUrl = credential.gameName === 'vegas_sweep' 
      ? 'https://agent.lasvegassweeps.com' 
      : (['juwa', 'juwa_2'].includes(credential.gameName) 
        ? 'https://agent.juwa999.com' 
        : 'https://agent.gamevault999.com');
      
    const baseUrl = credential.apiBaseUrl || fallbackUrl;
    const loginUrl = `${baseUrl}/api/login`;
    
    try {
      const payload = {
        username: credential.loginUsername,
        password: credential.loginPassword
      };

      const response = await axios.post(loginUrl, payload, {
        headers: { 'Content-Type': 'application/json' }
      });

      if (response.data && response.data.token) {
        credential.token = response.data.token;
        // Expire token in 6 hours (standard safety margin)
        credential.tokenExpiresAt = new Date(Date.now() + 6 * 60 * 60 * 1000);
        await credential.save();
        console.log(`[GameOrchestrator] Session token for ${credential.gameName} renewed and cached.`);
        return credential.token;
      }
    } catch (e) {
      console.warn(`[GameOrchestrator] Automated login for ${credential.gameName} failed: ${e.message}. Attempting to use existing token.`);
    }

    if (credential.token) {
      return credential.token; // Fallback to current token if login API fails
    }
    
    const gameLabel = ['juwa', 'juwa_2'].includes(credential.gameName)
      ? 'Juwa'
      : (credential.gameName === 'vegas_sweep' ? 'VegasSweep' : 'GameVault');
    throw new Error(`Unable to authenticate with ${gameLabel} API. Please configure a valid Bearer token manually in the Admin Credentials panel.`);
  }

  /**
   * Helper to check if database credentials are using developer placeholders.
   */
  static isPlaceholder(credential) {
    if (!credential) return true;
    if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2'].includes(credential.gameName)) {
      return !credential.loginPassword || 
             credential.loginPassword === 'YOUR_GAMEVAULT_SECRET_KEY' || 
             credential.loginPassword === 'YOUR_VEGASSWEEP_SECRET_KEY' ||
             credential.loginPassword === 'YOUR_JUWA_SECRET_KEY' ||
             credential.loginPassword === 'YOUR_JUWA2_SECRET_KEY' ||
             credential.loginPassword === 'YOUR_GAMEVAULT_LOGIN_PASSWORD' ||
             credential.loginPassword === 'YOUR_VEGASSWEEP_LOGIN_PASSWORD';
    }
    return credential.loginPassword === 'YOUR_VEGASSWEEP_LOGIN_PASSWORD' ||
           !credential.token || 
           credential.token.includes('YOUR_') ||
           credential.token === '';
  }

  /**
   * Fetches the user details (user_id, balance) from the live external API.
   * Runs simulation fallback on failure.
   */
  static async fetchExternalUserDetails(gameName, username, cachedAccount = null) {
    try {
      const credential = await GameCredential.findOne({ gameName });
      if (!credential) {
        throw new Error(`Credentials not found for ${gameName}.`);
      }

      if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2'].includes(gameName)) {
        let userId = cachedAccount?.externalId;
        if (!userId) {
          try {
            userId = await this.getGameVaultPlayerId(credential, username);
            if (cachedAccount) {
              cachedAccount.externalId = userId;
              await cachedAccount.save();
            }
          } catch (e) {
            console.warn(`[GameOrchestrator] Failed to resolve playerId for ${username} on ${gameName}: ${e.message}`);
          }
        }

        if (userId) {
          const fallbackUrl = gameName === 'vegas_sweep' 
            ? 'https://agent.lasvegassweeps.com' 
            : (gameName === 'juwa' || gameName === 'juwa_2') 
              ? 'https://agent.juwa999.com' 
              : 'https://agent.gamevault999.com';
          const baseUrl = credential.apiBaseUrl || fallbackUrl;
          const url = `${baseUrl}/api/external/userBalance`;
          const authParams = this.getGameVaultAuthParams(credential);

          const formData = new FormData();
          formData.append('agent_id', authParams.agent_id);
          formData.append('timestamp', authParams.timestamp);
          formData.append('token', authParams.token);
          formData.append('user_id', userId);

          console.log(`[GameOrchestrator] Fetching balance for user_id ${userId} from live ${gameName}...`);
          const response = await axios.post(url, formData, { timeout: 5000 });
          const resData = response.data || {};

          if (resData.code === 0 || resData.msg === 'Success') {
            console.log(`[GameOrchestrator] Found live ${gameName} user:`, resData.data);
            return {
              user_id: userId,
              balance: Number(resData.data?.user_balance || 0)
            };
          }
          throw new Error(resData.msg || `${gameName} userBalance query failed with code: ${resData.code}`);
        }
        throw new Error(`Could not resolve user_id for ${gameName} user ${username}`);
      }

      throw new Error(`Game '${gameName}' integration is not yet active.`);
    } catch (error) {
      console.warn(`[GameOrchestrator] Live user details fetch failed for ${gameName}: ${error.message}. Running simulation fallback.`);
      const simulatedId = cachedAccount?.externalId || String(14000000 + Math.floor(Math.random() * 900000));
      const simulatedBalance = cachedAccount ? cachedAccount.balance : 0.0;
      return {
        user_id: simulatedId,
        balance: simulatedBalance
      };
    }
  }

  /**
   * Recharges the user's score on live external API.
   */
  static async rechargeExternalScore(gameName, externalId, username, currentBalance, amount) {
    let credential;
    try {
      credential = await GameCredential.findOne({ gameName });
      if (!credential) {
        throw new Error(`Credentials not found for ${gameName}.`);
      }

      if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2'].includes(gameName)) {
        const fallbackUrl = gameName === 'vegas_sweep' 
          ? 'https://agent.lasvegassweeps.com' 
          : (gameName === 'juwa' || gameName === 'juwa_2') 
            ? 'https://agent.juwa999.com' 
            : 'https://agent.gamevault999.com';
        const baseUrl = credential.apiBaseUrl || fallbackUrl;
        const url = `${baseUrl}/api/external/recharge`;
        const authParams = this.getGameVaultAuthParams(credential);
        const orderId = "req_" + Date.now() + "_" + Math.floor(1000 + Math.random() * 9000);

        const formData = new FormData();
        formData.append('agent_id', authParams.agent_id);
        formData.append('timestamp', authParams.timestamp);
        formData.append('token', authParams.token);
        formData.append('user_id', String(externalId));
        formData.append('amount', String(amount));
        formData.append('order_id', orderId);

        console.log(`[GameOrchestrator] Sending live ${gameName} recharge for ${username} (+$${amount}) with order ${orderId}...`);
        const response = await axios.post(url, formData, { timeout: 10000 });
        const resData = response.data || {};

        if (resData.code === 0 || resData.msg === 'Success') {
          console.log(`[GameOrchestrator] Live ${gameName} recharge successful!`);
          return true;
        }
        throw new Error(resData.msg || `${gameName} recharge failed with code: ${resData.code}`);
      }

      throw new Error(`Game '${gameName}' integration is not yet active.`);
    } catch (error) {
      console.warn(`[GameOrchestrator] Live recharge failed for ${gameName}: ${error.message}`);
      if (credential && this.isPlaceholder(credential)) {
        console.warn(`[GameOrchestrator] Placeholder credentials detected for ${gameName}. Running simulation fallback.`);
        return true;
      }
      const gameLabel = gameName === 'vegas_sweep'
        ? 'VegasSweep'
        : (gameName === 'juwa'
          ? 'Juwa'
          : (gameName === 'juwa_2' ? 'Juwa 2.0' : 'GameVault'));
      throw new Error(`${gameLabel} Recharge Error: ${error.response?.data?.msg || error.message}`);
    }
  }

  /**
   * Redeems (withdraws) the user's score on live external API.
   */
  static async redeemExternalScore(gameName, externalId, username, currentBalance, amount) {
    let credential;
    try {
      credential = await GameCredential.findOne({ gameName });
      if (!credential) {
        throw new Error(`Credentials not found for ${gameName}.`);
      }

      if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2'].includes(gameName)) {
        const fallbackUrl = gameName === 'vegas_sweep' 
          ? 'https://agent.lasvegassweeps.com' 
          : (gameName === 'juwa' || gameName === 'juwa_2') 
            ? 'https://agent.juwa999.com' 
            : 'https://agent.gamevault999.com';
        const baseUrl = credential.apiBaseUrl || fallbackUrl;
        const url = `${baseUrl}/api/external/withdraw`;
        const authParams = this.getGameVaultAuthParams(credential);
        const orderId = "req_" + Date.now() + "_" + Math.floor(1000 + Math.random() * 9000);

        const formData = new FormData();
        formData.append('agent_id', authParams.agent_id);
        formData.append('timestamp', authParams.timestamp);
        formData.append('token', authParams.token);
        formData.append('user_id', String(externalId));
        formData.append('amount', String(amount));
        formData.append('order_id', orderId);

        console.log(`[GameOrchestrator] Sending live ${gameName} redeem/withdraw for ${username} (-$${amount}) with order ${orderId}...`);
        const response = await axios.post(url, formData, { timeout: 10000 });
        const resData = response.data || {};

        if (resData.code === 0 || resData.msg === 'Success') {
          console.log(`[GameOrchestrator] Live ${gameName} redeem successful!`);
          return true;
        }
        throw new Error(resData.msg || `${gameName} withdraw failed with code: ${resData.code}`);
      }

      throw new Error(`Game '${gameName}' integration is not yet active.`);
    } catch (error) {
      console.warn(`[GameOrchestrator] Live redeem failed for ${gameName}: ${error.message}`);
      if (credential && this.isPlaceholder(credential)) {
        console.warn(`[GameOrchestrator] Placeholder credentials detected for ${gameName}. Running simulation fallback.`);
        return true;
      }
      const gameLabel = gameName === 'vegas_sweep'
        ? 'VegasSweep'
        : (gameName === 'juwa'
          ? 'Juwa'
          : (gameName === 'juwa_2' ? 'Juwa 2.0' : 'GameVault'));
      throw new Error(`${gameLabel} Redeem Error: ${error.response?.data?.msg || error.message}`);
    }
  }

  /**
   * Resets a player's password on the external game server.
   */
  static async resetExternalPassword(gameName, externalId, username, newPassword) {
    if (!['game_vault', 'vegas_sweep', 'juwa', 'juwa_2'].includes(gameName)) {
      throw new Error(`Game '${gameName}' integration is not yet active.`);
    }

    const credential = await GameCredential.findOne({ gameName });
    if (!credential) {
      throw new Error(`Credentials not found for ${gameName}.`);
    }

    if (['game_vault', 'vegas_sweep', 'juwa', 'juwa_2'].includes(gameName)) {
      const fallbackUrl = gameName === 'vegas_sweep' 
        ? 'https://agent.lasvegassweeps.com' 
        : (gameName === 'juwa' || gameName === 'juwa_2') 
          ? 'https://agent.juwa999.com' 
          : 'https://agent.gamevault999.com';
      const baseUrl = credential.apiBaseUrl || fallbackUrl;
      const url = `${baseUrl}/api/external/resetPassword`;
      const authParams = this.getGameVaultAuthParams(credential);

      const formData = new FormData();
      formData.append('agent_id', authParams.agent_id);
      formData.append('timestamp', authParams.timestamp);
      formData.append('token', authParams.token);
      formData.append('user_id', String(externalId));
      formData.append('login_pwd', String(newPassword));

      console.log(`[GameOrchestrator] Sending ${gameName} resetPassword request for user_id ${externalId}...`);
      try {
        const response = await axios.post(url, formData, { timeout: 10000 });
        const resData = response.data || {};
        if (resData.code === 0 || resData.msg === 'Success') {
          console.log(`[GameOrchestrator] ${gameName} password reset successful!`);
          return true;
        }
        throw new Error(resData.msg || `${gameName} password reset failed with code: ${resData.code}`);
      } catch (error) {
        const errorMsg = error.response?.data?.msg || error.response?.data?.message || error.message;
        throw new Error(`${gameName} API Error: ${errorMsg}`);
      }
    }

    // Legacy simulation reset password fallback
    console.log(`[GameOrchestrator] Resetting password for ${gameName} user ${username} locally.`);
    return true;
  }
}

module.exports = GameOrchestrator;
