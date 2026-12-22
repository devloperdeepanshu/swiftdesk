const SuperAdmin = require('../models/SuperAdmin');
const { verifySuperAdminToken } = require('../utils/jwt');

async function authenticateSuperAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Super Admin authentication required.' });
    }

    let payload;
    try {
      payload = verifySuperAdminToken(token);
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired admin session.' });
    }

    const admin = await SuperAdmin.findById(payload.sub);
    if (!admin || !admin.isActive) {
      return res.status(401).json({ success: false, message: 'Admin account inactive or not found.' });
    }

    req.superAdmin = admin;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { authenticateSuperAdmin };
