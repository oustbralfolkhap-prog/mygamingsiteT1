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
 * @returns {Promise<string>} Secure URL from Cloudinary or the original string
 */
async function uploadImage(fileStr, folder = 'uptown-slots') {
  if (!isConfigured) {
    return fileStr;
  }
  
  if (!fileStr || !fileStr.startsWith('data:image')) {
    return fileStr;
  }

  try {
    const uploadResponse = await cloudinary.uploader.upload(fileStr, {
      folder: folder,
      resource_type: 'auto'
    });
    return uploadResponse.secure_url;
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
