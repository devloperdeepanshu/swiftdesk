const Table = require('../models/Table');
const Order = require('../models/Order');
const { sanitizeString, isValidObjectId } = require('../middleware/validate');
const { generateSecureToken } = require('../utils/generators');
const { emitToRestaurant, emitOrderTrackingUpdate } = require('../utils/notifications');
const { removeTableRequest, broadcastTableRequests } = require('../utils/tableRequests');

async function listTables(req, res, next) {
  try {
    const tables = await Table.find({ restaurantId: req.restaurantId })
      .sort({ zone: 1, tableNumber: 1 })
      .lean();

    const activeOrderIds = tables.map((t) => t.activeOrderId).filter(Boolean);
    const activeOrders = await Order.find({
      _id: { $in: activeOrderIds },
      restaurantId: req.restaurantId,
    })
      .select('orderNumber status paymentStatus grandTotal items createdAt customerName')
      .lean();

    const orderMap = new Map(activeOrders.map((o) => [String(o._id), o]));

    const data = tables.map((t) => ({
      ...t,
      activeOrder: t.activeOrderId ? orderMap.get(String(t.activeOrderId)) || null : null,
    }));

    return res.json({
      success: true,
      data,
      restaurantQrToken: req.restaurant.qrCodeToken,
    });
  } catch (err) {
    next(err);
  }
}

async function createTable(req, res, next) {
  try {
    const maxTables = req.subscription?.limitsSnapshot?.maxTables || 40;
    const count = await Table.countDocuments({ restaurantId: req.restaurantId });
    if (count >= maxTables) {
      return res.status(403).json({
        success: false,
        code: 'PLAN_LIMIT_REACHED',
        message: `Your current plan allows up to ${maxTables} tables. Upgrade your plan to add more.`,
      });
    }

    const tableNumber = sanitizeString(req.body.tableNumber, 20);
    if (!tableNumber) {
      return res.status(400).json({ success: false, message: 'Table number is required.' });
    }

    const table = await Table.create({
      restaurantId: req.restaurantId,
      tableNumber,
      label: sanitizeString(req.body.label, 60) || `Table ${tableNumber}`,
      capacity: Math.max(1, Math.min(50, Number(req.body.capacity || 4))),
      zone: sanitizeString(req.body.zone, 50) || 'Main Hall',
      status: 'available',
      qrToken: `tbl_${generateSecureToken(12)}`,
    });

    emitToRestaurant(req.restaurantId, 'table:updated', table);
    return res.status(201).json({ success: true, message: 'Table added.', data: table });
  } catch (err) {
    next(err);
  }
}

async function updateTable(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid table ID.' });
    }
    const table = await Table.findOne({ _id: req.params.id, restaurantId: req.restaurantId });
    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found.' });
    }

    if (req.body.tableNumber !== undefined) {
      const tn = sanitizeString(req.body.tableNumber, 20);
      if (!tn) return res.status(400).json({ success: false, message: 'Table number cannot be empty.' });
      table.tableNumber = tn;
    }
    if (req.body.label !== undefined) table.label = sanitizeString(req.body.label, 60);
    if (req.body.capacity !== undefined) table.capacity = Math.max(1, Math.min(50, Number(req.body.capacity || 4)));
    if (req.body.zone !== undefined) table.zone = sanitizeString(req.body.zone, 50) || 'Main Hall';
    let clearedAll = false;
    if (req.body.status && ['available', 'occupied', 'reserved'].includes(req.body.status)) {
      table.status = req.body.status;
      if (req.body.status === 'available') {
        table.activeOrderId = null;
        clearedAll = removeTableRequest(table, 'all');
      }
    }

    await table.save();
    await broadcastTableRequests(req.restaurantId, table, clearedAll ? 'all' : null);
    return res.json({ success: true, message: 'Table updated.', data: table });
  } catch (err) {
    next(err);
  }
}

async function deleteTable(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid table ID.' });
    }
    const table = await Table.findOne({ _id: req.params.id, restaurantId: req.restaurantId });
    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found.' });
    }
    if (table.status === 'occupied' && table.activeOrderId) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete an occupied table with an active order. Close the order first.',
      });
    }

    await table.deleteOne();
    emitToRestaurant(req.restaurantId, 'table:updated', { _id: table._id, deleted: true });
    return res.json({ success: true, message: 'Table deleted.' });
  } catch (err) {
    next(err);
  }
}

async function closeTable(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid table ID.' });
    }
    const table = await Table.findOne({ _id: req.params.id, restaurantId: req.restaurantId });
    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found.' });
    }

    const activeOrders = await Order.find({
      restaurantId: req.restaurantId,
      tableId: table._id,
      $or: [
        { status: { $in: ['pending', 'accepted', 'preparing', 'ready'] } },
        { status: 'completed', paymentStatus: 'unpaid' },
      ],
    });

    const unpaid = activeOrders.filter((o) => o.paymentStatus !== 'paid');
    if (unpaid.length > 0 && req.body?.force !== true) {
      const due = Math.round(unpaid.reduce((sum, o) => sum + o.grandTotal, 0) * 100) / 100;
      return res.status(409).json({
        success: false,
        code: 'UNPAID_ORDERS',
        message: `Table ${table.tableNumber} has ${unpaid.length} unpaid order(s) worth ${req.restaurant.currencySymbol}${due}.`,
      });
    }

    for (const order of activeOrders) {
      if (order.status !== 'completed') {
        order.status = 'completed';
        order.statusHistory.push({ status: 'completed', changedAt: new Date(), changedByName: req.user.name });
        await order.save();
        emitToRestaurant(req.restaurantId, 'order:updated', order);
        emitOrderTrackingUpdate(order.trackingToken, {
          status: order.status,
          statusHistory: order.statusHistory,
        });
      }
    }

    table.status = 'available';
    table.activeOrderId = null;
    const clearedAll = removeTableRequest(table, 'all');
    await table.save();

    await broadcastTableRequests(req.restaurantId, table, clearedAll ? 'all' : null);
    return res.json({ success: true, message: `Table ${table.tableNumber} is now available.`, data: table });
  } catch (err) {
    next(err);
  }
}

async function resolveTableRequest(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid table ID.' });
    }
    const type = String(req.params.type || 'all').toLowerCase();
    if (!['waiter', 'water', 'bill', 'all'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Invalid request type.' });
    }

    const table = await Table.findOne({ _id: req.params.id, restaurantId: req.restaurantId });
    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found.' });
    }

    const changed = removeTableRequest(table, type);
    if (changed) {
      await table.save();
    }
    await broadcastTableRequests(req.restaurantId, table, type);

    return res.json({
      success: true,
      message: type === 'all' ? 'All table requests cleared.' : `${type[0].toUpperCase()}${type.slice(1)} request marked done.`,
      data: table,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listTables, createTable, updateTable, deleteTable, closeTable, resolveTableRequest };
