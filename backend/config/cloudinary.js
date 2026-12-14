const cloudinary = require('cloudinary').v2;

const isConfigured = !!(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

if (isConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
} else {
  console.warn("⚠️ Warning: Cloudinary is not configured. Falling back to local Base64 storage in database.");
}

/**
 * Uploads a base64 string or file path to Cloudinary.
 * Falls back to returning the original string if Cloudinary is not configured.
 * @param {string} fileStr - Base64 string (including data URL prefix)
 * @param {string} folder - Folder name in Cloudinary
 * @param {boolean} sensitive - If true, uploads with Cloudinary's "authenticated"
 *   delivery type and returns a signed URL that expires, instead of a
 *   permanent public URL — use for financially/personally sensitive images
 *   (payment proofs, receipts, chat attachments) where anyone who ever
 *   obtains the URL should not be able to view it indefinitely.
 * @returns {Promise<string>} Secure (optionally signed) URL, or the original string
 */
async function uploadImage(fileStr, folder = 'fortune-palace', sensitive = false) {
  if (!isConfigured) {
    return fileStr;
  }

  if (!fileStr) {
    return fileStr;
  }

  // Pass through anything that isn't a fresh data: URI unchanged (an
  // already-hosted https://... URL from a prior save that the caller didn't
  // touch this time). But a data: URI that ISN'T data:image/... is a client
  // claiming to upload a "photo" that's actually something else -- every
  // caller of this function (KYC docs, payment proofs, avatars, QR codes,
  // support/chat attachments) only ever wants an image here, and the
  // client-side `accept="image/*"` guard this backs up is trivially
  // bypassed (drag-and-drop, or a direct API call). Reject outright rather
  // than silently storing it as-is.
  if (fileStr.startsWith('data:') && !fileStr.startsWith('data:image/')) {
    throw new Error('Only image files are allowed for this upload.');
  }
  if (!fileStr.startsWith('data:image')) {
    return fileStr;
  }

  try {
    const uploadResponse = await cloudinary.uploader.upload(fileStr, {
      folder: folder,
      resource_type: 'auto',
      ...(sensitive ? { type: 'authenticated' } : {})
    });

    if (!sensitive) {
      return uploadResponse.secure_url;
    }

    // One-year signed URL — long enough to never expire in practice for how
    // these are used (support/admin review), but not a forever-public link.
    return cloudinary.utils.private_download_url(uploadResponse.public_id, uploadResponse.format, {
      resource_type: uploadResponse.resource_type,
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60
    });
  } catch (error) {
    console.error("Cloudinary upload failed:", error);
    return fileStr; // Fallback to base64 so user uploads do not crash
  }
}

module.exports = {
  cloudinary,
  uploadImage,
  isConfigured
};
