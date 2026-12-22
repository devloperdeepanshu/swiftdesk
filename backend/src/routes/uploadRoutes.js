const express = require('express');
const multer = require('multer');
const env = require('../config/env');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');
const {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  deleteCloudinaryImage,
} = require('../config/cloudinary');

const router = express.Router();

const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadMb * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!allowedMime.has(file.mimetype)) {
      const err = new Error('Only JPEG, PNG, WEBP, and GIF images are allowed.');
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

router.get('/status', authenticate, enforceTenant, (req, res) => {
  return res.json({
    success: true,
    data: {
      storage: isCloudinaryConfigured() ? 'cloudinary' : 'unconfigured',
      hasCloudName: Boolean(env.cloudinaryCloudName),
      hasApiKey: Boolean(env.cloudinaryApiKey),
      hasApiSecret: Boolean(env.cloudinaryApiSecret),
    },
  });
});

router.post('/image', authenticate, enforceTenant, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file provided.' });
    }

    if (!isCloudinaryConfigured()) {
      const missing = [];
      if (!env.cloudinaryCloudName) missing.push('CLOUDINARY_CLOUD_NAME');
      if (!env.cloudinaryApiKey) missing.push('CLOUDINARY_API_KEY');
      if (!env.cloudinaryApiSecret) missing.push('CLOUDINARY_API_SECRET');
      return res.status(503).json({
        success: false,
        code: 'CLOUDINARY_NOT_CONFIGURED',
        message: `Cloudinary image storage is missing: ${missing.join(', ')}. Please add it in backend .env / Render Environment Variables.`,
      });
    }

    const category = req.query.folder === 'logo' || req.body?.folder === 'logo' ? 'logo' : 'menu';
    const result = await uploadBufferToCloudinary(req.file.buffer, {
      restaurantId: req.restaurantId,
      category,
    });

    return res.status(201).json({
      success: true,
      message: 'Image uploaded to Cloudinary.',
      data: {
        url: result.secure_url,
        publicId: result.public_id,
        folder: `swiftdesk/${req.restaurantId}/${category}`,
        storage: 'cloudinary',
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/image', authenticate, enforceTenant, async (req, res, next) => {
  try {
    const publicId = String(req.body?.publicId || req.query?.publicId || '').trim();
    if (!publicId) {
      return res.status(400).json({ success: false, message: 'publicId is required.' });
    }
    const result = await deleteCloudinaryImage(publicId, req.restaurantId);
    return res.json({ success: true, message: 'Image deleted.', data: result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
