const axios = require('axios');
const { HttpsProxyAgent } = require('https-proxy-agent');
const crypto = require('crypto');

// Global Axios request interceptor to conditionally apply the U.S. proxy
axios.interceptors.request.use((config) => {
  const useProxy = process.env.USE_US_PROXY === 'yes' || process.env.USE_US_PROXY === 'true';
  const proxyUrl = process.env.US_PROXY_URL;

  if (useProxy && proxyUrl) {
    config.httpsAgent = new HttpsProxyAgent(proxyUrl);
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

const { GameCredential } = require('../models/index');
const { GoogleGenerativeAI } = require("@google/generative-ai");
const rawApiKey = process.env.CAPTCHA_API_KEY;
const genAI = new GoogleGenerativeAI(rawApiKey ? rawApiKey.trim() : "");
const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });

const GAMEVAULT_COMPATIBLE_GAMES = ['game_vault', 'vegas_sweep', 'juwa', 'juwa_2'];
const EGAME_COMPATIBLE_GAMES = ['egame', 'ultra_panda', 'vblink', 'golden_treasure', 'dragon_fury', 'ultra_thunder', 'royal_treasure'];
const ORION_COMPATIBLE_GAMES = ['orion_stars', 'milkyway', 'fire_kirin', 'panda_masters'];
const GAMEROOM_COMPATIBLE_GAMES = ['game_room', 'cash_machine', 'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars'];
// dcat-admin (Laravel) agent panels -- a server-rendered admin UI with
// session cookies + CSRF tokens and HTML form submissions, not a signed
// JSON API like every other family above. Confirmed on Yolo 777's own
// panel (reverse-engineered live): login is a plain Laravel form POST,
// player management happens via the "Player List" screen's create form
// and two small AJAX dialog forms (Recharge/Redeem share one form keyed
// by `type`, Reset Password is its own). No agent-balance figure was
// found anywhere in the panel, so that stays unsupported for this family
// for now (see isAgentBalanceSupported).
const DCAT_COMPATIBLE_GAMES = ['yolo_777'];
// Classic ASP.NET (.ashx handlers, no SPA, no CSRF token) agent panels --
// a third distinct platform. Confirmed live on Blue Dragon: session login
// sets cookies only (ASP.NET_SessionId + an app auth cookie), and every
// mutating action requires a fresh one-time token pair ("snd"/"tid")
// minted by first GET-ing that action's own .aspx page -- there's no
// single reusable CSRF token like dcat-admin's. Account creation is also
// unlike every other family: the admin never picks a username -- the
// create-player page itself reserves a server-generated numeric ID (shown
// on the page) and a one-time ticket that must be echoed back as the
// `userName` param to claim it, so the created account's real username
// is whatever came back, not what was requested.
const ASPX_COMPATIBLE_GAMES = ['blue_dragon'];

// Short-lived cache so a single request chain (e.g. fetchExternalUserDetails then
// rechargeExternalScore for the same game) doesn't re-fetch the identical
// GameCredential document from MongoDB multiple times. Callers mutate and
// .save() the SAME cached document reference, so writes are never lost/stale
// within the cache window.
const CREDENTIAL_CACHE_TTL_MS = 5000;
const credentialCache = new Map();

class GameOrchestrator {
  /**
   * Fetches a GameCredential by gameName, reusing a recently-fetched document
   * (and its in-memory token state) instead of hitting MongoDB again.
   */
  static async getCredential(gameName) {
    const cached = credentialCache.get(gameName);
    if (cached && Date.now() - cached.fetchedAt < CREDENTIAL_CACHE_TTL_MS) {
      return cached.credential;
    }
    const credential = await GameCredential.findOne({ gameName });
    if (credential) {
      credentialCache.set(gameName, { credential, fetchedAt: Date.now() });
    } else {
      credentialCache.delete(gameName);
    }
    return credential;
  }
  static getGameDisplayName(gameName) {
    const names = {
      game_vault: 'GameVault',
      vegas_sweep: 'VegasSweep',
      juwa: 'Juwa',
      juwa_2: 'Juwa 2.0',
      egame: 'Egame',
      ultra_panda: 'Ultra Panda',
      vblink: 'Vblink',
      golden_treasure: 'Golden Treasure',
      milkyway: 'Milky Way',
      orion_stars: 'Orion Stars',
      fire_kirin: 'Fire Kirin',
      panda_masters: 'Panda Masters',
      game_room: 'Game Room',
      cash_machine: 'Cash Machine',
      dragon_fury: 'Dragon Fury',
      ultra_thunder: 'Ultra Thunder',
      royal_treasure: 'Royal Treasure',
      noble_777: 'Noble 777',
      mr_all_in_one: 'MRALLINONE',
      mafia_panda: 'MAFIA Panda',
      lucky_stars: 'Lucky Stars',
      yolo_777: 'Yolo 777',
      blue_dragon: 'Blue Dragon'
    };
    return names[gameName] || 'GameVault';
  }

  /**
   * Helper to parse ASP.NET hidden postback inputs (ViewState, EventValidation, etc.)
   */
  static extractOrionViewState(html) {
    const extractField = (name) => {
      const match = html.match(new RegExp(`id="${name}"\\s+value="([^"]*)"`)) || 
                    html.match(new RegExp(`name="${name}"\\s+value="([^"]*)"`)) ||
                    html.match(new RegExp(`value="([^"]*)"\\s+id="${name}"`)) ||
                    html.match(new RegExp(`value="([^"]*)"\\s+name="${name}"`));
      return match ? match[1] : '';
    };

    return {
      viewstate: extractField('__VIEWSTATE'),
      generator: extractField('__VIEWSTATEGENERATOR'),
      validation: extractField('__EVENTVALIDATION')
    };
  }

  /**
   * Helper to verify if an Orion Stars HTTP response indicates a session timeout/redirect to default.aspx.
   */
  static checkOrionResponseSession(res) {
    if (res && res.request) {
      const path = res.request.path || '';
      const responseUrl = (res.request.res && res.request.res.responseUrl) || '';
      if (path.includes('default.aspx') || responseUrl.includes('default.aspx')) {
        throw new Error("Orion Stars session has expired.");
      }
    }
  }

  /**
   * Generates standard request config headers for Orion Stars using manual session cookies.
   */
  static async getOrionRequestConfig(credential) {
    let cookie = credential.token; // We store the ASP.NET cookie in the token field
    const isExpired = !cookie || (credential.tokenExpiresAt && new Date() > new Date(credential.tokenExpiresAt));
    const gameLabel = credential.gameDisplayName || (credential.gameName === 'milkyway' ? 'Milky Way' : (credential.gameName === 'fire_kirin' ? 'Fire Kirin' : (credential.gameName === 'panda_masters' ? 'Panda Masters' : 'Orion Stars')));

    if (isExpired) {
      console.log(`[GameOrchestrator] ${gameLabel} session cookie is missing or expired. Attempting automatic captcha login...`);
      cookie = await this.loginOrionWithCaptchaSolver(credential);
    }

    const config = {
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'en-GB,en-US;q=0.9,en;q=0.8',
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': cookie,
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36'
      },
      timeout: 15000
    };

    return config;
  }

  static async loginOrionWithCaptchaSolver(credential) {
    const apiKey = process.env.CAPTCHA_API_KEY ? process.env.CAPTCHA_API_KEY.trim() : '';
    if (!apiKey) {
      throw new Error("CAPTCHA API Key (CAPTCHA_API_KEY) is not configured in environment variables.");
    }

    const gameLabel = credential.gameDisplayName || (credential.gameName === 'milkyway' ? 'Milky Way' : (credential.gameName === 'fire_kirin' ? 'Fire Kirin' : (credential.gameName === 'panda_masters' ? 'Panda Masters' : 'Orion Stars')));
    const baseUrl = credential.apiBaseUrl || 'https://orionstars.vip:8781';
    const headers = {
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Language': 'en-GB,en-US;q=0.9,en;q=0.8',
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36'
    };

    const requestConfig = { headers, timeout: 15000 };

    let attempts = 0;
    const maxLoginAttempts = 5;

    while (attempts < maxLoginAttempts) {
      attempts++;
      try {
        console.log(`[GameOrchestrator] Automatic ${gameLabel} Login: Initializing session... (Attempt ${attempts}/${maxLoginAttempts})`);
        // 1. GET default.aspx to get initial session ID and ViewState
        const getRes = await axios.get(`${baseUrl}/default.aspx`, requestConfig);
        
        let sessionId = '';
        const setCookie = getRes.headers['set-cookie'] || [];
        for (const cookieStr of setCookie) {
          if (cookieStr.startsWith('ASP.NET_SessionId=')) {
            sessionId = cookieStr.split(';')[0];
            break;
          }
        }

        if (!sessionId) {
          throw new Error("Failed to retrieve ASP.NET_SessionId from initial login page.");
        }

        const vsData = this.extractOrionViewState(getRes.data);

        // 2. Fetch CAPTCHA image
        console.log(`[GameOrchestrator] Automatic ${gameLabel} Login: Fetching CAPTCHA image...`);
        const captchaConfig = {
          headers: { ...headers, 'Cookie': sessionId },
          responseType: 'arraybuffer',
          timeout: 15000
        };
        const captchaRes = await axios.get(`${baseUrl}/Tools/VerifyImagePage.aspx?${Math.random()}`, captchaConfig);
        const base64Captcha = Buffer.from(captchaRes.data, 'binary').toString('base64');

        // 3. Post to CAPTCHA solving API
        console.log(`[GameOrchestrator] Automatic ${gameLabel} Login: Requesting cap solution from API...`);

        let capCode = '';
        try {
          const cleanBase64 = base64Captcha.includes('base64,') 
            ? base64Captcha.split('base64,')[1] 
            : base64Captcha;

          const prompt = "What alphanumeric text is written in this image? Return only the text itself with no explanation.";
          const imagePart = {
            inlineData: {
              data: cleanBase64,
              mimeType: "image/png"
            },
          };

          const result = await model.generateContent([prompt, imagePart]);
          const response = await result.response;
          capCode = response.text().trim();

          if (!capCode) {
            throw new Error("Api returned an empty solution.");
          }

          capCode = capCode.replace(/\s+/g, '');
          console.log(`\n=========================================\n[CAPTCHA SOLVER] Solved ${gameLabel} CAPTCHA Code: "${capCode}"\n=========================================\n`);

        } catch (solveError) {
          console.error('[GameOrchestrator] Api cap solving failed:', solveError.message, solveError.cause ? `| cause: ${solveError.cause}` : '');
          throw new Error(`cap solving API failed: ${solveError.message}`);
        }

        // 4. Submit login POST request
        const querystring = require('querystring');
        const payload = {
          __EVENTTARGET: '',
          __EVENTARGUMENT: '',
          __LASTFOCUS: '',
          __VIEWSTATE: vsData.viewstate,
          __VIEWSTATEGENERATOR: vsData.generator,
          __EVENTVALIDATION: vsData.validation,
          txtLoginName: credential.loginUsername,
          txtLoginPass: credential.loginPassword,
          txtVerifyCode: capCode,
          btnLogin: 'Login in'
        };

        console.log(`[GameOrchestrator] Automatic ${gameLabel} Login: Submitting credentials and solved CAPTCHA...`);
        const loginConfig = {
          headers: {
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
            'Accept-Language': 'en-GB,en-US;q=0.9,en;q=0.8',
            'Content-Type': 'application/x-www-form-urlencoded',
            'Cookie': sessionId,
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36'
          },
          timeout: 15000
        };
        const postRes = await axios.post(`${baseUrl}/default.aspx`, querystring.stringify(payload), loginConfig);

        // Parse for error dialog showMsg
        const showMsgMatch = postRes.data.match(/showMsg\(\s*"([^"]+)"\s*\)/) || postRes.data.match(/showMsg\(\s*'([^']+)'\s*\)/);
        if (showMsgMatch) {
          const msgId = showMsgMatch[1];
          const errorMessages = {
            errorUserName: "The user account you entered is incorrect.",
            emptyUserName: "Please fill in your user account number.",
            emptyPassword: "Please fill in the login password.",
            emptyVerifyCode: "Please fill in the verification code.",
            errorPassowrdTooLong: "Logon password cannot exceed 100 characters.",
            errorNamePassowrd: "The account or password you filled in is incorrect.",
            errorVerifyCode: "The validation code you filled in is incorrect.",
            errorUserRole: "Your user account does not have administrator status.",
            errorLogonTimeout: "Your user account logon timeout.",
            frequent: "You logged in too frequently.",
            errorBlockIPErr: "Your IP has been temporarily blocked.",
            errorBindIP: "Your administrative account has been bound to a specified IP address.",
            errorNullity: "Your account has been banned.",
            errorAuthParam: "Unexpected permission parameter.",
            overtime: "Session timeout.",
            errUser: "You are logged out because another account has logged in."
          };
          
          const errMsg = errorMessages[msgId] || `Login failed with error code: ${msgId}`;
          if (msgId === 'errorVerifyCode' && attempts < maxLoginAttempts) {
            console.warn(`[GameOrchestrator] Incorrect CAPTCHA code "${capCode}" submitted to ${gameLabel}. Retrying...`);
            continue;
          }
          throw new Error(`${gameLabel} login failed: ${errMsg}`);
        }

        if (postRes.data.includes('default.aspx?errtype=')) {
          throw new Error(`${gameLabel} login failed: Session timeout or error during login postback.`);
        }

        console.log(`[GameOrchestrator] ${gameLabel} automatic login successful!`);

        // Extract potentially updated session cookie from headers
        const setCookieHeaders = postRes.headers['set-cookie'] || [];
        let authenticatedSessionId = sessionId;
        for (const cookieStr of setCookieHeaders) {
          if (cookieStr.startsWith('ASP.NET_SessionId=')) {
            authenticatedSessionId = cookieStr.split(';')[0];
            break;
          }
        }

        // Save back to DB with 4 hour expiry
        credential.token = authenticatedSessionId;
        credential.tokenExpiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000); // 4 hours
        credential.status = 'active';
        await credential.save();

        return authenticatedSessionId;
      } catch (err) {
        if (attempts < maxLoginAttempts) {
          console.warn(`[GameOrchestrator] ${gameLabel} login attempt ${attempts} failed: ${err.message}. Retrying...`);
          continue;
        }
        throw err;
      }
    }
    throw new Error(`Failed to authenticate with ${gameLabel} after ${maxLoginAttempts} attempts.`);
  }

  /**
   * Resolves dynamic IDs (UserID & GameID/ExternalID) for an Orion Stars player account by search.
   */
  static async resolveOrionPlayerIds(credential, username) {
    const baseUrl = credential.apiBaseUrl || 'https://orionstars.vip:8781';
    const querystring = require('querystring');
    let attempts = 0;
    while (attempts < 2) {
      attempts++;
      try {
        const config = await this.getOrionRequestConfig(credential);

        // 1. GET AccountsList.aspx to extract the form viewstate
        const getRes = await axios.get(`${baseUrl}/Module/AccountManager/AccountsList.aspx?786`, config);
        this.checkOrionResponseSession(getRes);
        const vsData = this.extractOrionViewState(getRes.data);

        // 2. POST to search for the username
        const searchPayload = {
          __EVENTTARGET: 'ctl16',
          __EVENTARGUMENT: '',
          __VIEWSTATE: vsData.viewstate,
          __VIEWSTATEGENERATOR: vsData.generator,
          __EVENTVALIDATION: vsData.validation,
          txtSearch: username,
          ShowHideAccount: '1'
        };

        const searchRes = await axios.post(`${baseUrl}/Module/AccountManager/AccountsList.aspx?786`, querystring.stringify(searchPayload), config);
        this.checkOrionResponseSession(searchRes);
        
        // Parse updateSelect('UserID,GameID')
        const updateSelectMatch = searchRes.data.match(/updateSelect\(\s*'([^']+)'\)/);
        if (!updateSelectMatch) {
          throw new Error(`Player '${username}' not found on Orion Stars. Verify session cookie validity.`);
        }

        const [userId, gameId] = updateSelectMatch[1].split(',');
        return { userId, gameId };
      } catch (err) {
        if (err.message.includes("session has expired") && attempts < 2) {
          console.warn("[GameOrchestrator] Orion Stars session expired during player resolve. Clearing token and retrying...");
          credential.token = null;
          credential.tokenExpiresAt = null;
          await credential.save();
          continue;
        }
        throw err;
      }
    }
  }

  /**
   * Helper to perform recharge or redeem on Orion Stars using the cookie session.
   */
  static async executeOrionTransaction(gameName, username, index, amount) {
    const credential = await this.getCredential(gameName);
    if (!credential) {
      throw new Error(`Credentials not found for ${gameName}.`);
    }

    const baseUrl = credential.apiBaseUrl || 'https://orionstars.vip:8781';
    const querystring = require('querystring');
    let attempts = 0;
    while (attempts < 2) {
      attempts++;
      try {
        const config = await this.getOrionRequestConfig(credential);

        // 1. Resolve userId and gameId (lookup cached in DB first)
        const GameAccount = require('../models/GameAccount');
        const cachedAccount = await GameAccount.findOne({ gameName, username });
        let userId = cachedAccount?.orionInternalId;
        let gameId = cachedAccount?.externalId;

        if (!userId || !gameId) {
          console.log(`[GameOrchestrator] Searching for ${gameName} player ${username} to prepare transaction... (Attempt ${attempts}/2)`);
          const details = await this.resolveOrionPlayerIds(credential, username);
          userId = details.userId;
          gameId = details.gameId;

          if (cachedAccount) {
            cachedAccount.orionInternalId = userId;
            cachedAccount.externalId = gameId;
            await cachedAccount.save();
          }
        }

        // 2. Fetch transaction redirect URL from AccountsList.aspx
        // We need the viewstate from the search response to trigger the dialog redirect postback
        console.log(`[GameOrchestrator] Fetching redirect viewstate...`);
        const getRes = await axios.get(`${baseUrl}/Module/AccountManager/AccountsList.aspx?786`, config);
        this.checkOrionResponseSession(getRes);
        const vsData = this.extractOrionViewState(getRes.data);

        const redirectPayload = {
          tourl: String(index),
          getpassuid: String(userId),
          getpassgid: String(gameId),
          __VIEWSTATE: vsData.viewstate,
          __VIEWSTATEGENERATOR: vsData.generator,
          __EVENTVALIDATION: vsData.validation
        };

        console.log(`[GameOrchestrator] Posting to obtain transaction popup URL...`);
        const redirectRes = await axios.post(`${baseUrl}/Module/AccountManager/AccountsList.aspx`, querystring.stringify(redirectPayload), config);
        this.checkOrionResponseSession(redirectRes);
        
        // The response is a string like "/Module/AccountManager/GrantTreasure.aspx?param=HEX_STRING|"
        let redirectUrlRaw = redirectRes.data.split('|')[0];
        if (!redirectUrlRaw || (!redirectUrlRaw.startsWith('/Module/') && !redirectUrlRaw.startsWith('Module/'))) {
          throw new Error(`Failed to get transaction page path. Response: ${redirectRes.data}`);
        }
        if (!redirectUrlRaw.startsWith('/')) {
          redirectUrlRaw = '/' + redirectUrlRaw;
        }

        const transactionUrl = `${baseUrl}${redirectUrlRaw}`;
        console.log(`[GameOrchestrator] Transaction URL resolved: ${transactionUrl}`);

        // 3. GET the transaction page to extract form viewstates
        const pageRes = await axios.get(transactionUrl, config);
        this.checkOrionResponseSession(pageRes);
        const pageVs = this.extractOrionViewState(pageRes.data);

        // 4. POST the transaction amount
        const transactionPayload = {
          __EVENTTARGET: 'Button1',
          __EVENTARGUMENT: '',
          __VIEWSTATE: pageVs.viewstate,
          __VIEWSTATEGENERATOR: pageVs.generator,
          __EVENTVALIDATION: pageVs.validation,
          txtAddGold: String(amount),
          txtReason: ''
        };

        console.log(`[GameOrchestrator] Submitting transaction postback for amount ${amount}...`);
        const postRes = await axios.post(transactionUrl, querystring.stringify(transactionPayload), config);
        this.checkOrionResponseSession(postRes);

        // The page's static JS boilerplate (the showAlter function definition itself:
        // `if (tipMsg == "Confirmed successful")`) always contains the word "success",
        // on every response regardless of outcome. A plain substring search on the whole
        // page is therefore a false positive every time. We extract the actual message
        // the server invoked showAlter/alert with and check that instead.
        const resultMatch = postRes.data.match(/showAlter\(['"]([^'"]+)['"]/) || postRes.data.match(/\balert\(['"]([^'"]+)['"]\)/);
        const resultMessage = resultMatch ? resultMatch[1].trim() : '';
        const isSuccess = /confirmed successful/i.test(resultMessage) || (!resultMatch && postRes.data.includes('成功'));

        if (!isSuccess) {
          if (/surplus money is insufficient/i.test(resultMessage)) {
            throw new Error('An error occurred. Please contact support.');
          }
          throw new Error(resultMessage || "Transaction postback rejected by Orion Stars server. Verify session cookie validity.");
        }

        console.log(`[GameOrchestrator] Orion Stars transaction completed successfully!`);
        return true;
      } catch (error) {
        if (error.message.includes("session has expired") && attempts < 2) {
          console.warn("[GameOrchestrator] Orion Stars session expired during transaction execution. Clearing token and retrying...");
          credential.token = null;
          credential.tokenExpiresAt = null;
          await credential.save();
          continue;
        }
        console.error(`[GameOrchestrator] Orion Stars transaction failed:`, error.message);
        throw error;
      }
    }
  }

  /**
   * Generates GameVault-compliant global parameters (agent_id, timestamp, token).
   * token = MD5(agent_id:timestamp:secret_key)
   */
  static getGameVaultAuthParams(credential) {
    const agent_id = credential.gameId;
    const secret_key = credential.loginPassword;
    const timestamp = Math.floor(Date.now() / 1000);
    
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
  static getEgameHeaders(token = null, timeMs = null, baseUrl = null) {
    // v2 sites (see EGAME_V2_ENCRYPTION_GAMES) are hit directly on their own
    // branded domain rather than via a shared pko.egame99.club admin
    // frontend, so a real browser's Origin/Referer/sec-fetch-site for them
    // is same-origin against their own baseUrl, not the generic values
    // below -- matches the real captured request exactly.
    const headers = baseUrl ? {
      'accept': 'application/json, text/plain, */*',
      'accept-language': 'en-GB,en-US;q=0.9,en;q=0.8',
      'content-type': 'application/json;charset=UTF-8',
      'origin': baseUrl,
      'referer': `${baseUrl}/`,
      'sec-ch-ua': '"Chromium";v="148", "Google Chrome";v="148", "Not/A)Brand";v="99"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"macOS"',
      'sec-fetch-dest': 'empty',
      'sec-fetch-mode': 'cors',
      'sec-fetch-site': 'same-origin',
      'sec-fetch-storage-access': 'active',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
      'x-fingerprint': '8ac07f405cae26e9d32738fe056b9174'
    } : {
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

  // Some Egame-family deployments (confirmed on Dragon Fury) run a newer
  // build of the same white-label platform that wraps every non-exempt
  // request body in an additional RSA+AES envelope on top of the existing
  // per-field AES scheme above -- reverse-engineered directly from that
  // site's own JS bundle (app.js's axios interceptor): the client generates
  // a random 16-char AES key per request, AES-128-ECB/Pkcs7-encrypts the
  // signed payload (flattened to a sorted "k=v&k2=v2" query string first)
  // as the raw request body (Content-Type: text/plain), and sends the AES
  // key itself RSA/PKCS1-encrypted with the site's public key (served at
  // /config.js, different per white-label brand) via an X-Encrypt-Key
  // header, with X-Encrypt-Version: web alongside it. The response comes
  // back encrypted with that same AES key. ultra_thunder and
  // royal_treasure were added on the operator's word that each is "the
  // same as Dragon Fury" -- neither was independently re-verified against
  // its own JS bundle the way Dragon Fury was, so re-check there first if
  // either turns out not to be exact.
  // Gated per-game since other Egame-family sites may still be on the
  // older (plain JSON) protocol this
  // class already implements -- untested, so not assumed.
  static EGAME_V2_ENCRYPTION_GAMES = ['dragon_fury', 'ultra_thunder', 'royal_treasure'];

  static _egameRsaKeyCache = new Map(); // baseUrl -> { key, fetchedAt }

  static async getEgameRsaPublicKey(baseUrl) {
    const cached = this._egameRsaKeyCache.get(baseUrl);
    if (cached && Date.now() - cached.fetchedAt < 10 * 60 * 1000) return cached.key;

    const res = await axios.get(`${baseUrl}/config.js?time=${Date.now()}`, {
      timeout: 10000,
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36' }
    });
    const match = String(res.data).match(/RSA_PUBLIC_KEY:\s*"([^"]+)"/);
    if (!match) throw new Error(`Could not locate RSA_PUBLIC_KEY in ${baseUrl}/config.js`);
    const key = match[1].replace(/\\n/g, '\n');
    this._egameRsaKeyCache.set(baseUrl, { key, fetchedAt: Date.now() });
    return key;
  }

  static rsaEncryptEgameKey(keyString, publicKeyPem) {
    const buf = crypto.publicEncrypt(
      { key: publicKeyPem, padding: crypto.constants.RSA_PKCS1_PADDING },
      Buffer.from(String(keyString), 'utf8')
    );
    return buf.toString('base64');
  }

  // Must be exactly 16 ASCII (1 UTF-8 byte each) characters -- the site's
  // own key-prep step hard-rejects anything else (AES-128 requires a
  // 16-byte key).
  static generateEgameRandomKey() {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const bytes = crypto.randomBytes(16);
    let out = '';
    for (let i = 0; i < 16; i++) out += alphabet[bytes[i] & 63];
    return out;
  }

  static buildEgameEncryptQueryString(obj) {
    return Object.keys(obj)
      .sort()
      .filter(k => obj[k] !== null && obj[k] !== undefined)
      .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(String(obj[k]))}`)
      .join('&');
  }

  static decryptEgameAES(base64Ciphertext, keyString) {
    const key = Buffer.from(keyString, 'utf8');
    const decipher = crypto.createDecipheriv('aes-128-ecb', key, null);
    decipher.setAutoPadding(true);
    let decrypted = decipher.update(String(base64Ciphertext).trim(), 'base64', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  /**
   * Sends a signed Egame-family payload to `url` and returns the parsed
   * response body, transparently handling the v2 RSA+AES envelope for
   * EGAME_V2_ENCRYPTION_GAMES and falling back to the existing plain-JSON
   * protocol for every other Egame-family game. `headers` should already
   * carry whatever getEgameHeaders() produced (x-token/x-time/x-timezone
   * included, if applicable) -- this only adds/overrides what the chosen
   * protocol needs on top.
   */
  static async postEgameRequest(gameName, baseUrl, url, signedPayload, headers, timeout = 10000) {
    if (!this.EGAME_V2_ENCRYPTION_GAMES.includes(gameName)) {
      const response = await axios.post(url, signedPayload, { headers, timeout });
      return response.data || {};
    }

    const publicKey = await this.getEgameRsaPublicKey(baseUrl);
    const aesKey = this.generateEgameRandomKey();
    const queryString = this.buildEgameEncryptQueryString(signedPayload);
    const body = this.encryptEgameAES(queryString, aesKey);
    const v2Headers = {
      ...headers,
      'content-type': 'text/plain;charset=UTF-8',
      'x-encrypt-version': 'web',
      'x-encrypt-key': this.rsaEncryptEgameKey(aesKey, publicKey)
    };

    const response = await axios.post(url, body, { headers: v2Headers, timeout });
    if (response.data && typeof response.data === 'object') return response.data;
    try {
      return JSON.parse(this.decryptEgameAES(response.data, aesKey));
    } catch (e) {
      throw new Error(`Failed to decrypt ${gameName} response: ${e.message}`);
    }
  }

  /**
   * Generates Axios request config for Egame API requests.
   */
  static getEgameRequestConfig(headers, timeout = 10000) {
    return { headers, timeout };
  }

  /**
   * Fetches the Egame-family agent panel's current available score/credit.
   */
  static async getEgameCurrentScore(credential, token) {
    const baseUrl = credential.apiBaseUrl || 'https://papi.egame99.vip';
    const salt = "#s3LEA3RpR6PNmbWtuBCPn!4gS2DNM44";
    const stime = Math.floor(Date.now() / 1000);
    const payload = { token, stime };
    payload.sign = this.signEgamePayload(payload, salt);
    const timeMs = Date.now();
    const isV2 = this.EGAME_V2_ENCRYPTION_GAMES.includes(credential.gameName);
    const headers = this.getEgameHeaders(token, timeMs, isV2 ? baseUrl : null);

    const resData = await this.postEgameRequest(credential.gameName, baseUrl, `${baseUrl}/api/user/CurScore`, payload, headers);
    if (resData.code !== 20000) {
      throw new Error(resData.message || `Failed to fetch current panel score (code: ${resData.code})`);
    }
    return Number(resData.LimitNum || 0);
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
    const requestConfig = {
      headers: {
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36'
      }
    };
    const response = await axios.post(url, formData, requestConfig);

    const resData = response.data || {};
    if ((resData.code === 0 || resData.msg === 'Success') && resData.data && resData.data.user_id) {
      return String(resData.data.user_id);
    }
    throw new Error(resData.msg || `Failed to fetch player ID (code: ${resData.code})`);
  }

  /**
   * Fetches the agent's own live credit balance on the vendor panel (how
   * much is left to recharge players with). Dispatches per game family --
   * GameVault-family (game_vault, vegas_sweep, juwa, juwa_2) and
   * GameRoom-family (game_room, cash_machine) have different vendor APIs
   * for this. Everything else isn't integrated yet.
   */
  static async getAgentBalance(gameName) {
    if (GAMEVAULT_COMPATIBLE_GAMES.includes(gameName)) {
      return this.getGameVaultAgentBalance(gameName);
    }
    if (GAMEROOM_COMPATIBLE_GAMES.includes(gameName)) {
      return this.getGameRoomAgentBalance(gameName);
    }
    if (EGAME_COMPATIBLE_GAMES.includes(gameName)) {
      return this.getEgameAgentBalance(gameName);
    }
    if (DCAT_COMPATIBLE_GAMES.includes(gameName)) {
      return this.getDcatAgentBalance(gameName);
    }
    if (ASPX_COMPATIBLE_GAMES.includes(gameName)) {
      return this.getAspxAgentBalance(gameName);
    }
    if (ORION_COMPATIBLE_GAMES.includes(gameName)) {
      return this.getOrionAgentBalance(gameName);
    }
    throw new Error(`Agent balance lookup is not yet supported for '${gameName}'.`);
  }

  static async getGameVaultAgentBalance(gameName) {
    const credential = await this.getCredential(gameName);
    if (!credential) {
      throw new Error(`API credentials (GameCredential) not found in database for ${gameName}.`);
    }

    const fallbackUrl = gameName === 'vegas_sweep'
      ? 'https://agent.lasvegassweeps.com'
      : (['juwa', 'juwa_2'].includes(gameName)
        ? 'https://agent.juwa999.com'
        : 'https://agent.gamevault999.com');
    const baseUrl = credential.apiBaseUrl || fallbackUrl;
    const url = `${baseUrl}/api/external/agentBalance`;
    const authParams = this.getGameVaultAuthParams(credential);

    const formData = new FormData();
    formData.append('agent_id', authParams.agent_id);
    formData.append('timestamp', authParams.timestamp);
    formData.append('token', authParams.token);

    console.log(`[GameOrchestrator] Querying agent balance for ${gameName}...`);
    const requestConfig = {
      headers: {
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36'
      },
      timeout: 15000
    };
    const response = await axios.post(url, formData, requestConfig);

    const resData = response.data || {};
    if ((resData.code === 0 || resData.msg === 'Success') && resData.data && resData.data.agent_balance !== undefined) {
      return Number(resData.data.agent_balance);
    }
    throw new Error(resData.msg || `Failed to fetch agent balance (code: ${resData.code})`);
  }

  static async getGameRoomAgentBalance(gameName) {
    const credential = await this.getCredential(gameName);
    if (!credential) {
      throw new Error(`API credentials (GameCredential) not found in database for ${gameName}.`);
    }

    let token = await this.getValidToken(credential);
    const defaultUrl = gameName === 'cash_machine' ? 'https://agentserver.cashmachine777.com' : 'https://agentserver1.gameroom777.com';
    const baseUrl = credential.apiBaseUrl || defaultUrl;
    const url = `${baseUrl}/api/agent/getMoney`;

    let attempts = 0;
    const maxAttempts = 2;
    while (true) {
      attempts++;
      console.log(`[GameOrchestrator] Querying agent balance for ${gameName}... (Attempt ${attempts}/${maxAttempts})`);
      const response = await axios.post(url, {}, {
        headers: {
          'Accept': 'application/json, text/javascript, */*; q=0.01',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
          'Authorization': `Bearer ${token}`,
          'Origin': baseUrl,
          'Referer': `${baseUrl}/admin/player/recharge`
        },
        timeout: 15000
      });

      const resData = response.data || {};
      if (resData.status_code === 200 && resData.data !== undefined) {
        return Number(resData.data);
      }

      // Same token-invalidation signal used by every other GameRoom flow
      // (e.g. fetchExternalUserDetails above) -- getValidToken() only trusts
      // its own cached expiry, so a session the vendor killed early still
      // looks "valid" locally until an actual request like this one fails.
      const isTokenError = resData.status_code === 401 || resData.message?.includes('token');
      if (isTokenError && attempts < maxAttempts) {
        console.warn(`[GameOrchestrator] ${gameName} agent balance lookup hit an invalidated session. Renewing token and retrying...`);
        credential.token = null;
        credential.tokenExpiresAt = null;
        await credential.save();
        token = await this.getValidToken(credential);
        continue;
      }
      throw new Error(resData.message || `Failed to fetch agent balance (status_code: ${resData.status_code})`);
    }
  }

  static async getEgameAgentBalance(gameName) {
    const credential = await this.getCredential(gameName);
    if (!credential) {
      throw new Error(`API credentials (GameCredential) not found in database for ${gameName}.`);
    }

    console.log(`[GameOrchestrator] Querying agent balance for ${gameName}...`);
    let token = await this.getValidToken(credential);
    let attempts = 0;
    const maxAttempts = 2;
    while (true) {
      attempts++;
      try {
        return await this.getEgameCurrentScore(credential, token);
      } catch (error) {
        // getValidToken() only trusts its own cached expiry -- the vendor can
        // invalidate the session early (actual expiry, or another device
        // logging in) and this call is the first sign of it. Same
        // "没有权限"/token-invalid detection + relogin-and-retry already used
        // by every other Egame-family flow (e.g. account creation above).
        const isTokenError = error.message && (
          error.message.includes('token invalid') ||
          error.message.includes('其它设备登录') ||
          error.message.includes('没有权限')
        );
        if (isTokenError && attempts < maxAttempts) {
          console.warn(`[GameOrchestrator] ${gameName} agent balance lookup hit an invalidated session (${error.message}). Renewing token and retrying...`);
          credential.token = null;
          credential.tokenExpiresAt = null;
          await credential.save();
          token = await this.loginExternalGame(credential);
          continue;
        }
        throw error;
      }
    }
  }

  static async getOrionAgentBalance(gameName) {
    const credential = await this.getCredential(gameName);
    if (!credential) {
      throw new Error(`API credentials (GameCredential) not found in database for ${gameName}.`);
    }

    console.log(`[GameOrchestrator] Querying agent balance for ${gameName}...`);
    let attempts = 0;
    while (attempts < 2) {
      attempts++;
      try {
        const baseUrl = credential.apiBaseUrl || 'https://orionstars.vip:8781';
        const config = await this.getOrionRequestConfig(credential);
        // The agent's own balance is embedded directly in this page's HTML,
        // injected as a trailing script tag: updateBalance("Balance:495");
        const res = await axios.get(`${baseUrl}/Module/AccountManager/AccountsList.aspx?786`, config);
        this.checkOrionResponseSession(res);

        const balanceMatch = res.data.match(/updateBalance\("Balance:([\d.]+)"\)/);
        if (!balanceMatch) {
          throw new Error("Could not locate agent balance on Orion Stars account list page.");
        }
        return Number(balanceMatch[1]);
      } catch (err) {
        if (err.message.includes("session has expired") && attempts < 2) {
          console.warn("[GameOrchestrator] Orion Stars session expired during balance lookup. Clearing token and retrying...");
          credential.token = null;
          credential.tokenExpiresAt = null;
          await credential.save();
          continue;
        }
        throw err;
      }
    }
  }

  static isAgentBalanceSupported(gameName) {
    return GAMEVAULT_COMPATIBLE_GAMES.includes(gameName) || GAMEROOM_COMPATIBLE_GAMES.includes(gameName) || EGAME_COMPATIBLE_GAMES.includes(gameName) || DCAT_COMPATIBLE_GAMES.includes(gameName) || ASPX_COMPATIBLE_GAMES.includes(gameName) || ORION_COMPATIBLE_GAMES.includes(gameName);
  }

  // GET /admin/refresh_score -- no JSON wrapper, just the live agent
  // balance as a bare numeric string (HTTP 200). Confirmed live: recharging
  // a player $1 moved this from 500 to 499, and it returned to 500 after
  // redeeming that back.
  static async getDcatAgentBalance(gameName) {
    const credential = await this.getCredential(gameName);
    if (!credential) {
      throw new Error(`API credentials (GameCredential) not found in database for ${gameName}.`);
    }
    const baseUrl = credential.apiBaseUrl || 'https://agent.yolo777.game';

    let attempts = 0;
    const maxAttempts = 2;
    while (true) {
      attempts++;
      const session = await this.getDcatSession(credential);
      console.log(`[GameOrchestrator] Querying agent balance for ${gameName}... (Attempt ${attempts}/${maxAttempts})`);
      const res = await axios.get(`${baseUrl}/admin/refresh_score`, {
        headers: { 'User-Agent': this.getDcatUserAgent(), 'Cookie': session.cookie, 'X-Requested-With': 'XMLHttpRequest' },
        timeout: 20000
      });

      const value = Number(String(res.data).trim());
      if (!isNaN(value)) {
        return value;
      }

      // getDcatSession() only trusts its own cached expiry -- a bare,
      // non-numeric response here (typically the login page's HTML, if the
      // vendor killed the session early) is the real-world signal that it
      // was wrong. Force a fresh login and retry once before giving up.
      if (attempts < maxAttempts) {
        console.warn(`[GameOrchestrator] ${gameName} agent balance lookup got a non-numeric response (likely an invalidated session). Renewing session and retrying...`);
        credential.token = null;
        credential.tokenExpiresAt = null;
        await credential.save();
        continue;
      }
      throw new Error(`Unexpected refresh_score response for ${gameName}: ${String(res.data).slice(0, 100)}`);
    }
  }

  static getDcatUserAgent() {
    return 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36';
  }

  static getAspxUserAgent() {
    return 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36';
  }

  /**
   * Logs into a classic ASP.NET agent panel (cookie-only session, no CSRF
   * header -- the login response itself sets the real auth cookie). Cached
   * on the credential the same way every other family does. No explicit
   * cookie expiry was set by the server, so this uses a conservative 15
   * minute TTL (typical ASP.NET session default) rather than assuming a
   * long-lived session like the other families confirmed.
   */
  static async getAspxSession(credential) {
    if (credential.token && credential.tokenExpiresAt && new Date() < new Date(credential.tokenExpiresAt)) {
      return credential.token;
    }

    const querystring = require('querystring');
    const baseUrl = credential.apiBaseUrl || 'https://agent.bluedragon777.com';
    const UA = this.getAspxUserAgent();

    console.log(`[GameOrchestrator] Logging in to ${credential.gameName} (ASP.NET)...`);
    const getRes = await axios.get(`${baseUrl}/`, { headers: { 'User-Agent': UA }, timeout: 20000 });
    const initialCookies = (getRes.headers['set-cookie'] || []).map(c => c.split(';')[0]).join('; ');

    const loginRes = await axios.post(`${baseUrl}/ashx/login/Login.ashx`,
      querystring.stringify({ action: 'login', userName: credential.loginUsername, passWd: credential.loginPassword }),
      {
        headers: {
          'User-Agent': UA,
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'Cookie': initialCookies,
          'X-Requested-With': 'XMLHttpRequest',
          'Referer': `${baseUrl}/`
        },
        timeout: 20000,
        validateStatus: () => true
      });

    if (!loginRes.data || loginRes.data.success !== true) {
      throw new Error(loginRes.data?.msg || `${credential.gameName} login failed.`);
    }

    const cookieMap = Object.fromEntries(initialCookies.split('; ').filter(Boolean).map(c => {
      const i = c.indexOf('=');
      return [c.slice(0, i), c.slice(i + 1)];
    }));
    (loginRes.headers['set-cookie'] || []).forEach(c => {
      const pair = c.split(';')[0];
      const i = pair.indexOf('=');
      cookieMap[pair.slice(0, i)] = pair.slice(i + 1);
    });
    const cookie = Object.entries(cookieMap).map(([k, v]) => `${k}=${v}`).join('; ');

    credential.token = cookie;
    credential.tokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await credential.save();
    console.log(`[GameOrchestrator] ${credential.gameName} session established and cached.`);
    return cookie;
  }

  // Every mutating action on this platform needs a fresh one-time
  // "snd"/"tid" token pair minted by GET-ing that action's own .aspx page
  // first -- there's no single reusable CSRF token like dcat-admin's.
  static async getAspxPageTokens(baseUrl, cookie, path) {
    const res = await axios.get(`${baseUrl}${path}`, {
      headers: { 'User-Agent': this.getAspxUserAgent(), 'Cookie': cookie, 'Referer': `${baseUrl}/Work/com_AccountList.aspx` },
      timeout: 20000
    });
    const html = String(res.data);
    const snd = html.match(/_txt_snd="([^"]+)"/)?.[1];
    const tid = html.match(/_txt_tm="([^"]+)"/)?.[1];
    if (!snd || !tid) {
      throw new Error(`Could not find action tokens on ${path}.`);
    }
    return { html, snd, tid };
  }

  static async fetchExternalUserDetailsAspx(credential, username) {
    const querystring = require('querystring');
    const baseUrl = credential.apiBaseUrl || 'https://agent.bluedragon777.com';
    const cookie = await this.getAspxSession(credential);

    const res = await axios.post(`${baseUrl}/ashx/getData/AccountList.ashx`,
      querystring.stringify({ action: 'playerList', userName: credential.loginUsername, key: username, pageIndex: 1, pageSize: 20, CurDateTime: new Date().toISOString() }),
      {
        headers: { 'User-Agent': this.getAspxUserAgent(), 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'Cookie': cookie, 'X-Requested-With': 'XMLHttpRequest', 'Referer': `${baseUrl}/Work/com_AccountList.aspx` },
        timeout: 20000
      });

    const player = res.data?.results?.find(r => r.Account === username);
    if (!player) {
      throw new Error(`Player ${username} not found on ${credential.gameName}.`);
    }
    return { user_id: player.Account, balance: Number(player.ScoreNum) || 0, name: player.Name, tel: player.Tel, memo: player.Redme };
  }

  static async createExternalAccountAspx(credential, requestedUsername, requestedPassword) {
    const querystring = require('querystring');
    const baseUrl = credential.apiBaseUrl || 'https://agent.bluedragon777.com';
    const cookie = await this.getAspxSession(credential);

    const { html, snd, tid } = await this.getAspxPageTokens(baseUrl, cookie, `/Work/com_AddPlayer.aspx?sid=${credential.loginUsername}&action=addPlayer&tid=${Date.now()}`);
    const reservedUsername = html.match(/id="s_playerID"[^>]*>([^<]+)</)?.[1];
    const reservationTicket = html.match(/getElementById\("ctl00_page_content_txt_hd"\)\.value="([^"]+)"/)?.[1];
    if (!reservedUsername || !reservationTicket) {
      throw new Error(`Could not reserve a player ID on ${credential.gameName}.`);
    }

    console.log(`[GameOrchestrator] Requesting ${credential.gameName} account creation (reserved ${reservedUsername})...`);
    const res = await axios.post(`${baseUrl}/ashx/account/account.ashx`,
      querystring.stringify({
        action: 'addUser', agent: credential.loginUsername, userName: reservationTicket,
        PassWd: requestedPassword, Name: requestedUsername, Tel: '0000000000', Memo: '',
        UserType: '1', tid, snd, CurDateTime: Date.now()
      }),
      {
        headers: { 'User-Agent': this.getAspxUserAgent(), 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'Cookie': cookie, 'X-Requested-With': 'XMLHttpRequest', 'Referer': `${baseUrl}/Work/com_AddPlayer.aspx` },
        timeout: 20000,
        validateStatus: () => true
      });

    if (!res.data || res.data.success !== true) {
      const msg = res.data?.msg || `${credential.gameName} account creation failed.`;
      if (/already|exists|taken/i.test(msg)) {
        throw new Error(`Username already exists on the ${credential.gameName} server.`);
      }
      throw new Error(msg);
    }

    // This platform assigns its own username -- `reservedUsername` is the
    // real login, not whatever was requested.
    return { username: reservedUsername, password: requestedPassword, externalId: reservedUsername };
  }

  static async resetExternalPasswordAspx(credential, username, newPassword) {
    const querystring = require('querystring');
    const baseUrl = credential.apiBaseUrl || 'https://agent.bluedragon777.com';
    const cookie = await this.getAspxSession(credential);

    // editUser resends the whole profile, not just the password -- fetch
    // the current Name/Tel/Memo first so they don't get blanked out.
    const current = await this.fetchExternalUserDetailsAspx(credential, username);
    const { snd, tid } = await this.getAspxPageTokens(baseUrl, cookie, `/Work/com_EditUser.aspx?sid=${username}&tid=${Date.now()}`);

    console.log(`[GameOrchestrator] Resetting ${credential.gameName} password for ${username}...`);
    const res = await axios.post(`${baseUrl}/ashx/account/account.ashx`,
      querystring.stringify({
        action: 'editUser', agent: credential.loginUsername, userName: username, flag: 0,
        PassWd: newPassword, Name: current.name || username, Tel: current.tel || '0000000000', Memo: current.memo === 'N/A' ? '' : (current.memo || ''),
        tid, snd, CurDateTime: Date.now()
      }),
      {
        headers: { 'User-Agent': this.getAspxUserAgent(), 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'Cookie': cookie, 'X-Requested-With': 'XMLHttpRequest', 'Referer': `${baseUrl}/Work/com_EditUser.aspx` },
        timeout: 20000,
        validateStatus: () => true
      });

    if (!res.data || res.data.success !== true) {
      throw new Error(res.data?.msg || `${credential.gameName} password reset failed.`);
    }
    return true;
  }

  // The page's own CurDateTime is NOT a timestamp -- it's rand(), a small
  // integer up to 10,000,000 (Math.ceil(1e7*Math.random())). Sending
  // Date.now() there instead (a 13-digit number) was the actual bug behind
  // the earlier "no this account" failures confirmed live -- once this,
  // the Origin header, and an exact-matching Referer (same query string as
  // the GET that minted the tokens) are all present, a fresh account
  // recharges successfully (confirmed against a real captured browser
  // request). Recharge is a positive scoreNum, redeem a negative one --
  // same endpoint either way.
  static getAspxRand() {
    return Math.ceil(1e7 * Math.random());
  }

  static async rechargeOrRedeemScoreAspx(credential, username, signedAmount) {
    const querystring = require('querystring');
    const baseUrl = credential.apiBaseUrl || 'https://agent.bluedragon777.com';
    const action = signedAmount >= 0 ? 'recharge' : 'withdraw';

    // A player created moments ago genuinely isn't recognized by this
    // endpoint yet for a brief window (confirmed live: an attempt
    // immediately after creation fails with "no this account", the exact
    // same request 2s later on the exact same account succeeds) -- so a
    // short retry-with-backoff here is a real fix, not papering over a
    // request bug.
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const cookie = await this.getAspxSession(credential);
      const setScorePath = `/Work/com_SetScore.aspx?sid=${username}&action=setServerScore&tid=${Date.now()}`;
      const { html, snd, tid } = await this.getAspxPageTokens(baseUrl, cookie, setScorePath);
      const maxValue = parseFloat(html.match(/var maxValue="([^"]+)"/)?.[1] || '0').toFixed(2);

      console.log(`[GameOrchestrator] Sending live ${credential.gameName} ${action} for ${username} ($${signedAmount})... (Attempt ${attempt}/${maxAttempts})`);
      const res = await axios.post(`${baseUrl}/ashx/account/setScore.ashx`,
        querystring.stringify({ action: 'setServerScore', scoreNum: String(signedAmount), MaxNum: maxValue, userName: username, tid, snd, CurDateTime: this.getAspxRand() }),
        {
          headers: {
            'User-Agent': this.getAspxUserAgent(),
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'Cookie': cookie,
            'X-Requested-With': 'XMLHttpRequest',
            'Origin': baseUrl,
            'Referer': `${baseUrl}${setScorePath}`,
            'Accept': 'application/json, text/javascript, */*; q=0.01'
          },
          timeout: 20000,
          validateStatus: () => true
        });

      if (res.data?.success === true) {
        return true;
      }

      const isTransientNotFound = /no this account/i.test(res.data?.msg || '');
      if (isTransientNotFound && attempt < maxAttempts) {
        console.warn(`[GameOrchestrator] ${credential.gameName} ${action} reported "${res.data?.msg}" -- likely still propagating a recent account change, retrying in 2s...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
        continue;
      }

      throw new Error(res.data?.msg || `${credential.gameName} ${action} failed.`);
    }
  }

  static async getAspxAgentBalance(gameName) {
    const credential = await this.getCredential(gameName);
    if (!credential) {
      throw new Error(`API credentials (GameCredential) not found in database for ${gameName}.`);
    }
    const querystring = require('querystring');
    const baseUrl = credential.apiBaseUrl || 'https://agent.bluedragon777.com';

    let attempts = 0;
    const maxAttempts = 2;
    while (true) {
      attempts++;
      const cookie = await this.getAspxSession(credential);
      console.log(`[GameOrchestrator] Querying agent balance for ${gameName}... (Attempt ${attempts}/${maxAttempts})`);
      const res = await axios.post(`${baseUrl}/ashx/getData/GetCurrScore.ashx`,
        querystring.stringify({ action: 'GetCurrScore', CurDateTime: Date.now() }),
        {
          headers: { 'User-Agent': this.getAspxUserAgent(), 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'Cookie': cookie, 'X-Requested-With': 'XMLHttpRequest' },
          timeout: 20000
        });

      const value = res.data?.results?.[0]?.LimitNum;
      if (value !== undefined && value !== null && !isNaN(Number(value))) {
        return Number(value);
      }

      // getAspxSession() only trusts its own conservative 15-minute TTL
      // guess -- a missing/unparseable result here (typically the login
      // page, if the real cookie died earlier than that) is the actual
      // signal. Force a fresh login and retry once before giving up.
      if (attempts < maxAttempts) {
        console.warn(`[GameOrchestrator] ${gameName} agent balance lookup got an unexpected response (likely an invalidated session). Renewing session and retrying...`);
        credential.token = null;
        credential.tokenExpiresAt = null;
        await credential.save();
        continue;
      }
      throw new Error(`Unexpected GetCurrScore response for ${gameName}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
  }

  static getDcatHeaders(session) {
    return {
      'User-Agent': this.getDcatUserAgent(),
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'Cookie': session.cookie,
      'X-Requested-With': 'XMLHttpRequest',
      'X-CSRF-TOKEN': session.csrfToken,
      'Accept': 'application/json, text/javascript, */*; q=0.01'
    };
  }

  /**
   * Logs into a dcat-admin agent panel (plain Laravel session login, not a
   * token API) and returns {cookie, csrfToken} for every subsequent AJAX
   * action. Cached on the credential the same way every other family
   * caches its session -- token/tokenExpiresAt -- just storing this pair as
   * JSON instead of a single bearer token, since dcat-admin needs both.
   */
  static async getDcatSession(credential) {
    if (credential.token && credential.tokenExpiresAt && new Date() < new Date(credential.tokenExpiresAt)) {
      try { return JSON.parse(credential.token); } catch { /* fall through to a fresh login */ }
    }

    const querystring = require('querystring');
    const baseUrl = credential.apiBaseUrl || 'https://agent.yolo777.game';
    const UA = this.getDcatUserAgent();

    console.log(`[GameOrchestrator] Logging in to ${credential.gameName} (dcat-admin)...`);
    const getRes = await axios.get(`${baseUrl}/admin`, { headers: { 'User-Agent': UA }, timeout: 20000 });
    const initialCookies = (getRes.headers['set-cookie'] || []).map(c => c.split(';')[0]).join('; ');
    const loginTokenMatch = String(getRes.data).match(/name="_token" value="([^"]+)"/);
    if (!loginTokenMatch) {
      throw new Error(`Could not find login CSRF token for ${credential.gameName}.`);
    }

    const loginRes = await axios.post(`${baseUrl}/admin/auth/login`,
      querystring.stringify({ _token: loginTokenMatch[1], username: credential.loginUsername, password: credential.loginPassword }),
      {
        headers: {
          'User-Agent': UA,
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'Cookie': initialCookies,
          'X-Requested-With': 'XMLHttpRequest',
          'Referer': `${baseUrl}/admin`
        },
        timeout: 20000,
        validateStatus: () => true
      });

    if (!loginRes.data || loginRes.data.status !== true) {
      throw new Error(loginRes.data?.data?.message || loginRes.data?.message || `${credential.gameName} login failed.`);
    }

    // Merge the fresh auth cookies (new session id, rotated XSRF-TOKEN) over
    // the pre-login ones rather than just using one or the other.
    const cookieMap = Object.fromEntries(initialCookies.split('; ').filter(Boolean).map(c => {
      const i = c.indexOf('=');
      return [c.slice(0, i), c.slice(i + 1)];
    }));
    (loginRes.headers['set-cookie'] || []).forEach(c => {
      const pair = c.split(';')[0];
      const i = pair.indexOf('=');
      cookieMap[pair.slice(0, i)] = pair.slice(i + 1);
    });
    const cookie = Object.entries(cookieMap).map(([k, v]) => `${k}=${v}`).join('; ');

    // Every authenticated page embeds this session's live CSRF token (used
    // as X-CSRF-TOKEN on AJAX actions) in its `CreateDcat({"token":"..."})`
    // boot script -- distinct from the one-time login-form _token above,
    // and only available once actually logged in.
    const dashRes = await axios.get(`${baseUrl}/admin/dashboard`, { headers: { 'User-Agent': UA, 'Cookie': cookie }, timeout: 20000 });
    const csrfMatch = String(dashRes.data).match(/"token":"([^"]+)"/);
    if (!csrfMatch) {
      throw new Error(`Could not find session CSRF token for ${credential.gameName}.`);
    }

    const session = { cookie, csrfToken: csrfMatch[1] };
    credential.token = JSON.stringify(session);
    // Matches the Max-Age=7200 (2 hours) the panel's own session cookie declares.
    credential.tokenExpiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    await credential.save();
    console.log(`[GameOrchestrator] ${credential.gameName} session established and cached.`);
    return session;
  }

  // dcat-admin's player-list table has no JSON API -- this pulls the one
  // row matching `username` out of the rendered HTML and reads off the
  // columns confirmed live: UserID, Accounts, NickName, AgentAccount,
  // status, Score (balance), in that order.
  static parseDcatPlayerRow(html, username) {
    const bodyMatch = html.match(/<tbody>([\s\S]*?)<\/tbody>/);
    if (!bodyMatch) return null;
    const rows = bodyMatch[1].split(/<tr\s*>/).slice(1);
    for (const row of rows) {
      const cells = row.split(/<td[^>]*>/).slice(1).map(cell => {
        const text = cell.split('</td>')[0];
        const copyMatch = text.match(/data-content="([^"]*)"/);
        if (copyMatch) return copyMatch[1];
        return text.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
      });
      if (cells[1] === username) {
        return { userId: cells[0], score: Number(cells[5]) || 0 };
      }
    }
    return null;
  }

  static async fetchExternalUserDetailsDcat(credential, username) {
    const baseUrl = credential.apiBaseUrl || 'https://agent.yolo777.game';
    const session = await this.getDcatSession(credential);
    const url = `${baseUrl}/admin/player_list?Accounts=${encodeURIComponent(username)}`;
    const res = await axios.get(url, {
      headers: { 'User-Agent': this.getDcatUserAgent(), 'Cookie': session.cookie, 'X-Requested-With': 'XMLHttpRequest' },
      timeout: 20000
    });
    const row = this.parseDcatPlayerRow(String(res.data), username);
    if (!row) {
      throw new Error(`Player ${username} not found on ${credential.gameName}.`);
    }
    return { user_id: row.userId, balance: row.score };
  }

  static async createExternalAccountDcat(credential, requestedUsername, requestedPassword) {
    const querystring = require('querystring');
    const baseUrl = credential.apiBaseUrl || 'https://agent.yolo777.game';
    const session = await this.getDcatSession(credential);

    const payload = {
      Accounts: requestedUsername, NickName: requestedUsername, Recharge_Amount: '0', LogonPass: requestedPassword,
      ChannelID: '', RegAccounts: '', AgentID: '', InsurePass: '', FaceID: '',
      LastLogonIP: '0.0.0.0', RegisterIP: '0.0.0.0', MemberOrder: '', MemberExp: '',
      RegisterMobile: '', RegisterMachine: '', BindAgentDate: '', Nullity: '1',
      _previous_: `${baseUrl}/admin/player_list`
    };

    console.log(`[GameOrchestrator] Requesting ${credential.gameName} account creation for ${requestedUsername}...`);
    const res = await axios.post(`${baseUrl}/admin/player_list`, querystring.stringify(payload), {
      headers: this.getDcatHeaders(session),
      timeout: 20000,
      validateStatus: () => true
    });

    if (!res.data || res.data.status !== true) {
      const rawMsg = res.data?.data?.message || res.data?.message || `${credential.gameName} account creation failed.`;
      const plainMsg = String(rawMsg).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      if (/already|exists|taken/i.test(plainMsg)) {
        throw new Error(`Username already exists on the ${credential.gameName} server.`);
      }
      throw new Error(plainMsg);
    }

    // The create response confirms success with a human-readable message,
    // not the numeric player ID -- look that up the same way the panel's
    // own table would show it, for use as externalId on recharge/redeem.
    const details = await this.fetchExternalUserDetailsDcat(credential, requestedUsername);
    return { username: requestedUsername, password: requestedPassword, externalId: details?.user_id };
  }

  static async resetExternalPasswordDcat(credential, userId, username, newPassword) {
    const querystring = require('querystring');
    const baseUrl = credential.apiBaseUrl || 'https://agent.yolo777.game';
    const session = await this.getDcatSession(credential);

    const payload = {
      password: newPassword,
      _form_: 'App\\Admin\\Actions\\ResetUserPass',
      _current_: `${baseUrl}/admin/player_list?`,
      _payload_: JSON.stringify({ _current_: `${baseUrl}/admin/player_list?`, userid: String(userId), username, renderable: 'App_Admin_Actions_ResetUserPass', _trans_: 'user' })
    };

    console.log(`[GameOrchestrator] Resetting ${credential.gameName} password for ${username}...`);
    const res = await axios.post(`${baseUrl}/admin/dcat-api/form`, querystring.stringify(payload), {
      headers: this.getDcatHeaders(session),
      timeout: 20000,
      validateStatus: () => true
    });

    if (!res.data || res.data.status !== true) {
      throw new Error(res.data?.data?.message || res.data?.message || `${credential.gameName} password reset failed.`);
    }
    return true;
  }

  // Recharge (type 1) and Redeem (type 2) are the exact same dcat-admin
  // dialog form/endpoint, differing only by that field -- confirmed live.
  static async rechargeOrRedeemScoreDcat(credential, userId, username, currentScore, amount, type) {
    const querystring = require('querystring');
    const baseUrl = credential.apiBaseUrl || 'https://agent.yolo777.game';
    const session = await this.getDcatSession(credential);

    const payload = {
      type: String(type), input_score: String(amount), remark: '',
      _form_: 'App\\Admin\\Actions\\UserRecharge',
      _current_: `${baseUrl}/admin/player_list?`,
      _payload_: JSON.stringify({ _current_: `${baseUrl}/admin/player_list?`, UserID: String(userId), Accounts: username, Score: String(currentScore), type: String(type), renderable: 'App_Admin_Actions_UserRecharge', _trans_: 'user' })
    };

    const action = type === 1 ? 'recharge' : 'withdraw';
    console.log(`[GameOrchestrator] Sending live ${credential.gameName} ${action} for ${username} ($${amount})...`);
    const res = await axios.post(`${baseUrl}/admin/dcat-api/form`, querystring.stringify(payload), {
      headers: this.getDcatHeaders(session),
      timeout: 20000,
      validateStatus: () => true
    });

    if (!res.data || res.data.status !== true) {
      throw new Error(res.data?.data?.message || res.data?.message || `${credential.gameName} ${action} failed.`);
    }
    return true;
  }

  /**
   * Provisions a player account on the external game server.
   * @param {string} gameName - Name of the game, e.g. 'game_vault' or 'vegas_sweep'
   * @param {object} user - The platform user model
   * @param {string} requestedUsername - The player username to register
   * @param {string} requestedPassword - The player password to set
   */
  static async createExternalAccount(gameName, user, requestedUsername, requestedPassword) {
    if (![...GAMEVAULT_COMPATIBLE_GAMES, ...EGAME_COMPATIBLE_GAMES, ...ORION_COMPATIBLE_GAMES, ...GAMEROOM_COMPATIBLE_GAMES, ...DCAT_COMPATIBLE_GAMES, ...ASPX_COMPATIBLE_GAMES].includes(gameName)) {
      throw new Error(`Game '${gameName}' integration is not yet active.`);
    }

    // 1. Fetch credentials from the database for the specific game
    let credential = await this.getCredential(gameName);
    if (!credential) {
      throw new Error(`API credentials (GameCredential) not found in database for ${gameName}.`);
    }

    if (DCAT_COMPATIBLE_GAMES.includes(gameName)) {
      return this.createExternalAccountDcat(credential, requestedUsername, requestedPassword);
    }

    if (ASPX_COMPATIBLE_GAMES.includes(gameName)) {
      return this.createExternalAccountAspx(credential, requestedUsername, requestedPassword);
    }

    if (GAMEROOM_COMPATIBLE_GAMES.includes(gameName)) {
      let token = await this.getValidToken(credential);
      const defaultUrl = gameName === 'cash_machine' ? 'https://agentserver.cashmachine777.com' : 'https://agentserver1.gameroom777.com';
      const baseUrl = credential.apiBaseUrl || defaultUrl;
      const url = `${baseUrl}/api/player/playerInsert`;
      
      let attempts = 0;
      const maxAttempts = 3;
      while (attempts < maxAttempts) {
        attempts++;
        try {
          const querystring = require('querystring');
          const payload = querystring.stringify({
            username: requestedUsername,
            nickname: '',
            money: 0,
            password: requestedPassword,
            password_confirmation: requestedPassword
          });
          
          console.log(`[GameOrchestrator] Creating ${gameName} player account for ${requestedUsername}... (Attempt ${attempts}/${maxAttempts})`);
          const res = await axios.post(url, payload, {
            headers: {
              'Accept': 'application/json, text/javascript, */*; q=0.01',
              'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
              'Authorization': `Bearer ${token}`,
              'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
              'Origin': baseUrl,
              'Referer': `${baseUrl}/admin/player/insert`
            },
            timeout: 20000
          });
          
          const resData = res.data || {};
          if (resData.code === 0 && resData.data) {
            console.log(`[GameOrchestrator] ${gameName} player account created:`, resData.data);
            return {
              username: requestedUsername,
              password: requestedPassword,
              externalId: String(resData.data.id)
            };
          }
          
          if (resData.code === 1 || resData.message?.includes('already exists')) {
            throw new Error(`Username already exists on the ${gameName === 'cash_machine' ? 'Cash Machine' : 'Game Room'} server.`);
          }
          
          if ((resData.status_code === 401 || resData.message?.includes('token')) && attempts < maxAttempts) {
            console.warn(`[GameOrchestrator] ${gameName} token invalidation detected during account creation. Renewing token and retrying...`);
            credential.token = null;
            credential.tokenExpiresAt = null;
            await credential.save();
            token = await this.getValidToken(credential);
            continue;
          }
          
          throw new Error(resData.message || `Account creation returned code ${resData.code}`);
        } catch (error) {
          if (error.message && error.message.includes('already exists')) {
            throw error;
          }
          console.error(`[GameOrchestrator] ${gameName} Account Creation Error:`, error.message);
          if (attempts >= maxAttempts) {
            throw new Error(`${gameName} Account Creation Error: ${error.response?.data?.message || error.message}`);
          }
          credential.token = null;
          credential.tokenExpiresAt = null;
          await credential.save();
          token = await this.getValidToken(credential);
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
      }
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
        const isV2 = this.EGAME_V2_ENCRYPTION_GAMES.includes(gameName);
        const headers = this.getEgameHeaders(token, timeMs, isV2 ? baseUrl : null);

        console.log(`[GameOrchestrator] Requesting ${gameName} account creation for ${requestedUsername} via Axios... (Attempt ${attempts}/${maxAttempts})`);
        try {
          const resData = await this.postEgameRequest(gameName, baseUrl, url, payload, headers);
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

    if (ORION_COMPATIBLE_GAMES.includes(gameName)) {
      let attempts = 0;
      while (attempts < 2) {
        attempts++;
        try {
          const baseUrl = credential.apiBaseUrl || 'https://orionstars.vip:8781';
          const config = await this.getOrionRequestConfig(credential);
          const querystring = require('querystring');

          console.log(`[GameOrchestrator] Fetching CreateAccount viewstate for ${gameName}... (Attempt ${attempts}/2)`);
          const getRes = await axios.get(`${baseUrl}/Module/AccountManager/CreateAccount.aspx`, config);
          this.checkOrionResponseSession(getRes);
          const vsData = this.extractOrionViewState(getRes.data);

          const payload = {
            __EVENTTARGET: 'ctl07',
            __EVENTARGUMENT: '',
            __VIEWSTATE: vsData.viewstate,
            __VIEWSTATEGENERATOR: vsData.generator,
            __EVENTVALIDATION: vsData.validation,
            txtAccount: requestedUsername,
            txtNickName: '',
            txtLogonPass: requestedPassword,
            txtLogonPass2: requestedPassword
          };

          console.log(`[GameOrchestrator] Posting Orion Stars account creation for ${requestedUsername}...`);
          const postRes = await axios.post(`${baseUrl}/Module/AccountManager/CreateAccount.aspx`, querystring.stringify(payload), config);
          this.checkOrionResponseSession(postRes);

          // Check if registration was successful
          const isSuccess = postRes.data.includes('testAlter("Added successfully")') || postRes.data.includes("testAlter('Added successfully')") || postRes.data.includes('showAlert("success")') || postRes.data.includes('Alert("success")');
          if (isSuccess) {
            return {
              username: requestedUsername,
              password: requestedPassword,
              externalId: requestedUsername
            };
          }

          // Check for duplicate username error
          if (postRes.data.includes('already exists') || postRes.data.includes('已被使用') || postRes.data.includes('account exists') || postRes.data.includes('Account already exists')) {
            throw new Error(`Username already exists on the ${gameName} server. (code: 8)`);
          }

          // If it returns alert with error message
          const alertMatch = postRes.data.match(/testAlter\("([^"]+)"\)/) || postRes.data.match(/testAlter\('([^']+)'\)/) || postRes.data.match(/showAlert\("([^"]+)"\)/) || postRes.data.match(/showAlter\("([^"]+)"\)/) || postRes.data.match(/alert\("([^"]+)"\)/) || postRes.data.match(/showAlert\('([^']+)'\)/) || postRes.data.match(/showAlter\('([^']+)'\)/) || postRes.data.match(/alert\('([^']+)'\)/);
          if (alertMatch) {
            throw new Error(alertMatch[1]);
          }

          throw new Error("Failed to create account on Orion Stars. Please verify your manual session cookie is valid.");
        } catch (err) {
          if (err.message.includes("session has expired") && attempts < 2) {
            console.warn("[GameOrchestrator] Orion Stars session expired during account creation. Clearing token and retrying...");
            credential.token = null;
            credential.tokenExpiresAt = null;
            await credential.save();
            continue;
          }
          console.error(`[GameOrchestrator] ${gameName} Account Creation Error:`, err.message);
          throw err;
        }
      }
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
      const requestConfig = {
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36'
        }
      };
      const response = await axios.post(url, formData, requestConfig);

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
    const gameName = credential.gameName;
    if (GAMEROOM_COMPATIBLE_GAMES.includes(gameName)) {
      const defaultUrl = gameName === 'cash_machine' ? 'https://agentserver.cashmachine777.com' : 'https://agentserver1.gameroom777.com';
      const baseUrl = credential.apiBaseUrl || defaultUrl;
      const loginUrl = `${baseUrl}/api/login`;
      
      const headers = {
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'Accept-Language': 'en-GB,en-US;q=0.9,en;q=0.8',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
        'Referer': `${baseUrl}/admin/login`,
        'Origin': baseUrl,
        'authorization': 'Bearer null'
      };
      
      try {
        const querystring = require('querystring');
        const loginPayload = querystring.stringify({
          username: credential.loginUsername,
          password: credential.loginPassword,
          captcha: '1234'
        });
        
        console.log(`[GameOrchestrator] ${gameName} Login: Submitting credentials...`);
        const res = await axios.post(loginUrl, loginPayload, {
          headers: {
            ...headers,
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
          },
          timeout: 20000
        });
        
        const loginData = res.data || {};
        if (loginData.token) {
          credential.token = loginData.token;
          if (loginData.expires_time) {
            credential.tokenExpiresAt = new Date(loginData.expires_time * 1000);
          } else {
            credential.tokenExpiresAt = new Date(Date.now() + 6 * 60 * 60 * 1000);
          }
          await credential.save();
          console.log(`[GameOrchestrator] ${gameName} token renewed and cached.`);
          return credential.token;
        }
        throw new Error(loginData.message || 'Login failed without token');
      } catch (error) {
        console.error(`[GameOrchestrator] ${gameName} login failed:`, error.message);
        throw new Error(`${gameName} API Authentication Error: ${error.response?.data?.message || error.message}`);
      }
    }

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
          const headers = this.getEgameHeaders(null, null, this.EGAME_V2_ENCRYPTION_GAMES.includes(credential.gameName) ? baseUrl : null);
          
          console.log(`[GameOrchestrator] Logging in to ${credential.gameName} via Axios... (Attempt ${attempts}/${maxAttempts})`);
          const loginData = await this.postEgameRequest(credential.gameName, baseUrl, loginUrl, loginPayload, headers);
          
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

      const requestConfig = {
        headers: { 'Content-Type': 'application/json' }
      };
      const response = await axios.post(loginUrl, payload, requestConfig);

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
   * Proactively logs in to every configured game API and caches a fresh token/cookie.
   * Meant to run on a schedule so getValidToken()/getOrionRequestConfig() almost always
   * hit their cached-token fast path instead of blocking a live request on a login round-trip.
   */
  static async refreshAllTokens() {
    const { GameCredential } = require('../models/index');
    const credentials = await GameCredential.find({});

    // GameVault-family games (game_vault, vegas_sweep, juwa, juwa_2) sign each request
    // with a live MD5(agent_id:timestamp:secret_key) via getGameVaultAuthParams() instead
    // of a cached session token, so there is no token to refresh for them.
    const eligible = credentials.filter(c => !GAMEVAULT_COMPATIBLE_GAMES.includes(c.gameName));

    console.log(`[GameOrchestrator] Starting scheduled token refresh for ${eligible.length} of ${credentials.length} game credential(s) (skipping ${credentials.length - eligible.length} signature-based GameVault-family game(s))...`);

    // Each credential is an independent vendor session — refresh them all concurrently
    // instead of one at a time, since a slow Orion CAPTCHA solve for one game shouldn't
    // hold up the login for every other game behind it in the queue.
    await Promise.allSettled(eligible.map(async (credential) => {
      // isPlaceholder() only validates password against known placeholder strings for
      // Egame; for every other family it falls back to checking `!credential.token`,
      // which would wrongly skip Orion/GameRoom here since this job runs precisely when
      // there is no cached token yet. Only apply it where it's meaningful.
      if (EGAME_COMPATIBLE_GAMES.includes(credential.gameName) && this.isPlaceholder(credential)) return;

      try {
        if (ORION_COMPATIBLE_GAMES.includes(credential.gameName)) {
          await this.loginOrionWithCaptchaSolver(credential);
        } else if (DCAT_COMPATIBLE_GAMES.includes(credential.gameName)) {
          await this.getDcatSession(credential);
        } else if (ASPX_COMPATIBLE_GAMES.includes(credential.gameName)) {
          await this.getAspxSession(credential);
        } else {
          await this.loginExternalGame(credential);
        }
      } catch (e) {
        console.error(`[GameOrchestrator] Scheduled token refresh failed for ${credential.gameName}:`, e.message);
      }
    }));

    console.log('[GameOrchestrator] Scheduled token refresh complete.');
  }

  /**
   * Detects vendor error messages indicating the panel/agent doesn't have enough
   * balance to cover a recharge. Wording (and typos) vary per vendor, e.g.
   * GameVault: "not enougn balance" / "Insufficient agent balance";
   * GameRoom/CashMachine: "Recharge balance is greater than available balance...".
   */
  static isInsufficientBalanceError(message) {
    if (!message) return false;
    return /insufficient.*balance|not\s+enou\w*\s+balance|balance is greater than available balance/i.test(message);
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
      const credential = await this.getCredential(gameName);
      if (!credential) {
        throw new Error(`Credentials not found for ${gameName}.`);
      }

      if (DCAT_COMPATIBLE_GAMES.includes(gameName)) {
        return await this.fetchExternalUserDetailsDcat(credential, username);
      }

      if (ASPX_COMPATIBLE_GAMES.includes(gameName)) {
        return await this.fetchExternalUserDetailsAspx(credential, username);
      }

      if (GAMEROOM_COMPATIBLE_GAMES.includes(gameName)) {
        let token = await this.getValidToken(credential);
        const defaultUrl = gameName === 'cash_machine' ? 'https://agentserver.cashmachine777.com' : 'https://agentserver1.gameroom777.com';
        const baseUrl = credential.apiBaseUrl || defaultUrl;
        const url = `${baseUrl}/api/player/playerList?account=${username}`;
        
        let attempts = 0;
        const maxAttempts = 3;
        while (attempts < maxAttempts) {
          attempts++;
          try {
            console.log(`[GameOrchestrator] Fetching ${gameName} user details for ${username}... (Attempt ${attempts}/${maxAttempts})`);
            const res = await axios.get(url, {
              headers: {
                'Accept': 'application/json, text/javascript, */*; q=0.01',
                'Authorization': `Bearer ${token}`,
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
                'Origin': baseUrl,
                'Referer': `${baseUrl}/admin/player/playerList`
              },
              timeout: 20000
            });
            
            const resData = res.data || {};
            if (resData.status_code === 200 && Array.isArray(resData.data)) {
              const list = resData.data;
              const found = list.find(u => u.Account === username || u.account === username);
              if (found) {
                console.log(`[GameOrchestrator] ${gameName} user details fetched successfully:`, found);
                if (cachedAccount && found.id) {
                  cachedAccount.externalId = String(found.id);
                  await cachedAccount.save();
                }
                return {
                  user_id: String(found.id),
                  balance: Number(found.score !== undefined ? found.score : (found.balance || 0))
                };
              }
            }
            
            if ((resData.status_code === 401 || resData.message?.includes('token')) && attempts < maxAttempts) {
              console.warn(`[GameOrchestrator] ${gameName} token invalidation detected during fetch details. Renewing token and retrying...`);
              credential.token = null;
              credential.tokenExpiresAt = null;
              await credential.save();
              token = await this.getValidToken(credential);
              continue;
            }
            
            throw new Error(resData.message || `User not found in playerList response.`);
          } catch (error) {
            console.error(`[GameOrchestrator] ${gameName} fetchDetails attempt ${attempts} failed:`, error.message);
            if (attempts >= maxAttempts) {
              throw error;
            }
            credential.token = null;
            credential.tokenExpiresAt = null;
            await credential.save();
            token = await this.getValidToken(credential);
            await new Promise(resolve => setTimeout(resolve, 1500));
          }
        }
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
          const isV2 = this.EGAME_V2_ENCRYPTION_GAMES.includes(gameName);
          const headers = this.getEgameHeaders(token, timeMs, isV2 ? baseUrl : null);

          console.log(`[GameOrchestrator] Fetching ${gameName} balance for ${username}... (Attempt ${attempts}/${maxAttempts})`);
          try {
            const resData = await this.postEgameRequest(gameName, baseUrl, url, payload, headers);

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

      if (ORION_COMPATIBLE_GAMES.includes(gameName)) {
        let attempts = 0;
        const maxAttempts = 3;
        while (attempts < maxAttempts) {
          attempts++;
          try {
            let userId = cachedAccount?.orionInternalId;
            let gameId = cachedAccount?.externalId;

            if (!userId || !gameId) {
              console.log(`[GameOrchestrator] Resolving Orion Stars IDs for ${username}... (Attempt ${attempts}/2)`);
              const resolved = await this.resolveOrionPlayerIds(credential, username);
              userId = resolved.userId;
              gameId = resolved.gameId;

              if (cachedAccount) {
                cachedAccount.orionInternalId = userId;
                cachedAccount.externalId = gameId;
                await cachedAccount.save();
              }
            }
            
            const baseUrl = credential.apiBaseUrl || 'https://orionstars.vip:8781';
            const config = await this.getOrionRequestConfig(credential);
            const querystring = require('querystring');

            const scorePayload = {
              getscoreuserid: userId
            };

            console.log(`[GameOrchestrator] Querying balance for ${username} via Orion Stars AJAX postback...`);
            const scoreRes = await axios.post(`${baseUrl}/Module/AccountManager/AccountsList.aspx`, querystring.stringify(scorePayload), config);
            this.checkOrionResponseSession(scoreRes);
            
            if (!scoreRes.data) {
              throw new Error("Empty balance response from Orion Stars server.");
            }

            let balanceVal = 0;
            if (scoreRes.data && (scoreRes.data.includes('<!DOCTYPE') || scoreRes.data.includes('<html') || scoreRes.data.includes('<body'))) {
              // Parse balance from HTML response table. `<td[^>]*>` (not a bare
              // `<td>`) on every cell -- Orion's generated markup can carry
              // attributes (alignment/class) on any of them, and the old
              // zero-tolerance version silently fell through to the plain-text
              // AJAX parser below on ANY mismatch, which reads a full HTML page
              // as if it were a short "balance@..." string and almost always
              // resolves to 0 -- exactly the "score disappeared after refresh"
              // failure mode, even though the real balance was never actually 0.
              const escapedUsername = username.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
              const regex = new RegExp(`<td[^>]*>\\s*${escapedUsername}\\s*<\/td>\\s*<td[^>]*>\\s*[^<]*<\/td>\\s*<td[^>]*>\\s*([0-9.-]+)\\s*<\/td>`, 'i');
              const match = scoreRes.data.match(regex);
              if (!match) {
                // Don't guess -- a wrong balance (almost always 0) saved over the
                // real one is worse than a sync that visibly fails and leaves the
                // last known-good balance in place. Callers already treat a thrown
                // error here as "sync failed, don't touch the stored balance".
                // Tagged retryable: a brand new/just-recharged account can take a
                // moment to show up in this listing (same class of vendor-side
                // propagation delay already seen and worked around for Blue Dragon).
                throw Object.assign(new Error(`Could not find ${username}'s balance row in the Orion Stars accounts page -- page layout may have changed.`), { retryable: true });
              }
              balanceVal = parseFloat(match[1]) || 0;
            } else {
              const parts = scoreRes.data.split('|')[0].split('@');
              balanceVal = parseFloat(parts[0]) || 0;
            }
            console.log(`[GameOrchestrator] Orion Stars balance resolved for ${username}: ${balanceVal}`);

            return {
              user_id: gameId, // gameId is the external ID (e.g. 21695038)
              balance: balanceVal,
              raw: { userId, gameId, balance: balanceVal }
            };
          } catch (error) {
            if (error.message.includes("session has expired") && attempts < maxAttempts) {
              console.warn("[GameOrchestrator] Orion Stars session expired during user details fetch. Clearing token and retrying...");
              credential.token = null;
              credential.tokenExpiresAt = null;
              await credential.save();
              continue;
            }
            if (error.retryable && attempts < maxAttempts) {
              console.warn(`[GameOrchestrator] Orion Stars balance row not found yet for ${username}, retrying in 2s... (Attempt ${attempts}/${maxAttempts})`);
              await new Promise(resolve => setTimeout(resolve, 2000));
              continue;
            }
            console.error(`[GameOrchestrator] Orion Stars user details fetch failed:`, error.message);
            throw error;
          }
        }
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
          const requestConfig = { timeout: 5000 };
          const response = await axios.post(url, formData, requestConfig);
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
      credential = await this.getCredential(gameName);
      if (!credential) {
        throw new Error(`Credentials not found for ${gameName}.`);
      }

      if (DCAT_COMPATIBLE_GAMES.includes(gameName)) {
        return await this.rechargeOrRedeemScoreDcat(credential, externalId, username, currentBalance, amount, 1);
      }

      if (ASPX_COMPATIBLE_GAMES.includes(gameName)) {
        return await this.rechargeOrRedeemScoreAspx(credential, externalId || username, Number(amount));
      }

      if (GAMEROOM_COMPATIBLE_GAMES.includes(gameName)) {
        let token = await this.getValidToken(credential);
        const defaultUrl = gameName === 'cash_machine' ? 'https://agentserver.cashmachine777.com' : 'https://agentserver1.gameroom777.com';
        const baseUrl = credential.apiBaseUrl || defaultUrl;

        let availableBalance = '0.00';
        try {
          const moneyRes = await axios.post(`${baseUrl}/api/agent/getMoney`, {}, {
            headers: {
              'Accept': 'application/json, text/javascript, */*; q=0.01',
              'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
              'Authorization': `Bearer ${token}`,
              'Origin': baseUrl,
              'Referer': `${baseUrl}/admin/player/recharge`
            },
            timeout: 20000
          });
          if (moneyRes.data && moneyRes.data.status_code === 200) {
            availableBalance = moneyRes.data.data;
          }
        } catch (moneyErr) {
          console.warn(`[GameOrchestrator] ${gameName}: Failed to get store available balance, defaulting to 0.00:`, moneyErr.message);
        }

        const url = `${baseUrl}/api/player/agentRecharge`;
        
        let attempts = 0;
        const maxAttempts = 3;
        while (attempts < maxAttempts) {
          attempts++;
          try {
            const querystring = require('querystring');
            const payload = querystring.stringify({
              id: String(externalId),
              available_balance: String(availableBalance),
              opera_type: 0,
              bonus: 0,
              balance: Number(amount),
              remark: ''
            });

            console.log(`[GameOrchestrator] Sending ${gameName} recharge for ${username} (+$${amount})... (Attempt ${attempts}/${maxAttempts})`);
            const res = await axios.post(url, payload, {
              headers: {
                'Accept': 'application/json, text/javascript, */*; q=0.01',
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                'Authorization': `Bearer ${token}`,
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
                'Origin': baseUrl,
                'Referer': `${baseUrl}/admin/player/recharge`
              },
              timeout: 20000
            });

            const resData = res.data || {};
            if (resData.code === 0) {
              console.log(`[GameOrchestrator] ${gameName} recharge successful!`);
              return true;
            }

            if (this.isInsufficientBalanceError(resData.message)) {
              // Business-logic failure, not a technical/token issue — retrying with a
              // fresh login will never fix an empty panel balance, so fail immediately.
              throw Object.assign(new Error('An error occurred. Please contact support.'), { noRetry: true });
            }

            if ((resData.status_code === 401 || resData.message?.includes('token')) && attempts < maxAttempts) {
              console.warn(`[GameOrchestrator] ${gameName} token invalidation detected during recharge. Renewing token and retrying...`);
              credential.token = null;
              credential.tokenExpiresAt = null;
              await credential.save();
              token = await this.getValidToken(credential);
              continue;
            }

            throw new Error(resData.message || `Recharge failed with code: ${resData.code}`);
          } catch (error) {
            console.error(`[GameOrchestrator] ${gameName} recharge attempt ${attempts} failed:`, error.message);
            if (error.noRetry || attempts >= maxAttempts) {
              throw error.noRetry ? error : new Error(`${gameName} Recharge Error: ${error.response?.data?.message || error.message}`);
            }
            credential.token = null;
            credential.tokenExpiresAt = null;
            await credential.save();
            token = await this.getValidToken(credential);
            await new Promise(resolve => setTimeout(resolve, 1500));
          }
        }
      }

      if (EGAME_COMPATIBLE_GAMES.includes(gameName)) {
        let token = await this.getValidToken(credential);

        // Check the panel's current score against the requested amount up front —
        // recharging for more than the panel holds can never succeed, so fail fast
        // instead of attempting (and retrying) the actual recharge call.
        try {
          const currentScore = await this.getEgameCurrentScore(credential, token);
          if (currentScore < Number(amount)) {
            throw Object.assign(new Error('An error occurred. Please contact support.'), { noRetry: true });
          }
        } catch (scoreCheckError) {
          if (scoreCheckError.noRetry) throw scoreCheckError;
          console.warn(`[GameOrchestrator] ${gameName}: Failed to check panel score before recharge, proceeding anyway:`, scoreCheckError.message);
        }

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
          const isV2 = this.EGAME_V2_ENCRYPTION_GAMES.includes(gameName);
          const headers = this.getEgameHeaders(token, timeMs, isV2 ? baseUrl : null);

          console.log(`[GameOrchestrator] Sending live ${gameName} recharge for ${playerAccount} (+$${amount})... (Attempt ${attempts}/${maxAttempts})`);
          try {
            const resData = await this.postEgameRequest(gameName, baseUrl, url, payload, headers);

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

      if (ORION_COMPATIBLE_GAMES.includes(gameName)) {
        try {
          return await this.executeOrionTransaction(gameName, username, 0, amount);
        } catch (error) {
          console.error(`[GameOrchestrator] Orion Stars recharge failed:`, error.message);
          throw error;
        }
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
        const requestConfig = { timeout: 10000 };
        const response = await axios.post(url, formData, requestConfig);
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
      // Recharge has no legitimate user-actionable failure case (unlike account creation's
      // "username taken") — every failure here is a backend/vendor problem, so anything not
      // already mapped to a specific message above falls back to a generic, safe message
      // instead of leaking raw vendor/technical text to the end user.
      throw new Error('An error occurred. Please contact support.');
    }
  }

  /**
   * Redeems (withdraws) the user's score on live external API.
   */
  static async redeemExternalScore(gameName, externalId, username, currentBalance, amount) {
    let credential;
    try {
      credential = await this.getCredential(gameName);
      if (!credential) {
        throw new Error(`Credentials not found for ${gameName}.`);
      }

      if (DCAT_COMPATIBLE_GAMES.includes(gameName)) {
        return await this.rechargeOrRedeemScoreDcat(credential, externalId, username, currentBalance, amount, 2);
      }

      if (ASPX_COMPATIBLE_GAMES.includes(gameName)) {
        return await this.rechargeOrRedeemScoreAspx(credential, externalId || username, -Number(amount));
      }

      if (GAMEROOM_COMPATIBLE_GAMES.includes(gameName)) {
        let token = await this.getValidToken(credential);
        const defaultUrl = gameName === 'cash_machine' ? 'https://agentserver.cashmachine777.com' : 'https://agentserver1.gameroom777.com';
        const baseUrl = credential.apiBaseUrl || defaultUrl;
        const url = `${baseUrl}/api/player/agentWithdraw`;
        
        let attempts = 0;
        const maxAttempts = 3;
        while (attempts < maxAttempts) {
          attempts++;
          try {
            const querystring = require('querystring');
            const payload = querystring.stringify({
              id: String(externalId),
              customer_balance: Number(currentBalance),
              opera_type: 1,
              balance: Number(amount),
              remark: ''
            });

            console.log(`[GameOrchestrator] Sending ${gameName} withdraw for ${username} (-$${amount})... (Attempt ${attempts}/${maxAttempts})`);
            const res = await axios.post(url, payload, {
              headers: {
                'Accept': 'application/json, text/javascript, */*; q=0.01',
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                'Authorization': `Bearer ${token}`,
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
                'Origin': baseUrl,
                'Referer': `${baseUrl}/admin/player/withdraw`
              },
              timeout: 20000
            });

            const resData = res.data || {};
            if (resData.code === 0) {
              console.log(`[GameOrchestrator] ${gameName} withdraw successful!`);
              return true;
            }

            if ((resData.status_code === 401 || resData.message?.includes('token')) && attempts < maxAttempts) {
              console.warn(`[GameOrchestrator] ${gameName} token invalidation detected during withdrawal. Renewing token and retrying...`);
              credential.token = null;
              credential.tokenExpiresAt = null;
              await credential.save();
              token = await this.getValidToken(credential);
              continue;
            }

            throw new Error(resData.message || `Withdrawal failed with code: ${resData.code}`);
          } catch (error) {
            console.error(`[GameOrchestrator] ${gameName} withdraw attempt ${attempts} failed:`, error.message);
            if (attempts >= maxAttempts) {
              throw new Error(`${gameName} Withdraw Error: ${error.response?.data?.message || error.message}`);
            }
            credential.token = null;
            credential.tokenExpiresAt = null;
            await credential.save();
            token = await this.getValidToken(credential);
            await new Promise(resolve => setTimeout(resolve, 1500));
          }
        }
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
          const isV2 = this.EGAME_V2_ENCRYPTION_GAMES.includes(gameName);
          const headers = this.getEgameHeaders(token, timeMs, isV2 ? baseUrl : null);

          console.log(`[GameOrchestrator] Sending live ${gameName} withdraw for ${playerAccount} (-$${amount})... (Attempt ${attempts}/${maxAttempts})`);
          try {
            const resData = await this.postEgameRequest(gameName, baseUrl, url, payload, headers);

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

      if (ORION_COMPATIBLE_GAMES.includes(gameName)) {
        try {
          return await this.executeOrionTransaction(gameName, username, 1, amount);
        } catch (error) {
          console.error(`[GameOrchestrator] Orion Stars redeem failed:`, error.message);
          throw error;
        }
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
        const requestConfig = { timeout: 10000 };
        const response = await axios.post(url, formData, requestConfig);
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
      // Same reasoning as rechargeExternalScore: no legitimate user-actionable failure
      // case for a redeem, so fall back to a generic, safe message instead of leaking
      // raw vendor/technical text.
      throw new Error('An error occurred. Please contact support.');
    }
  }

  /**
   * Resets a player's password on the external game server.
   */
  static async resetExternalPassword(gameName, externalId, username, newPassword) {
    if (![...GAMEVAULT_COMPATIBLE_GAMES, ...EGAME_COMPATIBLE_GAMES, ...ORION_COMPATIBLE_GAMES, ...GAMEROOM_COMPATIBLE_GAMES, ...DCAT_COMPATIBLE_GAMES, ...ASPX_COMPATIBLE_GAMES].includes(gameName)) {
      throw new Error(`Game '${gameName}' integration is not yet active.`);
    }

    const credential = await this.getCredential(gameName);
    if (!credential) {
      throw new Error(`Credentials not found for ${gameName}.`);
    }

    if (DCAT_COMPATIBLE_GAMES.includes(gameName)) {
      return this.resetExternalPasswordDcat(credential, externalId, username, newPassword);
    }

    if (ASPX_COMPATIBLE_GAMES.includes(gameName)) {
      return this.resetExternalPasswordAspx(credential, externalId || username, newPassword);
    }

    if (GAMEROOM_COMPATIBLE_GAMES.includes(gameName)) {
      let token = await this.getValidToken(credential);
      const defaultUrl = gameName === 'cash_machine' ? 'https://agentserver.cashmachine777.com' : 'https://agentserver1.gameroom777.com';
      const baseUrl = credential.apiBaseUrl || defaultUrl;
      const url = `${baseUrl}/api/player/reset`;

      let attempts = 0;
      const maxAttempts = 3;
      while (attempts < maxAttempts) {
        attempts++;
        try {
          const querystring = require('querystring');
          const payload = querystring.stringify({
            id: String(externalId),
            password: newPassword,
            password_confirmation: newPassword
          });

          console.log(`[GameOrchestrator] Resetting ${gameName} password for ${username}... (Attempt ${attempts}/${maxAttempts})`);
          const res = await axios.post(url, payload, {
            headers: {
              'Accept': 'application/json, text/javascript, */*; q=0.01',
              'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
              'Authorization': `Bearer ${token}`,
              'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
              'Origin': baseUrl,
              'Referer': `${baseUrl}/admin/player/resetpw`
            },
            timeout: 20000
          });

          const resData = res.data || {};
          if (resData.code === 0) {
            console.log(`[GameOrchestrator] ${gameName} password reset successful!`);
            return true;
          }

          if ((resData.status_code === 401 || resData.message?.includes('token')) && attempts < maxAttempts) {
            console.warn(`[GameOrchestrator] ${gameName} token invalidation detected during password reset. Renewing token and retrying...`);
            credential.token = null;
            credential.tokenExpiresAt = null;
            await credential.save();
            token = await this.getValidToken(credential);
            continue;
          }

          throw new Error(resData.message || `Password reset failed with status: ${resData.status_code}`);
        } catch (error) {
          console.error(`[GameOrchestrator] ${gameName} password reset attempt ${attempts} failed:`, error.message);
          if (attempts >= maxAttempts) {
            throw new Error(`${gameName} Password Reset Error: ${error.response?.data?.message || error.message}`);
          }
          credential.token = null;
          credential.tokenExpiresAt = null;
          await credential.save();
          token = await this.getValidToken(credential);
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
      }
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
        const isV2 = this.EGAME_V2_ENCRYPTION_GAMES.includes(gameName);
        const headers = this.getEgameHeaders(token, timeMs, isV2 ? baseUrl : null);

        console.log(`[GameOrchestrator] Resetting ${gameName} password for ${playerAccount} via Axios... (Attempt ${attempts}/${maxAttempts})`);
        try {
          const resData = await this.postEgameRequest(gameName, baseUrl, url, payload, headers);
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

    if (ORION_COMPATIBLE_GAMES.includes(gameName)) {
      let attempts = 0;
      while (attempts < 2) {
        attempts++;
        try {
          console.log(`[GameOrchestrator] Resolving Orion Stars IDs for password reset for ${username}... (Attempt ${attempts}/2)`);
          const { userId, gameId } = await this.resolveOrionPlayerIds(credential, username);

          const baseUrl = credential.apiBaseUrl || 'https://orionstars.vip:8781';
          const config = await this.getOrionRequestConfig(credential);
          const querystring = require('querystring');

          // 1. GET AccountsList.aspx search viewstate
          const getRes = await axios.get(`${baseUrl}/Module/AccountManager/AccountsList.aspx?786`, config);
          this.checkOrionResponseSession(getRes);
          const vsData = this.extractOrionViewState(getRes.data);

          // 2. Fetch password reset redirect URL from AccountsList.aspx
          const redirectPayload = {
            tourl: '2', // 2 is Reset Password
            getpassuid: String(userId),
            getpassgid: String(gameId),
            __VIEWSTATE: vsData.viewstate,
            __VIEWSTATEGENERATOR: vsData.generator,
            __EVENTVALIDATION: vsData.validation
          };

          console.log(`[GameOrchestrator] Posting to retrieve password reset URL for ${username}...`);
          const redirectRes = await axios.post(`${baseUrl}/Module/AccountManager/AccountsList.aspx`, querystring.stringify(redirectPayload), config);
          this.checkOrionResponseSession(redirectRes);
          let redirectUrlRaw = redirectRes.data.split('|')[0];
          if (!redirectUrlRaw || (!redirectUrlRaw.startsWith('/Module/') && !redirectUrlRaw.startsWith('Module/'))) {
            throw new Error(`Failed to resolve password reset page path. Response: ${redirectRes.data}`);
          }
          if (!redirectUrlRaw.startsWith('/')) {
            redirectUrlRaw = '/' + redirectUrlRaw;
          }

          const resetUrl = `${baseUrl}${redirectUrlRaw}`;
          console.log(`[GameOrchestrator] Password reset URL resolved: ${resetUrl}`);

          // 3. GET the password reset page to extract viewstate
          const pageRes = await axios.get(resetUrl, config);
          this.checkOrionResponseSession(pageRes);
          const pageVs = this.extractOrionViewState(pageRes.data);

          // 4. POST the new password
          const resetPayload = {
            __EVENTTARGET: 'Button1',
            __EVENTARGUMENT: '',
            __VIEWSTATE: pageVs.viewstate,
            __VIEWSTATEGENERATOR: pageVs.generator,
            __EVENTVALIDATION: pageVs.validation,
            txtConfirmPass: String(newPassword),
            txtSureConfirmPass: String(newPassword)
          };

          console.log(`[GameOrchestrator] Submitting password reset postback for ${username}...`);
          const postRes = await axios.post(resetUrl, querystring.stringify(resetPayload), config);
          this.checkOrionResponseSession(postRes);

          const isSuccess = postRes.data.includes("success") || postRes.data.includes("successfully") || postRes.data.includes("成功");
          if (!isSuccess) {
            const alertMatch = postRes.data.match(/alert\(['"]([^'"]+)['"]\)/) || postRes.data.match(/showAlter\(['"]([^'"]+)['"]\)/);
            throw new Error(alertMatch ? alertMatch[1] : "Password reset postback rejected by Orion Stars server. Verify session cookie validity.");
          }

          console.log(`[GameOrchestrator] Orion Stars password reset completed successfully!`);
          return true;
        } catch (error) {
          if (error.message.includes("session has expired") && attempts < 2) {
            console.warn("[GameOrchestrator] Orion Stars session expired during password reset. Clearing token and retrying...");
            credential.token = null;
            credential.tokenExpiresAt = null;
            await credential.save();
            continue;
          }
          console.error(`[GameOrchestrator] Orion Stars password reset failed:`, error.message);
          throw error;
        }
      }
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
        const requestConfig = { timeout: 10000 };
        const response = await axios.post(url, formData, requestConfig);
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
