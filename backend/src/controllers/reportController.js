const Order = require('../models/Order');
const User = require('../models/User');
const { round2 } = require('../utils/orderCalculator');
const { toCSV, toXLSXBuffer } = require('../utils/exportHelpers');
const { isValidObjectId } = require('../middleware/validate');

function resolveDateRange(query) {
  const now = new Date();
  const period = String(query.period || 'today').toLowerCase();
  let start = new Date(now);
  let end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (period === 'today') {
    start.setHours(0, 0, 0, 0);
  } else if (period === 'yesterday') {
    start.setDate(start.getDate() - 1);
    start.setHours(0, 0, 0, 0);
    end = new Date(start);
    end.setHours(23, 59, 59, 999);
  } else if (period === 'date' && query.date) {
    start = new Date(`${query.date}T00:00:00`);
    end = new Date(`${query.date}T23:59:59.999`);
  } else if (period === 'weekly' || period === '7d') {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
  } else if (period === 'monthly' || period === '30d') {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  } else if (period === 'custom' && query.from && query.to) {
    start = new Date(`${query.from}T00:00:00`);
    end = new Date(`${query.to}T23:59:59.999`);
  } else {
    start.setHours(0, 0, 0, 0);
  }
  return { start, end, period };
}

function buildDateBuckets(start, end) {
  const map = new Map();
  const cursor = new Date(start);
  cursor.setHours(0, 0, 0, 0);
  const limit = new Date(end);
  limit.setHours(0, 0, 0, 0);
  let guard = 0;
  while (cursor <= limit && guard < 62) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
    map.set(key, {
      date: key,
      label: cursor.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      orders: 0,
      sales: 0,
      gross: 0,
      tax: 0,
      discounts: 0,
    });
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return map;
}

function localDayKey(dateVal) {
  const d = new Date(dateVal);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function computeReportData(restaurantId, query) {
  const { start, end, period } = resolveDateRange(query);

  const mongoQuery = {
    restaurantId,
    createdAt: { $gte: start, $lte: end },
  };

  if (query.staffId && query.staffId !== 'all') {
    if (query.staffId === 'qr_customer') {
      mongoQuery.source = 'qr_customer';
    } else if (isValidObjectId(query.staffId)) {
      mongoQuery.createdByUserId = query.staffId;
    }
  }
  if (query.paymentMethod && ['cash', 'upi', 'card', 'other'].includes(query.paymentMethod)) {
    mongoQuery.paymentMethod = query.paymentMethod;
  }
  if (query.orderType && ['dine_in', 'takeaway', 'online', 'qr'].includes(query.orderType)) {
    mongoQuery.orderType = query.orderType;
  }

  const [orders, staffList] = await Promise.all([
    Order.find(mongoQuery).sort({ createdAt: -1 }).lean(),
    User.find({ restaurantId }).select('_id name role email isActive').sort({ role: 1, name: 1 }).lean(),
  ]);

  let grossSales = 0;
  let paidSales = 0;
  let unpaidTotal = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;
  let discountTotal = 0;
  let taxTotal = 0;

  const paymentBreakdown = { cash: 0, upi: 0, card: 0, other: 0 };
  const orderTypeBreakdown = { dine_in: 0, takeaway: 0, online: 0, qr: 0 };
  const itemStats = new Map();
  const categoryStats = new Map();
  const staffStats = new Map();
  const dailyStats = buildDateBuckets(start, end);

  for (const o of orders) {
    const dayKey = localDayKey(o.createdAt);
    if (!dailyStats.has(dayKey)) {
      dailyStats.set(dayKey, {
        date: dayKey,
        label: new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        orders: 0,
        sales: 0,
        gross: 0,
        tax: 0,
        discounts: 0,
      });
    }
    const ds = dailyStats.get(dayKey);

    if (o.status === 'cancelled') {
      cancelledOrders += 1;
      continue;
    }

    if (o.status === 'completed') completedOrders += 1;
    const totalVal = Number(o.grandTotal || 0);
    grossSales += totalVal;
    discountTotal += Number(o.discountTotal || 0);
    taxTotal += Number(o.taxAmount || 0);

    ds.orders += 1;
    ds.gross = round2(ds.gross + totalVal);
    ds.tax = round2(ds.tax + Number(o.taxAmount || 0));
    ds.discounts = round2(ds.discounts + Number(o.discountTotal || 0));

    // Staff-wise stats
    const stKey = o.createdByUserId ? String(o.createdByUserId) : 'qr_customer';
    const stName = o.createdByUserId ? o.createdByName || 'Staff' : 'QR Self-Order';
    if (!staffStats.has(stKey)) {
      staffStats.set(stKey, {
        id: stKey,
        name: stName,
        orders: 0,
        paidSales: 0,
        grossSales: 0,
      });
    }
    const st = staffStats.get(stKey);
    st.orders += 1;
    st.grossSales = round2(st.grossSales + totalVal);

    if (o.paymentStatus === 'paid') {
      paidSales += totalVal;
      ds.sales = round2(ds.sales + totalVal);
      st.paidSales = round2(st.paidSales + totalVal);
      if (paymentBreakdown[o.paymentMethod] !== undefined) {
        paymentBreakdown[o.paymentMethod] = round2(paymentBreakdown[o.paymentMethod] + totalVal);
      }
    } else {
      unpaidTotal += totalVal;
    }

    if (orderTypeBreakdown[o.orderType] !== undefined) {
      orderTypeBreakdown[o.orderType] += 1;
    }

    for (const item of o.items || []) {
      const iKey = item.name;
      if (!itemStats.has(iKey)) {
        itemStats.set(iKey, { name: iKey, category: item.categoryName || 'General', quantity: 0, revenue: 0 });
      }
      const ist = itemStats.get(iKey);
      ist.quantity += Number(item.quantity || 0);
      ist.revenue = round2(ist.revenue + Number(item.lineTotal || 0));

      const cKey = item.categoryName || 'General';
      if (!categoryStats.has(cKey)) {
        categoryStats.set(cKey, { category: cKey, quantity: 0, revenue: 0 });
      }
      const cst = categoryStats.get(cKey);
      cst.quantity += Number(item.quantity || 0);
      cst.revenue = round2(cst.revenue + Number(item.lineTotal || 0));
    }
  }

  const bestSellingItems = Array.from(itemStats.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 15);
  const categoryBreakdown = Array.from(categoryStats.values()).sort((a, b) => b.revenue - a.revenue);
  const staffBreakdown = Array.from(staffStats.values()).sort((a, b) => b.grossSales - a.grossSales);
  const dailyTrend = Array.from(dailyStats.values()).sort((a, b) => a.date.localeCompare(b.date));

  const nonCancelled = orders.length - cancelledOrders;
  const averageOrderValue = nonCancelled > 0 ? round2(grossSales / nonCancelled) : 0;

  return {
    period,
    range: { from: start.toISOString(), to: end.toISOString() },
    summary: {
      totalOrders: orders.length,
      completedOrders,
      cancelledOrders,
      grossSales: round2(grossSales),
      paidSales: round2(paidSales),
      unpaidTotal: round2(unpaidTotal),
      discountTotal: round2(discountTotal),
      taxTotal: round2(taxTotal),
      averageOrderValue,
    },
    paymentBreakdown,
    orderTypeBreakdown,
    bestSellingItems,
    categoryBreakdown,
    staffBreakdown,
    staffList: staffList.map((u) => ({ id: String(u._id), name: u.name, role: u.role })),
    dailyTrend,
    transactions: orders.map((o) => ({
      _id: o._id,
      orderNumber: o.orderNumber,
      billNumber: o.billNumber || '-',
      orderType: o.orderType,
      tableNumber: o.tableNumber || '-',
      customerName: o.customerName || 'Walk-in',
      createdByName: o.createdByName || 'QR Self-Order',
      itemsCount: (o.items || []).reduce((acc, i) => acc + i.quantity, 0),
      subtotal: o.subtotal,
      discountTotal: o.discountTotal,
      taxAmount: o.taxAmount,
      grandTotal: o.grandTotal,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      status: o.status,
      createdAt: o.createdAt,
    })),
  };
}

async function getReports(req, res, next) {
  try {
    const data = await computeReportData(req.restaurantId, req.query);
    return res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function exportReports(req, res, next) {
  try {
    const format = String(req.query.format || 'csv').toLowerCase();
    const report = await computeReportData(req.restaurantId, req.query);
    const slug = req.restaurant.slug || 'swiftdesk';
    const stamp = new Date().toISOString().slice(0, 10);

    const txRows = report.transactions.map((t) => ({
      'Order #': t.orderNumber,
      'Bill #': t.billNumber,
      Date: new Date(t.createdAt).toLocaleString(),
      Type: t.orderType,
      Table: t.tableNumber,
      Customer: t.customerName,
      'Created By': t.createdByName,
      Items: t.itemsCount,
      Subtotal: t.subtotal,
      Discount: t.discountTotal,
      Tax: t.taxAmount,
      'Grand Total': t.grandTotal,
      Payment: t.paymentMethod,
      'Payment Status': t.paymentStatus,
      Status: t.status,
    }));

    if (format === 'xlsx' || format === 'excel') {
      const buffer = toXLSXBuffer([
        { name: 'Transactions', rows: txRows },
        {
          name: 'Summary',
          rows: [
            { Metric: 'Total Orders', Value: report.summary.totalOrders },
            { Metric: 'Completed Orders', Value: report.summary.completedOrders },
            { Metric: 'Cancelled Orders', Value: report.summary.cancelledOrders },
            { Metric: 'Paid Sales', Value: report.summary.paidSales },
            { Metric: 'Gross Sales', Value: report.summary.grossSales },
            { Metric: 'Discounts', Value: report.summary.discountTotal },
            { Metric: 'Tax Collected', Value: report.summary.taxTotal },
            { Metric: 'Cash', Value: report.paymentBreakdown.cash },
            { Metric: 'UPI', Value: report.paymentBreakdown.upi },
            { Metric: 'Card', Value: report.paymentBreakdown.card },
            { Metric: 'Other', Value: report.paymentBreakdown.other },
          ],
        },
        {
          name: 'Staff Sales',
          rows: report.staffBreakdown.map((st) => ({
            Staff: st.name,
            Orders: st.orders,
            'Paid Sales': st.paidSales,
            'Gross Sales': st.grossSales,
          })),
        },
        {
          name: 'Best Sellers',
          rows: report.bestSellingItems.map((i) => ({
            Item: i.name,
            Category: i.category,
            'Qty Sold': i.quantity,
            Revenue: i.revenue,
          })),
        },
        {
          name: 'Categories',
          rows: report.categoryBreakdown.map((c) => ({
            Category: c.category,
            'Qty Sold': c.quantity,
            Revenue: c.revenue,
          })),
        },
      ]);

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${slug}-report-${stamp}.xlsx"`);
      return res.send(buffer);
    }

    const csv = toCSV(txRows, [
      'Order #',
      'Bill #',
      'Date',
      'Type',
      'Table',
      'Customer',
      'Created By',
      'Items',
      'Subtotal',
      'Discount',
      'Tax',
      'Grand Total',
      'Payment',
      'Payment Status',
      'Status',
    ]);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${slug}-report-${stamp}.csv"`);
    return res.send(csv);
  } catch (err) {
    next(err);
  }
}

module.exports = { getReports, exportReports };
