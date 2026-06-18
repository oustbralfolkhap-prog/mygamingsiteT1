const axios = require('axios');
const { GameCredential } = require('../models/index');
const { HttpsProxyAgent } = require('https-proxy-agent');

const useProxy = process.env.USE_US_PROXY === 'yes';
const proxyUrl = process.env.US_PROXY_URL;
const usProxyAgent = (useProxy && proxyUrl) ? new HttpsProxyAgent(proxyUrl) : null;

const GAMEVAULT_COMPATIBLE_GAMES = ['game_vault', 'vegas_sweep', 'juwa', 'juwa_2'];
const EGAME_COMPATIBLE_GAMES = ['egame', 'ultra_panda', 'vblink', 'golden_treasure'];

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
   * Helper to encrypt data using AES-128-ECB.
   */
  static encryptEgameAES(text, keyString) {
    const crypto = require('crypto');
    const key = Buffer.from(keyString, 'utf8');
    const cipher = crypto.createCipheriv('aes-128-ecb', key, null);
    cipher.setAutoPadding(true);
    let encrypted = cipher.update(text, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    return encrypted;
  }

  /**
   * Helper to sign Egame payloads.
   */
  static signEgamePayload(payload, salt) {
    const crypto = require('crypto');
    const sortedKeys = Object.keys(payload).sort();
    let n = "";
    sortedKeys.forEach(k => {
      const val = payload[k];
      if (val !== "" && val !== null && val !== undefined && k !== "stime" && k !== "sign") {
        n += String(val);
      }
    });
    const stime = payload.stime;
    const concatStr = n + stime + salt;
    return crypto.createHash('md5').update(concatStr).digest('hex');
  }

  /**
   * Generates headers for Egame requests.
   */
  static getEgameHeaders(token = null, timeMs = null) {
    const headers = {
      'accept': 'application/json, text/plain, */*',
      'accept-language': 'en-GB,en-US;q=0.9,en;q=0.8',
      'content-type': 'application/json;charset=UTF-8',
      'origin': 'https://pko.egame99.club',
      'referer': 'https://pko.egame99.club/',
      'sec-ch-ua': '"Chromium";v="148", "Google Chrome";v="148", "Not/A)Brand";v="99"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"macOS"',
      'sec-fetch-dest': 'empty',
      'sec-fetch-mode': 'cors',
      'sec-fetch-site': 'cross-site',
      'sec-fetch-storage-access': 'active',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
      'x-fingerprint': '8ac07f405cae26e9d32738fe056b9174'
    };

    if (token && timeMs) {
      const keyStr = "xtu" + timeMs;
      const encryptedToken = this.encryptEgameAES(token, keyStr);
      headers['x-time'] = String(timeMs);
      headers['x-token'] = encodeURIComponent(encryptedToken);
      headers['x-timezone'] = 'America/New_York';
    }

    return headers;
  }

  /**
   * Generates Axios request config for Egame API requests, incorporating U.S. proxy routing if configured.
   */
  static getEgameRequestConfig(headers, timeout = 10000) {
    const config = { headers, timeout };
    if (usProxyAgent) {
      config.httpsAgent = usProxyAgent;
    }
    return config;
  }

  /**
   * Helper to check if an Egame error/response is retryable.
   * Returns 'rate_limit', 'network', or null (non-retryable).
   */
  static isEgameRetryable(error, resData = null) {
    if (resData && (resData.code === 167 || String(resData.message || '').toLowerCase().includes('high frequency'))) {
      return 'rate_limit';
    }
    if (error && (error.message?.includes('167') || String(error.message || '').toLowerCase().includes('high frequency'))) {
      return 'rate_limit';
    }
    if (error && !error.response && (
      error.code === 'ECONNABORTED' ||
      error.code === 'ETIMEDOUT' ||
      error.code === 'ECONNRESET' ||
      error.code === 'ENOTFOUND' ||
      error.message?.toLowerCase().includes('timeout') ||
      error.message?.toLowerCase().includes('network')
    )) {
      return 'network';
    }
    return null;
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
    if (![...GAMEVAULT_COMPATIBLE_GAMES, ...EGAME_COMPATIBLE_GAMES].includes(gameName)) {
      throw new Error(`Game '${gameName}' integration is not yet active.`);
    }

    // 1. Fetch credentials from the database for the specific game
    let credential = await GameCredential.findOne({ gameName });
    if (!credential) {
      throw new Error(`API credentials (GameCredential) not found in database for ${gameName}.`);
    }

    if (EGAME_COMPATIBLE_GAMES.includes(gameName)) {
      let token = await this.getValidToken(credential);
      const baseUrl = credential.apiBaseUrl || 'https://papi.egame99.vip';
      const url = `${baseUrl}/api/account/savePlayer`;
      const salt = "#s3LEA3RpR6PNmbWtuBCPn!4gS2DNM44";

      let attempts = 0;
      const maxAttempts = 3;
      while (attempts < maxAttempts) {
        attempts++;
        const stime = Math.floor(Date.now() / 1000);
        const payload = {
          account: requestedUsername,
          pwd: requestedPassword,
          score: "0",
          token: token,
          stime: stime
        };
        
        payload.sign = this.signEgamePayload(payload, salt);
        const timeMs = Date.now();
        const headers = this.getEgameHeaders(token, timeMs);

        console.log(`[GameOrchestrator] Requesting ${gameName} account creation for ${requestedUsername} via Axios... (Attempt ${attempts}/${maxAttempts})`);
        try {
          const response = await axios.post(url, payload, this.getEgameRequestConfig(headers, 10000));
          const resData = response.data || {};
          console.log(`[GameOrchestrator] ${gameName} Response:`, resData);

          if (resData.code === 20000) {
            return {
              username: requestedUsername,
              password: requestedPassword,
              externalId: requestedUsername
            };
          }

          const isTokenError = resData.code === -3 || resData.code === 223 || resData.code === 52 || 
                               (resData.message && (
                                 resData.message.includes('token invalid') || 
                                 resData.message.includes('其它设备登录') || 
                                 resData.message.includes('没有权限')
                               ));
          if (isTokenError && attempts < maxAttempts) {
            console.warn(`[GameOrchestrator] ${gameName} session/token invalidation detected in response (code: ${resData.code}, message: ${resData.message}). Renewing token and retrying...`);
            credential.token = null;
            credential.tokenExpiresAt = null;
            await credential.save();
            token = await this.loginExternalGame(credential);
            continue;
          }

          const retryType = this.isEgameRetryable(null, resData);
          if (retryType && attempts < maxAttempts) {
            const delay = retryType === 'rate_limit' ? 4000 : 1500;
            console.warn(`[GameOrchestrator] ${gameName} account creation retryable error (${retryType}) on response. Retrying in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }

          let errorMsg = resData.message || resData.msg || `${gameName} registration failed with code: ${resData.code}`;
          if (resData.code === 8 || resData.code === 20 || errorMsg.includes("exists") || errorMsg.includes("used") || errorMsg.includes("已被使用")) {
            errorMsg = `Username already exists on the ${gameName} server.`;
          }
          throw new Error(`${errorMsg} (code: ${resData.code})`);
        } catch (error) {
          if (error.message && (error.message.includes('Username already exists') || error.message.includes('failed with code:'))) {
            throw error;
          }
          const resData = error.response?.data || {};
          const isTokenError = resData.code === -3 || resData.code === 223 || resData.code === 52 || 
                               (resData.message && (
                                 resData.message.includes('token invalid') || 
                                 resData.message.includes('其它设备登录') || 
                                 resData.message.includes('没有权限')
                               )) || 
                               (error.message && (
                                 error.message.includes('token invalid') || 
                                 error.message.includes('登录') || 
                                 error.message.includes('没有权限')
                               ));
          if (isTokenError && attempts < maxAttempts) {
            console.warn(`[GameOrchestrator] ${gameName} session/token invalidation detected in catch. Renewing token and retrying...`);
            credential.token = null;
            credential.tokenExpiresAt = null;
            await credential.save();
            token = await this.loginExternalGame(credential);
            continue;
          }

          const retryType = this.isEgameRetryable(error, resData);
          if (retryType && attempts < maxAttempts) {
            const delay = retryType === 'rate_limit' ? 4000 : 1500;
            console.warn(`[GameOrchestrator] ${gameName} account creation retryable error (${retryType}) on catch. Retrying in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
          let errorMsg = resData.message || resData.msg || error.message;
          if (resData.code === 8 || resData.code === 20 || errorMsg.includes("exists") || errorMsg.includes("used") || errorMsg.includes("已被使用")) {
            errorMsg = `Username already exists on the ${gameName} server. (code: ${resData.code || 8})`;
          }
          console.error(`[GameOrchestrator] ${gameName} Account Creation Error:`, errorMsg);
          throw new Error(errorMsg);
        }
      }
      throw new Error(`${gameName} account creation failed after ${maxAttempts} attempts due to rate limit/errors.`);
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
    if (EGAME_COMPATIBLE_GAMES.includes(credential.gameName)) {
      const baseUrl = credential.apiBaseUrl || 'https://papi.egame99.vip';
      const loginUrl = `${baseUrl}/api/user/login`;
      const salt = "#s3LEA3RpR6PNmbWtuBCPn!4gS2DNM44";
      
      let attempts = 0;
      const maxAttempts = 3;
      while (attempts < maxAttempts) {
        attempts++;
        try {
          const stime = Math.floor(Date.now() / 1000);
          const loginKey = "123" + stime + "abc";
          const encUsername = this.encryptEgameAES(credential.loginUsername, loginKey);
          const encPassword = this.encryptEgameAES(credential.loginPassword, loginKey);
          
          const loginPayload = {
            username: encUsername,
            password: encPassword,
            auth_code: ""
          };
          
          loginPayload.stime = stime;
          loginPayload.sign = this.signEgamePayload(loginPayload, salt);
          const headers = this.getEgameHeaders();
          
          console.log(`[GameOrchestrator] Logging in to ${credential.gameName} via Axios... (Attempt ${attempts}/${maxAttempts})`);
          const response = await axios.post(loginUrl, loginPayload, this.getEgameRequestConfig(headers, 10000));
          const loginData = response.data || {};
          
          if (loginData && loginData.code === 20000 && loginData.token) {
            credential.token = loginData.token;
            // Expire token in 6 hours (standard safety margin)
            credential.tokenExpiresAt = new Date(Date.now() + 6 * 60 * 60 * 1000);
            await credential.save();
            console.log(`[GameOrchestrator] ${credential.gameName} session token renewed and cached.`);
            return credential.token;
          }

          const retryType = this.isEgameRetryable(null, loginData);
          if (retryType && attempts < maxAttempts) {
            const delay = retryType === 'rate_limit' ? 4000 : 1500;
            console.warn(`[GameOrchestrator] ${credential.gameName} login retryable error (${retryType}) on response. Retrying in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }

          throw new Error(loginData?.message || loginData?.msg || `${credential.gameName} login returned code ${loginData?.code}`);
        } catch (error) {
          if (error.message && error.message.includes('returned code')) {
            throw error;
          }
          const resData = error.response?.data || {};
          const retryType = this.isEgameRetryable(error, resData);
          if (retryType && attempts < maxAttempts) {
            const delay = retryType === 'rate_limit' ? 4000 : 1500;
            console.warn(`[GameOrchestrator] ${credential.gameName} login retryable error (${retryType}) on catch. Retrying in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
          console.error(`[GameOrchestrator] ${credential.gameName} login failed:`, error.message);
          throw new Error(`Unable to authenticate with ${credential.gameName} API: ${error.message}`);
        }
      }
      throw new Error(`${credential.gameName} login failed after ${maxAttempts} attempts due to rate limit/errors.`);
    }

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
    if ([...GAMEVAULT_COMPATIBLE_GAMES, ...EGAME_COMPATIBLE_GAMES].includes(credential.gameName)) {
      return !credential.loginPassword || 
             credential.loginPassword === 'YOUR_GAMEVAULT_SECRET_KEY' || 
             credential.loginPassword === 'YOUR_VEGASSWEEP_SECRET_KEY' ||
             credential.loginPassword === 'YOUR_JUWA_SECRET_KEY' ||
             credential.loginPassword === 'YOUR_JUWA2_SECRET_KEY' ||
             credential.loginPassword === 'YOUR_EGAME_SECRET_KEY' ||
             credential.loginPassword === 'YOUR_GAMEVAULT_LOGIN_PASSWORD' ||
             credential.loginPassword === 'YOUR_VEGASSWEEP_LOGIN_PASSWORD' ||
             credential.loginPassword === 'YOUR_EGAME_LOGIN_PASSWORD';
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

      if (EGAME_COMPATIBLE_GAMES.includes(gameName)) {
        let token = await this.getValidToken(credential);
        const baseUrl = credential.apiBaseUrl || 'https://papi.egame99.vip';
        const url = `${baseUrl}/api/search/Account`;
        const salt = "#s3LEA3RpR6PNmbWtuBCPn!4gS2DNM44";

        let attempts = 0;
        const maxAttempts = 3;
        while (attempts < maxAttempts) {
          attempts++;
          const stime = Math.floor(Date.now() / 1000);
          const payload = {
            account: username,
            type: 2,
            token: token,
            stime: stime
          };
          
          payload.sign = this.signEgamePayload(payload, salt);
          const timeMs = Date.now();
          const headers = this.getEgameHeaders(token, timeMs);

          console.log(`[GameOrchestrator] Fetching ${gameName} balance for ${username}... (Attempt ${attempts}/${maxAttempts})`);
          try {
            const response = await axios.post(url, payload, this.getEgameRequestConfig(headers, 10000));
            const resData = response.data || {};

            if (resData.code === 20000) {
              let playerItem = null;
              if (resData.list && Array.isArray(resData.list)) {
                playerItem = resData.list.find(item => item.Account === username || item.account === username);
              } else if (resData.data) {
                if (Array.isArray(resData.data)) {
                  playerItem = resData.data.find(item => item.Account === username || item.account === username);
                } else if (resData.data.list && Array.isArray(resData.data.list)) {
                  playerItem = resData.data.list.find(item => item.Account === username || item.account === username);
                } else if (resData.data.Account === username || resData.data.account === username) {
                  playerItem = resData.data;
                }
              }
              
              if (playerItem) {
                const balanceVal = playerItem.Score !== undefined ? playerItem.Score : (playerItem.score !== undefined ? playerItem.score : (playerItem.balance || 0));
                console.log(`[GameOrchestrator] Found live ${gameName} user:`, playerItem);
                return {
                  user_id: username,
                  balance: Number(balanceVal || 0)
                };
              }
              throw new Error(`Player ${username} not found in ${gameName} search results.`);
            }

            const isTokenError = resData.code === -3 || resData.code === 223 || resData.code === 52 || 
                                 (resData.message && (
                                   resData.message.includes('token invalid') || 
                                   resData.message.includes('其它设备登录') || 
                                   resData.message.includes('没有权限')
                                 ));
            if (isTokenError && attempts < maxAttempts) {
              console.warn(`[GameOrchestrator] ${gameName} session/token invalidation detected in response (code: ${resData.code}, message: ${resData.message}). Renewing token and retrying...`);
              credential.token = null;
              credential.tokenExpiresAt = null;
              await credential.save();
              token = await this.loginExternalGame(credential);
              continue;
            }

            const retryType = this.isEgameRetryable(null, resData);
            if (retryType && attempts < maxAttempts) {
              const delay = retryType === 'rate_limit' ? 4000 : 1500;
              console.warn(`[GameOrchestrator] ${gameName} fetchUserDetails retryable error (${retryType}) on response. Retrying in ${delay}ms...`);
              await new Promise(resolve => setTimeout(resolve, delay));
              continue;
            }

            throw new Error(resData.message || resData.msg || `${gameName} userDetails failed with code: ${resData.code}`);
          } catch (error) {
            if (error.message && (error.message.includes('not found') || error.message.includes('failed with code:'))) {
              throw error;
            }
            const resData = error.response?.data || {};
            const isTokenError = resData.code === -3 || resData.code === 223 || resData.code === 52 || 
                                 (resData.message && (
                                   resData.message.includes('token invalid') || 
                                   resData.message.includes('其它设备登录') || 
                                   resData.message.includes('没有权限')
                                 )) || 
                                 (error.message && (
                                   error.message.includes('token invalid') || 
                                   error.message.includes('登录') || 
                                   error.message.includes('没有权限')
                                 ));
            if (isTokenError && attempts < maxAttempts) {
              console.warn(`[GameOrchestrator] ${gameName} session/token invalidation detected in catch. Renewing token and retrying...`);
              credential.token = null;
              credential.tokenExpiresAt = null;
              await credential.save();
              token = await this.loginExternalGame(credential);
              continue;
            }

            const retryType = this.isEgameRetryable(error, resData);
            if (retryType && attempts < maxAttempts) {
              const delay = retryType === 'rate_limit' ? 4000 : 1500;
              console.warn(`[GameOrchestrator] ${gameName} fetchUserDetails retryable error (${retryType}) on catch. Retrying in ${delay}ms...`);
              await new Promise(resolve => setTimeout(resolve, delay));
              continue;
            }
            console.error(`[GameOrchestrator] ${gameName} User Details Fetch Error:`, error.message);
            throw error;
          }
        }
        throw new Error(`${gameName} fetchUserDetails failed after ${maxAttempts} attempts due to rate limit/errors.`);
      }

      if (GAMEVAULT_COMPATIBLE_GAMES.includes(gameName)) {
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

      if (EGAME_COMPATIBLE_GAMES.includes(gameName)) {
        let token = await this.getValidToken(credential);
        const baseUrl = credential.apiBaseUrl || 'https://papi.egame99.vip';
        const url = `${baseUrl}/api/account/enterScore`;
        const salt = "#s3LEA3RpR6PNmbWtuBCPn!4gS2DNM44";

        const playerAccount = externalId || username;

        let attempts = 0;
        const maxAttempts = 3;
        while (attempts < maxAttempts) {
          attempts++;
          const stime = Math.floor(Date.now() / 1000);
          const payload = {
            account: playerAccount,
            score: String(amount),
            remark: "",
            user_type: "player",
            token: token,
            stime: stime
          };
          
          payload.sign = this.signEgamePayload(payload, salt);
          const timeMs = Date.now();
          const headers = this.getEgameHeaders(token, timeMs);

          console.log(`[GameOrchestrator] Sending live ${gameName} recharge for ${playerAccount} (+$${amount})... (Attempt ${attempts}/${maxAttempts})`);
          try {
            const response = await axios.post(url, payload, this.getEgameRequestConfig(headers, 10000));
            const resData = response.data || {};

            if (resData.code === 20000) {
              console.log(`[GameOrchestrator] Live ${gameName} recharge successful!`);
              return true;
            }

            const isTokenError = resData.code === -3 || resData.code === 223 || resData.code === 52 || 
                                 (resData.message && (
                                   resData.message.includes('token invalid') || 
                                   resData.message.includes('其它设备登录') || 
                                   resData.message.includes('没有权限')
                                 ));
            if (isTokenError && attempts < maxAttempts) {
              console.warn(`[GameOrchestrator] ${gameName} session/token invalidation detected in response (code: ${resData.code}, message: ${resData.message}). Renewing token and retrying...`);
              credential.token = null;
              credential.tokenExpiresAt = null;
              await credential.save();
              token = await this.loginExternalGame(credential);
              continue;
            }

            const retryType = this.isEgameRetryable(null, resData);
            if (retryType && attempts < maxAttempts) {
              const delay = retryType === 'rate_limit' ? 4000 : 1500;
              console.warn(`[GameOrchestrator] ${gameName} recharge retryable error (${retryType}) on response. Retrying in ${delay}ms...`);
              await new Promise(resolve => setTimeout(resolve, delay));
              continue;
            }

            throw new Error(resData.message || resData.msg || `${gameName} recharge failed with code: ${resData.code}`);
          } catch (error) {
            if (error.message && error.message.includes('failed with code:')) {
              throw error;
            }
            const resData = error.response?.data || {};
            const isTokenError = resData.code === -3 || resData.code === 223 || resData.code === 52 || 
                                 (resData.message && (
                                   resData.message.includes('token invalid') || 
                                   resData.message.includes('其它设备登录') || 
                                   resData.message.includes('没有权限')
                                 )) || 
                                 (error.message && (
                                   error.message.includes('token invalid') || 
                                   error.message.includes('登录') || 
                                   error.message.includes('没有权限')
                                 ));
            if (isTokenError && attempts < maxAttempts) {
              console.warn(`[GameOrchestrator] ${gameName} session/token invalidation detected in catch. Renewing token and retrying...`);
              credential.token = null;
              credential.tokenExpiresAt = null;
              await credential.save();
              token = await this.loginExternalGame(credential);
              continue;
            }

            const retryType = this.isEgameRetryable(error, resData);
            if (retryType && attempts < maxAttempts) {
              const delay = retryType === 'rate_limit' ? 4000 : 1500;
              console.warn(`[GameOrchestrator] ${gameName} recharge retryable error (${retryType}) on catch. Retrying in ${delay}ms...`);
              await new Promise(resolve => setTimeout(resolve, delay));
              continue;
            }
            throw error;
          }
        }
        throw new Error(`${gameName} recharge failed after ${maxAttempts} attempts due to rate limit/errors.`);
      }

      if (GAMEVAULT_COMPATIBLE_GAMES.includes(gameName)) {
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
          : (gameName === 'juwa_2' 
            ? 'Juwa 2.0' 
            : (gameName === 'egame'
              ? 'Egame'
              : (gameName === 'ultra_panda'
                ? 'Ultra Panda'
                : (gameName === 'vblink' 
                  ? 'Vblink' 
                  : (gameName === 'golden_treasure' ? 'Golden Treasure' : 'GameVault'))))));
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

      if (EGAME_COMPATIBLE_GAMES.includes(gameName)) {
        let token = await this.getValidToken(credential);
        const baseUrl = credential.apiBaseUrl || 'https://papi.egame99.vip';
        const url = `${baseUrl}/api/account/enterScore`;
        const salt = "#s3LEA3RpR6PNmbWtuBCPn!4gS2DNM44";

        const playerAccount = externalId || username;

        let attempts = 0;
        const maxAttempts = 3;
        while (attempts < maxAttempts) {
          attempts++;
          const stime = Math.floor(Date.now() / 1000);
          const payload = {
            account: playerAccount,
            score: String(-amount),
            remark: "",
            user_type: "player",
            token: token,
            stime: stime
          };
          
          payload.sign = this.signEgamePayload(payload, salt);
          const timeMs = Date.now();
          const headers = this.getEgameHeaders(token, timeMs);

          console.log(`[GameOrchestrator] Sending live ${gameName} withdraw for ${playerAccount} (-$${amount})... (Attempt ${attempts}/${maxAttempts})`);
          try {
            const response = await axios.post(url, payload, this.getEgameRequestConfig(headers, 10000));
            const resData = response.data || {};

            if (resData.code === 20000) {
              console.log(`[GameOrchestrator] Live ${gameName} withdraw successful!`);
              return true;
            }

            const isTokenError = resData.code === -3 || resData.code === 223 || resData.code === 52 || 
                                 (resData.message && (
                                   resData.message.includes('token invalid') || 
                                   resData.message.includes('其它设备登录') || 
                                   resData.message.includes('没有权限')
                                 ));
            if (isTokenError && attempts < maxAttempts) {
              console.warn(`[GameOrchestrator] ${gameName} session/token invalidation detected in response (code: ${resData.code}, message: ${resData.message}). Renewing token and retrying...`);
              credential.token = null;
              credential.tokenExpiresAt = null;
              await credential.save();
              token = await this.loginExternalGame(credential);
              continue;
            }

            const retryType = this.isEgameRetryable(null, resData);
            if (retryType && attempts < maxAttempts) {
              const delay = retryType === 'rate_limit' ? 4000 : 1500;
              console.warn(`[GameOrchestrator] ${gameName} withdraw retryable error (${retryType}) on response. Retrying in ${delay}ms...`);
              await new Promise(resolve => setTimeout(resolve, delay));
              continue;
            }

            throw new Error(resData.message || resData.msg || `${gameName} withdraw failed with code: ${resData.code}`);
          } catch (error) {
            if (error.message && error.message.includes('failed with code:')) {
              throw error;
            }
            const resData = error.response?.data || {};
            const isTokenError = resData.code === -3 || resData.code === 223 || resData.code === 52 || 
                                 (resData.message && (
                                   resData.message.includes('token invalid') || 
                                   resData.message.includes('其它设备登录') || 
                                   resData.message.includes('没有权限')
                                 )) || 
                                 (error.message && (
                                   error.message.includes('token invalid') || 
                                   error.message.includes('登录') || 
                                   error.message.includes('没有权限')
                                 ));
            if (isTokenError && attempts < maxAttempts) {
              console.warn(`[GameOrchestrator] ${gameName} session/token invalidation detected in catch. Renewing token and retrying...`);
              credential.token = null;
              credential.tokenExpiresAt = null;
              await credential.save();
              token = await this.loginExternalGame(credential);
              continue;
            }

            const retryType = this.isEgameRetryable(error, resData);
            if (retryType && attempts < maxAttempts) {
              const delay = retryType === 'rate_limit' ? 4000 : 1500;
              console.warn(`[GameOrchestrator] ${gameName} withdraw retryable error (${retryType}) on catch. Retrying in ${delay}ms...`);
              await new Promise(resolve => setTimeout(resolve, delay));
              continue;
            }
            throw error;
          }
        }
        throw new Error(`${gameName} withdraw failed after ${maxAttempts} attempts due to rate limit/errors.`);
      }

      if (GAMEVAULT_COMPATIBLE_GAMES.includes(gameName)) {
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
          : (gameName === 'juwa_2' 
            ? 'Juwa 2.0' 
            : (gameName === 'egame'
              ? 'Egame'
              : (gameName === 'ultra_panda'
                ? 'Ultra Panda'
                : (gameName === 'vblink' 
                  ? 'Vblink' 
                  : (gameName === 'golden_treasure' ? 'Golden Treasure' : 'GameVault'))))));
      throw new Error(`${gameLabel} Redeem Error: ${error.response?.data?.msg || error.message}`);
    }
  }

  /**
   * Resets a player's password on the external game server.
   */
  static async resetExternalPassword(gameName, externalId, username, newPassword) {
    if (![...GAMEVAULT_COMPATIBLE_GAMES, ...EGAME_COMPATIBLE_GAMES].includes(gameName)) {
      throw new Error(`Game '${gameName}' integration is not yet active.`);
    }

    const credential = await GameCredential.findOne({ gameName });
    if (!credential) {
      throw new Error(`Credentials not found for ${gameName}.`);
    }

    if (EGAME_COMPATIBLE_GAMES.includes(gameName)) {
      let token = await this.getValidToken(credential);
      const baseUrl = credential.apiBaseUrl || 'https://papi.egame99.vip';
      const url = `${baseUrl}/api/account/updatePlayer`;
      const salt = "#s3LEA3RpR6PNmbWtuBCPn!4gS2DNM44";

      const playerAccount = externalId || username;

      let attempts = 0;
      const maxAttempts = 3;
      while (attempts < maxAttempts) {
        attempts++;
        const stime = Math.floor(Date.now() / 1000);
        const payload = {
          account: playerAccount,
          pwd: newPassword,
          name: "",
          phone: "",
          remark: "",
          tel_area_code: "",
          bind_name: "",
          token: token,
          stime: stime
        };
        
        payload.sign = this.signEgamePayload(payload, salt);
        const timeMs = Date.now();
        const headers = this.getEgameHeaders(token, timeMs);

        console.log(`[GameOrchestrator] Resetting ${gameName} password for ${playerAccount} via Axios... (Attempt ${attempts}/${maxAttempts})`);
        try {
          const response = await axios.post(url, payload, this.getEgameRequestConfig(headers, 10000));
          const resData = response.data || {};
          if (resData.code === 20000) {
            console.log(`[GameOrchestrator] ${gameName} password reset successful!`);
            return true;
          }

          const isTokenError = resData.code === -3 || resData.code === 223 || resData.code === 52 || 
                               (resData.message && (
                                 resData.message.includes('token invalid') || 
                                 resData.message.includes('其它设备登录') || 
                                 resData.message.includes('没有权限')
                               ));
          if (isTokenError && attempts < maxAttempts) {
            console.warn(`[GameOrchestrator] ${gameName} session/token invalidation detected in response (code: ${resData.code}, message: ${resData.message}). Renewing token and retrying...`);
            credential.token = null;
            credential.tokenExpiresAt = null;
            await credential.save();
            token = await this.loginExternalGame(credential);
            continue;
          }

          const retryType = this.isEgameRetryable(null, resData);
          if (retryType && attempts < maxAttempts) {
            const delay = retryType === 'rate_limit' ? 4000 : 1500;
            console.warn(`[GameOrchestrator] ${gameName} password reset retryable error (${retryType}) on response. Retrying in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }

          throw new Error(resData.message || resData.msg || `${gameName} password reset failed with code: ${resData.code}`);
        } catch (error) {
          if (error.message && error.message.includes('failed with code:')) {
            throw error;
          }
          const resData = error.response?.data || {};
          const isTokenError = resData.code === -3 || resData.code === 223 || resData.code === 52 || 
                               (resData.message && (
                                 resData.message.includes('token invalid') || 
                                 resData.message.includes('其它设备登录') || 
                                 resData.message.includes('没有权限')
                               )) || 
                               (error.message && (
                                 error.message.includes('token invalid') || 
                                 error.message.includes('登录') || 
                                 error.message.includes('没有权限')
                               ));
          if (isTokenError && attempts < maxAttempts) {
            console.warn(`[GameOrchestrator] ${gameName} session/token invalidation detected in catch. Renewing token and retrying...`);
            credential.token = null;
            credential.tokenExpiresAt = null;
            await credential.save();
            token = await this.loginExternalGame(credential);
            continue;
          }

          const retryType = this.isEgameRetryable(error, resData);
          if (retryType && attempts < maxAttempts) {
            const delay = retryType === 'rate_limit' ? 4000 : 1500;
            console.warn(`[GameOrchestrator] ${gameName} password reset retryable error (${retryType}) on catch. Retrying in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
          const errorMsg = resData.message || resData.msg || error.message;
          console.error(`[GameOrchestrator] ${gameName} Password Reset Error:`, errorMsg);
          throw new Error(errorMsg);
        }
      }
      throw new Error(`${gameName} password reset failed after ${maxAttempts} attempts due to rate limit/errors.`);
    }

    if (GAMEVAULT_COMPATIBLE_GAMES.includes(gameName)) {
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
