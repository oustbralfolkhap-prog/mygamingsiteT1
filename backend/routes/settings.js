const express = require('express');
const { protect, requireRole } = require('../middleware/auth');
const { Settings, AuditLog } = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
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

module.exports = router;
