const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Subscription = require('../models/Subscription');
const env = require('../config/env');
const { signUserToken } = require('../utils/jwt');
const { generateUniqueSlug, generateSecureToken, hashToken } = require('../utils/generators');
const { logAudit } = require('../utils/audit');
const { createAndEmitNotification } = require('../utils/notifications');
const {
  isEmailConfigured,
  sendVerificationOtpEmail,
  sendPasswordResetEmail,
} = require('../utils/mailer');
const {
  isValidEmail,
  getEmailSuggestion,
  isValidPhone,
  verifyEmailDomainHasMx,
  sanitizeString,
} = require('../middleware/validate');

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function shouldRequireEmailOtp() {
  return isEmailConfigured() || !env.isProd;
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashesMatch(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function issueAndSendOtp(user, businessName) {
  const otp = generateSixDigitOtp();
  user.emailOtpHash = hashToken(otp);
  user.emailOtpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
  user.emailOtpAttempts = 0;
  user.emailOtpLastSentAt = new Date();
  await user.save();

  let devOtp = null;
  if (isEmailConfigured()) {
    try {
      await sendVerificationOtpEmail({
        to: user.email,
        name: user.name,
        otp,
        businessName,
      });
    } catch (mailErr) {
      const code = mailErr?.code || '';
      const respCode = mailErr?.responseCode || '';
      const isAuthErr = code === 'EAUTH' || respCode === 535 || respCode === 534;
      const isTimeout =
        code === 'ETIMEDOUT' ||
        code === 'ESOCKET' ||
        code === 'ECONNREFUSED' ||
        code === 'ENETUNREACH' ||
        /timeout|timed out|unreachable/i.test(mailErr?.message || '');
      console.error('OTP email delivery failed:', code || mailErr?.name, respCode, mailErr?.message);
      const err = new Error(
        isAuthErr
          ? 'Email credentials rejected (EAUTH). Please check your Gmail App Password or GMAIL_SCRIPT_SECRET.'
          : code === 'GMAIL_SCRIPT_ERROR'
          ? mailErr.message
          : isTimeout
          ? `Gmail SMTP connection failed (${code || 'ETIMEDOUT'}) on both ports 587 & 465. Render free tier blocks outbound SMTP ports.`
          : `Could not send verification email (${code || 'MAIL_ERROR'}).`
      );
      err.statusCode = 502;
      err.code = 'EMAIL_DELIVERY_FAILED';
      err.exposeMessage = true;
      throw err;
    }
  } else if (!env.isProd) {
    devOtp = otp;
  }
  return { devOtp, emailSent: isEmailConfigured() };
}

async function ensureDefaultPlans() {
  const count = await SubscriptionPlan.countDocuments();
  if (count > 0) return;
  await SubscriptionPlan.insertMany([
    {
      code: 'starter',
      name: 'Starter',
      description: 'Run your counter & table QR smoothly — perfect for small cafés and bakeries.',
      monthlyPrice: 699,
      yearlyPrice: 6990,
      trialDays: 14,
      features: [
        'Fast One-Touch POS & Receipt Billing',
        'Digital Menu & Table-Specific QR Ordering',
        'Live Orders Board & Kitchen Screen (KDS)',
        'Daily, Weekly & Monthly Sales Reports',
        'Up to 4 Staff · 10 Tables · 100 Dishes',
      ],
      limits: { maxStaff: 4, maxTables: 10, maxMenuItems: 100 },
      modules: { pos: true, qrMenu: true, kds: true, reports: true, exports: false, multiStaff: true, mobileApp: false },
      isHighlighted: false,
      sortOrder: 1,
    },
    {
      code: 'growth',
      name: 'Growth',
      description: 'Grow your brand with your own phone app, report exports & 4× capacity.',
      monthlyPrice: 1299,
      yearlyPrice: 12990,
      trialDays: 14,
      features: [
        'Everything in Starter',
        'Install Your App Now (Branded Phone App)',
        'CSV & Excel Business Report Exports',
        'Staff-Wise & Custom Date Sales Breakdown',
        'Up to 15 Staff · 40 Tables · 400 Dishes',
      ],
      limits: { maxStaff: 15, maxTables: 40, maxMenuItems: 400 },
      modules: { pos: true, qrMenu: true, kds: true, reports: true, exports: true, multiStaff: true, mobileApp: true },
      isHighlighted: true,
      sortOrder: 2,
    },
    {
      code: 'pro',
      name: 'Pro',
      description: 'Maximum capacity, custom Android APK & priority onboarding for busy teams.',
      monthlyPrice: 2499,
      yearlyPrice: 24990,
      trialDays: 14,
      features: [
        'Everything in Growth',
        'Custom Branded Capacitor Android APK',
        'Priority Support & Dedicated Onboarding',
        'Full Audit Activity Logs & Multi-Floor Control',
        'Up to 60 Staff · 150 Tables · 1,500 Dishes',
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

    if (!ownerName || ownerName.length < 2 || !businessName || businessName.length < 2) {
      return res.status(400).json({ success: false, message: 'Please enter a valid owner name and restaurant name (min 2 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }
    const suggestion = getEmailSuggestion(email);
    if (suggestion) {
      return res.status(400).json({
        success: false,
        code: 'EMAIL_TYPO',
        suggestedEmail: suggestion.suggestedEmail,
        message: `Did you mean ${suggestion.suggestedEmail}? Please fix your email address before we send an OTP.`,
      });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone number (10 to 15 digits).' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
    }
    if (req.body.confirmPassword !== undefined && String(req.body.confirmPassword) !== password) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    const mxCheck = await verifyEmailDomainHasMx(email);
    if (!mxCheck.ok) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_EMAIL_DOMAIN',
        message: `The email domain "${email.split('@')[1]}" cannot receive emails. Please double-check your email address.`,
      });
    }

    const existingUser = await User.findOne({ email }).select('+emailOtpLastSentAt');
    if (existingUser) {
      if (existingUser.isEmailVerified === false && shouldRequireEmailOtp()) {
        const restaurant = await Restaurant.findById(existingUser.restaurantId);
        existingUser.name = ownerName;
        if (phone) existingUser.phone = phone;
        existingUser.passwordHash = await bcrypt.hash(password, 12);
        const { devOtp, emailSent } = await issueAndSendOtp(existingUser, restaurant?.name || businessName);
        return res.status(200).json({
          success: true,
          message: emailSent
            ? 'Verification code sent to your email. Please enter the 6-digit OTP.'
            : 'Please enter the 6-digit verification code to finish registration.',
          data: {
            verificationRequired: true,
            email: existingUser.email,
            businessName: restaurant?.name || businessName,
            ...(devOtp ? { devOtp } : {}),
          },
        });
      }
      return res.status(409).json({
        success: false,
        code: 'EMAIL_EXISTS',
        message: 'An account with this email already exists. Please sign in instead.',
      });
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

    const requireOtp = shouldRequireEmailOtp();
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      restaurantId: restaurant._id,
      name: ownerName,
      email,
      phone,
      passwordHash,
      role: 'owner',
      isEmailVerified: !requireOtp,
      permissions: {
        manageMenu: true,
        viewReports: true,
        manageTables: true,
        manageOrders: true,
      },
      lastLoginAt: requireOtp ? null : new Date(),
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
      details: { planCode: plan.code, trialDays, otpRequired: requireOtp },
      ipAddress: req.ip,
    });

    if (requireOtp) {
      const { devOtp, emailSent } = await issueAndSendOtp(user, restaurant.name);
      return res.status(201).json({
        success: true,
        message: emailSent
          ? `We sent a 6-digit verification code to ${email}.`
          : 'Workspace created! Enter the verification code to activate your account.',
        data: {
          verificationRequired: true,
          email: user.email,
          businessName: restaurant.name,
          ...(devOtp ? { devOtp } : {}),
        },
      });
    }

    const token = signUserToken(user);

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

    if (user.isEmailVerified === false && shouldRequireEmailOtp()) {
      const userWithOtp = await User.findById(user._id).select('+emailOtpLastSentAt');
      const sinceLast = userWithOtp?.emailOtpLastSentAt
        ? Date.now() - new Date(userWithOtp.emailOtpLastSentAt).getTime()
        : OTP_RESEND_COOLDOWN_MS + 1;
      let devOtp = null;
      if (sinceLast >= OTP_RESEND_COOLDOWN_MS) {
        const sent = await issueAndSendOtp(userWithOtp, restaurant.name);
        devOtp = sent.devOtp;
      }
      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Please verify your email with the 6-digit OTP code before signing in.',
        data: {
          verificationRequired: true,
          email: user.email,
          ...(devOtp ? { devOtp } : {}),
        },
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

async function verifyEmailOtp(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();

    if (!isValidEmail(email) || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email and 6-digit OTP code.' });
    }

    const user = await User.findOne({ email }).select('+emailOtpHash +emailOtpExpiresAt +emailOtpAttempts');
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid email or verification code.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated.' });
    }
    if (!user.emailOtpHash || !user.emailOtpExpiresAt) {
      return res.status(400).json({ success: false, message: 'No active OTP found. Please request a new code.' });
    }
    if (user.emailOtpAttempts >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: 'Too many wrong attempts. Please tap "Resend Code" to get a new OTP.',
      });
    }
    if (new Date(user.emailOtpExpiresAt).getTime() < Date.now()) {
      return res.status(400).json({ success: false, message: 'OTP expired. Please request a new verification code.' });
    }

    if (!hashesMatch(hashToken(otp), user.emailOtpHash)) {
      user.emailOtpAttempts = (user.emailOtpAttempts || 0) + 1;
      await user.save();
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - user.emailOtpAttempts);
      return res.status(400).json({
        success: false,
        message: `Incorrect OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} left.`,
      });
    }

    user.isEmailVerified = true;
    user.emailOtpHash = null;
    user.emailOtpExpiresAt = null;
    user.emailOtpAttempts = 0;
    user.lastLoginAt = new Date();
    await user.save();

    const [restaurant, subscription] = await Promise.all([
      Restaurant.findById(user.restaurantId),
      Subscription.findOne({ restaurantId: user.restaurantId }).lean(),
    ]);
    const token = signUserToken(user);

    await logAudit({
      restaurantId: user.restaurantId,
      actorType: 'user',
      actorId: user._id,
      actorName: user.name,
      action: 'EMAIL_VERIFIED',
      entity: 'User',
      entityId: user._id,
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: 'Email verified! Welcome to SwiftDesk.',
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

async function resendEmailOtp(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email }).select('+emailOtpLastSentAt');
    if (!user || user.isEmailVerified !== false || !user.isActive) {
      return res.json({
        success: true,
        message: 'If this email needs verification, a new 6-digit code has been sent.',
      });
    }

    const sinceLast = user.emailOtpLastSentAt
      ? Date.now() - new Date(user.emailOtpLastSentAt).getTime()
      : OTP_RESEND_COOLDOWN_MS + 1;
    if (sinceLast < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - sinceLast) / 1000);
      return res.status(429).json({
        success: false,
        message: `Please wait ${waitSec}s before requesting another code.`,
      });
    }

    const restaurant = await Restaurant.findById(user.restaurantId).select('name').lean();
    const { devOtp, emailSent } = await issueAndSendOtp(user, restaurant?.name || 'your restaurant');

    return res.json({
      success: true,
      message: emailSent ? 'A new 6-digit code has been sent to your email.' : 'New verification code generated.',
      ...(devOtp ? { devOtp } : {}),
    });
  } catch (err) {
    next(err);
  }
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

      const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;
      if (isEmailConfigured()) {
        await sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl }).catch(() => {});
      } else if (!env.isProd) {
        devResetUrl = resetUrl;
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
  verifyEmailOtp,
  resendEmailOtp,
  login,
  logout,
  me,
  forgotPassword,
  resetPassword,
};
