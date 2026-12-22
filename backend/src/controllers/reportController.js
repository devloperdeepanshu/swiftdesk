const Order = require('../models/Order');
const { round2 } = require('../utils/orderCalculator');
const { toCSV, toXLSXBuffer } = require('../utils/exportHelpers');

function resolveDateRange(query) {
  const now = new Date();
  const period = String(query.period || 'today').toLowerCase();
  let start = new Date(now);
  let end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (period === 'today') {
    start.setHours(0, 0, 0, 0);
  } else if (period === 'weekly' || period === '7d') {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
  } else if (period === 'monthly' || period === '30d') {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  } else if (period === 'custom' && query.from && query.to) {
    start = new Date(query.from);
    start.setHours(0, 0, 0, 0);
    end = new Date(query.to);
    end.setHours(23, 59, 59, 999);
  } else {
    start.setHours(0, 0, 0, 0);
  }
  return { start, end, period };
}

async function computeReportData(restaurantId, query) {
  const { start, end, period } = resolveDateRange(query);

  const orders = await Order.find({
    restaurantId,
    createdAt: { $gte: start, $lte: end },
  })
    .sort({ createdAt: -1 })
    .lean();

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
  const dailyStats = new Map();

  for (const o of orders) {
    const dayKey = new Date(o.createdAt).toISOString().slice(0, 10);
    if (!dailyStats.has(dayKey)) {
      dailyStats.set(dayKey, { date: dayKey, orders: 0, sales: 0, tax: 0, discounts: 0 });
    }
    const ds = dailyStats.get(dayKey);

    if (o.status === 'cancelled') {
      cancelledOrders += 1;
      continue;
    }

    if (o.status === 'completed') completedOrders += 1;
    grossSales += Number(o.grandTotal || 0);
    discountTotal += Number(o.discountTotal || 0);
    taxTotal += Number(o.taxAmount || 0);

    ds.orders += 1;
    ds.tax = round2(ds.tax + Number(o.taxAmount || 0));
    ds.discounts = round2(ds.discounts + Number(o.discountTotal || 0));

    if (o.paymentStatus === 'paid') {
      paidSales += Number(o.grandTotal || 0);
      ds.sales = round2(ds.sales + Number(o.grandTotal || 0));
      if (paymentBreakdown[o.paymentMethod] !== undefined) {
        paymentBreakdown[o.paymentMethod] = round2(paymentBreakdown[o.paymentMethod] + Number(o.grandTotal || 0));
      }
    } else {
      unpaidTotal += Number(o.grandTotal || 0);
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
    dailyTrend,
    transactions: orders.map((o) => ({
      _id: o._id,
      orderNumber: o.orderNumber,
      billNumber: o.billNumber || '-',
      orderType: o.orderType,
      tableNumber: o.tableNumber || '-',
      customerName: o.customerName || 'Walk-in',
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
