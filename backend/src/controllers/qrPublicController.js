const Restaurant = require('../models/Restaurant');
const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const Order = require('../models/Order');
const Subscription = require('../models/Subscription');
const { isSubscriptionExpired } = require('../middleware/rbac');
const { calculateOrderTotals } = require('../utils/orderCalculator');
const { getNextOrderNumber, generateShortToken } = require('../utils/generators');
const { checkGeoFence } = require('../utils/geoFence');
const { sanitizeString } = require('../middleware/validate');
const { createAndEmitNotification, emitToRestaurant } = require('../utils/notifications');
const { upsertTableRequest, broadcastTableRequests } = require('../utils/tableRequests');

/**
 * Resolves either a restaurant-level QR token (r_...) or a table-level QR token (tbl_...).
 * Guarantees strict tenant scoping derived from the opaque QR token.
 */
async function resolveQrToken(qrToken) {
  const token = String(qrToken || '').trim();
  if (!token) return null;

  const table = await Table.findOne({ qrToken: token, isActive: true }).lean();
  if (table) {
    const restaurant = await Restaurant.findOne({ _id: table.restaurantId, status: 'active' }).lean();
    if (!restaurant) return null;
    return { restaurant, table };
  }

  const restaurant = await Restaurant.findOne({ qrCodeToken: token, status: 'active' }).lean();
  if (restaurant) {
    return { restaurant, table: null };
  }

  return null;
}

async function getPublicMenu(req, res, next) {
  try {
    const resolved = await resolveQrToken(req.params.qrToken);
    if (!resolved) {
      return res.status(404).json({ success: false, message: 'Invalid or inactive QR menu link.' });
    }

    const { restaurant, table } = resolved;
    const sub = await Subscription.findOne({ restaurantId: restaurant._id }).lean();
    if (sub && sub.modulesSnapshot && sub.modulesSnapshot.qrMenu === false) {
      return res.status(403).json({ success: false, message: 'QR Menu is currently disabled for this restaurant.' });
    }

    const [categories, items] = await Promise.all([
      Category.find({ restaurantId: restaurant._id, isActive: true }).sort({ sortOrder: 1, name: 1 }).lean(),
      MenuItem.find({ restaurantId: restaurant._id, isAvailable: true })
        .sort({ isPopular: -1, sortOrder: 1, name: 1 })
        .lean(),
    ]);

    return res.json({
      success: true,
      data: {
        restaurant: {
          name: restaurant.name,
          logo: restaurant.logo,
          businessType: restaurant.businessType,
          address: restaurant.address,
          phone: restaurant.phone,
          currency: restaurant.currency,
          currencySymbol: restaurant.currencySymbol,
          taxRate: restaurant.taxRate,
          taxLabel: restaurant.taxLabel,
          taxInclusive: restaurant.taxInclusive,
          openingHours: restaurant.openingHours,
          menuTheme: restaurant.menuTheme,
          offers: restaurant.offers || [],
          // Only whether to ask for location; the coordinates stay on the server.
          locationRequired: Boolean(restaurant.geoFence?.enabled),
        },
        table: table
          ? {
              tableNumber: table.tableNumber,
              label: table.label,
              zone: table.zone,
            }
          : null,
        categories,
        items,
        orderingEnabled: !isSubscriptionExpired(sub),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function placePublicOrder(req, res, next) {
  try {
    const resolved = await resolveQrToken(req.params.qrToken);
    if (!resolved) {
      return res.status(404).json({ success: false, message: 'Invalid or inactive QR menu link.' });
    }

    const { restaurant, table } = resolved;
    const idempotencyKey = req.body.idempotencyKey ? sanitizeString(req.body.idempotencyKey, 80) : null;

    if (idempotencyKey) {
      const existing = await Order.findOne({
        restaurantId: restaurant._id,
        idempotencyKey,
      }).lean();
      if (existing) {
        return res.json({
          success: true,
          duplicatePrevented: true,
          data: {
            orderNumber: existing.orderNumber,
            trackingToken: existing.trackingToken,
            status: existing.status,
            grandTotal: existing.grandTotal,
            tableNumber: existing.tableNumber,
          },
        });
      }
    }

    const sub = await Subscription.findOne({ restaurantId: restaurant._id }).lean();
    if (isSubscriptionExpired(sub) || sub?.modulesSnapshot?.qrMenu === false) {
      return res.status(403).json({
        success: false,
        message: 'Online ordering is paused right now. Please order with the staff.',
      });
    }

    const outside = checkGeoFence(restaurant.geoFence, req.body.location);
    if (outside) {
      return res.status(403).json({ success: false, ...outside });
    }

    // A table with several orders nobody has accepted yet is either a double-order or a prank.
    if (table) {
      const waiting = await Order.countDocuments({ restaurantId: restaurant._id, tableId: table._id, status: 'pending' });
      if (waiting >= 5) {
        return res.status(429).json({
          success: false,
          message: 'This table already has orders waiting. Please ask the staff.',
        });
      }
    }

    const calculated = await calculateOrderTotals({
      restaurant,
      rawItems: req.body.items,
      allowItemDiscounts: false,
      requireVariant: true,
    });

    const { orderNumber } = await getNextOrderNumber(restaurant._id);
    const trackingToken = generateShortToken('trk');

    const order = await Order.create({
      restaurantId: restaurant._id,
      orderNumber,
      trackingToken,
      idempotencyKey,
      orderType: table ? 'qr' : req.body.orderType === 'takeaway' ? 'takeaway' : 'qr',
      source: 'qr_customer',
      tableId: table ? table._id : null,
      tableNumber: table ? table.tableNumber : '',
      customerName: sanitizeString(req.body.customerName, 100),
      customerPhone: sanitizeString(req.body.customerPhone, 30),
      notes: sanitizeString(req.body.notes, 400),
      ...calculated,
      paymentMethod: 'pending',
      paymentStatus: 'unpaid',
      status: 'pending',
      statusHistory: [
        {
          status: 'pending',
          changedAt: new Date(),
          changedByName: table ? `QR Table ${table.tableNumber}` : 'QR Customer',
        },
      ],
      createdByName: table ? `QR Table ${table.tableNumber}` : 'QR Customer',
    });

    if (table) {
      await Table.findOneAndUpdate(
        { _id: table._id, restaurantId: restaurant._id },
        { status: 'occupied', activeOrderId: order._id }
      );
      const updatedTable = await Table.findById(table._id).lean();
      emitToRestaurant(restaurant._id, 'table:updated', updatedTable);
    }

    emitToRestaurant(restaurant._id, 'order:new', order);

    await createAndEmitNotification({
      restaurantId: restaurant._id,
      title: `New QR Order ${order.orderNumber}`,
      message: `${table ? `Table ${table.tableNumber}` : 'Takeaway QR'} • ${restaurant.currencySymbol}${order.grandTotal}${order.customerName ? ` (${order.customerName})` : ''}`,
      type: 'order_new',
      link: '/app/kds',
      metadata: { orderId: order._id, tableNumber: order.tableNumber },
    });

    return res.status(201).json({
      success: true,
      message: 'Your order has been sent to the kitchen!',
      data: {
        orderNumber: order.orderNumber,
        trackingToken: order.trackingToken,
        status: order.status,
        grandTotal: order.grandTotal,
        subtotal: order.subtotal,
        taxAmount: order.taxAmount,
        taxLabel: order.taxLabel,
        tableNumber: order.tableNumber,
        currencySymbol: restaurant.currencySymbol,
        restaurantName: restaurant.name,
      },
    });
  } catch (err) {
    next(err);
  }
}

const ASSIST_TYPES = { waiter: 'Waiter', water: 'Water', bill: 'Bill' };
const assistCooldown = new Map();

async function triggerAssistForTable({ restaurant, table, type, location }) {
  const sub = await Subscription.findOne({ restaurantId: restaurant._id }).lean();
  if (isSubscriptionExpired(sub)) {
    return { status: 403, body: { success: false, message: 'Please call the staff directly.' } };
  }

  const outside = checkGeoFence(restaurant.geoFence, location);
  if (outside) {
    return { status: 403, body: { success: false, ...outside } };
  }

  const key = `${table._id}:${type}`;
  const alreadyActive = (table.activeRequests || []).some((r) => r.type === type);
  if (alreadyActive && Date.now() - (assistCooldown.get(key) || 0) < 45000) {
    return {
      status: 200,
      body: {
        success: true,
        alreadySent: true,
        message: 'Staff already informed. Please give them a moment.',
        data: { tableRequests: table.activeRequests || [] },
      },
    };
  }
  assistCooldown.set(key, Date.now());

  upsertTableRequest(table, type);
  await table.save();

  emitToRestaurant(restaurant._id, 'assist:new', {
    key,
    tableId: String(table._id),
    type,
    tableNumber: table.tableNumber,
    requestedAt: new Date().toISOString(),
  });
  await broadcastTableRequests(restaurant._id, table);

  await createAndEmitNotification({
    restaurantId: restaurant._id,
    title: `Table ${table.tableNumber}: ${ASSIST_TYPES[type]}`,
    message:
      type === 'bill'
        ? `Table ${table.tableNumber} needs the bill right away.`
        : `Table ${table.tableNumber} is asking for ${ASSIST_TYPES[type].toLowerCase()}.`,
    type: 'assist',
    link: '/app/tables',
  });

  return {
    status: 200,
    body: {
      success: true,
      message:
        type === 'bill'
          ? 'Bill request sent! Staff will bring your bill shortly.'
          : type === 'water'
          ? 'Water request sent to our staff.'
          : 'Waiter has been called to your table.',
      data: { tableRequests: table.activeRequests || [] },
    },
  };
}

async function requestAssist(req, res, next) {
  try {
    const resolved = await resolveQrToken(req.params.qrToken);
    const type = String(req.body.type || '');
    if (!resolved || !resolved.table || !Object.prototype.hasOwnProperty.call(ASSIST_TYPES, type)) {
      return res.status(400).json({ success: false, message: 'Please scan the QR code on your table.' });
    }
    const result = await triggerAssistForTable({
      restaurant: resolved.restaurant,
      table: resolved.table,
      type,
      location: req.body.location,
    });
    return res.status(result.status).json(result.body);
  } catch (err) {
    next(err);
  }
}

async function requestTrackAssist(req, res, next) {
  try {
    const trackingToken = String(req.params.trackingToken || '').trim();
    const type = String(req.body.type || '');
    if (!trackingToken || !Object.prototype.hasOwnProperty.call(ASSIST_TYPES, type)) {
      return res.status(400).json({ success: false, message: 'Invalid table request.' });
    }

    const order = await Order.findOne({ trackingToken })
      .select('restaurantId tableId tableNumber status')
      .lean();
    if (!order || order.status === 'cancelled') {
      return res.status(404).json({ success: false, message: 'Active order not found.' });
    }

    const restaurant = await Restaurant.findById(order.restaurantId).lean();
    if (!restaurant || restaurant.status !== 'active') {
      return res.status(404).json({ success: false, message: 'Restaurant unavailable.' });
    }

    let table = null;
    if (order.tableId) {
      table = await Table.findOne({ _id: order.tableId, restaurantId: restaurant._id });
    } else if (order.tableNumber) {
      table = await Table.findOne({ tableNumber: order.tableNumber, restaurantId: restaurant._id });
    }

    if (!table) {
      return res.status(400).json({ success: false, message: 'This order is not linked to a dining table.' });
    }

    const result = await triggerAssistForTable({
      restaurant,
      table,
      type,
      location: req.body.location,
    });
    return res.status(result.status).json(result.body);
  } catch (err) {
    next(err);
  }
}

async function trackPublicOrder(req, res, next) {
  try {
    const trackingToken = String(req.params.trackingToken || '').trim();
    const order = await Order.findOne({ trackingToken })
      .select(
        'rating orderNumber orderType tableId tableNumber customerName items subtotal discountTotal taxLabel taxAmount roundOff grandTotal paymentStatus status statusHistory notes createdAt updatedAt restaurantId'
      )
      .lean();

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order tracking link not found.' });
    }

    const [restaurant, table] = await Promise.all([
      Restaurant.findById(order.restaurantId)
        .select('name logo currencySymbol phone businessType menuTheme geoFence')
        .lean(),
      order.tableId
        ? Table.findOne({ _id: order.tableId, restaurantId: order.restaurantId })
            .select('activeRequests')
            .lean()
        : order.tableNumber
        ? Table.findOne({ tableNumber: order.tableNumber, restaurantId: order.restaurantId })
            .select('activeRequests')
            .lean()
        : null,
    ]);

    const safeRestaurant = restaurant
      ? {
          name: restaurant.name,
          logo: restaurant.logo,
          currencySymbol: restaurant.currencySymbol,
          phone: restaurant.phone,
          businessType: restaurant.businessType,
          menuTheme: restaurant.menuTheme,
          locationRequired: Boolean(restaurant.geoFence?.enabled),
        }
      : null;

    return res.json({
      success: true,
      data: {
        ...order,
        restaurantId: undefined,
        tableId: undefined,
        restaurant: safeRestaurant,
        tableRequests: table?.activeRequests || [],
      },
    });
  } catch (err) {
    next(err);
  }
}

async function ratePublicOrder(req, res, next) {
  try {
    const rating = Math.round(Number(req.body.rating));
    if (!(rating >= 1 && rating <= 5)) {
      return res.status(400).json({ success: false, message: 'Rating must be 1 to 5.' });
    }
    const order = await Order.findOneAndUpdate(
      { trackingToken: String(req.params.trackingToken || ''), status: 'completed', rating: null },
      { rating },
      { new: true }
    );
    if (!order) {
      return res.status(409).json({ success: false, message: 'This order cannot be rated.' });
    }
    emitToRestaurant(order.restaurantId, 'order:updated', order);
    return res.json({ success: true, message: 'Thank you for rating!' });
  } catch (err) {
    next(err);
  }
}

async function getBrandedAppManifest(req, res, next) {
  try {
    const token = String(req.params.qrToken || '').trim();
    const restaurant = await Restaurant.findOne({ qrCodeToken: token, status: 'active' }).lean();
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found.' });
    }

    const appName = restaurant.appDisplayName || restaurant.name;
    const shortName = appName.slice(0, 14);
    const clientUrl = (process.env.CLIENT_URL || 'https://swiftdesk-oxa9.onrender.com').replace(/\/+$/, '');
    const apiBase = `${req.protocol}://${req.get('host')}`;
    const rawLogo = restaurant.logo || '';
    const iconUrl = rawLogo
      ? rawLogo.startsWith('http') || rawLogo.startsWith('data:')
        ? rawLogo
        : `${apiBase}${rawLogo.startsWith('/') ? '' : '/'}${rawLogo}`
      : `${clientUrl}/brand/swiftdesk-app-icon.png`;

    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    return res.json({
      id: `${clientUrl}/app/dashboard?r=${restaurant.slug}`,
      name: `${appName} — Powered by SwiftDesk`,
      short_name: shortName,
      description: `Manage orders, billing, tables, kitchen and reports for ${appName} right from your phone.`,
      start_url: `${clientUrl}/app/dashboard`,
      scope: `${clientUrl}/`,
      display: 'standalone',
      orientation: 'portrait-primary',
      theme_color: '#2563EB',
      background_color: '#FFFBF5',
      icons: [
        { src: iconUrl, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
        { src: iconUrl, sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { ratePublicOrder, requestAssist, requestTrackAssist, getPublicMenu, placePublicOrder, trackPublicOrder, getBrandedAppManifest };
