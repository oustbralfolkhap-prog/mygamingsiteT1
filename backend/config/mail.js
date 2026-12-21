const axios = require('axios');
require('dotenv').config();
const { EmailTemplate } = require('../models/index');
const { EMAIL_TEMPLATE_DEFS } = require('./emailTemplateDefs');

// Every email send/skip logs a line here, which adds up at real traffic
// volume (every signup, reset, deposit-bonus reminder, re-engagement email)
// and drowns out genuine failures in production logs. Gate the routine
// "sent"/"skipped" notices behind an explicit debug flag -- same convention
// as config/socket.js's socketDebug/debugLog -- and leave console.error
// always on. Does NOT affect the dev-only OTP-to-console fallback below,
// which already has its own NODE_ENV guard and is unrelated to mail noise.
const mailDebug = process.env.MAIL_DEBUG === 'true';
const debugLog = (...args) => { if (mailDebug) console.log(...args); };

async function sendMailUsingHttpApi(mailOptions) {
  if (!process.env.SMTP_PASS) {
    debugLog(`ℹ️ [MAIL SERVICE] SMTP_PASS not set. Skipping real email delivery.`);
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

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Inline-styles the plain tags a Tiptap-authored bodyHtml produces (p, h2,
// h3, ul, ol, strong, a) so admin-edited rich text reads correctly against
// the templates' dark background -- email clients can't be relied on to
// honor a <style> block, so every tag gets its style inline.
function styleRichHtml(html) {
  return String(html || '')
    .replace(/<h2>/g, '<h2 style="color:#ffffff;font-size:20px;font-weight:700;margin:0 0 12px;">')
    .replace(/<h3>/g, '<h3 style="color:#ffd700;font-size:14px;font-weight:700;margin:16px 0 8px;text-transform:uppercase;letter-spacing:1px;">')
    .replace(/<p>/g, '<p style="margin:0 0 16px;">')
    .replace(/<ul>/g, '<ul style="padding-left:20px;margin:0 0 16px;line-height:1.8;">')
    .replace(/<ol>/g, '<ol style="padding-left:20px;margin:0 0 16px;line-height:1.8;">')
    .replace(/<strong>/g, '<strong style="color:#ffd700;">')
    .replace(/<a /g, '<a style="color:#ffd700;text-decoration:underline;" ');
}

// {{otp}} sitting alone in its own paragraph (the shape every default body
// uses it in) gets the original boxed/monospace treatment; {{otp}} appearing
// inline mid-sentence (an admin free-typing it elsewhere) degrades
// gracefully to a plain styled span instead of splitting a paragraph.
function substituteOtp(html, otp) {
  const safeOtp = escapeHtml(otp);
  const boxHtml = `<div style="background-color: #1b152a; border-radius: 8px; padding: 24px; text-align: center; margin: 0 0 20px 0;"><span style="font-family: 'SFMono-Regular', Consolas, monospace; font-size: 32px; font-weight: 700; color: #ffd700; letter-spacing: 8px;">${safeOtp}</span></div>`;
  const inlineHtml = `<span style="font-family: 'SFMono-Regular', Consolas, monospace; font-size: 22px; font-weight: 700; color: #ffd700; letter-spacing: 4px;">${safeOtp}</span>`;
  return html
    .replace(/<p>\s*\{\{otp\}\}\s*<\/p>/g, boxHtml)
    .replace(/\{\{otp\}\}/g, inlineHtml);
}

function substitutePlaceholders(str, vars = {}) {
  let out = String(str || '');
  if (vars.otp !== undefined) out = substituteOtp(out, vars.otp);
  if (vars.username !== undefined) out = out.replace(/\{\{username\}\}/g, escapeHtml(vars.username));
  return out;
}

// Email subjects are plain text, not HTML -- the styled <span>/boxHtml the
// body gets for {{otp}} would show up as literal markup in a mail client's
// subject line, so subjects get a separate, un-styled substitution instead.
// Strips \r\n defensively (otp is server-generated digits so this never
// matters there; username is chosen at signup and could theoretically
// contain them).
//
// username rather than a "real name" field: many players never complete
// KYC (the only place a real first/last name is collected), but username
// is required and set at signup for every account, email or Google OAuth
// alike -- so it's always available to personalize with.
function substitutePlaceholdersPlain(str, vars = {}) {
  let out = String(str || '');
  if (vars.otp !== undefined) out = out.replace(/\{\{otp\}\}/g, String(vars.otp).replace(/[\r\n]/g, ''));
  if (vars.username !== undefined) out = out.replace(/\{\{username\}\}/g, String(vars.username).replace(/[\r\n]/g, ''));
  return out;
}

function renderCtaButton(ctaText, ctaUrl, variant) {
  if (!ctaText || !ctaUrl) return '';
  const styles = variant === 'premium'
    ? `background: linear-gradient(180deg, #d4af37 0%, #b8860b 100%); color: #3c2f00; font-size: 15px; font-weight: 800; text-decoration: none; padding: 14px 36px; border-radius: 12px; display: inline-block; box-shadow: 0 4px 15px rgba(212, 175, 55, 0.3); text-transform: uppercase; letter-spacing: 1px;`
    : `background: linear-gradient(180deg, #d4af37 0%, #b8860b 100%); color: #3c2f00; font-size: 14px; font-weight: 800; text-decoration: none; padding: 12px 28px; border-radius: 10px; display: inline-block; text-transform: uppercase; letter-spacing: 1px;`;
  const margin = variant === 'premium' ? '32px 0 0' : '0 0 24px';
  return `<div style="text-align: center; margin: ${margin};"><a href="${escapeHtml(ctaUrl)}" target="_blank" style="${styles}">${escapeHtml(ctaText)}</a></div>`;
}

// Only broadcast sends (routes/emailTemplates.js) pass unsubscribeUrl --
// transactional mail (OTP, welcome, password reset) never does, so this
// line simply doesn't render for those.
function renderUnsubscribeLine(unsubscribeUrl, variant) {
  if (!unsubscribeUrl) return '';
  const color = variant === 'premium' ? '#a49fc6' : '#696582';
  return `<p style="font-size: 10px; color: ${color}; line-height: 1.6; margin: 8px 0 0;">Sent because you hold a Fortunepalce account. <a href="${escapeHtml(unsubscribeUrl)}" style="color: ${color}; text-decoration: underline;">Unsubscribe</a></p>`;
}

function renderSimpleBrandedEmail({ bodyHtml, ctaText, ctaUrl, footerText, unsubscribeUrl }) {
  return `
    <div style="background-color: #0f0a1a; color: #e2dff5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 40px 32px; max-width: 480px; margin: auto;">
      <img src="https://www.fortunepalace.us/logo.png" alt="Fortune Palace" width="40" height="40" style="width: 40px; height: 40px; object-fit: contain; margin-bottom: 20px; display: block;" />
      <div style="font-size: 14px; line-height: 1.6; color: #c9c5db;">${bodyHtml}</div>
      ${renderCtaButton(ctaText, ctaUrl, 'simple')}
      <hr style="border: none; border-top: 1px solid rgba(255,255,255,0.08); margin: 24px 0;" />
      <p style="font-size: 12px; color: #696582; line-height: 1.6; margin: 0;">${footerText}</p>
      ${renderUnsubscribeLine(unsubscribeUrl, 'simple')}
    </div>
  `;
}

function renderPremiumBrandedEmail({ bodyHtml, ctaText, ctaUrl, footerText, unsubscribeUrl }) {
  return `
    <div style="background-color: #0f0a1a; color: #ffffff; font-family: sans-serif; padding: 32px 20px; border-radius: 16px; border: 1px solid #ffd700; max-width: 550px; margin: auto; box-shadow: 0 8px 32px rgba(255, 215, 0, 0.15);">
      <div style="text-align: center; padding-bottom: 20px; border-bottom: 1px solid rgba(255, 215, 0, 0.2);">
        <h1 style="color: #ffd700; font-size: 32px; font-weight: 800; margin: 0; letter-spacing: 2px;">FORTUNE PALACE</h1>
        <p style="text-transform: uppercase; font-size: 10px; letter-spacing: 4px; color: #a49fc6; margin: 5px 0 0 0;">Premium Gaming</p>
      </div>
      <div style="padding: 24px 10px; font-size: 14px; line-height: 1.6; color: #e2dff5;">${bodyHtml}</div>
      ${renderCtaButton(ctaText, ctaUrl, 'premium')}
      <div style="border-top: 1px solid rgba(255, 215, 0, 0.2); margin-top: 28px; padding-top: 18px; text-align: center;">
        <p style="font-size: 10px; color: #a49fc6; margin: 0;">${footerText}</p>
        ${renderUnsubscribeLine(unsubscribeUrl, 'premium')}
      </div>
    </div>
  `;
}

// Pure render: given a template's field values (whichever source -- saved
// doc, hardcoded default, or an admin's unsaved draft) and the placeholder
// values to substitute, produces the final subject+html. No DB access, so
// routes/emailTemplates.js's preview/test-send can call this directly with
// draft fields the admin hasn't saved yet.
function renderEmailFromFields({ subject, bodyHtml, ctaText, ctaUrl, footerText, variant, unsubscribeUrl }, vars) {
  const renderedSubject = substitutePlaceholdersPlain(subject, vars);
  const renderedBody = styleRichHtml(substitutePlaceholders(bodyHtml, vars));
  const renderedFooter = substitutePlaceholders(footerText, vars);
  const render = variant === 'premium' ? renderPremiumBrandedEmail : renderSimpleBrandedEmail;
  const html = render({ bodyHtml: renderedBody, ctaText, ctaUrl, footerText: renderedFooter, unsubscribeUrl });
  return { subject: renderedSubject, html };
}

// Resolves a template's live content -- the admin's saved override if one
// exists for this key, else the hardcoded default from emailTemplateDefs.js
// -- then substitutes {{otp}}/{{username}} and assembles the final subject+html
// a mailOptions object can be built from. Used by every send*Email function
// below.
async function resolveRenderedEmail(key, vars, unsubscribeUrl) {
  const def = EMAIL_TEMPLATE_DEFS[key];
  const saved = await EmailTemplate.findOne({ key }).lean();
  return renderEmailFromFields({
    subject: saved?.subject ?? def.defaultSubject,
    bodyHtml: saved?.bodyHtml ?? def.defaultBodyHtml,
    ctaText: saved?.ctaText ?? def.defaultCtaText,
    ctaUrl: saved?.ctaUrl ?? def.defaultCtaUrl,
    footerText: saved?.footerText ?? def.defaultFooterText,
    variant: def.variant,
    unsubscribeUrl
  }, vars);
}

// Like resolveRenderedEmail, but for routes/emailTemplates.js's "send to a
// segment/player" broadcast, which can target either a fixed system
// template (otp/passwordReset excluded by the route before this is ever
// called) or an admin-authored custom one -- custom templates have no
// EMAIL_TEMPLATE_DEFS entry, so this looks the key up both ways. Returns
// null if the key matches neither, letting the route 400 cleanly.
async function resolveRenderedEmailForAnyTemplate(key, vars, unsubscribeUrl) {
  if (EMAIL_TEMPLATE_DEFS[key]) return resolveRenderedEmail(key, vars, unsubscribeUrl);

  const custom = await EmailTemplate.findOne({ key, isCustom: true }).lean();
  if (!custom) return null;

  return renderEmailFromFields({
    subject: custom.subject,
    bodyHtml: custom.bodyHtml,
    ctaText: custom.ctaText,
    ctaUrl: custom.ctaUrl,
    footerText: custom.footerText,
    variant: 'simple',
    unsubscribeUrl
  }, vars);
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
    debugLog('ℹ️ [OTP SERVICE] SMTP_PASS not set in .env. Skipping real email delivery.');
    return;
  }

  try {
    const { subject, html } = await resolveRenderedEmail('otp', { otp });
    await sendMailUsingHttpApi({ to: email, subject, html });
    debugLog(`✉️ [OTP SERVICE] Real verification email successfully sent to ${email}`);
  } catch (error) {
    console.error('❌ [OTP SERVICE] Email API delivery failed:', error.message);
  }
}

async function sendWelcomeEmail(email, username) {
  if (!process.env.SMTP_PASS) {
    debugLog('ℹ️ [WELCOME EMAIL] SMTP_PASS not set in .env. Skipping real email delivery.');
    return;
  }

  try {
    const { subject, html } = await resolveRenderedEmail('welcome', { username });
    await sendMailUsingHttpApi({ to: email, subject, html });
    debugLog(`✉️ [WELCOME EMAIL] Welcome email successfully sent to ${email}`);
  } catch (error) {
    console.error('❌ [WELCOME EMAIL] Email API welcome email delivery failed:', error.message);
  }
}

async function sendPasswordResetEmail(email, otp) {
  if (process.env.NODE_ENV !== 'production') {
    console.log('\n==================================================');
    console.log(`👑 [OTP SERVICE] PASSWORD RESET CODE FOR ${email.toUpperCase()}: ${otp}`);
    console.log('==================================================\n');
  }

  if (!process.env.SMTP_PASS) {
    debugLog('ℹ️ [PASSWORD RESET] SMTP_PASS not set in .env. Skipping real email delivery.');
    return;
  }

  try {
    const { subject, html } = await resolveRenderedEmail('passwordReset', { otp });
    await sendMailUsingHttpApi({ to: email, subject, html });
    debugLog(`✉️ [PASSWORD RESET] Reset code successfully sent to ${email}`);
  } catch (error) {
    console.error('❌ [PASSWORD RESET] Reset code delivery failed:', error.message);
  }
}

async function sendSignupBonusReminderEmail(email, username) {
  if (!process.env.SMTP_PASS) {
    debugLog('ℹ️ [OFFER EMAIL] SMTP_PASS not set in .env. Skipping real email delivery.');
    return;
  }

  try {
    const { subject, html } = await resolveRenderedEmail('signupBonusReminder', { username });
    await sendMailUsingHttpApi({ to: email, subject, html });
    debugLog(`✉️ [OFFER EMAIL] Signup bonus reminder successfully sent to ${email}`);
  } catch (error) {
    console.error('❌ [OFFER EMAIL] Signup bonus reminder delivery failed:', error.message);
  }
}

async function sendReengagementEmail(email, username) {
  if (!process.env.SMTP_PASS) {
    debugLog('ℹ️ [OFFER EMAIL] SMTP_PASS not set in .env. Skipping real email delivery.');
    return;
  }

  try {
    const { subject, html } = await resolveRenderedEmail('reengagement', { username });
    await sendMailUsingHttpApi({ to: email, subject, html });
    debugLog(`✉️ [OFFER EMAIL] Re-engagement email successfully sent to ${email}`);
  } catch (error) {
    console.error('❌ [OFFER EMAIL] Re-engagement email delivery failed:', error.message);
  }
}

module.exports = {
  sendOtpEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendSignupBonusReminderEmail,
  sendReengagementEmail,
  resolveRenderedEmail,
  resolveRenderedEmailForAnyTemplate,
  renderEmailFromFields,
  sendMailUsingHttpApi
};
