const express = require('express');
const { protect, requirePermission } = require('../middleware/auth');
const User = require('../models/User');
const { KycSubmission, AuditLog } = require('../models/index');
const { uploadImage } = require('../config/cloudinary');
const { notifyUser } = require('../config/notifications');
const { getIO } = require('../config/socket');
const router = express.Router();

// Loose normalization for cross-submission ID-number matching -- strips
// spaces/dashes and ignores case so "P-987654", "p 987654" and "P987654"
// are all recognized as the same document number shared across accounts.
function normalizeIdNumber(idNumber) {
  return (idNumber || '').trim().toLowerCase().replace(/[\s-]/g, '');
}

// ─── Player: get my current KYC status + latest submission ───────────────────
router.get('/status', protect, async (req, res) => {
  try {
    const submission = await KycSubmission.findOne({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .select('-idNumber')
      .lean();
    res.json({ success: true, data: { kycStatus: req.user.kycStatus, submission } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Player: submit (or resubmit after rejection) ─────────────────────────────
router.post('/submit', protect, async (req, res) => {
  try {
    if (req.user.kycStatus === 'pending') {
      return res.status(400).json({ success: false, message: 'Your verification is already under review.' });
    }
    if (req.user.kycStatus === 'approved') {
      return res.status(400).json({ success: false, message: 'Your identity has already been verified.' });
    }

    const {
      legalFirstName, legalMiddleName, legalLastName, dateOfBirth, nationality, gender,
      street, apartmentUnit, city, state, zip, country,
      idType, idNumber, idFrontUrl, idBackUrl
    } = req.body;

    const missing = [];
    if (!legalFirstName?.trim()) missing.push('legal first name');
    if (!legalLastName?.trim()) missing.push('legal last name');
    if (!dateOfBirth) missing.push('date of birth');
    if (!nationality?.trim()) missing.push('nationality');
    if (!street?.trim()) missing.push('street address');
    if (!city?.trim()) missing.push('city');
    if (!state?.trim()) missing.push('state');
    if (!zip?.trim()) missing.push('ZIP code');
    if (!country?.trim()) missing.push('country');
    if (!['passport', 'national_id', 'drivers_license'].includes(idType)) missing.push('ID type');
    if (!idNumber?.trim()) missing.push('ID number');
    if (!idFrontUrl) missing.push('front of ID photo');
    if (!idBackUrl) missing.push('back of ID photo');
    if (missing.length) {
      return res.status(400).json({ success: false, message: `Please provide: ${missing.join(', ')}.` });
    }

    // Mirrors KycView.vue's own validation -- these are format checks, not
    // just presence, so a request that skips the frontend (or a stale
    // client) can't still land garbage data (e.g. a ZIP of letters, a name
    // of digits) for an admin to review.
    const NAME_RE = /^[\p{L}][\p{L}\s'-]*$/u;
    const US_ZIP_RE = /^\d{5}(-\d{4})?$/;
    const GENERIC_POSTAL_RE = /^[A-Za-z0-9][A-Za-z0-9\s-]{1,9}$/;
    const invalid = [];
    if (!NAME_RE.test(legalFirstName.trim())) invalid.push('first name');
    if (!NAME_RE.test(legalLastName.trim())) invalid.push('last name');
    if (legalMiddleName?.trim() && !NAME_RE.test(legalMiddleName.trim())) invalid.push('middle name');
    if (/^\d+$/.test(state.trim())) invalid.push('state');
    if (/^\d+$/.test(city.trim())) invalid.push('city');
    const trimmedZip = zip.trim();
    const zipValid = (country || 'United States').trim() === 'United States' ? US_ZIP_RE.test(trimmedZip) : GENERIC_POSTAL_RE.test(trimmedZip);
    if (!zipValid) invalid.push('ZIP code');
    if (!/^[A-Za-z0-9\s-]{4,30}$/.test(idNumber.trim())) invalid.push('ID number');
    if (invalid.length) {
      return res.status(400).json({ success: false, message: `Please enter a valid ${invalid.join(', ')}.` });
    }

    const dob = new Date(dateOfBirth);
    const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
    if (isNaN(dob.getTime()) || age < 18) {
      return res.status(400).json({ success: false, message: 'You must be at least 18 years old to verify your identity.' });
    }

    // Front and back are independent uploads -- running them concurrently
    // instead of one after another cuts submission time meaningfully
    // (measured ~3.2s sequential vs ~2.3s concurrent locally for two ~5MB
    // ID photos; real-world savings depend on Cloudinary's own per-key
    // concurrency handling, so it won't be a clean 2x).
    const [uploadedFrontUrl, uploadedBackUrl] = await Promise.all([
      uploadImage(idFrontUrl, 'kyc', true),
      uploadImage(idBackUrl, 'kyc', true)
    ]);

    const submission = await KycSubmission.create({
      userId: req.user._id,
      legalFirstName: legalFirstName.trim(),
      legalMiddleName: legalMiddleName?.trim() || undefined,
      legalLastName: legalLastName.trim(),
      dateOfBirth: dob,
      nationality: nationality.trim(),
      gender: ['male', 'female', 'other'].includes(gender) ? gender : '',
      address: {
        street: street.trim(),
        apartmentUnit: apartmentUnit?.trim() || undefined,
        city: city.trim(),
        state: state.trim(),
        zip: zip.trim(),
        country: (country || 'United States').trim()
      },
      idType,
      idNumber: idNumber.trim(),
      idFrontUrl: uploadedFrontUrl,
      idBackUrl: uploadedBackUrl,
      status: 'pending'
    });

    await User.findByIdAndUpdate(req.user._id, { kycStatus: 'pending' });

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: 'KYC_SUBMITTED',
      entityType: 'KycSubmission',
      entityId: submission._id,
      status: 'success'
    });

    // Live push to any admin currently on the KYC review page -- see
    // AdminKyc.vue's socket listener. Without this, a player who resubmits
    // after a rejection creates a brand new KycSubmission document that an
    // already-open admin page has no way of knowing about, leaving it
    // showing the superseded (rejected) one until a manual refresh.
    try {
      getIO().to('room:kyc').emit('kyc_submitted', {
        ...submission.toObject(),
        userId: { _id: req.user._id, name: req.user.name, username: req.user.username, vipTier: req.user.vipTier }
      });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    res.status(201).json({ success: true, message: 'Verification submitted. We’ll review it shortly.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Admin: list submissions ───────────────────────────────────────────────────
router.get('/admin/submissions', protect, requirePermission('kyc'), async (req, res) => {
  try {
    const { status } = req.query;
    const query = {};
    if (status && ['pending', 'approved', 'rejected'].includes(status)) query.status = status;

    // idFrontUrl/idBackUrl are base64 image data (no Cloudinary configured)
    // -- excluded here to keep the list payload small; fetched on-demand via
    // GET /admin/submissions/:id below when staff opens a specific row.
    const submissions = await KycSubmission.find(query)
      .select('-idFrontUrl -idBackUrl')
      .sort({ createdAt: -1 })
      .limit(200)
      .populate('userId', 'name username vipTier')
      .populate('reviewedBy', 'name')
      .lean();

    // Heads-up flag only -- lets the admin spot a likely duplicate straight
    // from the list without opening each one. Built from a separate
    // unfiltered, all-statuses pass over the whole collection (not just
    // this filtered/capped page), so e.g. viewing the "Pending" tab still
    // flags a submission whose ID number was already used -- and approved
    // -- on a different account. The detail view is the authoritative,
    // full-detail check.
    // Excluding _id lets this be answered entirely from the
    // {idNumber:1, userId:1} index (models/index.js) instead of reading
    // every full document off disk.
    const allIdNumbers = await KycSubmission.find().select('idNumber userId -_id').lean();
    const byNormId = new Map();
    for (const s of allIdNumbers) {
      const key = normalizeIdNumber(s.idNumber);
      if (!key) continue;
      if (!byNormId.has(key)) byNormId.set(key, new Set());
      byNormId.get(key).add(s.userId.toString());
    }
    for (const s of submissions) {
      const key = normalizeIdNumber(s.idNumber);
      s.hasDuplicateId = key ? byNormId.get(key).size > 1 : false;
    }

    res.json({ success: true, data: submissions });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Admin: single submission detail (includes ID number + image URLs) ────────
router.get('/admin/submissions/:id', protect, requirePermission('kyc'), async (req, res) => {
  try {
    const submission = await KycSubmission.findById(req.params.id)
      .populate('userId', 'name username email vipTier kycStatus')
      .populate('reviewedBy', 'name')
      .lean();
    if (!submission) return res.status(404).json({ success: false, message: 'Submission not found.' });

    // Full-collection check (not just the capped/filtered list) for any
    // other account that has ever submitted the same ID number -- e.g. one
    // player's already-verified ID being reused on a second account. Shown
    // to the admin so they can decide rather than approving blind.
    const normTarget = normalizeIdNumber(submission.idNumber);
    let duplicates = [];
    if (normTarget) {
      const others = await KycSubmission.find({ userId: { $ne: submission.userId._id } })
        .select('userId idNumber status idType createdAt')
        .populate('userId', 'name username email kycStatus')
        .lean();
      duplicates = others
        .filter(o => normalizeIdNumber(o.idNumber) === normTarget)
        .map(o => ({ _id: o._id, idNumber: o.idNumber, idType: o.idType, status: o.status, createdAt: o.createdAt, user: o.userId }));
    }

    // The player's most recent earlier submission (if any) -- e.g. this one
    // is a resubmission after a prior rejection. Surfaced so the admin can
    // see why it was rejected last time and what actually changed, without
    // digging through the full submissions list for the same account.
    const prior = await KycSubmission.findOne({
      userId: submission.userId._id,
      _id: { $ne: submission._id },
      createdAt: { $lt: submission.createdAt }
    }).sort({ createdAt: -1 }).lean();

    let previousSubmission = null;
    if (prior) {
      const { idFrontUrl, idBackUrl, ...rest } = prior;
      previousSubmission = {
        ...rest,
        // Images themselves are excluded (base64, can be several MB each) --
        // only whether they changed is useful for the diff view.
        idImagesChanged: idFrontUrl !== submission.idFrontUrl || idBackUrl !== submission.idBackUrl
      };
    }

    res.json({ success: true, data: { ...submission, duplicates, previousSubmission } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Admin: approve/reject ──────────────────────────────────────────────────────
router.patch('/admin/submissions/:id', protect, requirePermission('kyc'), async (req, res) => {
  try {
    const { status, rejectionReason } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }
    if (status === 'rejected' && !rejectionReason?.trim()) {
      return res.status(400).json({ success: false, message: 'A rejection reason is required.' });
    }

    // Atomically claim the pending->status transition so a duplicate/replayed
    // or concurrent review can't both pass and both notify the player twice.
    const submission = await KycSubmission.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      {
        status,
        rejectionReason: status === 'rejected' ? rejectionReason.trim() : undefined,
        reviewedBy: req.user._id,
        reviewedAt: new Date()
      },
      { new: true }
    );
    if (!submission) {
      const existing = await KycSubmission.findById(req.params.id).select('status').lean();
      if (!existing) return res.status(404).json({ success: false, message: 'Submission not found.' });
      return res.status(400).json({ success: false, message: 'This submission has already been reviewed.' });
    }

    // On approval, carry the verified legal name onto the account itself --
    // firstName/lastName otherwise stay blank forever since nothing else
    // ever sets them (they're plain admin-editable fields, not collected at
    // signup). The KYC submission's legal name is the authoritative,
    // ID-verified value once approved, so it overwrites whatever was there.
    const profileUpdate = { kycStatus: status };
    if (status === 'approved') {
      profileUpdate.firstName = submission.legalFirstName;
      profileUpdate.lastName = submission.legalLastName;
    }
    await User.findByIdAndUpdate(submission.userId, profileUpdate);

    // Live push so the pending-count nav badge (SideNav.vue) decrements
    // instantly instead of only on next refresh.
    try {
      getIO().to('room:kyc').emit('kyc_resolved', { _id: submission._id, status });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

    await AuditLog.create({
      actorId: req.user._id,
      actorEmail: req.user.email,
      action: `KYC_${status.toUpperCase()}`,
      entityType: 'KycSubmission',
      entityId: submission._id,
      metadata: { userId: submission.userId, rejectionReason: rejectionReason || '' },
      status: 'success'
    });

    if (status === 'approved') {
      await notifyUser(submission.userId, {
        type: 'kyc_approved',
        tone: 'success',
        title: 'Identity Verified',
        message: 'Your identity has been verified! You can now request withdrawals.'
      });
    } else {
      await notifyUser(submission.userId, {
        type: 'kyc_rejected',
        tone: 'error',
        title: 'Verification Rejected',
        message: `Your identity verification was rejected. Reason: ${rejectionReason.trim().replace(/\.+$/, '')}. Please resubmit with corrected information.`
      });
    }

    // Populate userId too, not just reviewedBy -- the frontend merges this
    // response straight into its already-populated selectedSubmission/list
    // row (AdminKyc.vue's reviewSubmission()), so leaving userId as a bare
    // ObjectId here overwrites the player's name/username with it, showing
    // "Unknown" in the UI until the next full list refresh.
    await submission.populate([
      { path: 'userId', select: 'name username vipTier' },
      { path: 'reviewedBy', select: 'name' }
    ]);
    res.json({ success: true, data: submission });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

module.exports = router;
