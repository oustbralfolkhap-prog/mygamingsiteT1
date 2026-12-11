const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const { EmailTemplate, AuditLog } = require('../models/index');
const { EMAIL_TEMPLATE_DEFS } = require('../config/emailTemplateDefs');
const { renderEmailFromFields, sendMailUsingHttpApi } = require('../config/mail');
const router = express.Router();

router.use(protect);
router.use(requirePermission('emailTemplates'));

const TEMPLATE_KEYS = Object.keys(EMAIL_TEMPLATE_DEFS);

function getDef(key) {
  return EMAIL_TEMPLATE_DEFS[key] || null;
}

// A field is valid for every required placeholder iff `{{token}}` appears
// somewhere in subject/body/footer -- scanning all three rather than just
// one field lets an admin place e.g. {{otp}} wherever reads best.
function missingRequiredPlaceholders(def, { subject, bodyHtml, footerText }) {
  const haystack = `${subject || ''} ${bodyHtml || ''} ${footerText || ''}`;
  return def.requiredPlaceholders.filter(token => !haystack.includes(`{{${token}}}`));
}

// ─── List all templates (current values, falling back to defaults) ──────────
router.get('/', async (req, res) => {
  try {
    const saved = await EmailTemplate.find({ key: { $in: TEMPLATE_KEYS } }).lean();
    const savedByKey = new Map(saved.map(t => [t.key, t]));

    const templates = TEMPLATE_KEYS.map(key => {
      const def = getDef(key);
      const tpl = savedByKey.get(key);
      return {
        key,
        label: def.label,
        description: def.description,
        availablePlaceholders: def.availablePlaceholders,
        requiredPlaceholders: def.requiredPlaceholders,
        isCustomized: !!tpl,
        subject: tpl?.subject ?? def.defaultSubject,
        bodyHtml: tpl?.bodyHtml ?? def.defaultBodyHtml,
        ctaText: tpl?.ctaText ?? def.defaultCtaText,
        ctaUrl: tpl?.ctaUrl ?? def.defaultCtaUrl,
        footerText: tpl?.footerText ?? def.defaultFooterText
      };
    });

    res.json({ success: true, data: { templates } });
  } catch (error) {
    console.error('[EmailTemplates] Failed to list templates:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Preview the rendered HTML for a draft (not necessarily saved) ──────────
router.post('/:key/preview', async (req, res) => {
  try {
    const def = getDef(req.params.key);
    if (!def) return res.status(400).json({ success: false, message: 'Unknown template.' });

    const { subject, bodyHtml, ctaText, ctaUrl, footerText } = req.body;
    const { html } = renderEmailFromFields(
      { subject, bodyHtml, ctaText, ctaUrl, footerText, variant: def.variant },
      { otp: '123456', name: req.user.name || 'Test Player' }
    );

    res.json({ success: true, data: { html } });
  } catch (error) {
    console.error('[EmailTemplates] Failed to render preview:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Send a test copy of a draft to the requesting admin's own inbox ────────
router.post('/:key/test-send', async (req, res) => {
  try {
    const def = getDef(req.params.key);
    if (!def) return res.status(400).json({ success: false, message: 'Unknown template.' });

    const { subject, bodyHtml, ctaText, ctaUrl, footerText } = req.body;
    const { subject: renderedSubject, html } = renderEmailFromFields(
      { subject, bodyHtml, ctaText, ctaUrl, footerText, variant: def.variant },
      { otp: '123456', name: req.user.name || 'Test Player' }
    );

    await sendMailUsingHttpApi({
      to: req.user.email,
      subject: `[TEST] ${renderedSubject}`,
      html
    });

    res.json({ success: true, data: { sentTo: req.user.email } });
  } catch (error) {
    console.error('[EmailTemplates] Failed to send test email:', error);
    res.status(500).json({ success: false, message: 'Failed to send test email. Please try again.' });
  }
});

// ─── Save a template override ────────────────────────────────────────────────
router.put('/:key', async (req, res) => {
  try {
    const { key } = req.params;
    const def = getDef(key);
    if (!def) return res.status(400).json({ success: false, message: 'Unknown template.' });

    const { subject, bodyHtml, ctaText, ctaUrl, footerText } = req.body;
    if (!subject?.trim() || !bodyHtml?.trim()) {
      return res.status(400).json({ success: false, message: 'Subject and body are required.' });
    }

    const missing = missingRequiredPlaceholders(def, { subject, bodyHtml, footerText });
    if (missing.length) {
      return res.status(400).json({
        success: false,
        message: `This template must include ${missing.map(t => `{{${t}}}`).join(', ')} somewhere in the subject, body, or footer.`
      });
    }

    const template = await EmailTemplate.findOneAndUpdate(
      { key },
      {
        key,
        subject: subject.trim(),
        bodyHtml,
        ctaText: ctaText?.trim() || '',
        ctaUrl: ctaUrl?.trim() || '',
        footerText: footerText?.trim() || '',
        updatedBy: req.user._id
      },
      { upsert: true, new: true }
    );

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'UPDATE_EMAIL_TEMPLATE',
      entityType: 'EmailTemplate',
      entityId: template._id,
      metadata: { key },
      status: 'success'
    });

    res.json({ success: true, data: { template } });
  } catch (error) {
    console.error('[EmailTemplates] Failed to save template:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Reset a template back to its hardcoded default ─────────────────────────
router.post('/:key/reset', async (req, res) => {
  try {
    const { key } = req.params;
    const def = getDef(key);
    if (!def) return res.status(400).json({ success: false, message: 'Unknown template.' });

    await EmailTemplate.deleteOne({ key });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'RESET_EMAIL_TEMPLATE',
      entityType: 'EmailTemplate',
      metadata: { key },
      status: 'success'
    });

    res.json({
      success: true,
      data: {
        key,
        subject: def.defaultSubject,
        bodyHtml: def.defaultBodyHtml,
        ctaText: def.defaultCtaText,
        ctaUrl: def.defaultCtaUrl,
        footerText: def.defaultFooterText
      }
    });
  } catch (error) {
    console.error('[EmailTemplates] Failed to reset template:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
