const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { isValidEmail, sanitizeString, isValidObjectId } = require('../middleware/validate');
const { logAudit } = require('../utils/audit');

function normalizePermissions(role, raw = {}) {
  if (role === 'owner') {
    return { manageMenu: true, viewReports: true, manageTables: true, manageOrders: true };
  }
  const hasExplicit =
    raw &&
    typeof raw === 'object' &&
    ['manageMenu', 'viewReports', 'manageTables', 'manageOrders'].some((k) => k in raw);

  if (hasExplicit) {
    return {
      manageMenu: Boolean(raw.manageMenu),
      viewReports: Boolean(raw.viewReports),
      manageTables: Boolean(raw.manageTables),
      manageOrders: Boolean(raw.manageOrders),
    };
  }
  if (role === 'manager') {
    return { manageMenu: true, viewReports: true, manageTables: true, manageOrders: true };
  }
  if (role === 'cashier') {
    return { manageMenu: false, viewReports: false, manageTables: true, manageOrders: true };
  }
  return { manageMenu: false, viewReports: false, manageTables: false, manageOrders: true };
}

async function listStaff(req, res, next) {
  try {
    const staff = await User.find({ restaurantId: req.restaurantId })
      .sort({ role: 1, createdAt: -1 })
      .lean();

    const data = staff.map((u) => ({
      id: u._id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      permissions: u.permissions,
      isActive: u.isActive,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
    }));

    return res.json({
      success: true,
      data,
      limit: req.subscription?.limitsSnapshot?.maxStaff || 15,
    });
  } catch (err) {
    next(err);
  }
}

async function createStaff(req, res, next) {
  try {
    const maxStaff = req.subscription?.limitsSnapshot?.maxStaff || 15;
    const currentCount = await User.countDocuments({ restaurantId: req.restaurantId, isActive: true });
    if (currentCount >= maxStaff) {
      return res.status(403).json({
        success: false,
        code: 'PLAN_LIMIT_REACHED',
        message: `Your current plan allows up to ${maxStaff} active staff accounts. Upgrade to add more.`,
      });
    }

    const name = sanitizeString(req.body.name, 100);
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = sanitizeString(req.body.phone, 30);
    const password = String(req.body.password || '');
    const role = ['manager', 'cashier', 'kitchen'].includes(req.body.role) ? req.body.role : 'cashier';

    if (!name) return res.status(400).json({ success: false, message: 'Staff name is required.' });
    if (!isValidEmail(email)) return res.status(400).json({ success: false, message: 'Valid email address is required.' });
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
    }

    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(409).json({ success: false, message: 'A user with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const staffMember = await User.create({
      restaurantId: req.restaurantId,
      name,
      email,
      phone,
      passwordHash,
      role,
      permissions: normalizePermissions(role, req.body.permissions),
    });

    await logAudit({
      restaurantId: req.restaurantId,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: 'STAFF_CREATED',
      entity: 'User',
      entityId: staffMember._id,
      details: { name, email, role },
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: `${name} added as ${role}.`,
      data: staffMember.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

async function updateStaff(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid staff ID.' });
    }
    const staffMember = await User.findOne({
      _id: req.params.id,
      restaurantId: req.restaurantId,
    });
    if (!staffMember) {
      return res.status(404).json({ success: false, message: 'Staff member not found.' });
    }

    if (staffMember.role === 'owner' && String(staffMember._id) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Cannot modify another owner account.' });
    }

    if (req.body.name !== undefined) {
      const name = sanitizeString(req.body.name, 100);
      if (name) staffMember.name = name;
    }
    if (req.body.phone !== undefined) staffMember.phone = sanitizeString(req.body.phone, 30);

    if (staffMember.role !== 'owner') {
      if (req.body.role && ['manager', 'cashier', 'kitchen'].includes(req.body.role)) {
        staffMember.role = req.body.role;
      }
      if (req.body.permissions && typeof req.body.permissions === 'object') {
        staffMember.permissions = normalizePermissions(staffMember.role, req.body.permissions);
      } else if (req.body.role) {
        staffMember.permissions = normalizePermissions(staffMember.role, staffMember.permissions);
      }
      if (req.body.isActive !== undefined) {
        staffMember.isActive = Boolean(req.body.isActive);
      }
    }

    let passwordChanged = false;
    if (req.body.password) {
      const pw = String(req.body.password);
      if (pw.length < 8) {
        return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
      }
      staffMember.passwordHash = await bcrypt.hash(pw, 12);
      passwordChanged = true;
    }

    await staffMember.save();

    await logAudit({
      restaurantId: req.restaurantId,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: passwordChanged ? 'STAFF_PASSWORD_CHANGED' : 'STAFF_UPDATED',
      entity: 'User',
      entityId: staffMember._id,
      details: { role: staffMember.role, isActive: staffMember.isActive, passwordChanged },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: 'Staff member updated.',
      data: staffMember.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

async function deleteStaff(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid staff ID.' });
    }
    const staffMember = await User.findOne({
      _id: req.params.id,
      restaurantId: req.restaurantId,
    });
    if (!staffMember) {
      return res.status(404).json({ success: false, message: 'Staff member not found.' });
    }
    if (staffMember.role === 'owner') {
      return res.status(403).json({ success: false, message: 'Cannot delete the restaurant owner account.' });
    }

    await staffMember.deleteOne();

    await logAudit({
      restaurantId: req.restaurantId,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: 'STAFF_DELETED',
      entity: 'User',
      entityId: staffMember._id,
      details: { email: staffMember.email },
      ipAddress: req.ip,
    });

    return res.json({ success: true, message: 'Staff account removed.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listStaff, createStaff, updateStaff, deleteStaff };
