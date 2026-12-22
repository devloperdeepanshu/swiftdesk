const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Subscription = require('../models/Subscription');
const { verifyUserToken } = require('../utils/jwt');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required. Please log in.' });
    }

    let payload;
    try {
      payload = verifyUserToken(token);
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired session. Please log in again.' });
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Account is inactive or not found.' });
    }

    // Strict integrity check: token restaurantId must match database user.restaurantId
    if (String(user.restaurantId) !== String(payload.rid)) {
      return res.status(403).json({ success: false, message: 'Tenant mismatch detected.' });
    }

    const restaurant = await Restaurant.findById(user.restaurantId);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant workspace not found.' });
    }
    if (restaurant.status === 'suspended') {
      return res.status(403).json({
        success: false,
        code: 'RESTAURANT_SUSPENDED',
        message: restaurant.suspensionReason || 'Your restaurant account has been suspended. Please contact SwiftDesk support.',
      });
    }

    const subscription = await Subscription.findOne({ restaurantId: restaurant._id }).lean();

    req.user = user;
    req.restaurant = restaurant;
    req.restaurantId = restaurant._id;
    req.subscription = subscription || null;

    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { authenticate };
