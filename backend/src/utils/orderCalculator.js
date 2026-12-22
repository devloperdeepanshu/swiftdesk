const MenuItem = require('../models/MenuItem');
const Category = require('../models/Category');
const { offersBaseSize } = require('./sizes');

function round2(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function calcDiscount(baseAmount, type, value) {
  const cleanBase = Math.max(0, Number(baseAmount || 0));
  const cleanVal = Math.max(0, Number(value || 0));
  if (!type || type === 'none' || cleanVal === 0) return 0;
  if (type === 'percent') {
    const clampedPct = Math.min(100, cleanVal);
    return round2((cleanBase * clampedPct) / 100);
  }
  if (type === 'fixed') {
    return round2(Math.min(cleanBase, cleanVal));
  }
  return 0;
}

/**
 * Computes authoritative order items, discounts, tax, roundOff and grandTotal
 * using live menu item prices from MongoDB scoped strictly to restaurantId.
 */
async function calculateOrderTotals({
  restaurant,
  rawItems,
  billDiscountType = 'none',
  billDiscountValue = 0,
  allowItemDiscounts = true,
  requireVariant = false,
}) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    const err = new Error('Order must include at least one item.');
    err.statusCode = 400;
    throw err;
  }

  const itemIds = [...new Set(rawItems.map((i) => String(i.menuItemId || '')).filter(Boolean))];
  const menuItems = await MenuItem.find({
    _id: { $in: itemIds },
    restaurantId: restaurant._id,
  }).lean();

  const categoryIds = [...new Set(menuItems.map((m) => String(m.categoryId)))];
  const categories = await Category.find({
    _id: { $in: categoryIds },
    restaurantId: restaurant._id,
  }).lean();

  const menuMap = new Map(menuItems.map((m) => [String(m._id), m]));
  const catMap = new Map(categories.map((c) => [String(c._id), c.name]));

  const items = [];
  let subtotal = 0;
  let itemDiscountTotal = 0;

  for (const raw of rawItems) {
    const menuItem = menuMap.get(String(raw.menuItemId));
    if (!menuItem) {
      const err = new Error('One or more selected menu items were not found for this restaurant.');
      err.statusCode = 400;
      throw err;
    }
    if (!menuItem.isAvailable) {
      const err = new Error(`"${menuItem.name}" is currently unavailable.`);
      err.statusCode = 400;
      throw err;
    }

    const quantity = Math.floor(Number(raw.quantity || 0));
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 500) {
      const err = new Error(`Invalid quantity for "${menuItem.name}".`);
      err.statusCode = 400;
      throw err;
    }

    let unitPrice = Number(menuItem.price);
    let variantName = '';
    if (raw.variantName) {
      const variant = (menuItem.variants || []).find(
        (v) => v.name.toLowerCase() === String(raw.variantName).trim().toLowerCase()
      );
      if (!variant) {
        const err = new Error(`That size/option of "${menuItem.name}" is no longer available.`);
        err.statusCode = 400;
        throw err;
      }
      unitPrice = Number(variant.price);
      variantName = variant.name;
    } else if (requireVariant && !offersBaseSize(menuItem)) {
      const err = new Error(`Please choose a size/option for "${menuItem.name}".`);
      err.statusCode = 400;
      throw err;
    }

    const resolvedAddons = [];
    let addonsTotal = 0;
    if (Array.isArray(raw.addons) && raw.addons.length > 0) {
      for (const ra of raw.addons) {
        const addonName = typeof ra === 'string' ? ra : ra?.name;
        if (!addonName) continue;
        const found = (menuItem.addons || []).find(
          (a) => a.name.toLowerCase() === String(addonName).trim().toLowerCase()
        );
        if (found) {
          resolvedAddons.push({ name: found.name, price: round2(found.price) });
          addonsTotal += Number(found.price);
        }
      }
    }
    addonsTotal = round2(addonsTotal);

    const lineSubtotal = round2((unitPrice + addonsTotal) * quantity);
    const dType = allowItemDiscounts ? raw.discountType || 'none' : 'none';
    const dVal = allowItemDiscounts ? Number(raw.discountValue || 0) : 0;
    const discountAmount = calcDiscount(lineSubtotal, dType, dVal);
    const lineTotal = round2(Math.max(0, lineSubtotal - discountAmount));

    subtotal = round2(subtotal + lineSubtotal);
    itemDiscountTotal = round2(itemDiscountTotal + discountAmount);

    items.push({
      menuItemId: menuItem._id,
      categoryId: menuItem.categoryId,
      categoryName: catMap.get(String(menuItem.categoryId)) || 'General',
      name: menuItem.name,
      variantName,
      unitPrice: round2(unitPrice),
      addons: resolvedAddons,
      addonsTotal,
      quantity,
      discountType: dType === 'fixed' || dType === 'percent' ? dType : 'none',
      discountValue: dType === 'fixed' || dType === 'percent' ? round2(Math.max(0, dVal)) : 0,
      discountAmount,
      lineSubtotal,
      lineTotal,
      notes: String(raw.notes || '').trim().slice(0, 200),
    });
  }

  const afterItemDiscounts = round2(Math.max(0, subtotal - itemDiscountTotal));
  const cleanBillDiscType =
    allowItemDiscounts && (billDiscountType === 'fixed' || billDiscountType === 'percent')
      ? billDiscountType
      : 'none';
  const cleanBillDiscVal =
    cleanBillDiscType !== 'none' ? round2(Math.max(0, Number(billDiscountValue || 0))) : 0;
  const billDiscountAmount = calcDiscount(afterItemDiscounts, cleanBillDiscType, cleanBillDiscVal);
  const discountTotal = round2(itemDiscountTotal + billDiscountAmount);
  const netAfterDiscount = round2(Math.max(0, subtotal - discountTotal));

  const taxRate = Math.max(0, Number(restaurant.taxRate || 0));
  const taxInclusive = Boolean(restaurant.taxInclusive);
  const taxLabel = restaurant.taxLabel || 'GST';

  let taxableAmount = netAfterDiscount;
  let taxAmount = 0;
  let preRoundTotal = netAfterDiscount;

  if (taxRate > 0) {
    if (taxInclusive) {
      taxableAmount = round2(netAfterDiscount / (1 + taxRate / 100));
      taxAmount = round2(netAfterDiscount - taxableAmount);
      preRoundTotal = netAfterDiscount;
    } else {
      taxableAmount = netAfterDiscount;
      taxAmount = round2((netAfterDiscount * taxRate) / 100);
      preRoundTotal = round2(netAfterDiscount + taxAmount);
    }
  }

  let grandTotal = preRoundTotal;
  let roundOff = 0;
  if (restaurant.billingPreferences?.roundOffGrandTotal !== false) {
    grandTotal = Math.round(preRoundTotal);
    roundOff = round2(grandTotal - preRoundTotal);
  }

  return {
    items,
    subtotal,
    itemDiscountTotal,
    billDiscountType: cleanBillDiscType,
    billDiscountValue: cleanBillDiscVal,
    billDiscountAmount,
    discountTotal,
    taxableAmount,
    taxRate,
    taxLabel,
    taxInclusive,
    taxAmount,
    roundOff,
    grandTotal: round2(grandTotal),
  };
}

module.exports = { round2, calcDiscount, calculateOrderTotals };
