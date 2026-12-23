const SuperAdmin = require('../models/SuperAdmin');
const Restaurant = require('../models/Restaurant');
const User = require('../models/User');
const Order = require('../models/Order');
const Table = require('../models/Table');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Subscription = require('../models/Subscription');
const SubscriptionPayment = require('../models/SubscriptionPayment');
const SupportRequest = require('../models/SupportRequest');
const AuditLog = require('../models/AuditLog');
const { signSuperAdminToken } = require('../utils/jwt');
const { isValidEmail, sanitizeString, isValidObjectId } = require('../middleware/validate');
const { logAudit } = require('../utils/audit');
const { ensureDefaultPlans } = require('./authController');
const { round2 } = require('../utils/orderCalculator');

async function login(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const admin = await SuperAdmin.findOne({ email }).select('+passwordHash');
    if (!admin || !admin.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid platform admin credentials.' });
    }

    const match = await admin.comparePassword(password);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid platform admin credentials.' });
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const token = signSuperAdminToken(admin);
    return res.json({
      success: true,
      data: {
        token,
        admin: admin.toSafeJSON(),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  return res.json({ success: true, data: { admin: req.superAdmin.toSafeJSON() } });
}

async function getOverview(req, res, next) {
  try {
    await ensureDefaultPlans();
    const [
      totalRestaurants,
      activeRestaurants,
      suspendedRestaurants,
      totalStaffUsers,
      totalOrders,
      subscriptions,
      paidSubPayments,
      openSupportTickets,
      recentRestaurants,
    ] = await Promise.all([
      Restaurant.countDocuments(),
      Restaurant.countDocuments({ status: 'active' }),
      Restaurant.countDocuments({ status: 'suspended' }),
      User.countDocuments(),
      Order.countDocuments(),
      Subscription.find().select('status planName billingCycle').lean(),
      SubscriptionPayment.find({ status: 'paid' }).select('amount').lean(),
      SupportRequest.countDocuments({ status: { $ne: 'resolved' } }),
      Restaurant.find().sort({ createdAt: -1 }).limit(8).select('name ownerName email businessType status onboardingCompleted createdAt').lean(),
    ]);

    const trialRestaurants = subscriptions.filter((s) => s.status === 'trial').length;
    const paidSubscriptions = subscriptions.filter((s) => s.status === 'active').length;
    const expiredSubscriptions = subscriptions.filter((s) => s.status === 'expired' || s.status === 'cancelled').length;
    const subscriptionRevenue = round2(paidSubPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0));

    return res.json({
      success: true,
      data: {
        metrics: {
          totalRestaurants,
          activeRestaurants,
          suspendedRestaurants,
          trialRestaurants,
          paidSubscriptions,
          expiredSubscriptions,
          subscriptionRevenue,
          totalStaffUsers,
          totalOrders,
          openSupportTickets,
        },
        recentRestaurants,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function listRestaurants(req, res, next) {
  try {
    const query = {};
    if (req.query.status && ['active', 'suspended'].includes(req.query.status)) {
      query.status = req.query.status;
    }
    if (req.query.search) {
      const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { email: { $regex: escaped, $options: 'i' } },
        { ownerName: { $regex: escaped, $options: 'i' } },
      ];
    }

    const restaurants = await Restaurant.find(query).sort({ createdAt: -1 }).lean();
    const ids = restaurants.map((r) => r._id);

    const [subs, staffCounts, tableCounts, orderCounts] = await Promise.all([
      Subscription.find({ restaurantId: { $in: ids } }).lean(),
      User.aggregate([{ $match: { restaurantId: { $in: ids } } }, { $group: { _id: '$restaurantId', count: { $sum: 1 } } }]),
      Table.aggregate([{ $match: { restaurantId: { $in: ids } } }, { $group: { _id: '$restaurantId', count: { $sum: 1 } } }]),
      Order.aggregate([{ $match: { restaurantId: { $in: ids } } }, { $group: { _id: '$restaurantId', count: { $sum: 1 } } }]),
    ]);

    const subMap = new Map(subs.map((s) => [String(s.restaurantId), s]));
    const staffMap = new Map(staffCounts.map((s) => [String(s._id), s.count]));
    const tableMap = new Map(tableCounts.map((t) => [String(t._id), t.count]));
    const orderMap = new Map(orderCounts.map((o) => [String(o._id), o.count]));

    const data = restaurants.map((r) => ({
      _id: r._id,
      name: r.name,
      slug: r.slug,
      ownerName: r.ownerName,
      email: r.email,
      phone: r.phone,
      businessType: r.businessType,
      status: r.status,
      suspensionReason: r.suspensionReason,
      onboardingCompleted: r.onboardingCompleted,
      androidApkUrl: r.androidApkUrl || '',
      appDisplayName: r.appDisplayName || '',
      createdAt: r.createdAt,
      subscription: subMap.get(String(r._id)) || null,
      usage: {
        staffCount: staffMap.get(String(r._id)) || 0,
        tableCount: tableMap.get(String(r._id)) || 0,
        orderCount: orderMap.get(String(r._id)) || 0,
      },
    }));

    return res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function updateRestaurantStatus(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid restaurant ID.' });
    }
    const status = req.body.status === 'suspended' ? 'suspended' : 'active';
    const reason = status === 'suspended' ? sanitizeString(req.body.reason, 300) || 'Suspended by platform admin.' : '';

    const restaurant = await Restaurant.findByIdAndUpdate(
      req.params.id,
      { status, suspensionReason: reason },
      { new: true }
    );
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found.' });
    }

    await logAudit({
      restaurantId: restaurant._id,
      actorType: 'super_admin',
      actorId: req.superAdmin._id,
      actorName: req.superAdmin.name,
      action: status === 'suspended' ? 'RESTAURANT_SUSPENDED' : 'RESTAURANT_REACTIVATED',
      entity: 'Restaurant',
      entityId: restaurant._id,
      details: { reason },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: `Restaurant ${status === 'suspended' ? 'suspended' : 'reactivated'}.`,
      data: restaurant,
    });
  } catch (err) {
    next(err);
  }
}

async function assignRestaurantPlan(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid restaurant ID.' });
    }
    const { planCode, billingCycle = 'monthly', status = 'active', durationDays = 30 } = req.body || {};
    const plan = await SubscriptionPlan.findOne({ code: String(planCode || '').toLowerCase() });
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Subscription plan not found.' });
    }

    const now = new Date();
    const endDate = new Date(now.getTime() + Math.max(1, Number(durationDays)) * 24 * 60 * 60 * 1000);

    const sub = await Subscription.findOneAndUpdate(
      { restaurantId: req.params.id },
      {
        planId: plan._id,
        planCode: plan.code,
        planName: plan.name,
        billingCycle,
        status,
        currentPeriodStart: now,
        currentPeriodEnd: endDate,
        renewalDate: endDate,
        trialEndAt: status === 'trial' ? endDate : null,
        cancelledAt: null,
        limitsSnapshot: { ...plan.limits },
        modulesSnapshot: { ...plan.modules },
      },
      { new: true, upsert: true }
    );

    await logAudit({
      restaurantId: req.params.id,
      actorType: 'super_admin',
      actorId: req.superAdmin._id,
      actorName: req.superAdmin.name,
      action: 'PLAN_ASSIGNED_BY_ADMIN',
      entity: 'Subscription',
      entityId: sub._id,
      details: { planCode: plan.code, status, durationDays },
      ipAddress: req.ip,
    });

    return res.json({ success: true, message: 'Subscription updated.', data: sub });
  } catch (err) {
    next(err);
  }
}

async function changeSubscription(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid restaurant ID.' });
    }
    const sub = await Subscription.findOne({ restaurantId: req.params.id });
    if (!sub) {
      return res.status(404).json({ success: false, message: 'No subscription yet. Assign a plan first.' });
    }
    const { action } = req.body || {};
    const now = new Date();

    if (action === 'cancel') {
      sub.status = 'cancelled';
      sub.cancelledAt = now;
    } else if (action === 'extend') {
      const days = Math.floor(Number(req.body.days));
      if (!(days >= 1 && days <= 1095)) {
        return res.status(400).json({ success: false, message: 'Days must be between 1 and 1095.' });
      }
      // Add on top of whatever is still left; a lapsed subscription restarts from today.
      const isTrial = sub.status === 'trial';
      const currentEnd = isTrial ? sub.trialEndAt : sub.currentPeriodEnd;
      const live = (isTrial || sub.status === 'active') && currentEnd > now;
      const end = new Date((live ? currentEnd : now).getTime() + days * 24 * 60 * 60 * 1000);
      if (isTrial) sub.trialEndAt = end;
      else sub.status = 'active';
      sub.currentPeriodEnd = end;
      sub.renewalDate = end;
      sub.cancelledAt = null;
    } else {
      return res.status(400).json({ success: false, message: 'Unknown action.' });
    }
    await sub.save();

    await logAudit({
      restaurantId: req.params.id,
      actorType: 'super_admin',
      actorId: req.superAdmin._id,
      actorName: req.superAdmin.name,
      action: action === 'cancel' ? 'PLAN_CANCELLED_BY_ADMIN' : 'PLAN_EXTENDED_BY_ADMIN',
      entity: 'Subscription',
      entityId: sub._id,
      details: { days: req.body.days },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: action === 'cancel' ? 'Subscription cancelled.' : 'Subscription extended.',
      data: sub,
    });
  } catch (err) {
    next(err);
  }
}

async function listPlans(req, res, next) {
  try {
    await ensureDefaultPlans();
    const plans = await SubscriptionPlan.find().sort({ sortOrder: 1 }).lean();
    return res.json({ success: true, data: plans });
  } catch (err) {
    next(err);
  }
}

async function upsertPlan(req, res, next) {
  try {
    const body = req.body || {};
    const code = sanitizeString(body.code, 40).toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!code || !body.name) {
      return res.status(400).json({ success: false, message: 'Plan code and name are required.' });
    }

    const payload = {
      code,
      name: sanitizeString(body.name, 60),
      description: sanitizeString(body.description, 240),
      monthlyPrice: Math.max(0, Number(body.monthlyPrice || 0)),
      yearlyPrice: Math.max(0, Number(body.yearlyPrice || 0)),
      trialDays: Math.max(0, Number(body.trialDays || 0)),
      features: Array.isArray(body.features) ? body.features.map((f) => sanitizeString(f, 120)).filter(Boolean) : [],
      limits: {
        maxStaff: Math.max(1, Number(body.limits?.maxStaff || 5)),
        maxTables: Math.max(1, Number(body.limits?.maxTables || 15)),
        maxMenuItems: Math.max(1, Number(body.limits?.maxMenuItems || 150)),
      },
      modules: {
        pos: body.modules?.pos !== false,
        qrMenu: body.modules?.qrMenu !== false,
        kds: body.modules?.kds !== false,
        reports: body.modules?.reports !== false,
        exports: body.modules?.exports !== false,
        multiStaff: body.modules?.multiStaff !== false,
        mobileApp: Boolean(body.modules?.mobileApp),
      },
      isHighlighted: Boolean(body.isHighlighted),
      isActive: body.isActive !== false,
      sortOrder: Number(body.sortOrder || 0),
    };

    const plan = await SubscriptionPlan.findOneAndUpdate({ code }, payload, {
      new: true,
      upsert: true,
      runValidators: true,
    });

    await logAudit({
      actorType: 'super_admin',
      actorId: req.superAdmin._id,
      actorName: req.superAdmin.name,
      action: 'SUBSCRIPTION_PLAN_UPDATED',
      entity: 'SubscriptionPlan',
      entityId: plan._id,
      details: { code: plan.code, monthlyPrice: plan.monthlyPrice },
      ipAddress: req.ip,
    });

    return res.json({ success: true, message: 'Subscription plan saved.', data: plan });
  } catch (err) {
    next(err);
  }
}

async function listSupportRequests(req, res, next) {
  try {
    const query = {};
    if (req.query.status && ['open', 'in_progress', 'resolved'].includes(req.query.status)) {
      query.status = req.query.status;
    }
    const items = await SupportRequest.find(query).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

async function updateSupportRequest(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid support ticket ID.' });
    }
    const update = {};
    if (['open', 'in_progress', 'resolved'].includes(req.body.status)) {
      update.status = req.body.status;
    }
    if (req.body.adminNotes !== undefined) {
      update.adminNotes = sanitizeString(req.body.adminNotes, 1000);
    }

    const ticket = await SupportRequest.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Support ticket not found.' });
    }
    return res.json({ success: true, message: 'Support request updated.', data: ticket });
  } catch (err) {
    next(err);
  }
}

async function listActivity(req, res, next) {
  try {
    const logs = await AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .select('actorType actorName action entity entityId restaurantId details createdAt')
      .lean();
    return res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
}

async function updateRestaurantApk(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid restaurant ID.' });
    }
    const androidApkUrl = sanitizeString(req.body.androidApkUrl, 500);
    const appDisplayName = sanitizeString(req.body.appDisplayName, 40);
    const restaurant = await Restaurant.findByIdAndUpdate(
      req.params.id,
      { androidApkUrl, ...(appDisplayName ? { appDisplayName } : {}) },
      { new: true }
    );
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found.' });
    }
    await logAudit({
      restaurantId: restaurant._id,
      actorType: 'super_admin',
      actorId: req.superAdmin._id,
      actorName: req.superAdmin.name,
      action: 'RESTAURANT_APK_UPDATED',
      entity: 'Restaurant',
      entityId: restaurant._id,
      details: { hasApk: Boolean(androidApkUrl) },
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Branded APK link saved.', data: restaurant });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  changeSubscription,
  login,
  me,
  getOverview,
  listRestaurants,
  updateRestaurantStatus,
  assignRestaurantPlan,
  updateRestaurantApk,
  listPlans,
  upsertPlan,
  listSupportRequests,
  updateSupportRequest,
  listActivity,
};
