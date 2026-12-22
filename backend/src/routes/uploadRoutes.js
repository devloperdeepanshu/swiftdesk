const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const crypto = require('crypto');
const env = require('../config/env');
const { authenticate } = require('../middleware/auth');
const { enforceTenant } = require('../middleware/tenant');

const router = express.Router();

const uploadPath = path.resolve(__dirname, '../../', env.uploadDir);
if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
}

const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const tenantDir = path.join(uploadPath, String(req.restaurantId));
    fs.mkdirSync(tenantDir, { recursive: true });
    cb(null, tenantDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.png';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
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

router.post('/image', authenticate, enforceTenant, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No image file provided.' });
  }
  const relativeUrl = `/uploads/${req.restaurantId}/${req.file.filename}`;
  return res.status(201).json({
    success: true,
    message: 'Image uploaded successfully.',
    data: { url: relativeUrl },
  });
});

module.exports = router;
