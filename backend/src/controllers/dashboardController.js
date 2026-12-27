const Order = require('../models/Order');
const Table = require('../models/Table');
const Payment = require('../models/Payment');
const AuditLog = require('../models/AuditLog');
const { round2 } = require('../utils/orderCalculator');

function localDateKey(value) {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getStartOfDay(date = new Date()) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start;
}

async function getDashboardOverview(req, res, next) {
  try {
    const restaurantId = req.restaurantId;
    const todayStart = getStartOfDay();
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 6);

    const [
      todayOrders,
      activeTablesCount,
      totalTablesCount,
      recentOrders,
      weekPayments,
      popularItemsAgg,
      recentActivity,
      recentTransactions,
    ] = await Promise.all([
      Order.find({
        restaurantId,
        createdAt: { $gte: todayStart },
      })
        .select('orderNumber status paymentStatus paymentMethod grandTotal discountTotal taxAmount orderType tableNumber customerName items createdAt')
        .lean(),
      Table.countDocuments({ restaurantId, status: 'occupied' }),
      Table.countDocuments({ restaurantId }),
      Order.find({ restaurantId })
        .sort({ createdAt: -1 })
        .limit(8)
        .select('orderNumber billNumber orderType tableNumber customerName grandTotal paymentMethod paymentStatus status createdAt')
        .lean(),
      Payment.find({
        restaurantId,
        status: 'completed',
        createdAt: { $gte: weekStart },
      })
        .select('amount method createdAt')
        .lean(),
      Order.aggregate([
        { $match: { restaurantId, status: { $ne: 'cancelled' } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.name',
            quantity: { $sum: '$items.quantity' },
            revenue: { $sum: '$items.lineTotal' },
          },
        },
        { $sort: { quantity: -1 } },
        { $limit: 5 },
      ]),
      AuditLog.find({ restaurantId })
        .sort({ createdAt: -1 })
        .limit(8)
        .select('actorName action entity details createdAt')
        .lean(),
      Payment.find({ restaurantId })
        .sort({ createdAt: -1 })
        .limit(6)
        .select('orderNumber billNumber amount method status createdAt')
        .lean(),
    ]);

    let todaySales = 0;
    let pendingOrders = 0;
    let completedOrders = 0;
    let cancelledOrders = 0;
    const paymentBreakdown = { cash: 0, upi: 0, card: 0, other: 0 };

    for (const o of todayOrders) {
      if (o.status === 'cancelled') {
        cancelledOrders += 1;
        continue;
      }
      if (o.paymentStatus === 'paid') {
        todaySales += Number(o.grandTotal || 0);
        if (paymentBreakdown[o.paymentMethod] !== undefined) {
          paymentBreakdown[o.paymentMethod] = round2(paymentBreakdown[o.paymentMethod] + Number(o.grandTotal || 0));
        }
      }
      if (o.status === 'completed') completedOrders += 1;
      else pendingOrders += 1;
    }

    // Build simple 7-day sales summary map
    const dailyMap = new Map();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(todayStart);
      d.setDate(d.getDate() - i);
      const key = localDateKey(d);
      dailyMap.set(key, {
        date: key,
        label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
        sales: 0,
        count: 0,
      });
    }

    let weekSales = 0;
    for (const p of weekPayments) {
      weekSales += Number(p.amount || 0);
      const key = localDateKey(p.createdAt);
      if (dailyMap.has(key)) {
        const entry = dailyMap.get(key);
        entry.sales = round2(entry.sales + Number(p.amount || 0));
        entry.count += 1;
      }
    }

    return res.json({
      success: true,
      data: {
        summary: {
          todaySales: round2(todaySales),
          todayOrders: todayOrders.length,
          pendingOrders,
          completedOrders,
          cancelledOrders,
          activeTables: activeTablesCount,
          totalTables: totalTablesCount,
          weekSales: round2(weekSales),
        },
        paymentBreakdown,
        salesSummary: Array.from(dailyMap.values()),
        popularItems: popularItemsAgg.map((i) => ({
          name: i._id,
          quantity: i.quantity,
          revenue: round2(i.revenue),
        })),
        recentOrders,
        recentActivity,
        recentTransactions,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboardOverview };
