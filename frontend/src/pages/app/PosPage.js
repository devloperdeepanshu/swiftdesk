import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Banknote,
  Smartphone,
  Wallet,
  Flame,
  UtensilsCrossed,
  ShoppingCart,
  Percent,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { getCached, setCached } from '../../utils/pageCache';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import ReceiptModal from '../../components/pos/ReceiptModal';
import { formatMoney } from '../../utils/format';
import { sizeOptions } from '../../utils/sizes';

function PosPage() {
  const { restaurant } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const sym = restaurant?.currencySymbol || '₹';

  const cachedPos = getCached('pos:bootstrap');
  const [categories, setCategories] = useState(() => cachedPos?.categories || []);
  const [items, setItems] = useState(() => cachedPos?.items || []);
  const [tables, setTables] = useState(() => cachedPos?.tables || []);
  const [loading, setLoading] = useState(() => !cachedPos);

  const [activeCategory, setActiveCategory] = useState(() => {
    if (cachedPos?.items && !cachedPos.items.some((m) => m.isPopular)) return 'all';
    return 'popular';
  });
  const [search, setSearch] = useState('');

  const [cart, setCart] = useState([]);
  const [orderType, setOrderType] = useState('dine_in');
  const [tableId, setTableId] = useState(searchParams.get('tableId') || '');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [billDiscountType, setBillDiscountType] = useState('none');
  const [billDiscountValue, setBillDiscountValue] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [markPaid, setMarkPaid] = useState(true);
  const [sendToKitchen, setSendToKitchen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [expandedCartKey, setExpandedCartKey] = useState(null);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [sizeFor, setSizeFor] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [unpaidOrders, setUnpaidOrders] = useState([]);
  const [quickPayOrder, setQuickPayOrder] = useState(null);
  const [quickPayBusy, setQuickPayBusy] = useState('');
  const searchRef = useRef(null);
  const lastAdd = useRef({});
  const checkoutLock = useRef(false);

  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/menu-items?available=true'), api.get('/tables')])
      .then(([catRes, itemRes, tblRes]) => {
        const cats = catRes.data.data || [];
        const menuList = itemRes.data.data || [];
        const tblList = tblRes.data.data || [];
        setCategories(cats);
        setItems(menuList);
        if (!menuList.some((m) => m.isPopular)) {
          setActiveCategory('all');
        }
        setTables(tblList);
        setCached('pos:bootstrap', { categories: cats, items: menuList, tables: tblList });
        if (searchParams.get('tableId')) {
          setOrderType('dine_in');
          setTableId(searchParams.get('tableId'));
        }
      })
      .catch(() => toast.error('Failed to load POS menu.'))
      .finally(() => setLoading(false));
  }, [searchParams, toast]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const q = search.trim().toLowerCase();
      if (q) {
        return item.name.toLowerCase().includes(q) || (item.description || '').toLowerCase().includes(q);
      }
      if (activeCategory === 'popular') return item.isPopular;
      if (activeCategory === 'all') return true;
      return String(item.categoryId?._id || item.categoryId) === String(activeCategory);
    });
  }, [items, activeCategory, search]);

  // "/" jumps to search, Ctrl/Cmd+Enter makes the bill.
  const checkoutRef = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) checkoutRef.current?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Fast ONE-TOUCH add — zero pop-ups ever!
  function quickAdd(item, variantName = '') {
    const resolvedVariant = variantName || '';
    const vObj = resolvedVariant ? (item.variants || []).find((v) => v.name === resolvedVariant) : null;
    const unitPrice = vObj ? Number(vObj.price) : Number(item.price);
    const key = `${item._id}|${resolvedVariant}|`;

    lastAdd.current[item._id] = Date.now();

    setCart((prev) => {
      const exists = prev.find((c) => c.key === key);
      if (exists) return prev; // quantity changes only through +
      return [
        ...prev,
        {
          key,
          menuItemId: item._id,
          menuItem: item,
          name: item.name,
          variantName: resolvedVariant,
          unitPrice,
          addons: [],
          addonsTotal: 0,
          quantity: 1,
          discountType: 'none',
          discountValue: 0,
        },
      ];
    });
  }

  function handleCardTap(item) {
    if (item.variants?.length) setSizeFor(item);
    else quickAdd(item);
  }

  function handleCardPlus(item) {
    // The + appears under the finger that just added, so ignore an accidental double tap.
    if (Date.now() - (lastAdd.current[item._id] || 0) < 700) return;
    const line = [...cart].reverse().find((c) => c.menuItemId === item._id);
    if (line) updateQty(line.key, 1);
  }

  function changeItemVariantInline(cartKey, option) {
    const line = cart.find((c) => c.key === cartKey);
    if (!line) return;
    const key = `${line.menuItemId}|${option.value}|`;
    if (key === cartKey) return;
    if (cart.some((c) => c.key === key)) {
      toast.info('That size is already in the bill. Use + on it.');
      return;
    }
    setCart((prev) =>
      prev.map((c) => (c.key === cartKey ? { ...c, key, variantName: option.value, unitPrice: option.price } : c))
    );
    setExpandedCartKey(key);
  }

  function toggleAddonInline(cartKey, addon) {
    setCart((prev) =>
      prev.map((c) => {
        if (c.key !== cartKey) return c;
        const has = c.addons.some((a) => a.name === addon.name);
        const nextAddons = has ? c.addons.filter((a) => a.name !== addon.name) : [...c.addons, addon];
        const addonsTotal = nextAddons.reduce((sum, a) => sum + Number(a.price || 0), 0);
        return { ...c, addons: nextAddons, addonsTotal };
      })
    );
  }

  function getItemQtyInCart(itemId) {
    return cart.filter((c) => c.menuItemId === itemId).reduce((acc, c) => acc + c.quantity, 0);
  }

  function decrementItemFromCard(itemId) {
    setCart((prev) => {
      const idx = [...prev].reverse().findIndex((c) => c.menuItemId === itemId);
      if (idx === -1) return prev;
      const realIdx = prev.length - 1 - idx;
      const target = prev[realIdx];
      if (target.quantity <= 1) {
        return prev.filter((_, i) => i !== realIdx);
      }
      return prev.map((c, i) => (i === realIdx ? { ...c, quantity: c.quantity - 1 } : c));
    });
  }

  function updateQty(key, delta) {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }

  function updateItemDiscount(key, type, value) {
    setCart((prev) =>
      prev.map((c) => (c.key === key ? { ...c, discountType: type, discountValue: Number(value || 0) } : c))
    );
  }

  const calc = useMemo(() => {
    let subtotal = 0;
    let itemDiscount = 0;
    for (const c of cart) {
      const lineSub = (c.unitPrice + c.addonsTotal) * c.quantity;
      subtotal += lineSub;
      if (c.discountType === 'percent') itemDiscount += (lineSub * Math.min(100, c.discountValue)) / 100;
      if (c.discountType === 'fixed') itemDiscount += Math.min(lineSub, c.discountValue);
    }
    const afterItems = Math.max(0, subtotal - itemDiscount);
    const bv = Number(billDiscountValue || 0);
    let billDisc = 0;
    if (billDiscountType === 'percent') billDisc = (afterItems * Math.min(100, bv)) / 100;
    if (billDiscountType === 'fixed') billDisc = Math.min(afterItems, bv);
    const totalDisc = itemDiscount + billDisc;
    const net = Math.max(0, subtotal - totalDisc);
    const rate = Number(restaurant?.taxRate || 0);
    const inclusive = Boolean(restaurant?.taxInclusive);
    let tax = 0;
    let preRound = net;
    if (rate > 0) {
      if (inclusive) {
        tax = net - net / (1 + rate / 100);
        preRound = net;
      } else {
        tax = (net * rate) / 100;
        preRound = net + tax;
      }
    }
    const roundOff = restaurant?.billingPreferences?.roundOffGrandTotal !== false ? Math.round(preRound) - preRound : 0;
    const grandTotal = Math.max(0, preRound + roundOff);
    return { subtotal, totalDisc, tax, roundOff, grandTotal };
  }, [cart, billDiscountType, billDiscountValue, restaurant]);

  async function handleCheckout() {
    if (cart.length === 0) {
      toast.error('Please tap an item first to make a bill.');
      return;
    }
    if (checkoutLock.current) return;
    checkoutLock.current = true;
    setSubmitting(true);
    try {
      const res = await api.post('/orders', {
        idempotencyKey: `pos_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        orderType,
        tableId: orderType === 'dine_in' && tableId ? tableId : null,
        customerName,
        customerPhone,
        notes: orderNotes,
        billDiscountType,
        billDiscountValue: Number(billDiscountValue || 0),
        paymentMethod: markPaid ? paymentMethod : 'pending',
        markPaid,
        completeImmediately: markPaid && !sendToKitchen,
        items: cart.map((c) => ({
          menuItemId: c.menuItemId,
          variantName: c.variantName,
          addons: c.addons.map((a) => a.name),
          quantity: c.quantity,
          discountType: c.discountType,
          discountValue: c.discountValue,
        })),
      });

      const created = res.data.data;
      toast.success(
        markPaid
          ? sendToKitchen
            ? `Bill ${created.billNumber || created.orderNumber} paid & sent to kitchen!`
            : `Bill ${created.billNumber || created.orderNumber} completed!`
          : 'Order sent to kitchen!'
      );
      setReceiptOrder(created);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setShowDetails(false);
      setOrderNotes('');
      setBillDiscountType('none');
      setBillDiscountValue('');
      setSendToKitchen(false);
      setExpandedCartKey(null);
      setMobileCartOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create order.');
    } finally {
      checkoutLock.current = false;
      setSubmitting(false);
    }
  }

  checkoutRef.current = cart.length && !receiptOrder && !sizeFor ? handleCheckout : null;

  const totalItems = cart.reduce((a, c) => a + c.quantity, 0);

  const cartPanel = (
    <div className="flex flex-col h-full bg-white">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center sd-keep-white">
            <ShoppingCart className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Bill Summary</h2>
            <p className="text-[11px] font-semibold text-slate-500">{totalItems} item{totalItems === 1 ? '' : 's'} added</p>
          </div>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => setCart([])}
            className="text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-xl border border-rose-200"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Order Type & Table */}
      <div className="p-3 border-b border-slate-200 space-y-2.5">
        <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl">
          {[
            { id: 'dine_in', label: 'Dine-In' },
            { id: 'takeaway', label: 'Takeaway' },
            { id: 'online', label: 'Online' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setOrderType(t.id)}
              className={`py-2 rounded-xl text-xs font-semibold transition ${
                orderType === t.id
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {orderType === 'dine_in' && (
            <select
              className="sd-input !py-2 !text-xs font-semibold col-span-2"
              value={tableId}
              onChange={(e) => setTableId(e.target.value)}
            >
              <option value="">Choose table (optional)</option>
              {tables.map((t) => (
                <option key={t._id} value={t._id}>
                  Table {t.tableNumber} — {t.status}
                </option>
              ))}
            </select>
          )}
          {!showDetails && (
            <button type="button" onClick={() => setShowDetails(true)} className="col-span-2 text-left text-xs font-semibold text-blue-600 hover:underline">
              + Customer details {customerName || customerPhone ? `(${customerName || customerPhone})` : ''}
            </button>
          )}
          {showDetails && <>
          <input
            className="sd-input !py-1.5 !text-xs"
            placeholder="Customer name"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
          />
          <input
            className="sd-input !py-1.5 !text-xs"
            placeholder="Phone (opt.)"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
          />
          </>}
        </div>
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[150px] bg-slate-50/60">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 text-slate-400">
            <ShoppingCart className="w-10 h-10 mb-2 opacity-40 text-blue-400" />
            <p className="text-sm font-bold text-slate-600">Tap any dish to add</p>
            <p className="text-xs text-slate-400 mt-0.5">Tap adds one. Use + for more.</p>
          </div>
        ) : (
          cart.map((c) => {
            const lineBase = (c.unitPrice + c.addonsTotal) * c.quantity;
            const lineDisc =
              c.discountType === 'percent'
                ? (lineBase * Math.min(100, c.discountValue)) / 100
                : c.discountType === 'fixed'
                ? Math.min(lineBase, c.discountValue)
                : 0;
            const hasExtras =
              (c.menuItem?.variants?.length || 0) > 0 || (c.menuItem?.addons?.length || 0) > 0;
            const isExpanded = expandedCartKey === c.key;

            return (
              <div key={c.key} className="rounded-2xl bg-white border border-slate-200 p-3 shadow-sm space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 leading-snug">
                      {c.name}
                      {c.variantName ? <span className="text-blue-600"> ({c.variantName})</span> : ''}
                    </p>
                    {c.addons.length > 0 && (
                      <p className="text-[11px] text-emerald-600 font-medium truncate">
                        + {c.addons.map((a) => a.name).join(', ')}
                      </p>
                    )}
                    <p className="text-xs font-semibold text-blue-600 mt-0.5">
                      {formatMoney(Math.max(0, lineBase - lineDisc), sym)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateQty(c.key, -1)}
                      className="w-7 h-7 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center font-bold"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold text-slate-900">{c.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(c.key, 1)}
                      className="w-7 h-7 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center font-bold sd-keep-white"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedCartKey(isExpanded ? null : c.key)}
                      className={`w-7 h-7 rounded-xl flex items-center justify-center border transition ${
                        isExpanded
                          ? 'bg-amber-100 border-amber-300 text-amber-700'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-900'
                      }`}
                      title={hasExtras ? 'Options & Discount' : 'Item Discount'}
                    >
                      {hasExtras ? <SlidersHorizontal className="w-3.5 h-3.5" /> : <Percent className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCart((prev) => prev.filter((x) => x.key !== c.key))}
                      className="w-7 h-7 rounded-xl bg-rose-50 text-rose-500 hover:bg-rose-100 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Options (no blocking modal!) */}
                {isExpanded && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    {c.menuItem?.variants?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {sizeOptions(c.menuItem).map((o) => (
                          <button
                            key={o.label}
                            type="button"
                            onClick={() => changeItemVariantInline(c.key, o)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                              c.variantName === o.value ? 'bg-blue-600 text-white border-blue-600 sd-keep-white' : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                          >
                            {o.label} ({formatMoney(o.price, sym)})
                          </button>
                        ))}
                      </div>
                    )}

                    {c.menuItem?.addons?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {c.menuItem.addons.map((a) => {
                          const active = c.addons.some((x) => x.name === a.name);
                          return (
                            <button
                              key={a.name}
                              type="button"
                              onClick={() => toggleAddonInline(c.key, a)}
                              className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                                active
                                  ? 'bg-emerald-600 text-white border-emerald-600 sd-keep-white'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              + {a.name} ({formatMoney(a.price, sym)})
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center gap-1.5">
                      <select
                        className="sd-input !py-1 !px-2 !text-[11px] w-24"
                        value={c.discountType}
                        onChange={(e) => updateItemDiscount(c.key, e.target.value, c.discountValue)}
                      >
                        <option value="none">No Disc</option>
                        <option value="percent">% Off</option>
                        <option value="fixed">{sym} Off</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        className="sd-input !py-1 !px-2 !text-[11px] flex-1"
                        placeholder="Item discount value"
                        value={c.discountValue || ''}
                        onChange={(e) =>
                          updateItemDiscount(c.key, c.discountType === 'none' ? 'fixed' : c.discountType, e.target.value)
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Totals & Payment */}
      <div className="p-3.5 border-t border-slate-200 space-y-2.5 bg-white">
        <div className="grid grid-cols-3 gap-1.5">
          <select
            className="sd-input !py-1.5 !px-2 !text-xs font-semibold"
            value={billDiscountType}
            onChange={(e) => setBillDiscountType(e.target.value)}
          >
            <option value="none">Discount</option>
            <option value="percent">% Off</option>
            <option value="fixed">{sym} Off</option>
          </select>
          <input
            type="number"
            min="0"
            className="sd-input !py-1.5 !px-2.5 !text-xs col-span-2"
            placeholder="Bill discount (optional)"
            value={billDiscountValue}
            onChange={(e) => setBillDiscountValue(e.target.value)}
          />
        </div>

        <input
          className="sd-input !py-1.5 !px-2.5 !text-xs"
          placeholder="Kitchen note (e.g., less spicy, no onion)"
          value={orderNotes}
          onChange={(e) => setOrderNotes(e.target.value)}
        />

        <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3 space-y-1 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-semibold">{formatMoney(calc.subtotal, sym)}</span>
          </div>
          {calc.totalDisc > 0 && (
            <div className="flex justify-between text-amber-700 font-semibold">
              <span>Discounts</span>
              <span>-{formatMoney(calc.totalDisc, sym)}</span>
            </div>
          )}
          {calc.tax > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>
                {restaurant?.taxLabel || 'GST'} ({restaurant?.taxRate}%)
              </span>
              <span className="font-semibold">{formatMoney(calc.tax, sym)}</span>
            </div>
          )}
          <div className="flex justify-between text-lg font-semibold text-slate-900 pt-1.5 border-t border-slate-200">
            <span>Total</span>
            <span className="text-emerald-600">{formatMoney(calc.grandTotal, sym)}</span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="flex items-center justify-between text-xs font-semibold text-slate-700 cursor-pointer px-1">
            <span>Paid now & print bill</span>
            <input
              type="checkbox"
              className="w-4 h-4 accent-blue-600"
              checked={markPaid}
              onChange={(e) => {
                const checked = e.target.checked;
                setMarkPaid(checked);
                setSendToKitchen(!checked);
              }}
            />
          </label>

          {markPaid && (
            <label className="flex items-center justify-between text-[11px] font-medium text-slate-600 cursor-pointer px-1">
              <span>Also send to Kitchen Display / Live Orders</span>
              <input
                type="checkbox"
                className="w-3.5 h-3.5 accent-amber-500"
                checked={sendToKitchen}
                onChange={(e) => setSendToKitchen(e.target.checked)}
              />
            </label>
          )}

          {markPaid && (
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'cash', label: 'Cash', icon: Banknote },
                { id: 'upi', label: 'UPI', icon: Smartphone },
                { id: 'card', label: 'Card', icon: CreditCard },
                { id: 'other', label: 'Other', icon: Wallet },
              ].map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`flex flex-col items-center gap-1 py-2 rounded-2xl border-2 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                        : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {m.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={submitting || cart.length === 0}
          onClick={handleCheckout}
          className="w-full py-3.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm shadow-sm flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 sd-keep-white"
        >
          <CheckCircle2 className="w-5 h-5" />
          {submitting
            ? 'Saving...'
            : markPaid
            ? sendToKitchen
              ? `Pay & Send • ${formatMoney(calc.grandTotal, sym)}`
              : `Make Bill • ${formatMoney(calc.grandTotal, sym)}`
            : 'Send to Kitchen'}
        </button>
      </div>
    </div>
  );

  const loadUnpaidOrders = useCallback(async () => {
    try {
      const res = await api.get('/orders?status=ready_to_pay&limit=20');
      setUnpaidOrders(res.data.data || []);
    } catch (e) {
      // keep POS usable even if unpaid strip fails
    }
  }, []);

  useEffect(() => {
    loadUnpaidOrders();
  }, [loadUnpaidOrders]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('order:new', loadUnpaidOrders);
    socket.on('order:updated', loadUnpaidOrders);
    socket.on('joined:restaurant', loadUnpaidOrders);
    return () => {
      socket.off('order:new', loadUnpaidOrders);
      socket.off('order:updated', loadUnpaidOrders);
      socket.off('joined:restaurant', loadUnpaidOrders);
    };
  }, [socket, loadUnpaidOrders]);

  async function handleQuickPay(method) {
    if (!quickPayOrder || quickPayBusy) return;
    setQuickPayBusy(method);
    try {
      const res = await api.post(`/orders/${quickPayOrder._id}/payment`, {
        paymentMethod: method,
        completeOrder: ['ready', 'completed'].includes(quickPayOrder.status),
      });
      const updated = res.data.data.order;
      setQuickPayOrder(null);
      setReceiptOrder(updated);
      toast.success(`${formatMoney(updated.grandTotal, sym)} collected via ${method.toUpperCase()}!`);
      loadUnpaidOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed.');
    } finally {
      setQuickPayBusy('');
    }
  }

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:h-[calc(100vh-7rem)]">
      {/* Fast One-Touch Menu Grid */}
      <div className="flex-1 flex flex-col min-w-0">
        {unpaidOrders.length > 0 && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 overflow-x-auto shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 whitespace-nowrap shrink-0">
              <Wallet className="w-3.5 h-3.5 text-amber-600" />
              To Pay ({unpaidOrders.length}):
            </span>
            {unpaidOrders.slice(0, 6).map((ord) => (
              <button
                key={ord._id}
                type="button"
                onClick={() => setQuickPayOrder(ord)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:border-emerald-500 hover:bg-emerald-50 text-xs font-bold text-slate-900 whitespace-nowrap transition shrink-0"
              >
                <span>{ord.tableNumber ? `Table ${ord.tableNumber}` : 'Takeaway'}</span>
                <span className="text-emerald-700 tabular-nums">{formatMoney(ord.grandTotal, sym)}</span>
              </button>
            ))}
            <Link
              to="/app/orders?tab=cashier"
              className="ml-auto text-xs font-bold text-blue-700 hover:underline whitespace-nowrap shrink-0 pl-2"
            >
              Open Cashier →
            </Link>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 mb-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className="sd-input pl-10 !py-2.5"
              ref={searchRef}
              placeholder='Search dishes ( / ), Enter adds the first match'
              onKeyDown={(e) => {
                const first = filteredItems[0];
                if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || !search.trim() || !first) return;
                e.preventDefault();
                const line = cart.find((c) => c.menuItemId === first._id);
                if (first.variants?.length) setSizeFor(first);
                else if (line) updateQty(line.key, 1);
                else quickAdd(first);
                setSearch('');
              }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Link to="/app/menu" className="sd-btn-secondary shrink-0 !text-xs">
            <UtensilsCrossed className="w-4 h-4 text-rose-500" /> Edit Menu
          </Link>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveCategory('popular')}
            className={`px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap border transition ${
              activeCategory === 'popular'
                ? 'bg-blue-600 border-blue-600 text-white shadow-sm sd-keep-white'
                : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
            }`}
          >
            <Flame className="w-3.5 h-3.5" /> Popular
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition ${
              activeCategory === 'all'
                ? 'bg-blue-600 border-blue-600 text-white shadow-sm sd-keep-white'
                : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300'
            }`}
          >
            All ({items.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => setActiveCategory(cat._id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition ${
                activeCategory === cat._id
                  ? 'bg-blue-600 border-blue-600 text-white shadow-sm sd-keep-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto pr-1 pb-24 lg:pb-2">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 animate-pulse">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="bg-white rounded-xl h-36 border border-slate-200" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={UtensilsCrossed}
              title="No menu items yet"
              description="Add your dishes first so cashiers can tap and make bills fast."
              action={
                <Link to="/app/menu" className="sd-btn-primary">
                  Add Menu Items
                </Link>
              }
            />
          ) : filteredItems.length === 0 ? (
            <EmptyState icon={Search} title="No matching dishes" description="Try another name or category." />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredItems.map((item) => {
                const qty = getItemQtyInCart(item._id);
                const dotColor =
                  item.foodType === 'non_veg'
                    ? 'bg-rose-500'
                    : item.foodType === 'beverage'
                    ? 'bg-sky-500'
                    : 'bg-emerald-500';
                return (
                  <div
                    key={item._id}
                    onClick={() => handleCardTap(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        handleCardTap(item);
                      }
                    }}
                    className={`relative select-none cursor-pointer rounded-xl p-3 flex flex-col justify-between transition-all active:scale-[0.96] border-2 ${
                      qty > 0
                        ? 'bg-blue-50/70 border-blue-500 shadow-sm'
                        : 'bg-white border-slate-200 shadow-sm hover:border-blue-300'
                    }`}
                  >
                    {/* Live Qty Badge */}
                    {qty > 0 && (
                      <span className="absolute -top-2 -right-2 min-w-[28px] h-7 px-2 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center shadow-md sd-keep-white">
                        {qty}
                      </span>
                    )}

                    <div>
                      {item.image ? (
                        <img
                          src={resolveAssetUrl(item.image)}
                          alt={item.name}
                          className="w-full h-24 object-cover rounded-2xl mb-2.5 border border-slate-200"
                        />
                      ) : null}
                      <div className="flex items-start gap-1.5">
                        <span className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${dotColor}`} />
                        <h3 className="text-xs sm:text-sm font-semibold text-slate-900 line-clamp-2 leading-tight">
                          {item.name}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-3">
                      <span className="text-sm sm:text-base font-semibold text-emerald-700">
                        {formatMoney(item.price, sym)}
                      </span>
                      {qty > 0 ? (
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => decrementItemFromCard(item._id)}
                            className="w-7 h-7 rounded-xl bg-white border border-slate-300 text-slate-800 flex items-center justify-center hover:bg-slate-100"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCardPlus(item)}
                            className="w-7 h-7 rounded-xl bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 sd-keep-white"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="px-2.5 py-1 rounded-xl bg-blue-50 text-blue-600 text-[11px] font-semibold">
                          + Add
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Desktop Cart Sidebar */}
      <div className="hidden lg:flex w-[390px] shrink-0 rounded-xl border border-slate-200 shadow-sm overflow-hidden flex-col">
        {cartPanel}
      </div>

      {/* Mobile Floating Cart Bar */}
      <div className="lg:hidden fixed bottom-4 left-4 right-4 z-30">
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="w-full py-3.5 px-5 rounded-2xl bg-emerald-700 text-white font-semibold flex items-center justify-between shadow-xl sd-keep-white"
        >
          <span className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            <span>{totalItems} item{totalItems === 1 ? '' : 's'}</span>
          </span>
          <span>View Bill • {formatMoney(calc.grandTotal, sym)} →</span>
        </button>
      </div>

      <Modal open={mobileCartOpen} onClose={() => setMobileCartOpen(false)} title="Bill Checkout" size="md">
        <div className="h-[72vh] flex flex-col -m-5">{cartPanel}</div>
      </Modal>

      <Modal open={Boolean(sizeFor)} onClose={() => setSizeFor(null)} title={sizeFor?.name || ''} subtitle="Choose size / plate" size="sm">
        <div className="space-y-2">
          {sizeFor &&
            sizeOptions(sizeFor).map((o) => {
              const added = cart.some((c) => c.key === `${sizeFor._id}|${o.value}|`);
              return (
                <button
                  key={o.label}
                  type="button"
                  disabled={added}
                  onClick={() => {
                    quickAdd(sizeFor, o.value);
                    setSizeFor(null);
                  }}
                  className="w-full flex justify-between p-4 rounded-2xl border-2 border-slate-200 text-sm font-semibold text-slate-900 disabled:opacity-50"
                >
                  <span>{o.label}{added ? ' ✓ added' : ''}</span>
                  <span>{formatMoney(o.price, sym)}</span>
                </button>
              );
            })}
        </div>
      </Modal>

      <Modal
        open={Boolean(quickPayOrder)}
        onClose={() => setQuickPayOrder(null)}
        title={quickPayOrder ? `Collect • ${quickPayOrder.tableNumber ? `Table ${quickPayOrder.tableNumber}` : 'Takeaway'}` : ''}
        subtitle={quickPayOrder ? `${quickPayOrder.orderNumber} — ${formatMoney(quickPayOrder.grandTotal, sym)}` : ''}
        size="sm"
      >
        {quickPayOrder && (
          <div className="space-y-4">
            <ul className="max-h-40 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 px-3">
              {(quickPayOrder.items || []).map((it, idx) => (
                <li key={idx} className="py-2 flex justify-between text-xs text-slate-700">
                  <span><strong>{it.quantity}×</strong> {it.name}</span>
                  <span className="font-semibold tabular-nums">{formatMoney(it.lineTotal, sym)}</span>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'cash', label: 'Cash', icon: Banknote, cls: 'bg-emerald-50 hover:bg-emerald-600 border-emerald-200 text-emerald-800 hover:text-white' },
                { id: 'upi', label: 'UPI', icon: Smartphone, cls: 'bg-blue-50 hover:bg-blue-600 border-blue-200 text-blue-800 hover:text-white' },
                { id: 'card', label: 'Card', icon: CreditCard, cls: 'bg-violet-50 hover:bg-violet-600 border-violet-200 text-violet-800 hover:text-white' },
                { id: 'other', label: 'Other', icon: Wallet, cls: 'bg-slate-50 hover:bg-slate-800 border-slate-200 text-slate-700 hover:text-white' },
              ].map((m) => {
                const MIcon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={Boolean(quickPayBusy)}
                    onClick={() => handleQuickPay(m.id)}
                    className={`flex items-center justify-center gap-2 py-3.5 rounded-xl border-2 text-sm font-bold transition disabled:opacity-50 ${m.cls}`}
                  >
                    <MIcon className="w-4 h-4" />
                    {quickPayBusy === m.id ? 'Saving...' : m.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Modal>

      <ReceiptModal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        order={receiptOrder}
        restaurant={restaurant}
      />
    </div>
  );
}

export default PosPage;
