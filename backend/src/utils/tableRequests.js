const Order = require('../models/Order');
const { emitToRestaurant, emitOrderTrackingUpdate } = require('./notifications');

const REQUEST_TYPES = ['waiter', 'water', 'bill'];

/** Adds or refreshes a service request on a Table doc (deduped by type). */
function upsertTableRequest(table, type) {
  if (!table || !REQUEST_TYPES.includes(type)) return false;
  const list = Array.isArray(table.activeRequests) ? [...table.activeRequests] : [];
  const idx = list.findIndex((r) => r.type === type);
  const entry = { type, requestedAt: new Date() };
  if (idx >= 0) list[idx] = entry;
  else list.push(entry);
  table.activeRequests = list;
  table.markModified('activeRequests');
  return true;
}

/** Removes one request type (or all if type === 'all' or omitted). Returns true if anything changed. */
function removeTableRequest(table, type = 'all') {
  if (!table || !Array.isArray(table.activeRequests) || table.activeRequests.length === 0) {
    return false;
  }
  const before = table.activeRequests.length;
  if (!type || type === 'all') {
    table.activeRequests = [];
  } else {
    table.activeRequests = table.activeRequests.filter((r) => r.type !== type);
  }
  if (table.activeRequests.length === before) return false;
  table.markModified('activeRequests');
  return true;
}

/** Broadcasts the updated table and notifies guest tracking screen(s) of active request changes. */
async function broadcastTableRequests(restaurantId, table, resolvedType = null) {
  emitToRestaurant(restaurantId, 'table:updated', table);
  if (resolvedType) {
    emitToRestaurant(restaurantId, 'assist:resolved', {
      tableId: String(table._id),
      tableNumber: table.tableNumber,
      type: resolvedType,
      key: resolvedType === 'all' ? null : `${table._id}:${resolvedType}`,
    });
  }

  // Push live request status back to any active QR order tracking screens on this table.
  try {
    const activeOrders = await Order.find({
      restaurantId,
      tableId: table._id,
      status: { $in: ['pending', 'accepted', 'preparing', 'ready', 'completed'] },
      createdAt: { $gte: new Date(Date.now() - 6 * 60 * 60 * 1000) },
    })
      .select('trackingToken')
      .lean();
    for (const o of activeOrders) {
      if (o.trackingToken) {
        emitOrderTrackingUpdate(o.trackingToken, {
          tableRequests: table.activeRequests || [],
        });
      }
    }
  } catch (e) {
    /* non-critical real-time push */
  }
}

module.exports = {
  REQUEST_TYPES,
  upsertTableRequest,
  removeTableRequest,
  broadcastTableRequests,
};
