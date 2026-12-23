const crypto = require('crypto');
const https = require('https');
const Razorpay = require('razorpay');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Subscription = require('../models/Subscription');
const SubscriptionPayment = require('../models/SubscriptionPayment');
const env = require('../config/env');
const { ensureDefaultPlans } = require('./authController');
const { logAudit } = require('../utils/audit');
const { createAndEmitNotification } = require('../utils/notifications');

function isRazorpayConfigured() {
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}

function isRazorpayTestMode() {
  return isRazorpayConfigured() && env.razorpayKeyId.startsWith('rzp_test_');
}

function getRazorpayClient() {
  if (!isRazorpayConfigured()) return null;
  return new Razorpay({
    key_id: env.razorpayKeyId,
    key_secret: env.razorpayKeySecret,
  });
}

function verifyHmacSignature(payload, providedSignature, secret) {
  if (!providedSignature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(providedSignature), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getServerOutboundIp() {
  return new Promise((resolve) => {
    const req = https.get('https://api.ipify.org?format=text', { timeout: 3000 }, (res) => {
      let d = '';
      res.on('data', (c) => { d += c; });
      res.on('end', () => resolve(d.trim() || 'unknown'));
    });
    req.on('error', () => resolve('unknown'));
    req.on('timeout', () => { req.destroy(); resolve('unknown'); });
  });
}

function callRazorpayDirectHttps(payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
    const req = https.request(
      {
        hostname: 'api.razorpay.com',
        path: '/v1/orders',
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
        timeout: 12000,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (res.statusCode >= 200 && res.statusCode < 300) {
              return resolve(parsed);
            }
            const err = new Error(parsed?.error?.description || 'Razorpay order creation failed.');
            err.statusCode = res.statusCode;
            err.error = parsed?.error || {};
            return reject(err);
          } catch (e) {
            const err = new Error(`Razorpay non-JSON response (HTTP ${res.statusCode})`);
            err.statusCode = res.statusCode;
            return reject(err);
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Razorpay request timed out')); });
    req.write(body);
    req.end();
  });
}

function mapRazorpayError(err, outboundIp = '') {
  const status = Number(err?.statusCode || err?.error?.statusCode || 0);
  const code = err?.error?.code || '';
  const reason = err?.error?.reason || '';
  const source = err?.error?.source || '';
  const step = err?.error?.step || '';
  const description =
    err?.error?.description || err?.description || err?.message || 'Razorpay order creation failed.';
  const details = { statusCode: status, code, description, reason, source, step, outboundIp };
  console.error('Razorpay order error:', details);

  if (status === 401 || /authentication failed/i.test(description)) {
    return {
      statusCode: 502,
      message: 'Razorpay authentication failed. Please check your Razorpay API keys.',
      details,
    };
  }
  if (status === 403 || /access denied/i.test(description)) {
    return {
      statusCode: 403,
      message: `Razorpay Access Denied (HTTP ${status || 403}, code: ${code || 'n/a'}, reason: ${reason || 'n/a'}, outboundIp: ${outboundIp || 'unknown'}).`,
      details,
    };
  }
  return { statusCode: 500, message: description, details };
}

async function listPublicPlans(req, res, next) {
  try {
    await ensureDefaultPlans();
    const plans = await SubscriptionPlan.find({ isActive: true }).sort({ sortOrder: 1 }).lean();
    return res.json({
      success: true,
      data: plans,
      gatewayConfigured: isRazorpayConfigured(),
    });
  } catch (err) {
    next(err);
  }
}

async function getMySubscription(req, res, next) {
  try {
    await ensureDefaultPlans();
    const [subscription, plans, payments] = await Promise.all([
      Subscription.findOne({ restaurantId: req.restaurantId }).lean(),
      SubscriptionPlan.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
      SubscriptionPayment.find({ restaurantId: req.restaurantId }).sort({ createdAt: -1 }).limit(30).lean(),
    ]);

    return res.json({
      success: true,
      data: {
        subscription,
        plans,
        payments,
        gatewayConfigured: isRazorpayConfigured(),
        testMode: isRazorpayTestMode(),
        webhookConfigured: Boolean(env.razorpayWebhookSecret),
        razorpayKeyId: isRazorpayConfigured() ? env.razorpayKeyId : null,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createCheckoutOrder(req, res, next) {
  try {
    const planCode = String(req.body.planCode || '').trim().toLowerCase();
    const billingCycle = req.body.billingCycle === 'yearly' ? 'yearly' : 'monthly';

    const plan = await SubscriptionPlan.findOne({ code: planCode, isActive: true });
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Selected subscription plan not found.' });
    }

    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        success: false,
        code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
        message:
          'Online payment gateway (Razorpay) is not configured on this server yet. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend .env or contact SwiftDesk Support for manual activation.',
      });
    }

    const amount = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    const amountPaise = Math.round(Number(amount) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      return res.status(400).json({
        success: false,
        message: 'Minimum payment amount must be at least 100 paise (₹1).',
      });
    }

    const subscription = await Subscription.findOne({ restaurantId: req.restaurantId });
    const receipt = `sd_${String(req.restaurantId).slice(-6)}_${Date.now()}`;

    const orderPayload = {
      amount: amountPaise,
      currency: plan.currency || 'INR',
      receipt,
      notes: {
        restaurantId: String(req.restaurantId),
        planCode: plan.code,
        billingCycle,
      },
    };

    const razorpay = getRazorpayClient();
    let rzpOrder;
    try {
      rzpOrder = await razorpay.orders.create(orderPayload);
    } catch (sdkErr) {
      const desc = sdkErr?.error?.description || sdkErr?.description || sdkErr?.message || '';
      if (/access denied/i.test(desc)) {
        try {
          // Retry once via clean direct HTTPS request in case SDK headers tripped WAF
          rzpOrder = await callRazorpayDirectHttps(orderPayload);
        } catch (directErr) {
          const outboundIp = await getServerOutboundIp();
          const mapped = mapRazorpayError(directErr, outboundIp);
          return res.status(mapped.statusCode).json({
            success: false,
            code: mapped.statusCode === 502 ? 'RAZORPAY_AUTH_FAILED' : 'RAZORPAY_ORDER_FAILED',
            message: mapped.message,
            details: mapped.details,
          });
        }
      } else {
        const outboundIp = await getServerOutboundIp();
        const mapped = mapRazorpayError(sdkErr, outboundIp);
        return res.status(mapped.statusCode).json({
          success: false,
          code: mapped.statusCode === 502 ? 'RAZORPAY_AUTH_FAILED' : 'RAZORPAY_ORDER_FAILED',
          message: mapped.message,
          details: mapped.details,
        });
      }
    }

    const record = await SubscriptionPayment.create({
      restaurantId: req.restaurantId,
      subscriptionId: subscription._id,
      planId: plan._id,
      planName: plan.name,
      billingCycle,
      amount,
      currency: plan.currency || 'INR',
      gateway: 'razorpay',
      gatewayOrderId: rzpOrder.id,
      status: 'created',
    });

    return res.json({
      success: true,
      data: {
        keyId: env.razorpayKeyId,
        orderId: rzpOrder.id,
        order_id: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        planName: plan.name,
        billingCycle,
        paymentRecordId: record._id,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function activatePaidSubscription(paymentRecord) {
  if (paymentRecord.status === 'paid') return null;
  const plan = await SubscriptionPlan.findById(paymentRecord.planId);
  const sub = await Subscription.findById(paymentRecord.subscriptionId);
  if (!plan || !sub) return null;

  const now = new Date();

  // The browser callback and the webhook can arrive together; only one may apply the payment.
  const claimed = await SubscriptionPayment.updateOne(
    { _id: paymentRecord._id, status: { $ne: 'paid' } },
    { status: 'paid', paidAt: now }
  );
  if (claimed.modifiedCount === 0) return sub;

  // Renewing the same plan early keeps the days already paid for.
  const remaining =
    sub.status === 'active' && sub.planCode === plan.code && sub.currentPeriodEnd > now ? sub.currentPeriodEnd : now;
  const durationDays = paymentRecord.billingCycle === 'yearly' ? 365 : 30;
  const periodEnd = new Date(remaining.getTime() + durationDays * 24 * 60 * 60 * 1000);

  sub.planId = plan._id;
  sub.planCode = plan.code;
  sub.planName = plan.name;
  sub.billingCycle = paymentRecord.billingCycle;
  sub.status = 'active';
  sub.currentPeriodStart = now;
  sub.currentPeriodEnd = periodEnd;
  sub.renewalDate = periodEnd;
  sub.cancelledAt = null;
  sub.limitsSnapshot = { ...plan.limits };
  sub.modulesSnapshot = { ...plan.modules };
  await sub.save();

  paymentRecord.status = 'paid';
  paymentRecord.paidAt = now;
  await paymentRecord.save();

  await createAndEmitNotification({
    restaurantId: sub.restaurantId,
    title: `Subscription Activated — ${plan.name}`,
    message: `Your ${paymentRecord.billingCycle} plan is active until ${periodEnd.toLocaleDateString()}.`,
    type: 'subscription',
    link: '/app/subscription',
  });

  return sub;
}

async function verifyCheckoutPayment(req, res, next) {
  try {
    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        success: false,
        code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
        message: 'Razorpay credentials are not configured.',
      });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Incomplete payment verification payload.' });
    }

    if (!verifyHmacSignature(`${razorpay_order_id}|${razorpay_payment_id}`, razorpay_signature, env.razorpayKeySecret)) {
      return res.status(400).json({ success: false, message: 'Payment signature verification failed.' });
    }

    const record = await SubscriptionPayment.findOne({
      restaurantId: req.restaurantId,
      gatewayOrderId: razorpay_order_id,
    });
    if (!record) {
      return res.status(404).json({ success: false, message: 'Payment order not found.' });
    }
    if (record.status === 'paid') {
      const sub = await Subscription.findById(record.subscriptionId).lean();
      return res.json({ success: true, message: 'Payment already verified.', data: { subscription: sub } });
    }

    record.gatewayPaymentId = razorpay_payment_id;
    record.gatewaySignature = razorpay_signature;
    const sub = await activatePaidSubscription(record);

    await logAudit({
      restaurantId: req.restaurantId,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: 'SUBSCRIPTION_PAYMENT_VERIFIED',
      entity: 'Subscription',
      entityId: sub?._id,
      details: { planName: record.planName, amount: record.amount, paymentId: razorpay_payment_id },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: 'Payment verified and subscription activated!',
      data: { subscription: sub },
    });
  } catch (err) {
    next(err);
  }
}

async function razorpayWebhook(req, res, next) {
  try {
    if (!env.razorpayWebhookSecret) {
      return res.status(503).json({ success: false, message: 'Webhook secret not configured.' });
    }
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = req.rawBody || JSON.stringify(req.body);
    if (!verifyHmacSignature(rawBody, signature, env.razorpayWebhookSecret)) {
      return res.status(400).json({ success: false, message: 'Invalid webhook signature.' });
    }

    const event = req.body?.event;
    if (event === 'payment.captured') {
      const entity = req.body?.payload?.payment?.entity;
      if (entity?.order_id) {
        const record = await SubscriptionPayment.findOne({ gatewayOrderId: entity.order_id });
        if (record && record.status !== 'paid') {
          record.gatewayPaymentId = entity.id;
          await activatePaidSubscription(record);
        }
      }
    }

    return res.json({ success: true, received: true });
  } catch (err) {
    next(err);
  }
}

async function cancelSubscription(req, res, next) {
  try {
    const sub = await Subscription.findOne({ restaurantId: req.restaurantId });
    if (!sub) {
      return res.status(404).json({ success: false, message: 'Subscription not found.' });
    }
    sub.status = 'cancelled';
    sub.cancelledAt = new Date();
    await sub.save();

    await logAudit({
      restaurantId: req.restaurantId,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: 'SUBSCRIPTION_CANCELLED',
      entity: 'Subscription',
      entityId: sub._id,
      ipAddress: req.ip,
    });

    return res.json({ success: true, message: 'Subscription cancelled.', data: sub });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listPublicPlans,
  getMySubscription,
  createCheckoutOrder,
  verifyCheckoutPayment,
  razorpayWebhook,
  cancelSubscription,
};
