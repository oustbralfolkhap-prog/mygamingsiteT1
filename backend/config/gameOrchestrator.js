const axios = require('axios');
const { GameCredential } = require('../models/index');

class GameOrchestrator {
  /**
   * Provisions a player account on the external game server.
   * @param {string} gameName - Name of the game, e.g. 'game_vault' or 'vegas_sweep'
   * @param {object} user - The platform user model
   * @param {string} requestedUsername - The player username to register
   * @param {string} requestedPassword - The player password to set
   */
  static async createExternalAccount(gameName, user, requestedUsername, requestedPassword) {
    if (gameName !== 'game_vault' && gameName !== 'vegas_sweep') {
      throw new Error(`Game '${gameName}' integration is not yet active.`);
    }

    // 1. Fetch credentials from the database for the specific game
    let credential = await GameCredential.findOne({ gameName });
    if (!credential) {
      throw new Error(`API credentials (GameCredential) not found in database for ${gameName}.`);
    }

    // 2. Resolve a valid API session token
    const token = await this.getValidToken(credential);

    // 3. Post user registration to external server
    const fallbackUrl = gameName === 'vegas_sweep' ? 'https://agent.lasvegassweeps.com' : 'https://agent.gamevault999.com';
    const baseUrl = credential.apiBaseUrl || fallbackUrl;
    const url = `${baseUrl}/api/user/addUser`;

    const payload = {
      account: requestedUsername,
      nickname: requestedUsername,
      rechargeamount: "0",
      login_pwd: requestedPassword,
      check_pwd: requestedPassword,
      captcha: null,
      t: "",
      __visitorId: "7f247d89e10fe8a4e5c47e3230f6c890",
      locale: "en",
      timezone: "cst"
    };

    console.log(`[GameOrchestrator] Requesting account creation for ${requestedUsername} on ${gameName}...`);
    
    try {
      const response = await axios.post(url, payload, {
        headers: {
          'Content-Type': 'application/json;charset=UTF-8',
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json, text/plain, */*',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
          'Referer': `${baseUrl}/userManagement`
        }
      });

      console.log(`[GameOrchestrator] ${gameName} Response:`, response.data);

      const resData = response.data || {};
      if (resData.code === 200 || resData.code === 0 || resData.msg === 'success' || resData.status === 'success') {
        return {
          username: requestedUsername,
          password: requestedPassword
        };
      } else {
        throw new Error(resData.msg || resData.message || "External server rejected registration request.");
      }
    } catch (error) {
      const errorMsg = error.response?.data?.msg || error.response?.data?.message || error.message;
      console.error(`[GameOrchestrator] ${gameName} API Error:`, errorMsg);
      throw new Error(`${gameName === 'vegas_sweep' ? 'VegasSweep' : 'GameVault'} API Error: ${errorMsg}`);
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
      : 'https://agent.gamevault999.com';
      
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
    
    throw new Error(`Unable to authenticate with ${credential.gameName === 'vegas_sweep' ? 'VegasSweep' : 'GameVault'} API. Please configure a valid Bearer token manually in the Admin Credentials panel.`);
  }

  /**
   * Helper to check if database credentials are using developer placeholders.
   */
  static isPlaceholder(credential) {
    return !credential || 
           credential.loginPassword === 'YOUR_GAMEVAULT_LOGIN_PASSWORD' || 
           credential.loginPassword === 'YOUR_VEGASSWEEP_LOGIN_PASSWORD' ||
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

      const token = await this.getValidToken(credential);
      const fallbackUrl = gameName === 'vegas_sweep' ? 'https://agent.lasvegassweeps.com' : 'https://agent.gamevault999.com';
      const baseUrl = credential.apiBaseUrl || fallbackUrl;
      const url = `${baseUrl}/api/user/userList`;

      const headers = {
        'Content-Type': 'application/json;charset=UTF-8',
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
        'Referer': `${baseUrl}/userManagement`
      };

      if (credential.cookie) {
        headers['Cookie'] = credential.cookie;
      }

      const payload = {
        type: 1,
        search: username,
        page: 1,
        limit: 20,
        __visitorId: "7f247d89e10fe8a4e5c47e3230f6c890",
        locale: "en",
        timezone: "cst"
      };

      console.log(`[GameOrchestrator] Fetching user details for ${username} from live ${gameName}...`);
      const response = await axios.post(url, payload, { headers, timeout: 5000 });
      const resData = response.data || {};

      if (resData.code === 200 || resData.code === 0 || resData.msg === 'success') {
        const list = resData.data?.list || [];
        const found = list.find(u => u.login_name === username || u.account === username || String(u.user_id) === username);
        if (found) {
          console.log(`[GameOrchestrator] Found live ${gameName} user:`, found);
          return {
            user_id: String(found.user_id),
            balance: Number(found.balance || 0)
          };
        }
      }
      throw new Error(`User not found in ${gameName} userList response.`);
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

      const token = await this.getValidToken(credential);
      const fallbackUrl = gameName === 'vegas_sweep' ? 'https://agent.lasvegassweeps.com' : 'https://agent.gamevault999.com';
      const baseUrl = credential.apiBaseUrl || fallbackUrl;
      const url = `${baseUrl}/api/user/rechargeRedeem`;

      const headers = {
        'Content-Type': 'application/json;charset=UTF-8',
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
        'Referer': `${baseUrl}/userManagement`
      };

      if (credential.cookie) {
        headers['Cookie'] = credential.cookie;
      }

      const payload = {
        user_id: String(externalId),
        type: 1, // recharge
        account: username,
        balance: Number(currentBalance),
        amount: String(amount),
        remark: "",
        __visitorId: "7f247d89e10fe8a4e5c47e3230f6c890",
        locale: "en",
        timezone: "cst"
      };

      console.log(`[GameOrchestrator] Sending live ${gameName} recharge for ${username} (+$${amount})...`);
      const response = await axios.post(url, payload, { headers, timeout: 10000 });
      const resData = response.data || {};

      if (resData.code === 200 || resData.code === 0 || resData.msg === 'success') {
        console.log(`[GameOrchestrator] Live ${gameName} recharge successful!`);
        return true;
      }
      throw new Error(resData.msg || "External recharge request failed.");
    } catch (error) {
      console.warn(`[GameOrchestrator] Live recharge failed for ${gameName}: ${error.message}`);
      if (credential && this.isPlaceholder(credential)) {
        console.warn(`[GameOrchestrator] Placeholder credentials detected for ${gameName}. Running simulation fallback.`);
        return true;
      }
      throw new Error(`${gameName === 'vegas_sweep' ? 'VegasSweep' : 'GameVault'} Recharge Error: ${error.response?.data?.msg || error.message}`);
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

      const token = await this.getValidToken(credential);
      const fallbackUrl = gameName === 'vegas_sweep' ? 'https://agent.lasvegassweeps.com' : 'https://agent.gamevault999.com';
      const baseUrl = credential.apiBaseUrl || fallbackUrl;
      const url = `${baseUrl}/api/user/rechargeRedeem`;

      const headers = {
        'Content-Type': 'application/json;charset=UTF-8',
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
        'Referer': `${baseUrl}/userManagement`
      };

      if (credential.cookie) {
        headers['Cookie'] = credential.cookie;
      }

      const payload = {
        user_id: String(externalId),
        type: 2, // redeem
        account: username,
        balance: Number(currentBalance),
        amount: String(amount),
        remark: "",
        __visitorId: "7f247d89e10fe8a4e5c47e3230f6c890",
        locale: "en",
        timezone: "cst"
      };

      console.log(`[GameOrchestrator] Sending live ${gameName} redeem for ${username} (-$${amount})...`);
      const response = await axios.post(url, payload, { headers, timeout: 10000 });
      const resData = response.data || {};

      if (resData.code === 200 || resData.code === 0 || resData.msg === 'success') {
        console.log(`[GameOrchestrator] Live ${gameName} redeem successful!`);
        return true;
      }
      throw new Error(resData.msg || "External redeem request failed.");
    } catch (error) {
      console.warn(`[GameOrchestrator] Live redeem failed for ${gameName}: ${error.message}`);
      if (credential && this.isPlaceholder(credential)) {
        console.warn(`[GameOrchestrator] Placeholder credentials detected for ${gameName}. Running simulation fallback.`);
        return true;
      }
      throw new Error(`${gameName === 'vegas_sweep' ? 'VegasSweep' : 'GameVault'} Redeem Error: ${error.response?.data?.msg || error.message}`);
    }
  }
}

module.exports = GameOrchestrator;
