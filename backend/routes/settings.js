const express = require('express');
const { protect, requireRole } = require('../middleware/auth');
const { Settings, AuditLog } = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
const {
  sendTestEmail,
  renderTemplate,
  DEFAULT_OTP_SUBJECT,
  DEFAULT_OTP_HTML,
  DEFAULT_WELCOME_SUBJECT,
  DEFAULT_WELCOME_HTML
} = require('../config/mail');
const router = express.Router();

// Deployment-wide branding settings are a single document -- there's exactly
// one per database (one per self-hosted customer), created on first read.
async function getOrCreateSettings() {
  let settings = await Settings.findOne({});
  if (!settings) {
    settings = await Settings.create({});
  }
  return settings;
}

// ─── Get Settings ─────────────────────────────────────────────────────────────
// Public and unauthenticated on purpose: the frontend needs the site's brand
// identity (name, logo, meta description) before a visitor has logged in --
// on the homepage, the login page, everywhere.
router.get('/', async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({
      success: true,
      data: {
        siteName: settings.siteName,
        tagline: settings.tagline,
        logoUrl: settings.logoUrl,
        faviconUrl: settings.faviconUrl,
        metaDescription: settings.metaDescription,
        supportEmail: settings.supportEmail
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Update Settings ──────────────────────────────────────────────────────────
// Superadmin-only: this controls the deployment's entire public identity.
router.patch('/', protect, requireRole('superadmin'), async (req, res) => {
  try {
    const { siteName, tagline, logoUrl, faviconUrl, metaDescription, supportEmail } = req.body;
    const settings = await getOrCreateSettings();

    if (siteName !== undefined) {
      if (!siteName.trim()) return res.status(400).json({ success: false, message: 'Site name cannot be empty.' });
      settings.siteName = siteName.trim();
    }
    if (tagline !== undefined) settings.tagline = tagline.trim();
    if (metaDescription !== undefined) settings.metaDescription = metaDescription.trim();
    if (supportEmail !== undefined) settings.supportEmail = supportEmail.trim();

    // Logo/favicon: either a fresh base64 upload (starts with "data:image") or
    // an already-hosted URL passed straight through unchanged.
    if (logoUrl !== undefined) {
      settings.logoUrl = logoUrl.startsWith('data:image') ? await uploadImage(logoUrl, 'branding') : logoUrl;
    }
    if (faviconUrl !== undefined) {
      settings.faviconUrl = faviconUrl.startsWith('data:image') ? await uploadImage(faviconUrl, 'branding') : faviconUrl;
    }

    settings.updatedBy = req.user._id;
    await settings.save();

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'SETTINGS_UPDATED',
      entityType: 'Settings',
      entityId: settings._id,
      status: 'success'
    });

    res.json({
      success: true,
      data: {
        siteName: settings.siteName,
        tagline: settings.tagline,
        logoUrl: settings.logoUrl,
        faviconUrl: settings.faviconUrl,
        metaDescription: settings.metaDescription,
        supportEmail: settings.supportEmail
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Email Templates ──────────────────────────────────────────────────────────
// Kept separate from the main branding fields above since it's a distinct,
// higher-risk editing surface (raw HTML) with its own defaults/reset/test flow.

// Built-in defaults — lets the admin UI pre-fill a fresh textarea, and power
// a "Reset to Default" button, without duplicating the template text in two
// codebases.
router.get('/email-templates/defaults', protect, requireRole('superadmin'), (req, res) => {
  res.json({
    success: true,
    data: {
      otpSubject: DEFAULT_OTP_SUBJECT,
      otpHtml: DEFAULT_OTP_HTML,
      welcomeSubject: DEFAULT_WELCOME_SUBJECT,
      welcomeHtml: DEFAULT_WELCOME_HTML
    }
  });
});

router.get('/email-templates', protect, requireRole('superadmin'), async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({ success: true, data: settings.emailTemplates });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

router.patch('/email-templates', protect, requireRole('superadmin'), async (req, res) => {
  try {
    const { otpSubject, otpHtml, welcomeSubject, welcomeHtml } = req.body;
    // otpHtml carries the actual verification code -- if it's set but doesn't
    // even reference {{OTP}}, a user would never see their code and be
    // silently locked out of signing in. Empty string (= reset to default) is
    // always allowed through.
    if (otpHtml && !otpHtml.includes('{{OTP}}')) {
      return res.status(400).json({ success: false, message: 'The OTP email template must include the {{OTP}} token, or users won\'t see their verification code.' });
    }

    const settings = await getOrCreateSettings();
    if (otpSubject !== undefined) settings.emailTemplates.otpSubject = otpSubject;
    if (otpHtml !== undefined) settings.emailTemplates.otpHtml = otpHtml;
    if (welcomeSubject !== undefined) settings.emailTemplates.welcomeSubject = welcomeSubject;
    if (welcomeHtml !== undefined) settings.emailTemplates.welcomeHtml = welcomeHtml;
    settings.updatedBy = req.user._id;
    await settings.save();

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'EMAIL_TEMPLATES_UPDATED',
      entityType: 'Settings',
      entityId: settings._id,
      status: 'success'
    });

    res.json({ success: true, data: settings.emailTemplates });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Sends a draft (possibly unsaved) template to the requesting superadmin's own
// inbox with sample token values, so they can see real rendering/deliverability
// before committing a change that real signup/login emails depend on.
router.post('/email-templates/test', protect, requireRole('superadmin'), async (req, res) => {
  try {
    const { template, subject, html } = req.body;
    if (!subject || !html) {
      return res.status(400).json({ success: false, message: 'Subject and HTML are required.' });
    }

    const settings = await getOrCreateSettings();
    const dashboardUrl = `${(process.env.FRONTEND_URL || 'https://uptownslots.com').split(',')[0].trim()}/dashboard`;
    const sampleTokens = template === 'welcome'
      ? {
          NAME: 'Jordan',
          SITE_NAME: settings.siteName,
          SITE_NAME_UPPER: settings.siteName.toUpperCase(),
          TAGLINE: settings.tagline,
          DASHBOARD_URL: dashboardUrl,
          DOMAIN: new URL(dashboardUrl).host
        }
      : {
          OTP: '123456',
          EMAIL: req.user.email,
          SITE_NAME: settings.siteName,
          SITE_NAME_UPPER: settings.siteName.toUpperCase(),
          TAGLINE: settings.tagline
        };

    await sendTestEmail(req.user.email, renderTemplate(subject, sampleTokens), renderTemplate(html, sampleTokens));
    res.json({ success: true, message: `Test email sent to ${req.user.email}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message || 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
