const axios = require('axios');
const { GameCredential } = require('../models/index');

class GameOrchestrator {
  /**
   * Provisions a player account on the external game server.
   * @param {string} gameName - Name of the game, e.g. 'game_vault'
   * @param {object} user - The platform user model
   * @param {string} requestedUsername - The player username to register
   * @param {string} requestedPassword - The player password to set
   */
  static async createExternalAccount(gameName, user, requestedUsername, requestedPassword) {
    if (gameName !== 'game_vault') {
      throw new Error(`Game '${gameName}' integration is not yet active.`);
    }

    // 1. Fetch GameVault credentials from the database
    let credential = await GameCredential.findOne({ gameName: 'game_vault' });
    if (!credential) {
      throw new Error("GameVault API credentials (GameCredential) not found in database.");
    }

    // 2. Resolve a valid API session token
    const token = await this.getValidToken(credential);

    // 3. Post user registration to GameVault server
    const url = 'https://agent.gamevault999.com/api/user/addUser';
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

    console.log(`[GameOrchestrator] Requesting GameVault account creation for ${requestedUsername}...`);
    
    try {
      const response = await axios.post(url, payload, {
        headers: {
          'Content-Type': 'application/json;charset=UTF-8',
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json, text/plain, */*',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
          'Referer': 'https://agent.gamevault999.com/userManagement'
        }
      });

      console.log("[GameOrchestrator] GameVault Response:", response.data);

      // Check standard response success flags (e.g. code: 200, status: 1, etc.)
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
      console.error("[GameOrchestrator] GameVault API Error:", errorMsg);
      throw new Error(`GameVault API Error: ${errorMsg}`);
    }
  }

  /**
   * Retrieves a cached token or executes login to obtain a new one.
   */
  static async getValidToken(credential) {
    if (credential.token && credential.tokenExpiresAt && new Date() < new Date(credential.tokenExpiresAt)) {
      return credential.token;
    }

    console.log("[GameOrchestrator] Session token is invalid or expired. Renewing session...");
    return await this.loginGameVault(credential);
  }

  /**
   * Logs in to the external GameVault API to renew token.
   */
  static async loginGameVault(credential) {
    // If the user hasn't provided the login endpoint details yet, 
    // we use the configured apiBaseUrl or fallback to agent URL.
    const baseUrl = credential.apiBaseUrl || 'https://agent.gamevault999.com';
    const loginUrl = `${baseUrl}/api/login`; // Placeholder login path
    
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
        console.log("[GameOrchestrator] Session token renewed and cached.");
        return credential.token;
      }
    } catch (e) {
      console.warn(`[GameOrchestrator] Automated login failed: ${e.message}. Attempting to use existing token as fallback.`);
    }

    if (credential.token) {
      return credential.token; // Fallback to current token if login API fails
    }
    
    throw new Error("Unable to authenticate with GameVault API. Please configure a valid Bearer token manually in the Admin Credentials panel.");
  }

  /**
   * Helper to check if database credentials are using developer placeholders.
   */
  static isPlaceholder(credential) {
    return !credential || 
           credential.loginPassword === 'YOUR_GAMEVAULT_LOGIN_PASSWORD' || 
           !credential.token || 
           credential.token.includes('YOUR_') ||
           credential.token === '';
  }

  /**
   * Fetches the user details (user_id, balance) from the live GameVault API.
   * Runs simulation fallback on failure.
   */
  static async fetchExternalUserDetails(username, cachedAccount = null) {
    try {
      const credential = await GameCredential.findOne({ gameName: 'game_vault' });
      if (!credential) {
        throw new Error("GameVault credentials not found.");
      }

      const token = await this.getValidToken(credential);
      const url = `${credential.apiBaseUrl || 'https://agent.gamevault999.com'}/api/user/userList`;

      const headers = {
        'Content-Type': 'application/json;charset=UTF-8',
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
        'Referer': `${credential.apiBaseUrl || 'https://agent.gamevault999.com'}/userManagement`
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

      console.log(`[GameOrchestrator] Fetching user details for ${username} from live GameVault...`);
      const response = await axios.post(url, payload, { headers, timeout: 5000 });
      const resData = response.data || {};

      if (resData.code === 200 || resData.code === 0 || resData.msg === 'success') {
        const list = resData.data?.list || [];
        const found = list.find(u => u.login_name === username || u.account === username || String(u.user_id) === username);
        if (found) {
          console.log(`[GameOrchestrator] Found live GameVault user:`, found);
          return {
            user_id: String(found.user_id),
            balance: Number(found.balance || 0)
          };
        }
      }
      throw new Error("User not found in GameVault userList response.");
    } catch (error) {
      console.warn(`[GameOrchestrator] Live user details fetch failed: ${error.message}. Running simulation fallback.`);
      const simulatedId = cachedAccount?.externalId || String(14000000 + Math.floor(Math.random() * 900000));
      const simulatedBalance = cachedAccount ? cachedAccount.balance : 0.0;
      return {
        user_id: simulatedId,
        balance: simulatedBalance
      };
    }
  }

  /**
   * Recharges the user's score on live GameVault.
   */
  static async rechargeExternalScore(externalId, username, currentBalance, amount) {
    let credential;
    try {
      credential = await GameCredential.findOne({ gameName: 'game_vault' });
      if (!credential) {
        throw new Error("GameVault credentials not found.");
      }

      const token = await this.getValidToken(credential);
      const url = `${credential.apiBaseUrl || 'https://agent.gamevault999.com'}/api/user/rechargeRedeem`;

      const headers = {
        'Content-Type': 'application/json;charset=UTF-8',
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
        'Referer': `${credential.apiBaseUrl || 'https://agent.gamevault999.com'}/userManagement`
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

      console.log(`[GameOrchestrator] Sending live GameVault recharge for ${username} (+$${amount})...`);
      const response = await axios.post(url, payload, { headers, timeout: 10000 });
      const resData = response.data || {};

      if (resData.code === 200 || resData.code === 0 || resData.msg === 'success') {
        console.log(`[GameOrchestrator] Live GameVault recharge successful!`);
        return true;
      }
      throw new Error(resData.msg || "External recharge request failed.");
    } catch (error) {
      console.warn(`[GameOrchestrator] Live recharge failed: ${error.message}`);
      if (credential && this.isPlaceholder(credential)) {
        console.warn("[GameOrchestrator] Placeholder credentials detected. Running simulation fallback.");
        return true;
      }
      throw new Error(`GameVault Recharge Error: ${error.response?.data?.msg || error.message}`);
    }
  }

  /**
   * Redeems (withdraws) the user's score on live GameVault.
   */
  static async redeemExternalScore(externalId, username, currentBalance, amount) {
    let credential;
    try {
      credential = await GameCredential.findOne({ gameName: 'game_vault' });
      if (!credential) {
        throw new Error("GameVault credentials not found.");
      }

      const token = await this.getValidToken(credential);
      const url = `${credential.apiBaseUrl || 'https://agent.gamevault999.com'}/api/user/rechargeRedeem`;

      const headers = {
        'Content-Type': 'application/json;charset=UTF-8',
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
        'Referer': `${credential.apiBaseUrl || 'https://agent.gamevault999.com'}/userManagement`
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

      console.log(`[GameOrchestrator] Sending live GameVault redeem for ${username} (-$${amount})...`);
      const response = await axios.post(url, payload, { headers, timeout: 10000 });
      const resData = response.data || {};

      if (resData.code === 200 || resData.code === 0 || resData.msg === 'success') {
        console.log(`[GameOrchestrator] Live GameVault redeem successful!`);
        return true;
      }
      throw new Error(resData.msg || "External redeem request failed.");
    } catch (error) {
      console.warn(`[GameOrchestrator] Live redeem failed: ${error.message}`);
      if (credential && this.isPlaceholder(credential)) {
        console.warn("[GameOrchestrator] Placeholder credentials detected. Running simulation fallback.");
        return true;
      }
      throw new Error(`GameVault Redeem Error: ${error.response?.data?.msg || error.message}`);
    }
  }
}

module.exports = GameOrchestrator;
