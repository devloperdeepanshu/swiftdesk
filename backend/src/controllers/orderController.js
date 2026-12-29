const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Table = require('../models/Table');
const { calculateOrderTotals } = require('../utils/orderCalculator');
const { getNextOrderNumber, generateShortToken } = require('../utils/generators');
const { sanitizeString, isValidObjectId } = require('../middleware/validate');
const {
  createAndEmitNotification,
  emitToRestaurant,
  emitOrderTrackingUpdate,
} = require('../utils/notifications');
const { logAudit } = require('../utils/audit');
const { removeTableRequest, broadcastTableRequests } = require('../utils/tableRequests');

const ALLOWED_TRANSITIONS = {
  pending: ['accepted', 'preparing', 'ready', 'completed', 'cancelled'],
  accepted: ['preparing', 'ready', 'completed', 'cancelled'],
  preparing: ['ready', 'completed', 'cancelled'],
  ready: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

async function listOrders(req, res, next) {
  try {
    const query = { restaurantId: req.restaurantId };

    if (req.query.status && req.query.status !== 'all') {
      if (req.query.status === 'active') {
        query.status = { $in: ['pending', 'accepted', 'preparing', 'ready'] };
      } else if (req.query.status === 'ready_to_pay') {
        query.paymentStatus = 'unpaid';
        query.status = 'completed';
      } else if (req.query.status === 'unpaid_kitchen') {
        query.paymentStatus = 'unpaid';
        query.status = { $in: ['pending', 'accepted', 'preparing', 'ready'] };
      } else if (req.query.status === 'unpaid') {
        query.paymentStatus = 'unpaid';
        query.status = { $ne: 'cancelled' };
      } else if (req.query.status.includes(',')) {
        query.status = { $in: req.query.status.split(',').map((s) => s.trim()) };
      } else {
        query.status = req.query.status;
      }
    }
    if (req.query.orderType && req.query.orderType !== 'all') {
      query.orderType = req.query.orderType;
    }
    if (req.query.paymentStatus && req.query.paymentStatus !== 'all') {
      query.paymentStatus = req.query.paymentStatus;
    }
    if (req.query.search) {
      const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { orderNumber: { $regex: escaped, $options: 'i' } },
        { billNumber: { $regex: escaped, $options: 'i' } },
        { customerName: { $regex: escaped, $options: 'i' } },
        { customerPhone: { $regex: escaped, $options: 'i' } },
        { tableNumber: { $regex: escaped, $options: 'i' } },
      ];
    }
    if (req.query.from || req.query.to) {
      query.createdAt = {};
      if (req.query.from) query.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) {
        const end = new Date(req.query.to);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '30', 10)));
    const skip = (page - 1) * limit;

    const [orders, total, liveCount, readyToPayAgg, inKitchenUnpaidCount] = await Promise.all([
      Order.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Order.countDocuments(query),
      Order.countDocuments({
        restaurantId: req.restaurantId,
        status: { $in: ['pending', 'accepted', 'preparing', 'ready'] },
      }),
      Order.aggregate([
        {
          $match: {
            restaurantId: req.restaurantId,
            paymentStatus: 'unpaid',
            status: 'completed',
          },
        },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            total: { $sum: '$grandTotal' },
          },
        },
      ]),
      Order.countDocuments({
        restaurantId: req.restaurantId,
        paymentStatus: 'unpaid',
        status: { $in: ['pending', 'accepted', 'preparing', 'ready'] },
      }),
    ]);

    const readyToPayCount = readyToPayAgg[0]?.count || 0;
    const readyToPayTotal = Math.round((readyToPayAgg[0]?.total || 0) * 100) / 100;

    // Attach active table service requests (waiter/water/bill) in one batched query
    const tableIds = [...new Set(orders.map((o) => o.tableId).filter(Boolean).map(String))];
    let enrichedOrders = orders;
    if (tableIds.length > 0) {
      const tables = await Table.find({
        _id: { $in: tableIds },
        restaurantId: req.restaurantId,
      })
        .select('_id activeRequests')
        .lean();
      const reqMap = new Map(tables.map((t) => [String(t._id), t.activeRequests || []]));
      enrichedOrders = orders.map((o) => ({
        ...o,
        tableRequests: o.tableId ? reqMap.get(String(o.tableId)) || [] : [],
      }));
    }

    return res.json({
      success: true,
      data: enrichedOrders,
      counts: {
        liveCount,
        readyToPayCount,
        readyToPayTotal,
        inKitchenUnpaidCount,
        unpaidCount: readyToPayCount,
        unpaidTotal: readyToPayTotal,
      },
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function getOrderById(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    }
    const order = await Order.findOne({ _id: req.params.id, restaurantId: req.restaurantId }).lean();
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    return res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
}

async function createOrder(req, res, next) {
  try {
    const idempotencyKey = req.body.idempotencyKey
      ? sanitizeString(req.body.idempotencyKey, 80)
      : req.headers['idempotency-key']
      ? sanitizeString(String(req.headers['idempotency-key']), 80)
      : null;

    if (idempotencyKey) {
      const existing = await Order.findOne({
        restaurantId: req.restaurantId,
        idempotencyKey,
      }).lean();
      if (existing) {
        return res.json({
          success: true,
          duplicatePrevented: true,
          message: 'Order already created.',
          data: existing,
        });
      }
    }

    const orderType = ['dine_in', 'takeaway', 'online', 'qr'].includes(req.body.orderType)
      ? req.body.orderType
      : 'takeaway';

    let table = null;
    if (req.body.tableId && isValidObjectId(req.body.tableId)) {
      table = await Table.findOne({ _id: req.body.tableId, restaurantId: req.restaurantId });
      if (!table) {
        return res.status(404).json({ success: false, message: 'Selected table not found.' });
      }
    }

    const calculated = await calculateOrderTotals({
      restaurant: req.restaurant,
      rawItems: req.body.items,
      billDiscountType: req.body.billDiscountType || 'none',
      billDiscountValue: req.body.billDiscountValue || 0,
      allowItemDiscounts: true,
    });

    const { orderNumber, billNumber } = await getNextOrderNumber(req.restaurantId);
    const trackingToken = generateShortToken('trk');

    const requestedPaymentMethod = ['cash', 'upi', 'card', 'other'].includes(req.body.paymentMethod)
      ? req.body.paymentMethod
      : null;
    const markPaidNow = Boolean(req.body.markPaid && requestedPaymentMethod);
    const completeImmediately = markPaidNow && Boolean(req.body.completeImmediately);
    const initialStatus = completeImmediately ? 'completed' : 'pending';

    const order = await Order.create({
      restaurantId: req.restaurantId,
      orderNumber,
      billNumber: markPaidNow ? billNumber : '',
      trackingToken,
      idempotencyKey,
      orderType: table && orderType === 'takeaway' ? 'dine_in' : orderType,
      source: req.body.source === 'online' ? 'online' : 'pos',
      tableId: table ? table._id : null,
      tableNumber: table ? table.tableNumber : sanitizeString(req.body.tableNumber, 20),
      customerName: sanitizeString(req.body.customerName, 100),
      customerPhone: sanitizeString(req.body.customerPhone, 30),
      notes: sanitizeString(req.body.notes, 400),
      ...calculated,
      paymentMethod: markPaidNow ? requestedPaymentMethod : 'pending',
      paymentStatus: markPaidNow ? 'paid' : 'unpaid',
      paidAt: markPaidNow ? new Date() : null,
      status: initialStatus,
      statusHistory: [
        {
          status: initialStatus,
          changedAt: new Date(),
          changedByName: req.user.name,
        },
      ],
      createdByUserId: req.user._id,
      createdByName: req.user.name,
    });

    if (markPaidNow) {
      await Payment.create({
        restaurantId: req.restaurantId,
        orderId: order._id,
        orderNumber: order.orderNumber,
        billNumber: order.billNumber,
        amount: order.grandTotal,
        method: requestedPaymentMethod,
        reference: sanitizeString(req.body.paymentReference, 100),
        status: 'completed',
        idempotencyKey: idempotencyKey ? `pay_${idempotencyKey}` : null,
        recordedByUserId: req.user._id,
        recordedByName: req.user.name,
      });
    }

    if (table && initialStatus !== 'completed') {
      table.status = 'occupied';
      table.activeOrderId = order._id;
      await table.save();
      emitToRestaurant(req.restaurantId, 'table:updated', table);
    }

    emitToRestaurant(req.restaurantId, 'order:new', order);

    await createAndEmitNotification({
      restaurantId: req.restaurantId,
      title: completeImmediately
        ? `Bill Completed ${order.billNumber || order.orderNumber}`
        : `New Order ${order.orderNumber}`,
      message: `${order.orderType.replace('_', ' ').toUpperCase()}${order.tableNumber ? ` • Table ${order.tableNumber}` : ''} — ${req.restaurant.currencySymbol}${order.grandTotal}${completeImmediately ? ` (${requestedPaymentMethod.toUpperCase()})` : ''}`,
      type: markPaidNow ? 'payment' : 'order_new',
      link: '/app/orders',
      metadata: { orderId: order._id, orderNumber: order.orderNumber, completedAtCounter: completeImmediately },
    });

    await logAudit({
      restaurantId: req.restaurantId,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: completeImmediately ? 'COUNTER_BILL_COMPLETED' : 'ORDER_CREATED',
      entity: 'Order',
      entityId: order._id,
      details: {
        orderNumber: order.orderNumber,
        grandTotal: order.grandTotal,
        paid: markPaidNow,
        sentToKitchen: !completeImmediately,
      },
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: completeImmediately
        ? 'Bill completed and payment recorded.'
        : markPaidNow
        ? 'Payment recorded and order sent to kitchen.'
        : 'Order sent to kitchen successfully.',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

async function updateOrderStatus(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    }
    const nextStatus = String(req.body.status || '').trim().toLowerCase();
    if (!['pending', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'].includes(nextStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid order status.' });
    }

    const order = await Order.findOne({ _id: req.params.id, restaurantId: req.restaurantId });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    // Kitchen staff can only update to accepted, preparing, ready
    if (req.user.role === 'kitchen' && !['accepted', 'preparing', 'ready'].includes(nextStatus)) {
      return res.status(403).json({
        success: false,
        message: 'Kitchen staff can only mark orders as Accepted, Preparing, or Ready.',
      });
    }

    if (order.status === nextStatus) {
      return res.json({ success: true, message: 'Order status unchanged.', data: order });
    }

    const allowed = ALLOWED_TRANSITIONS[order.status] || [];
    if (!allowed.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition order from "${order.status}" to "${nextStatus}".`,
      });
    }

    order.status = nextStatus;
    if (nextStatus === 'cancelled' && req.body.reason) {
      order.cancelReason = sanitizeString(req.body.reason, 200);
    }
    order.statusHistory.push({
      status: nextStatus,
      changedAt: new Date(),
      changedByName: req.user.name,
    });

    await order.save();

    await logAudit({
      restaurantId: req.restaurantId,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: `ORDER_${nextStatus.toUpperCase()}`,
      entity: 'Order',
      entityId: order._id,
      details: { orderNumber: order.orderNumber },
      ipAddress: req.ip,
    });

    // Release table ONLY when cancelled, or completed AND already paid (keep unpaid tables occupied for the cashier)
    if ((nextStatus === 'cancelled' || (nextStatus === 'completed' && order.paymentStatus === 'paid')) && order.tableId) {
      const table = await Table.findOne({ _id: order.tableId, restaurantId: req.restaurantId });
      if (table && String(table.activeOrderId) === String(order._id)) {
        const otherHolding = await Order.findOne({
          restaurantId: req.restaurantId,
          tableId: table._id,
          _id: { $ne: order._id },
          $or: [
            { status: { $in: ['pending', 'accepted', 'preparing', 'ready'] } },
            { status: 'completed', paymentStatus: 'unpaid' },
          ],
        }).select('_id');
        if (otherHolding) {
          table.activeOrderId = otherHolding._id;
          table.status = 'occupied';
          await table.save();
          emitToRestaurant(req.restaurantId, 'table:updated', table);
        } else {
          table.activeOrderId = null;
          table.status = 'available';
          const clearedAll = removeTableRequest(table, 'all');
          await table.save();
          await broadcastTableRequests(req.restaurantId, table, clearedAll ? 'all' : null);
        }
      }
    }

    emitToRestaurant(req.restaurantId, 'order:updated', order);
    emitOrderTrackingUpdate(order.trackingToken, {
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      statusHistory: order.statusHistory,
      updatedAt: order.updatedAt,
    });

    if (nextStatus === 'ready' || nextStatus === 'accepted') {
      await createAndEmitNotification({
        restaurantId: req.restaurantId,
        title: `Order ${order.orderNumber} is ${nextStatus.toUpperCase()}`,
        message: `${order.tableNumber ? `Table ${order.tableNumber} • ` : ''}Updated by ${req.user.name}`,
        type: nextStatus === 'ready' ? 'order_ready' : 'order_accepted',
        link: '/app/orders',
        metadata: { orderId: order._id, status: nextStatus },
      });
    }

    return res.json({
      success: true,
      message: `Order marked as ${nextStatus}.`,
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

async function recordOrderPayment(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    }
    const method = String(req.body.paymentMethod || '').toLowerCase();
    if (!['cash', 'upi', 'card', 'other'].includes(method)) {
      return res.status(400).json({ success: false, message: 'Valid payment method is required.' });
    }

    const order = await Order.findOne({ _id: req.params.id, restaurantId: req.restaurantId });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    if (order.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Cannot record payment for a cancelled order.' });
    }
    if (order.paymentStatus === 'paid') {
      return res.status(409).json({ success: false, message: 'This order has already been paid.' });
    }

    const billNumber = order.billNumber || `BILL-${order.orderNumber}`;
    order.paymentMethod = method;
    order.paymentStatus = 'paid';
    order.paidAt = new Date();
    order.billNumber = billNumber;

    if (req.body.completeOrder && order.status !== 'completed') {
      order.status = 'completed';
      order.statusHistory.push({
        status: 'completed',
        changedAt: new Date(),
        changedByName: req.user.name,
      });
    }

    await order.save();

    const payment = await Payment.create({
      restaurantId: req.restaurantId,
      orderId: order._id,
      orderNumber: order.orderNumber,
      billNumber,
      amount: order.grandTotal,
      method,
      reference: sanitizeString(req.body.reference, 100),
      status: 'completed',
      idempotencyKey: req.body.idempotencyKey ? sanitizeString(req.body.idempotencyKey, 80) : null,
      recordedByUserId: req.user._id,
      recordedByName: req.user.name,
    });

    if (order.tableId) {
      const table = await Table.findOne({ _id: order.tableId, restaurantId: req.restaurantId });
      if (table) {
        let resolvedType = null;
        let tableChanged = false;

        if (order.status === 'completed' && String(table.activeOrderId) === String(order._id)) {
          const otherHolding = await Order.findOne({
            restaurantId: req.restaurantId,
            tableId: table._id,
            _id: { $ne: order._id },
            $or: [
              { status: { $in: ['pending', 'accepted', 'preparing', 'ready'] } },
              { status: 'completed', paymentStatus: 'unpaid' },
            ],
          }).select('_id');
          table.activeOrderId = otherHolding ? otherHolding._id : null;
          table.status = otherHolding ? 'occupied' : 'available';
          tableChanged = true;

          // Table is fully closed — auto-clear all leftover waiter/water/bill alerts.
          if (!otherHolding && removeTableRequest(table, 'all')) {
            resolvedType = 'all';
          }
        }

        // Paying the order automatically clears any pending "bill" request on that table.
        if (!resolvedType && removeTableRequest(table, 'bill')) {
          resolvedType = 'bill';
          tableChanged = true;
        }

        if (tableChanged) {
          await table.save();
          await broadcastTableRequests(req.restaurantId, table, resolvedType);
        }
      }
    }

    emitToRestaurant(req.restaurantId, 'order:updated', order);
    emitOrderTrackingUpdate(order.trackingToken, {
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      statusHistory: order.statusHistory,
    });

    await createAndEmitNotification({
      restaurantId: req.restaurantId,
      title: `Payment Recorded • ${order.orderNumber}`,
      message: `${req.restaurant.currencySymbol}${order.grandTotal} received via ${method.toUpperCase()}`,
      type: 'payment',
      link: '/app/orders',
      metadata: { orderId: order._id, amount: order.grandTotal, method },
    });

    await logAudit({
      restaurantId: req.restaurantId,
      actorType: 'user',
      actorId: req.user._id,
      actorName: req.user.name,
      action: 'PAYMENT_RECORDED',
      entity: 'Payment',
      entityId: payment._id,
      details: { orderNumber: order.orderNumber, amount: order.grandTotal, method },
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: 'Payment recorded successfully.',
      data: { order, payment },
    });
  } catch (err) {
    next(err);
  }
}

async function listKdsOrders(req, res, next) {
  try {
    const orders = await Order.find({
      restaurantId: req.restaurantId,
      status: { $in: ['pending', 'accepted', 'preparing', 'ready'] },
    })
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();

    return res.json({ success: true, data: orders });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  recordOrderPayment,
  listKdsOrders,
};
