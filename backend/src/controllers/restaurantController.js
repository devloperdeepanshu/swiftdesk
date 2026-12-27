const Restaurant = require('../models/Restaurant');
const Table = require('../models/Table');
const { sanitizeString } = require('../middleware/validate');
const { generateSecureToken } = require('../utils/generators');
const AuditLog = require('../models/AuditLog');
const MenuItem = require('../models/MenuItem');
const { validCoords, MIN_RADIUS, MAX_RADIUS } = require('../utils/geoFence');
const { logAudit } = require('../utils/audit');

const CURRENCY_SYMBOLS = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'AED ',
  SGD: 'S$',
  CAD: 'CA$',
  AUD: 'A$',
};

async function getProfile(req, res) {
  return res.json({
    success: true,
    data: {
      restaurant: req.restaurant,
      subscription: req.subscription,
    },
  });
}

function cleanOffers(offers) {
  return offers
    .slice(0, 6)
    .map((o) => ({ title: sanitizeString(o?.title, 80), detail: sanitizeString(o?.detail, 160) }))
    .filter((o) => o.title);
}

function cleanTheme(theme) {
  const { style, welcomeText, showWelcome, accentColor } = theme;
  return {
    style: ['auto', 'classic', 'luxury', 'funky'].includes(style) ? style : 'auto',
    welcomeText: sanitizeString(welcomeText, 80),
    showWelcome: showWelcome !== false,
    accentColor: /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '',
  };
}

async function completeOnboarding(req, res, next) {
  try {
    const r = req.restaurant;
    const body = req.body || {};

    if (body.name) r.name = sanitizeString(body.name, 120);
    if (body.ownerName) r.ownerName = sanitizeString(body.ownerName, 100);
    if (body.email) r.email = sanitizeString(body.email, 120).toLowerCase();
    if (body.phone !== undefined) r.phone = sanitizeString(body.phone, 30);
    if (body.logo !== undefined) r.logo = sanitizeString(body.logo, 500);
    if (body.address !== undefined) r.address = sanitizeString(body.address, 300);
    if (body.businessType) r.businessType = body.businessType;
    if (body.gstNumber !== undefined) r.gstNumber = sanitizeString(body.gstNumber, 25).toUpperCase();

    if (body.currency) {
      const code = sanitizeString(body.currency, 6).toUpperCase();
      r.currency = code;
      r.currencySymbol = body.currencySymbol || CURRENCY_SYMBOLS[code] || `${code} `;
    }
    if (body.timezone) r.timezone = sanitizeString(body.timezone, 60);
    if (body.taxRate !== undefined) {
      r.taxRate = Math.max(0, Math.min(100, Number(body.taxRate || 0)));
    }
    if (body.taxInclusive !== undefined) r.taxInclusive = Boolean(body.taxInclusive);
    if (body.taxLabel !== undefined) r.taxLabel = sanitizeString(body.taxLabel, 20) || 'GST';

    if (body.openingHours && typeof body.openingHours === 'object') {
      r.openingHours = {
        open: sanitizeString(body.openingHours.open, 10) || '09:00',
        close: sanitizeString(body.openingHours.close, 10) || '23:00',
        closedDays: Array.isArray(body.openingHours.closedDays)
          ? body.openingHours.closedDays.map((d) => sanitizeString(d, 15))
          : [],
      };
    }

    if (body.billingPreferences && typeof body.billingPreferences === 'object') {
      r.billingPreferences = {
        billPrefix:
          sanitizeString(body.billingPreferences.billPrefix, 10).toUpperCase() ||
          r.billingPreferences?.billPrefix ||
          'SD',
        receiptHeader: sanitizeString(body.billingPreferences.receiptHeader, 200),
        receiptFooter:
          sanitizeString(body.billingPreferences.receiptFooter, 240) ||
          'Thank you for dining with us! Powered by SwiftDesk.',
        showGstOnReceipt: body.billingPreferences.showGstOnReceipt !== false,
        autoPrintReceipt: Boolean(body.billingPreferences.autoPrintReceipt),
        roundOffGrandTotal: body.billingPreferences.roundOffGrandTotal !== false,
      };
    }

    const dishes = await MenuItem.countDocuments({ restaurantId: r._id });
    if (dishes === 0) {
      return res.status(400).json({ success: false, message: 'Add at least one dish to your menu first.' });
    }
    if (Array.isArray(body.offers)) r.offers = cleanOffers(body.offers);
    if (body.menuTheme && typeof body.menuTheme === 'object') r.menuTheme = cleanTheme(body.menuTheme);

    const requestedTables = Math.max(0, Math.min(200, Math.floor(Number(body.initialTableCount || 0))));
    r.initialTableCount = requestedTables;
    r.onboardingCompleted = true;
    await r.save();

    // Auto-create dining tables if none exist yet, honoring subscription table limit
    const existingTables = await Table.countDocuments({ restaurantId: r._id });
    const maxTables = req.subscription?.limitsSnapshot?.maxTables || 40;
    const toCreate = Math.min(requestedTables, maxTables);

    let createdTables = 0;
    if (existingTables === 0 && toCreate > 0) {
      const tableDocs = [];
      for (let i = 1; i <= toCreate; i += 1) {
        tableDocs.push({
          restaurantId: r._id,
          tableNumber: String(i),
          label: `Table ${i}`,
          capacity: i % 3 === 0 ? 6 : i % 2 === 0 ? 4 : 2,
          zone: 'Main Hall',
          qrToken: `tbl_${generateSecureToken(12)}`,
        });
      }
      await Table.insertMany(tableDocs);
      createdTables = tableDocs.length;
    }

    await logAudit({
      restaurantId: r._id,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: 'ONBOARDING_COMPLETED',
      entity: 'Restaurant',
      entityId: r._id,
      details: { createdTables, currency: r.currency, taxRate: r.taxRate },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: 'Restaurant workspace setup completed!',
      data: {
        restaurant: r,
        createdTables,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function listActivity(req, res, next) {
  try {
    const logs = await AuditLog.find({ restaurantId: req.restaurantId })
      .select('actorName action details createdAt')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
}

async function updateGeoFence(req, res, next) {
  try {
    const r = req.restaurant;
    const { enabled, lat, lng, radiusMeters } = req.body || {};
    const hasCoords = validCoords(lat, lng);
    if (enabled && !hasCoords) {
      return res.status(400).json({ success: false, message: 'Set the restaurant location before turning this on.' });
    }
    const radius = Math.round(Number(radiusMeters));
    if (!(radius >= MIN_RADIUS && radius <= MAX_RADIUS)) {
      return res.status(400).json({ success: false, message: `Area must be between ${MIN_RADIUS} and ${MAX_RADIUS} metres.` });
    }

    r.geoFence = { enabled: Boolean(enabled), lat: hasCoords ? lat : null, lng: hasCoords ? lng : null, radiusMeters: radius };
    await r.save();

    await logAudit({
      restaurantId: r._id,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: 'ORDER_AREA_UPDATED',
      entity: 'Restaurant',
      entityId: r._id,
      details: { enabled: r.geoFence.enabled, radiusMeters: radius },
      ipAddress: req.ip,
    });

    return res.json({ success: true, message: 'Ordering area saved.', data: { restaurant: r } });
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const r = req.restaurant;
    const body = req.body || {};

    if (body.name) r.name = sanitizeString(body.name, 120);
    if (body.ownerName) r.ownerName = sanitizeString(body.ownerName, 100);
    if (body.email) r.email = sanitizeString(body.email, 120).toLowerCase();
    if (body.phone !== undefined) r.phone = sanitizeString(body.phone, 30);
    if (body.logo !== undefined) r.logo = sanitizeString(body.logo, 500);
    if (body.address !== undefined) r.address = sanitizeString(body.address, 300);
    if (body.businessType) r.businessType = body.businessType;
    if (body.gstNumber !== undefined) r.gstNumber = sanitizeString(body.gstNumber, 25).toUpperCase();

    if (body.currency) {
      const code = sanitizeString(body.currency, 6).toUpperCase();
      r.currency = code;
      r.currencySymbol = body.currencySymbol || CURRENCY_SYMBOLS[code] || `${code} `;
    }
    if (body.timezone) r.timezone = sanitizeString(body.timezone, 60);
    if (body.taxRate !== undefined) {
      r.taxRate = Math.max(0, Math.min(100, Number(body.taxRate || 0)));
    }
    if (body.taxInclusive !== undefined) r.taxInclusive = Boolean(body.taxInclusive);
    if (body.taxLabel !== undefined) r.taxLabel = sanitizeString(body.taxLabel, 20) || 'GST';

    if (body.openingHours && typeof body.openingHours === 'object') {
      r.openingHours = {
        open: sanitizeString(body.openingHours.open, 10) || r.openingHours?.open || '09:00',
        close: sanitizeString(body.openingHours.close, 10) || r.openingHours?.close || '23:00',
        closedDays: Array.isArray(body.openingHours.closedDays)
          ? body.openingHours.closedDays.map((d) => sanitizeString(d, 15))
          : r.openingHours?.closedDays || [],
      };
    }

    if (body.billingPreferences && typeof body.billingPreferences === 'object') {
      r.billingPreferences = {
        billPrefix:
          sanitizeString(body.billingPreferences.billPrefix, 10).toUpperCase() ||
          r.billingPreferences?.billPrefix ||
          'SD',
        receiptHeader: sanitizeString(body.billingPreferences.receiptHeader, 200),
        receiptFooter: sanitizeString(body.billingPreferences.receiptFooter, 240),
        showGstOnReceipt:
          body.billingPreferences.showGstOnReceipt !== undefined
            ? Boolean(body.billingPreferences.showGstOnReceipt)
            : r.billingPreferences?.showGstOnReceipt,
        autoPrintReceipt:
          body.billingPreferences.autoPrintReceipt !== undefined
            ? Boolean(body.billingPreferences.autoPrintReceipt)
            : r.billingPreferences?.autoPrintReceipt,
        roundOffGrandTotal:
          body.billingPreferences.roundOffGrandTotal !== undefined
            ? Boolean(body.billingPreferences.roundOffGrandTotal)
            : r.billingPreferences?.roundOffGrandTotal,
      };
    }

    if (body.menuTheme && typeof body.menuTheme === 'object') r.menuTheme = cleanTheme(body.menuTheme);
    if (Array.isArray(body.offers)) r.offers = cleanOffers(body.offers);

    await r.save();

    await logAudit({
      restaurantId: r._id,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: 'RESTAURANT_SETTINGS_UPDATED',
      entity: 'Restaurant',
      entityId: r._id,
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: 'Settings saved successfully.',
      data: { restaurant: r },
    });
  } catch (err) {
    next(err);
  }
}

async function getMobileAppStatus(req, res) {
  const r = req.restaurant;
  const sub = req.subscription;
  const unlocked = Boolean(sub?.modulesSnapshot?.mobileApp);
  const apiBase = `${req.protocol}://${req.get('host')}`;
  return res.json({
    success: true,
    data: {
      unlocked,
      planName: sub?.planName || 'Starter',
      appName: r.appDisplayName || r.name,
      logo: r.logo || '',
      androidApkUrl: r.androidApkUrl || process.env.CAPACITOR_APK_URL || '',
      manifestUrl: `${apiBase}/api/public/app-manifest/${r.qrCodeToken}`,
    },
  });
}

async function requestBrandedApk(req, res, next) {
  try {
    if (!req.subscription?.modulesSnapshot?.mobileApp) {
      return res.status(403).json({
        success: false,
        code: 'MODULE_LOCKED',
        message: 'Upgrade to the Growth or Pro plan to unlock your branded phone app & Android APK.',
      });
    }
    const SupportRequest = require('../models/SupportRequest');
    const r = req.restaurant;
    const appName = sanitizeString(req.body.appName || r.appDisplayName || r.name, 40);
    if (appName && appName !== r.appDisplayName) {
      r.appDisplayName = appName;
      await r.save();
    }

    const ticket = await SupportRequest.create({
      restaurantId: r._id,
      name: req.user.name,
      email: req.user.email,
      phone: r.phone || req.user.phone || '',
      businessName: r.name,
      subject: `Branded Android APK Request — ${appName}`,
      message: `Restaurant "${r.name}" (${req.subscription.planName} plan) requested a branded Capacitor Android APK.\nApp Name: ${appName}\nLogo URL: ${r.logo || 'Not uploaded yet (use default SwiftDesk icon)'}\nNotes: ${sanitizeString(req.body.notes, 400) || 'None'}`,
    });

    await logAudit({
      restaurantId: r._id,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: 'APK_BUILD_REQUESTED',
      entity: 'SupportRequest',
      entityId: ticket._id,
      details: { appName },
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: 'Branded APK request sent! Once built with your logo, the Download APK button will appear right here.',
      data: ticket,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  updateGeoFence,
  listActivity, getProfile, completeOnboarding, updateSettings, getMobileAppStatus, requestBrandedApk };
