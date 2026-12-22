/**
 * Role-based access control & SaaS plan module/limit enforcement.
 */
function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action.',
      });
    }
    next();
  };
}

function requirePermission(_permissionKey, fallbackRoles = ['owner']) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    // A manager runs the restaurant, so no per-feature switch applies to them.
    if (req.user.role === 'manager' || fallbackRoles.includes(req.user.role)) {
      return next();
    }
    return res.status(403).json({
      success: false,
      message: 'You do not have permission to access this resource.',
    });
  };
}

function isSubscriptionExpired(sub) {
  if (!sub) return false;
  const now = new Date();
  if (sub.status === 'expired' || sub.status === 'cancelled') return true;
  if (sub.status === 'trial') return Boolean(sub.trialEndAt && new Date(sub.trialEndAt) < now);
  if (sub.status === 'active') return Boolean(sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) < now);
  return false;
}

function requireActiveSubscription(req, res, next) {
  const sub = req.subscription;
  if (!sub) {
    return next();
  }
  const now = new Date();
  if (sub.status === 'trial' && sub.trialEndAt && new Date(sub.trialEndAt) < now) {
    return res.status(402).json({
      success: false,
      code: 'SUBSCRIPTION_EXPIRED',
      message: 'Your free trial has ended. Please upgrade your subscription plan to continue.',
    });
  }
  if (sub.status === 'expired' || sub.status === 'cancelled') {
    return res.status(402).json({
      success: false,
      code: 'SUBSCRIPTION_EXPIRED',
      message: 'Your subscription is inactive or expired. Please renew your plan to continue.',
    });
  }
  if (sub.status === 'active' && sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) < now) {
    return res.status(402).json({
      success: false,
      code: 'SUBSCRIPTION_EXPIRED',
      message: 'Your subscription period has ended. Please renew your plan to continue.',
    });
  }
  next();
}

function requireModule(moduleKey) {
  return (req, res, next) => {
    const sub = req.subscription;
    if (!sub || !sub.modulesSnapshot) {
      return next();
    }
    if (sub.modulesSnapshot[moduleKey] === false) {
      return res.status(403).json({
        success: false,
        code: 'MODULE_LOCKED',
        message: `Your current plan (${sub.planName}) does not include the "${moduleKey}" module. Please upgrade your plan.`,
      });
    }
    next();
  };
}

module.exports = {
  requireRoles,
  requirePermission,
  requireActiveSubscription,
  requireModule,
  isSubscriptionExpired,
};
