const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Subscription = require('../models/Subscription');
const env = require('../config/env');
const { signUserToken } = require('../utils/jwt');
const { generateUniqueSlug, generateSecureToken, hashToken } = require('../utils/generators');
const { isValidEmail, sanitizeString } = require('../middleware/validate');
const { logAudit } = require('../utils/audit');
const { createAndEmitNotification } = require('../utils/notifications');

async function ensureDefaultPlans() {
  const count = await SubscriptionPlan.countDocuments();
  if (count > 0) return;
  await SubscriptionPlan.insertMany([
    {
      code: 'starter',
      name: 'Starter',
      description: 'Ideal for small cafés, bakeries and quick-service counters.',
      monthlyPrice: 699,
      yearlyPrice: 6990,
      trialDays: 14,
      features: [
        'Fast POS & Thermal Receipt Billing',
        'Digital Menu & Category Management',
        'Order Management Workflow',
        'Up to 4 Staff Accounts',
        'Up to 10 Dining Tables',
        'Daily Sales Summary & Reports',
      ],
      limits: { maxStaff: 4, maxTables: 10, maxMenuItems: 100 },
      modules: { pos: true, qrMenu: true, kds: false, reports: true, exports: false, multiStaff: true, mobileApp: false },
      isHighlighted: false,
      sortOrder: 1,
    },
    {
      code: 'growth',
      name: 'Growth',
      description: 'Complete operations suite for growing restaurants and busy cafés.',
      monthlyPrice: 1299,
      yearlyPrice: 12990,
      trialDays: 14,
      features: [
        'Everything in Starter',
        'Install Your App Now (Branded Phone App / APK)',
        'Table-Specific QR Ordering Menu',
        'Live Kitchen Display System (KDS)',
        'Up to 15 Staff Accounts with RBAC',
        'Up to 40 Dining Tables',
        'CSV & Excel Business Report Exports',
      ],
      limits: { maxStaff: 15, maxTables: 40, maxMenuItems: 400 },
      modules: { pos: true, qrMenu: true, kds: true, reports: true, exports: true, multiStaff: true, mobileApp: true },
      isHighlighted: true,
      sortOrder: 2,
    },
    {
      code: 'pro',
      name: 'Pro',
      description: 'High-volume restaurant & hospitality teams requiring maximum capacity.',
      monthlyPrice: 2499,
      yearlyPrice: 24990,
      trialDays: 14,
      features: [
        'Everything in Growth',
        'Custom Branded Capacitor Android APK',
        'Up to 60 Staff Accounts',
        'Up to 150 Dining Tables',
        'Up to 1,500 Menu Items',
        'Priority Platform Support',
        'Full Audit Activity & Analytics Exports',
      ],
      limits: { maxStaff: 60, maxTables: 150, maxMenuItems: 1500 },
      modules: { pos: true, qrMenu: true, kds: true, reports: true, exports: true, multiStaff: true, mobileApp: true },
      isHighlighted: false,
      sortOrder: 3,
    },
  ]);
}

async function register(req, res, next) {
  try {
    await ensureDefaultPlans();

    const ownerName = sanitizeString(req.body.ownerName, 100);
    const businessName = sanitizeString(req.body.businessName || req.body.restaurantName, 120);
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = sanitizeString(req.body.phone, 30);
    const password = String(req.body.password || '');
    const selectedPlanCode = String(req.body.planCode || 'growth').trim().toLowerCase();

    if (!ownerName || !businessName) {
      return res.status(400).json({ success: false, message: 'Owner name and restaurant name are required.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const slug = await generateUniqueSlug(businessName);
    const qrCodeToken = `r_${generateSecureToken(12)}`;

    const restaurant = await Restaurant.create({
      name: businessName,
      slug,
      ownerName,
      email,
      phone,
      qrCodeToken,
      onboardingCompleted: false,
    });

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      restaurantId: restaurant._id,
      name: ownerName,
      email,
      phone,
      passwordHash,
      role: 'owner',
      permissions: {
        manageMenu: true,
        viewReports: true,
        manageTables: true,
        manageOrders: true,
      },
      lastLoginAt: new Date(),
    });

    // Attach default free trial subscription
    let plan = await SubscriptionPlan.findOne({ code: selectedPlanCode, isActive: true });
    if (!plan) {
      plan = await SubscriptionPlan.findOne({ isActive: true }).sort({ sortOrder: 1 });
    }

    const trialDays = plan ? plan.trialDays : 14;
    const now = new Date();
    const trialEndAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);

    const subscription = await Subscription.create({
      restaurantId: restaurant._id,
      planId: plan._id,
      planCode: plan.code,
      planName: plan.name,
      billingCycle: 'trial',
      status: 'trial',
      trialStartAt: now,
      trialEndAt,
      currentPeriodStart: now,
      currentPeriodEnd: trialEndAt,
      renewalDate: trialEndAt,
      limitsSnapshot: { ...plan.limits },
      modulesSnapshot: { ...plan.modules },
    });

    const token = signUserToken(user);

    await createAndEmitNotification({
      restaurantId: restaurant._id,
      title: 'Welcome to SwiftDesk!',
      message: `Your ${trialDays}-day free trial on the ${plan.name} plan is active. Complete onboarding to launch your workspace.`,
      type: 'subscription',
      link: '/app/onboarding',
    });

    await logAudit({
      restaurantId: restaurant._id,
      actorType: 'user',
      actorId: user._id,
      actorName: user.name,
      action: 'RESTAURANT_REGISTERED',
      entity: 'Restaurant',
      entityId: restaurant._id,
      details: { planCode: plan.code, trialDays },
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: 'Restaurant account created successfully.',
      data: {
        token,
        user: user.toSafeJSON(),
        restaurant,
        subscription,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Your staff account has been deactivated. Contact your restaurant owner.' });
    }

    const match = await user.comparePassword(password);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const restaurant = await Restaurant.findById(user.restaurantId);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Associated restaurant workspace not found.' });
    }
    if (restaurant.status === 'suspended') {
      return res.status(403).json({
        success: false,
        code: 'RESTAURANT_SUSPENDED',
        message: restaurant.suspensionReason || 'Your restaurant account is currently suspended.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const subscription = await Subscription.findOne({ restaurantId: restaurant._id }).lean();
    const token = signUserToken(user);

    await logAudit({
      restaurantId: restaurant._id,
      actorType: 'user',
      actorId: user._id,
      actorName: user.name,
      action: 'USER_LOGIN',
      entity: 'User',
      entityId: user._id,
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: 'Signed in successfully.',
      data: {
        token,
        user: user.toSafeJSON(),
        restaurant,
        subscription,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    if (req.user) {
      await logAudit({
        restaurantId: req.restaurantId,
        actorType: 'user',
        actorId: req.user._id,
        actorName: req.user.name,
        action: 'USER_LOGOUT',
        entity: 'User',
        entityId: req.user._id,
        ipAddress: req.ip,
      });
    }
    return res.json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  return res.json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
      restaurant: req.restaurant,
      subscription: req.subscription,
    },
  });
}

async function forgotPassword(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email });
    let devResetUrl = null;

    if (user && user.isActive) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      user.resetPasswordTokenHash = hashToken(rawToken);
      user.resetPasswordExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();

      if (!env.isProd) {
        devResetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;
      }
      await logAudit({
        restaurantId: user.restaurantId,
        actorType: 'user',
        actorId: user._id,
        actorName: user.name,
        action: 'PASSWORD_RESET_REQUESTED',
        entity: 'User',
        entityId: user._id,
        ipAddress: req.ip,
      });
    }

    // Always return generic success message to prevent email enumeration
    return res.json({
      success: true,
      message: 'If an account matches that email, a password reset link has been generated.',
      ...(devResetUrl ? { devResetUrl } : {}),
    });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const token = String(req.body.token || '').trim();
    const newPassword = String(req.body.password || '');

    if (!token) {
      return res.status(400).json({ success: false, message: 'Reset token is required.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters long.' });
    }

    const tokenHash = hashToken(token);
    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

    if (!user) {
      return res.status(400).json({ success: false, message: 'Reset link is invalid or has expired.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    await logAudit({
      restaurantId: user.restaurantId,
      actorType: 'user',
      actorId: user._id,
      actorName: user.name,
      action: 'PASSWORD_RESET_COMPLETED',
      entity: 'User',
      entityId: user._id,
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: 'Password has been reset successfully. You can now log in.',
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  ensureDefaultPlans,
  register,
  login,
  logout,
  me,
  forgotPassword,
  resetPassword,
};
