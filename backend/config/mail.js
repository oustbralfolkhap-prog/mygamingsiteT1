const axios = require('axios');
require('dotenv').config();

async function sendMailUsingHttpApi(mailOptions) {
  if (!process.env.SMTP_PASS) {
    console.log(`ℹ️ [MAIL SERVICE] SMTP_PASS not set. Skipping real email delivery.`);
    return;
  }

  const fromAddress = process.env.SMTP_FROM || '"Fortune Palace Lounge" <no-reply@fortunepalace.us>';

  try {
    const response = await axios.post('https://api.resend.com/emails', {
      from: fromAddress,
      to: [mailOptions.to],
      subject: mailOptions.subject,
      html: mailOptions.html
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.SMTP_PASS}`,
        'Content-Type': 'application/json'
      }
    });
    return response.data;
  } catch (error) {
    const errorData = error.response?.data || error.message;
    throw new Error(typeof errorData === 'object' ? JSON.stringify(errorData) : errorData);
  }
}

async function sendOtpEmail(email, otp) {
  // Log the OTP to the console for local development convenience only — never
  // in production, where anyone with log/console access could take over any
  // account being registered within the OTP's validity window.
  if (process.env.NODE_ENV !== 'production') {
    console.log('\n==================================================');
    console.log(`👑 [OTP SERVICE] VERIFICATION CODE FOR ${email.toUpperCase()}: ${otp}`);
    console.log('==================================================\n');
  }

  if (!process.env.SMTP_PASS) {
    console.log('ℹ️ [OTP SERVICE] SMTP_PASS not set in .env. Skipping real email delivery.');
    return;
  }

  try {
    const mailOptions = {
      from: process.env.SMTP_FROM || `"Fortune Palace Lounge" <no-reply@fortunepalace.us>`,
      to: email,
      subject: `👑 Verify Your Fortune Palace Account — Code: ${otp}`,
      html: `
        <div style="background-color: #0f0a1a; color: #ffffff; font-family: sans-serif; padding: 28px; border-radius: 16px; border: 1px solid #ffd700; max-width: 500px; margin: auto; box-shadow: 0 8px 32px rgba(255, 215, 0, 0.15);">
          <h2 style="color: #ffd700; text-align: center; font-size: 28px; font-weight: bold; margin-bottom: 4px; letter-spacing: 1px;">FORTUNE PALACE</h2>
          <p style="text-align: center; text-transform: uppercase; font-size: 10px; letter-spacing: 3px; color: #a49fc6; margin-top: 0;">Premium Gaming</p>
          <div style="border-top: 1px solid rgba(255, 215, 0, 0.2); margin-top: 20px; padding-top: 20px;">
            <p style="font-size: 14px; line-height: 1.6; color: #e2dff5;">Welcome to Fortune Palace.</p>
            <p style="font-size: 14px; line-height: 1.6; color: #e2dff5;">Please use the secure One-Time Password (OTP) below to verify your email and activate your account:</p>
            <div style="background-color: #1b152a; border: 1px solid rgba(255, 215, 0, 0.3); border-radius: 12px; padding: 20px 18px; margin: 28px 0; text-align: center; box-shadow: inset 0 2px 10px rgba(0,0,0,0.5);">
              <span style="font-family: monospace; font-size: 38px; font-weight: bold; color: #ffd700; letter-spacing: 8px; -webkit-user-select: all; user-select: all;">${otp}</span>
              <div style="margin-top: 16px;">
                <span style="display: inline-block; background: rgba(255,215,0,0.12); border: 1px solid rgba(255,215,0,0.35); border-radius: 8px; padding: 8px 18px; font-size: 11px; font-weight: 700; color: #ffd700; text-transform: uppercase; letter-spacing: 1px;">👆 Tap &amp; Hold to Copy</span>
              </div>
            </div>
            <p style="font-size: 11px; color: #a49fc6; line-height: 1.5; text-align: center;">This code is valid for 15 minutes. If you did not request this, you can safely ignore this email.</p>
          </div>
          <div style="border-top: 1px solid rgba(255, 215, 0, 0.2); margin-top: 28px; padding-top: 18px; text-align: center;">
            <p style="font-size: 10px; color: #a49fc6; margin: 0;">👑 Play Responsibly · Fortune Palace Lounge</p>
          </div>
        </div>
      `
    };

    await sendMailUsingHttpApi(mailOptions);
    console.log(`✉️ [OTP SERVICE] Real verification email successfully sent to ${email}`);
  } catch (error) {
    console.error('❌ [OTP SERVICE] Email API delivery failed:', error.message);
  }
}

async function sendWelcomeEmail(email, name) {
  if (!process.env.SMTP_PASS) {
    console.log('ℹ️ [WELCOME EMAIL] SMTP_PASS not set in .env. Skipping real email delivery.');
    return;
  }

  try {
    const mailOptions = {
      from: process.env.SMTP_FROM || `"Fortune Palace Lounge" <no-reply@fortunepalace.us>`,
      to: email,
      subject: `👑 Welcome to Fortune Palace — Your Account is Ready!`,
      html: `
        <div style="background-color: #0f0a1a; color: #ffffff; font-family: sans-serif; padding: 32px 20px; border-radius: 16px; border: 1px solid #ffd700; max-width: 550px; margin: auto; box-shadow: 0 8px 32px rgba(255, 215, 0, 0.15);">
          <!-- Header -->
          <div style="text-align: center; padding-bottom: 20px; border-bottom: 1px solid rgba(255, 215, 0, 0.2);">
            <h1 style="color: #ffd700; font-size: 32px; font-weight: 800; margin: 0; letter-spacing: 2px;">FORTUNE PALACE</h1>
            <p style="text-transform: uppercase; font-size: 10px; letter-spacing: 4px; color: #a49fc6; margin: 5px 0 0 0;">Premium Gaming</p>
          </div>

          <!-- Body Content -->
          <div style="padding: 24px 10px;">
            <h2 style="color: #ffffff; font-size: 22px; font-weight: 700; margin-top: 0;">Welcome to the Inner Circle, ${name}!</h2>
            <p style="font-size: 14px; line-height: 1.6; color: #e2dff5;">Your player profile is officially active. Prepare to experience premium online arcade fish tables, high-limit slots, and instant payouts.</p>
            
            <!-- Promotions Box -->
            <div style="background: linear-gradient(135deg, rgba(212,175,55,0.1) 0%, rgba(93,3,202,0.1) 100%); border: 1px solid rgba(255, 215, 0, 0.3); border-radius: 12px; padding: 20px; margin: 28px 0; text-align: center;">
              <span style="font-size: 11px; font-weight: 800; color: #ffd700; letter-spacing: 2px; text-transform: uppercase; display: block; margin-bottom: 8px;">Exclusive Sign-Up Rewards</span>
              <span style="font-size: 26px; font-weight: 900; color: #ffffff; text-shadow: 0 2px 10px rgba(212,175,55,0.4); display: block; margin-bottom: 12px;">🎁 100% SIGNUP BONUS</span>
              <span style="font-size: 18px; font-weight: 700; color: #c7aaff; display: block; margin-bottom: 8px;">🔄 FREE SPINS EVERYDAY</span>
              <p style="font-size: 12px; color: #e2dff5; margin: 8px 0 0 0;">Your daily spin wheel is active! Claim your spins and bonuses right now in the lobby.</p>
            </div>

            <!-- List of game names -->
            <h3 style="color: #ffd700; font-size: 14px; font-weight: 700; margin-top: 24px; text-transform: uppercase; letter-spacing: 1px;">Supported Premium Game Systems:</h3>
            <div style="background-color: #171324; border: 1px solid rgba(255, 215, 0, 0.15); border-radius: 10px; padding: 15px; margin: 15px 0;">
              <table style="width: 100%; border-collapse: collapse; font-size: 12px; color: #e2dff5;">
                <tr>
                  <td style="padding: 4px 8px; font-weight: bold;">• Fire Kirin</td>
                  <td style="padding: 4px 8px; font-weight: bold;">• Orion Stars</td>
                </tr>
                <tr>
                  <td style="padding: 4px 8px; font-weight: bold;">• Juwa</td>
                  <td style="padding: 4px 8px; font-weight: bold;">• Juwa 2.0</td>
                </tr>
                <tr>
                  <td style="padding: 4px 8px; font-weight: bold;">• Game Vault</td>
                  <td style="padding: 4px 8px; font-weight: bold;">• Milky Way</td>
                </tr>
                <tr>
                  <td style="padding: 4px 8px; font-weight: bold;">• Panda Masters</td>
                  <td style="padding: 4px 8px; font-weight: bold;">• Game Room</td>
                </tr>
                <tr>
                  <td style="padding: 4px 8px; font-weight: bold;">• Cash Machine</td>
                  <td style="padding: 4px 8px; font-weight: bold;">• Dragon Fury</td>
                </tr>
                <tr>
                  <td style="padding: 4px 8px; font-weight: bold;">• Ultra Thunder</td>
                  <td style="padding: 4px 8px; font-weight: bold;">• Royal Treasure</td>
                </tr>
                <tr>
                  <td style="padding: 4px 8px; font-weight: bold;">• Noble 777</td>
                  <td style="padding: 4px 8px; font-weight: bold;">• Mr All In One</td>
                </tr>
                <tr>
                  <td style="padding: 4px 8px; font-weight: bold;">• Mafia Panda</td>
                  <td style="padding: 4px 8px; font-weight: bold;">• Lucky Stars</td>
                </tr>
                <tr>
                  <td style="padding: 4px 8px; font-weight: bold;">• Yolo 777</td>
                  <td style="padding: 4px 8px; font-weight: bold;">• Blue Dragon</td>
                </tr>
              </table>
            </div>

            <!-- Perks Bullet Points -->
            <ul style="padding-left: 20px; font-size: 13px; color: #e2dff5; line-height: 1.8;">
              <li>⚡ <strong>Instant Wallet Transactions:</strong> Cash out your scores securely.</li>
              <li>🎮 <strong>Synced Accounts:</strong> View balances & copy play credentials instantly.</li>
              <li>👑 <strong>Support Concierge:</strong> Chat in real-time with our 24/7 support.</li>
            </ul>

            <!-- Action Button -->
            <div style="text-align: center; margin-top: 32px;">
              <a href="https://www.fortunepalace.us/dashboard" target="_blank" style="background: linear-gradient(180deg, #d4af37 0%, #b8860b 100%); color: #3c2f00; font-size: 15px; font-weight: 800; text-decoration: none; padding: 14px 36px; border-radius: 12px; display: inline-block; box-shadow: 0 4px 15px rgba(212, 175, 55, 0.3); text-transform: uppercase; letter-spacing: 1px;">Access Player Dashboard</a>
            </div>
          </div>

          <!-- Footer -->
          <div style="border-top: 1px solid rgba(255, 215, 0, 0.2); margin-top: 28px; padding-top: 18px; text-align: center;">
            <p style="font-size: 10px; color: #a49fc6; margin: 0 0 5px 0;">👑 Play Responsibly · Fortune Palace Lounge</p>
            <p style="font-size: 9px; color: #696582; margin: 0;">You received this email because you signed up on fortunepalace.us</p>
          </div>
        </div>
      `
    };

    await sendMailUsingHttpApi(mailOptions);
    console.log(`✉️ [WELCOME EMAIL] Welcome email successfully sent to ${email}`);
  } catch (error) {
    console.error('❌ [WELCOME EMAIL] Email API welcome email delivery failed:', error.message);
  }
}

module.exports = {
  sendOtpEmail,
  sendWelcomeEmail
};
