import { formatMoney, formatDateTime, getOrderTypeLabel } from './format';

export function buildReceiptText(order, restaurant) {
  const sym = restaurant?.currencySymbol || '₹';
  const lines = [];
  lines.push('================================');
  lines.push((restaurant?.name || 'SwiftDesk Restaurant').toUpperCase());
  if (restaurant?.address) lines.push(restaurant.address);
  if (restaurant?.phone) lines.push(`Phone: ${restaurant.phone}`);
  if (restaurant?.billingPreferences?.showGstOnReceipt && restaurant?.gstNumber) {
    lines.push(`GSTIN: ${restaurant.gstNumber}`);
  }
  lines.push('--------------------------------');
  lines.push(`Order: ${order.orderNumber}`);
  if (order.billNumber) lines.push(`Bill:  ${order.billNumber}`);
  lines.push(`Date:  ${formatDateTime(order.createdAt)}`);
  lines.push(`Type:  ${getOrderTypeLabel(order.orderType)}${order.tableNumber ? ` (Table ${order.tableNumber})` : ''}`);
  if (order.customerName) lines.push(`Cust:  ${order.customerName}`);
  lines.push('--------------------------------');
  for (const item of order.items || []) {
    const label = `${item.quantity}x ${item.name}${item.variantName ? ` (${item.variantName})` : ''}`;
    lines.push(`${label}  ${formatMoney(item.lineTotal, sym)}`);
    if (item.addons?.length) {
      lines.push(`   + ${item.addons.map((a) => a.name).join(', ')}`);
    }
  }
  lines.push('--------------------------------');
  lines.push(`Subtotal:   ${formatMoney(order.subtotal, sym)}`);
  if (Number(order.discountTotal) > 0) {
    lines.push(`Discount:  -${formatMoney(order.discountTotal, sym)}`);
  }
  if (Number(order.taxAmount) > 0) {
    lines.push(`${order.taxLabel || 'Tax'} (${order.taxRate}%): ${formatMoney(order.taxAmount, sym)}`);
  }
  if (Number(order.roundOff) !== 0) {
    lines.push(`Round Off:  ${formatMoney(order.roundOff, sym)}`);
  }
  lines.push(`TOTAL:      ${formatMoney(order.grandTotal, sym)}`);
  lines.push(`Payment:    ${(order.paymentMethod || 'pending').toUpperCase()} (${(order.paymentStatus || 'unpaid').toUpperCase()})`);
  lines.push('--------------------------------');
  lines.push(restaurant?.billingPreferences?.receiptFooter || 'Thank you! Powered by SwiftDesk.');
  lines.push('================================');
  return lines.join('\n');
}

export function downloadReceiptTxt(order, restaurant) {
  const text = buildReceiptText(order, restaurant);
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${order.billNumber || order.orderNumber}-receipt.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function shareReceipt(order, restaurant) {
  const text = buildReceiptText(order, restaurant);
  if (navigator.share) {
    try {
      await navigator.share({
        title: `${restaurant?.name || 'SwiftDesk'} Receipt — ${order.orderNumber}`,
        text,
      });
      return 'shared';
    } catch (err) {
      return 'cancelled';
    }
  }
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);
    return 'copied';
  }
  return 'unsupported';
}
