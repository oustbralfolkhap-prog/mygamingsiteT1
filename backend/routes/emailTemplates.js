const express = require('express');
const mongoose = require('mongoose');
const { protect, requirePermission } = require('../middleware/auth');
const User = require('../models/User');
const { EmailTemplate, AuditLog } = require('../models/index');
const { EMAIL_TEMPLATE_DEFS } = require('../config/emailTemplateDefs');
const { resolveSegment, SEGMENT_DEFS } = require('../config/playerSegments');
const { renderEmailFromFields, resolveRenderedEmailForAnyTemplate, sendMailUsingHttpApi } = require('../config/mail');
const router = express.Router();

router.use(protect);
router.use(requirePermission('emailTemplates'));

const SYSTEM_KEYS = Object.keys(EMAIL_TEMPLATE_DEFS);
const DEFAULT_INACTIVITY_DAYS = 2;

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

function escapeRegex(str) {
  return String(str || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ─── List all templates (system defs + custom docs, current values) ────────
router.get('/', async (req, res) => {
  try {
    const saved = await EmailTemplate.find({ key: { $in: SYSTEM_KEYS } }).lean();
    const savedByKey = new Map(saved.map(t => [t.key, t]));

    const systemTemplates = SYSTEM_KEYS.map(key => {
      const def = getDef(key);
      const tpl = savedByKey.get(key);
      return {
        key,
        label: def.label,
        description: def.description,
        availablePlaceholders: def.availablePlaceholders,
        requiredPlaceholders: def.requiredPlaceholders,
        isCustom: false,
        isCustomized: !!tpl,
        subject: tpl?.subject ?? def.defaultSubject,
        bodyHtml: tpl?.bodyHtml ?? def.defaultBodyHtml,
        ctaText: tpl?.ctaText ?? def.defaultCtaText,
        ctaUrl: tpl?.ctaUrl ?? def.defaultCtaUrl,
        footerText: tpl?.footerText ?? def.defaultFooterText
      };
    });

    const customDocs = await EmailTemplate.find({ isCustom: true }).sort({ createdAt: -1 }).lean();
    const customTemplates = customDocs.map(doc => ({
      key: doc.key,
      label: doc.name,
      description: 'Custom broadcast email.',
      availablePlaceholders: ['username'],
      requiredPlaceholders: [],
      isCustom: true,
      isCustomized: true,
      subject: doc.subject,
      bodyHtml: doc.bodyHtml,
      ctaText: doc.ctaText,
      ctaUrl: doc.ctaUrl,
      footerText: doc.footerText
    }));

    res.json({ success: true, data: { templates: [...systemTemplates, ...customTemplates] } });
  } catch (error) {
    console.error('[EmailTemplates] Failed to list templates:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Create a new custom template, from scratch or copied from another ─────
router.post('/custom', async (req, res) => {
  try {
    const { name, copyFromKey } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ success: false, message: 'Name is required.' });
    }

    let seed = { subject: '', bodyHtml: '<p></p>', ctaText: '', ctaUrl: '', footerText: '' };
    if (copyFromKey) {
      const def = getDef(copyFromKey);
      if (def) {
        const saved = await EmailTemplate.findOne({ key: copyFromKey }).lean();
        seed = {
          subject: saved?.subject ?? def.defaultSubject,
          bodyHtml: saved?.bodyHtml ?? def.defaultBodyHtml,
          ctaText: saved?.ctaText ?? def.defaultCtaText,
          ctaUrl: saved?.ctaUrl ?? def.defaultCtaUrl,
          footerText: saved?.footerText ?? def.defaultFooterText
        };
      } else {
        const source = await EmailTemplate.findOne({ key: copyFromKey, isCustom: true }).lean();
        if (!source) return res.status(400).json({ success: false, message: 'Template to copy from was not found.' });
        seed = { subject: source.subject, bodyHtml: source.bodyHtml, ctaText: source.ctaText, ctaUrl: source.ctaUrl, footerText: source.footerText };
      }
    }

    const key = `custom_${new mongoose.Types.ObjectId().toHexString()}`;
    const template = await EmailTemplate.create({
      key,
      name: name.trim(),
      isCustom: true,
      updatedBy: req.user._id,
      ...seed
    });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'CREATE_EMAIL_TEMPLATE',
      entityType: 'EmailTemplate',
      entityId: template._id,
      metadata: { key, name: template.name, copyFromKey: copyFromKey || null },
      status: 'success'
    });

    res.json({
      success: true,
      data: {
        template: {
          key: template.key,
          label: template.name,
          description: 'Custom broadcast email.',
          availablePlaceholders: ['username'],
          requiredPlaceholders: [],
          isCustom: true,
          isCustomized: true,
          subject: template.subject,
          bodyHtml: template.bodyHtml,
          ctaText: template.ctaText,
          ctaUrl: template.ctaUrl,
          footerText: template.footerText
        }
      }
    });
  } catch (error) {
    console.error('[EmailTemplates] Failed to create custom template:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Audience picker metadata (segment labels + live counts) ───────────────
router.get('/segments', async (req, res) => {
  try {
    const days = parseInt(req.query.days, 10) || DEFAULT_INACTIVITY_DAYS;
    const counts = await Promise.all(SEGMENT_DEFS.map(def => resolveSegment(def.key, days).then(users => users.length)));
    const segments = SEGMENT_DEFS.map((def, i) => ({ ...def, count: counts[i] }));
    res.json({ success: true, data: { segments, days } });
  } catch (error) {
    console.error('[EmailTemplates] Failed to load segments:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Search for a single player to email directly ───────────────────────────
router.get('/players/search', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ success: true, data: { players: [] } });

    const searchRegex = new RegExp(escapeRegex(q), 'i');
    const players = await User.find({
      role: 'user',
      isGuest: { $ne: true },
      status: 'active',
      $or: [{ name: searchRegex }, { username: searchRegex }, { email: searchRegex }]
    }).select('_id name email username').limit(8).lean();

    res.json({ success: true, data: { players } });
  } catch (error) {
    console.error('[EmailTemplates] Failed to search players:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Preview the rendered HTML for a draft (not necessarily saved) ──────────
router.post('/:key/preview', async (req, res) => {
  try {
    const variant = getDef(req.params.key)?.variant || 'simple';
    const { subject, bodyHtml, ctaText, ctaUrl, footerText } = req.body;
    const { html } = renderEmailFromFields(
      { subject, bodyHtml, ctaText, ctaUrl, footerText, variant },
      { otp: '123456', username: req.user.username || 'TestPlayer' }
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
    const variant = getDef(req.params.key)?.variant || 'simple';
    const { subject, bodyHtml, ctaText, ctaUrl, footerText } = req.body;
    const { subject: renderedSubject, html } = renderEmailFromFields(
      { subject, bodyHtml, ctaText, ctaUrl, footerText, variant },
      { otp: '123456', username: req.user.username || 'TestPlayer' }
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

// ─── Send a template to a player segment or a specific player ──────────────
router.post('/send', async (req, res) => {
  try {
    const { templateKey, segment, days, userId } = req.body;

    const def = getDef(templateKey);
    if (def) {
      if (def.requiredPlaceholders.includes('otp')) {
        return res.status(400).json({ success: false, message: 'This template carries a one-time code and can\'t be sent as a broadcast.' });
      }
    } else {
      const exists = await EmailTemplate.exists({ key: templateKey, isCustom: true });
      if (!exists) return res.status(400).json({ success: false, message: 'Unknown template.' });
    }

    let recipients;
    if (userId) {
      const user = await User.findOne({ _id: userId, role: 'user', isGuest: { $ne: true }, status: 'active' })
        .select('_id name username email').lean();
      if (!user) return res.status(400).json({ success: false, message: 'Player not found or not eligible to receive email.' });
      recipients = [user];
    } else {
      const effectiveDays = parseInt(days, 10) || DEFAULT_INACTIVITY_DAYS;
      recipients = await resolveSegment(segment, effectiveDays);
      if (recipients === null) return res.status(400).json({ success: false, message: 'Unknown segment.' });
    }

    if (recipients.length === 0) {
      return res.json({ success: true, data: { sentCount: 0, failedCount: 0 } });
    }

    let sentCount = 0;
    let failedCount = 0;
    for (const u of recipients) {
      try {
        const rendered = await resolveRenderedEmailForAnyTemplate(templateKey, { username: u.username });
        if (!rendered) throw new Error('Template not found at send time');
        await sendMailUsingHttpApi({ to: u.email, subject: rendered.subject, html: rendered.html });
        sentCount++;
      } catch (e) {
        failedCount++;
        console.error(`[EmailTemplates] Failed to send to ${u.email}:`, e.message);
      }
    }

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'SEND_EMAIL_TEMPLATE',
      entityType: 'EmailTemplate',
      metadata: { templateKey, segment: userId ? undefined : segment, days: segment === 'inactive' ? days : undefined, userId: userId || undefined, recipientCount: recipients.length, sentCount, failedCount },
      status: 'success'
    });

    res.json({ success: true, data: { sentCount, failedCount } });
  } catch (error) {
    console.error('[EmailTemplates] Failed to send template:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Save a template override ────────────────────────────────────────────────
router.put('/:key', async (req, res) => {
  try {
    const { key } = req.params;
    const def = getDef(key);
    if (!def) {
      const existing = await EmailTemplate.exists({ key, isCustom: true });
      if (!existing) return res.status(400).json({ success: false, message: 'Unknown template.' });
    }

    const { subject, bodyHtml, ctaText, ctaUrl, footerText } = req.body;
    if (!subject?.trim() || !bodyHtml?.trim()) {
      return res.status(400).json({ success: false, message: 'Subject and body are required.' });
    }

    if (def) {
      const missing = missingRequiredPlaceholders(def, { subject, bodyHtml, footerText });
      if (missing.length) {
        return res.status(400).json({
          success: false,
          message: `This template must include ${missing.map(t => `{{${t}}}`).join(', ')} somewhere in the subject, body, or footer.`
        });
      }
    }

    const template = await EmailTemplate.findOneAndUpdate(
      { key },
      {
        $set: {
          subject: subject.trim(),
          bodyHtml,
          ctaText: ctaText?.trim() || '',
          ctaUrl: ctaUrl?.trim() || '',
          footerText: footerText?.trim() || '',
          updatedBy: req.user._id
        }
      },
      { upsert: !!def, new: true }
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

// ─── Reset a system template back to its hardcoded default ─────────────────
router.post('/:key/reset', async (req, res) => {
  try {
    const { key } = req.params;
    const def = getDef(key);
    if (!def) {
      return res.status(400).json({ success: false, message: "Custom templates have no default to reset to -- delete it instead." });
    }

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

// ─── Delete a custom template ───────────────────────────────────────────────
router.delete('/:key', async (req, res) => {
  try {
    const { key } = req.params;
    const deleted = await EmailTemplate.findOneAndDelete({ key, isCustom: true });
    if (!deleted) {
      return res.status(400).json({ success: false, message: 'Only custom templates can be deleted.' });
    }

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'DELETE_EMAIL_TEMPLATE',
      entityType: 'EmailTemplate',
      metadata: { key, name: deleted.name },
      status: 'success'
    });

    res.json({ success: true, data: { key } });
  } catch (error) {
    console.error('[EmailTemplates] Failed to delete template:', error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
