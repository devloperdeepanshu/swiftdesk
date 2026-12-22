const crypto = require('crypto');
const Restaurant = require('../models/Restaurant');

function slugify(input) {
  return String(input || 'restaurant')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'restaurant';
}

function generateSecureToken(bytes = 18) {
  return crypto.randomBytes(bytes).toString('hex');
}

function generateShortToken(prefix = 'sd') {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

async function generateUniqueSlug(name) {
  const base = slugify(name);
  let candidate = base;
  let suffix = 1;
  while (await Restaurant.exists({ slug: candidate })) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

async function getNextOrderNumber(restaurantId) {
  const updated = await Restaurant.findByIdAndUpdate(
    restaurantId,
    { $inc: { orderCounter: 1 } },
    { new: true, select: 'orderCounter billingPreferences' }
  ).lean();

  const prefix = (updated?.billingPreferences?.billPrefix || 'SD').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'SD';
  const count = updated?.orderCounter || 1;
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const seq = String(count).padStart(4, '0');

  return {
    orderNumber: `${prefix}-${yy}${mm}${dd}-${seq}`,
    billNumber: `BILL-${prefix}-${seq}`,
  };
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

module.exports = {
  slugify,
  generateSecureToken,
  generateShortToken,
  generateUniqueSlug,
  getNextOrderNumber,
  hashToken,
};
