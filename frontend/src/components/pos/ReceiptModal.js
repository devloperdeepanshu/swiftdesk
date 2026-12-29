import React, { useEffect, useRef, useState } from 'react';
import { Printer, Download, Share2, Bluetooth, Usb, Settings2 } from 'lucide-react';
import Modal from '../common/Modal';
import ThermalPrinterModal from './ThermalPrinterModal';
import { formatDateTime, formatMoney, getOrderTypeLabel } from '../../utils/format';
import { downloadReceiptTxt, shareReceipt } from '../../utils/receipt';
import {
  getPrinterStatus,
  printThermalOrder,
  subscribePrinterStatus,
} from '../../utils/thermalPrinter';
import { useToast } from '../../context/ToastContext';

function ReceiptModal({ open, onClose, order, restaurant }) {
  const toast = useToast();
  const [printerStatus, setPrinterStatus] = useState(getPrinterStatus);
  const [setupOpen, setSetupOpen] = useState(false);
  const [printing, setPrinting] = useState(false);
  const autoPrintedOrderRef = useRef('');

  useEffect(() => {
    setPrinterStatus(getPrinterStatus());
    return subscribePrinterStatus(setPrinterStatus);
  }, [open]);

  const { prefs, connected, connectedName } = printerStatus;

  async function handlePrint({ silentAuto = false } = {}) {
    if (!order || printing) return;
    if (prefs.mode === 'browser') {
      if (!silentAuto) window.print();
      return;
    }

    setPrinting(true);
    try {
      const res = await printThermalOrder(order, restaurant, prefs);
      if (res.printedDirect) {
        toast.success(`Printed on ${prefs.mode === 'serial' ? 'COM / Serial' : 'Bluetooth'} (${prefs.paperWidth}mm)!`);
      }
    } catch (err) {
      if (!silentAuto) {
        toast.error(err?.message || 'Thermal print failed.');
        if (err?.code === 'PRINTER_NOT_CONNECTED') setSetupOpen(true);
      }
    } finally {
      setPrinting(false);
    }
  }

  // Optional 1-time auto-print when a new bill modal opens and cashier enabled autoPrint.
  useEffect(() => {
    if (!open || !order?._id || !prefs.autoPrint || !connected) return;
    if (autoPrintedOrderRef.current === order._id) return;
    autoPrintedOrderRef.current = order._id;
    handlePrint({ silentAuto: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, order?._id, prefs.autoPrint, connected]);

  if (!order) return null;
  const sym = restaurant?.currencySymbol || '₹';

  async function handleShare() {
    const res = await shareReceipt(order, restaurant);
    if (res === 'copied') toast.success('Receipt copied to clipboard.');
    else if (res === 'shared') toast.success('Receipt shared.');
  }

  const isThermalMode = prefs.mode === 'serial' || prefs.mode === 'bluetooth';

  return (
    <>
      <Modal open={open} onClose={onClose} title="Order Receipt" subtitle={`Order ${order.orderNumber}`} size="sm">
        {/* Compact Thermal Printer Status Strip */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 mb-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {prefs.mode === 'bluetooth' ? (
              <Bluetooth className={`w-3.5 h-3.5 shrink-0 ${connected ? 'text-emerald-600' : 'text-slate-400'}`} />
            ) : prefs.mode === 'serial' ? (
              <Usb className={`w-3.5 h-3.5 shrink-0 ${connected ? 'text-emerald-600' : 'text-slate-400'}`} />
            ) : (
              <Printer className="w-3.5 h-3.5 shrink-0 text-slate-500" />
            )}
            <span className="font-semibold text-slate-700 truncate">
              {isThermalMode
                ? connected
                  ? `${connectedName} · ${prefs.paperWidth}mm`
                  : `${prefs.mode === 'serial' ? 'COM' : 'Bluetooth'} not paired`
                : `Browser Print · ${prefs.paperWidth}mm`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSetupOpen(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 font-bold text-slate-700 shrink-0 transition"
          >
            <Settings2 className="w-3 h-3" /> Printer
          </button>
        </div>

        <div
          id="swiftdesk-printable-receipt"
          data-paper-width={prefs.paperWidth}
          className="bg-white text-slate-900 rounded-xl p-5 font-mono text-xs leading-relaxed shadow-inner"
        >
          <div className="text-center border-b border-dashed border-slate-400 pb-3 mb-3">
            <h4 className="font-semibold text-base tracking-tight">{restaurant?.name || 'SwiftDesk Restaurant'}</h4>
            {restaurant?.address && <p className="text-[11px] text-slate-600 mt-0.5">{restaurant.address}</p>}
            {restaurant?.phone && <p className="text-[11px] text-slate-600">Tel: {restaurant.phone}</p>}
            {restaurant?.billingPreferences?.showGstOnReceipt && restaurant?.gstNumber && (
              <p className="text-[11px] font-semibold mt-0.5">GSTIN: {restaurant.gstNumber}</p>
            )}
            {restaurant?.billingPreferences?.receiptHeader && (
              <p className="text-[10px] italic text-slate-500 mt-1">{restaurant.billingPreferences.receiptHeader}</p>
            )}
          </div>

          <div className="space-y-0.5 border-b border-dashed border-slate-400 pb-2.5 mb-2.5">
            <div className="flex justify-between">
              <span>Order #:</span>
              <span className="font-bold">{order.orderNumber}</span>
            </div>
            {order.billNumber && (
              <div className="flex justify-between">
                <span>Bill #:</span>
                <span className="font-bold">{order.billNumber}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Date:</span>
              <span>{formatDateTime(order.createdAt)}</span>
            </div>
            <div className="flex justify-between">
              <span>Type:</span>
              <span>
                {getOrderTypeLabel(order.orderType)}
                {order.tableNumber ? ` • T-${order.tableNumber}` : ''}
              </span>
            </div>
            {order.customerName && (
              <div className="flex justify-between">
                <span>Customer:</span>
                <span>{order.customerName}</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5 border-b border-dashed border-slate-400 pb-2.5 mb-2.5">
            {(order.items || []).map((item, idx) => (
              <div key={idx}>
                <div className="flex justify-between gap-2">
                  <span className="font-semibold">
                    {item.quantity}x {item.name}
                    {item.variantName ? ` (${item.variantName})` : ''}
                  </span>
                  <span className="shrink-0">{formatMoney(item.lineTotal, sym)}</span>
                </div>
                {item.addons?.length > 0 && (
                  <p className="text-[10px] text-slate-600 pl-3">+ {item.addons.map((a) => a.name).join(', ')}</p>
                )}
                {item.discountAmount > 0 && (
                  <p className="text-[10px] text-slate-600 pl-3">Item discount: -{formatMoney(item.discountAmount, sym)}</p>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatMoney(order.subtotal, sym)}</span>
            </div>
            {Number(order.discountTotal) > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>Discounts</span>
                <span>-{formatMoney(order.discountTotal, sym)}</span>
              </div>
            )}
            {Number(order.taxAmount) > 0 && (
              <div className="flex justify-between">
                <span>
                  {order.taxLabel || 'Tax'} ({order.taxRate}%{order.taxInclusive ? ' incl.' : ''})
                </span>
                <span>{formatMoney(order.taxAmount, sym)}</span>
              </div>
            )}
            {Number(order.roundOff) !== 0 && (
              <div className="flex justify-between">
                <span>Round Off</span>
                <span>{formatMoney(order.roundOff, sym)}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-sm border-t border-slate-900 pt-1.5 mt-1.5">
              <span>TOTAL</span>
              <span>{formatMoney(order.grandTotal, sym)}</span>
            </div>
            <div className="flex justify-between text-[11px] pt-1">
              <span>Payment:</span>
              <span className="uppercase font-semibold">
                {order.paymentMethod} ({order.paymentStatus})
              </span>
            </div>
          </div>

          <p className="text-center text-[10px] text-slate-600 border-t border-dashed border-slate-400 pt-2.5 mt-3">
            {restaurant?.billingPreferences?.receiptFooter || 'Thank you for dining with us! Powered by SwiftDesk.'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-4">
          <button
            type="button"
            disabled={printing}
            onClick={() => handlePrint()}
            className="sd-btn-primary !px-2 !text-xs"
          >
            <Printer className="w-4 h-4" />
            {printing ? 'Printing...' : isThermalMode ? 'Print Bill' : 'Print'}
          </button>
          <button
            type="button"
            onClick={() => downloadReceiptTxt(order, restaurant)}
            className="sd-btn-secondary !px-2 !text-xs"
          >
            <Download className="w-4 h-4" /> Download
          </button>
          <button type="button" onClick={handleShare} className="sd-btn-secondary !px-2 !text-xs">
            <Share2 className="w-4 h-4" /> Share
          </button>
        </div>

        {isThermalMode && (
          <button
            type="button"
            onClick={() => window.print()}
            className="w-full mt-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800 transition"
          >
            Or open normal Browser Print dialog
          </button>
        )}
      </Modal>

      <ThermalPrinterModal open={setupOpen} onClose={() => setSetupOpen(false)} restaurant={restaurant} />
    </>
  );
}

export default ReceiptModal;
