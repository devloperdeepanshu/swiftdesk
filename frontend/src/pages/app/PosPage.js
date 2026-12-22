import React, { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import ReceiptModal from '../../components/pos/ReceiptModal';
import { formatMoney } from '../../utils/format';

function PosPage() {
  const { restaurant } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const sym = restaurant?.currencySymbol || '₹';

  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeCategory, setActiveCategory] = useState('popular');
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
  const [submitting, setSubmitting] = useState(false);

  const [customizing, setCustomizing] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [discountItemKey, setDiscountItemKey] = useState(null);

  const [receiptOrder, setReceiptOrder] = useState(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/menu-items?available=true'), api.get('/tables')])
      .then(([catRes, itemRes, tblRes]) => {
        setCategories(catRes.data.data || []);
        const menuList = itemRes.data.data || [];
        setItems(menuList);
        if (!menuList.some((m) => m.isPopular)) {
          setActiveCategory('all');
        }
        setTables(tblRes.data.data || []);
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

  function handleItemClick(item) {
    if ((item.variants && item.variants.length > 0) || (item.addons && item.addons.length > 0)) {
      setCustomizing(item);
      setSelectedVariant(item.variants?.[0]?.name || '');
      setSelectedAddons([]);
      return;
    }
    addToCart(item, '', []);
  }

  function addToCart(item, variantName, addons) {
    const vObj = (item.variants || []).find((v) => v.name === variantName);
    const unitPrice = vObj ? Number(vObj.price) : Number(item.price);
    const addonsTotal = addons.reduce((sum, a) => sum + Number(a.price || 0), 0);
    const key = `${item._id}|${variantName}|${addons.map((a) => a.name).sort().join(',')}`;

    setCart((prev) => {
      const exists = prev.find((c) => c.key === key);
      if (exists) {
        return prev.map((c) => (c.key === key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item._id,
          name: item.name,
          variantName,
          unitPrice,
          addons,
          addonsTotal,
          quantity: 1,
          discountType: 'none',
          discountValue: 0,
        },
      ];
    });
    setCustomizing(null);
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
      toast.error('Add at least one item to generate a bill.');
      return;
    }
    if (orderType === 'dine_in' && !tableId && tables.length > 0) {
      toast.info('Tip: Select a table or switch to Takeaway.');
    }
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
        completeImmediately: markPaid && orderType === 'takeaway',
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
      toast.success(markPaid ? `Bill ${created.billNumber || created.orderNumber} generated!` : `Order ${created.orderNumber} sent to kitchen!`);
      setReceiptOrder(created);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setOrderNotes('');
      setBillDiscountType('none');
      setBillDiscountValue('');
      setMobileCartOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create order.');
    } finally {
      setSubmitting(false);
    }
  }

  const cartPanel = (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-subtle flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-4 h-4 text-brand-cyan" />
          <h2 className="text-sm font-bold text-white">Current Bill ({cart.reduce((a, c) => a + c.quantity, 0)})</h2>
        </div>
        {cart.length > 0 && (
          <button type="button" onClick={() => setCart([])} className="text-xs text-rose-400 hover:underline">
            Clear
          </button>
        )}
      </div>

      {/* Order Type & Table */}
      <div className="p-3 border-b border-subtle space-y-2.5">
        <div className="grid grid-cols-3 gap-1.5 bg-navy-900 p-1 rounded-xl border border-subtle">
          {[
            { id: 'dine_in', label: 'Dine-In' },
            { id: 'takeaway', label: 'Takeaway' },
            { id: 'online', label: 'Online' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setOrderType(t.id)}
              className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                orderType === t.id ? 'bg-brand-blue text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {orderType === 'dine_in' && (
            <select className="sd-input !py-2 !text-xs col-span-2" value={tableId} onChange={(e) => setTableId(e.target.value)}>
              <option value="">Select Table (Optional)</option>
              {tables.map((t) => (
                <option key={t._id} value={t._id}>
                  Table {t.tableNumber} ({t.status})
                </option>
              ))}
            </select>
          )}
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
        </div>
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[160px]">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 text-slate-500">
            <ShoppingCart className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-xs">Tap items on the left to build a bill fast.</p>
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
            return (
              <div key={c.key} className="rounded-xl bg-navy-900 border border-subtle p-2.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {c.name}
                      {c.variantName ? ` (${c.variantName})` : ''}
                    </p>
                    {c.addons.length > 0 && (
                      <p className="text-[10px] text-slate-400 truncate">+{c.addons.map((a) => a.name).join(', ')}</p>
                    )}
                    <p className="text-xs font-bold text-brand-cyan mt-0.5">{formatMoney(Math.max(0, lineBase - lineDisc), sym)}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateQty(c.key, -1)}
                      className="w-6 h-6 rounded-md bg-navy-800 border border-subtle flex items-center justify-center hover:border-brand-blue"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-5 text-center text-xs font-bold">{c.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(c.key, 1)}
                      className="w-6 h-6 rounded-md bg-navy-800 border border-subtle flex items-center justify-center hover:border-brand-blue"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountItemKey(discountItemKey === c.key ? null : c.key)}
                      className="w-6 h-6 rounded-md bg-navy-800 border border-subtle flex items-center justify-center text-amber-400 hover:border-amber-400"
                      title="Item discount"
                    >
                      <Percent className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCart((prev) => prev.filter((x) => x.key !== c.key))}
                      className="w-6 h-6 rounded-md bg-navy-800 border border-subtle flex items-center justify-center text-rose-400 hover:border-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                {discountItemKey === c.key && (
                  <div className="flex items-center gap-1.5 pt-1 border-t border-subtle/60">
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
                      placeholder="Value"
                      value={c.discountValue || ''}
                      onChange={(e) => updateItemDiscount(c.key, c.discountType === 'none' ? 'fixed' : c.discountType, e.target.value)}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Totals & Payment */}
      <div className="p-3.5 border-t border-subtle space-y-3 bg-navy-900/70">
        <div className="grid grid-cols-3 gap-1.5">
          <select
            className="sd-input !py-1.5 !px-2 !text-xs"
            value={billDiscountType}
            onChange={(e) => setBillDiscountType(e.target.value)}
          >
            <option value="none">Bill Disc</option>
            <option value="percent">% Off</option>
            <option value="fixed">{sym} Off</option>
          </select>
          <input
            type="number"
            min="0"
            className="sd-input !py-1.5 !px-2 !text-xs col-span-2"
            placeholder="Discount amount (optional)"
            value={billDiscountValue}
            onChange={(e) => setBillDiscountValue(e.target.value)}
          />
        </div>

        <input
          className="sd-input !py-1.5 !px-2.5 !text-xs"
          placeholder="Order notes (e.g., less spicy)"
          value={orderNotes}
          onChange={(e) => setOrderNotes(e.target.value)}
        />

        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-slate-400">
            <span>Subtotal</span>
            <span>{formatMoney(calc.subtotal, sym)}</span>
          </div>
          {calc.totalDisc > 0 && (
            <div className="flex justify-between text-amber-300">
              <span>Discounts</span>
              <span>-{formatMoney(calc.totalDisc, sym)}</span>
            </div>
          )}
          {calc.tax > 0 && (
            <div className="flex justify-between text-slate-400">
              <span>
                {restaurant?.taxLabel || 'Tax'} ({restaurant?.taxRate}%)
              </span>
              <span>{formatMoney(calc.tax, sym)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-extrabold text-white pt-1.5 border-t border-subtle">
            <span>Grand Total</span>
            <span className="text-brand-cyan">{formatMoney(calc.grandTotal, sym)}</span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
            <span>Record payment now & generate bill</span>
            <input type="checkbox" checked={markPaid} onChange={(e) => setMarkPaid(e.target.checked)} />
          </label>

          {markPaid && (
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'cash', label: 'Cash', icon: Banknote },
                { id: 'upi', label: 'UPI', icon: Smartphone },
                { id: 'card', label: 'Card', icon: CreditCard },
                { id: 'other', label: 'Other', icon: Wallet },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`flex flex-col items-center gap-1 py-2 rounded-xl border text-[11px] font-semibold transition ${
                      paymentMethod === m.id
                        ? 'bg-brand-blue/20 border-brand-electric text-white'
                        : 'bg-navy-800 border-subtle text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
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
          className="sd-btn-primary w-full !py-3 !text-sm shadow-glow"
        >
          <CheckCircle2 className="w-4 h-4" />
          {submitting
            ? 'Processing...'
            : markPaid
            ? `Generate Bill • ${formatMoney(calc.grandTotal, sym)}`
            : 'Send Order to Kitchen'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:h-[calc(100vh-7rem)]">
      {/* Menu Grid */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex flex-col sm:flex-row gap-2.5 mb-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className="sd-input pl-10"
              placeholder="Search menu items fast..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Link to="/app/menu" className="sd-btn-secondary shrink-0 !text-xs">
            <UtensilsCrossed className="w-4 h-4" /> Manage Menu
          </Link>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveCategory('popular')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 whitespace-nowrap transition ${
              activeCategory === 'popular'
                ? 'bg-brand-blue text-white'
                : 'bg-navy-800 border border-subtle text-slate-300'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-400" /> Popular
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              activeCategory === 'all' ? 'bg-brand-blue text-white' : 'bg-navy-800 border border-subtle text-slate-300'
            }`}
          >
            All ({items.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => setActiveCategory(cat._id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                activeCategory === cat._id
                  ? 'bg-brand-blue text-white'
                  : 'bg-navy-800 border border-subtle text-slate-300'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto pr-1 pb-20 lg:pb-2">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 animate-pulse">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="sd-card h-36" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={UtensilsCrossed}
              title="Your menu is empty"
              description="Add categories and menu items first so cashiers can generate bills."
              action={
                <Link to="/app/menu" className="sd-btn-primary">
                  Add Menu Items
                </Link>
              }
            />
          ) : filteredItems.length === 0 ? (
            <EmptyState icon={Search} title="No matching items" description="Try another search term or category." />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredItems.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className="sd-card-hover p-3 text-left flex flex-col justify-between group active:scale-[0.98]"
                >
                  <div>
                    {item.image ? (
                      <img
                        src={resolveAssetUrl(item.image)}
                        alt={item.name}
                        className="w-full h-24 object-cover rounded-xl mb-2.5 border border-subtle"
                      />
                    ) : (
                      <div className="w-full h-16 rounded-xl bg-navy-900 border border-subtle/60 flex items-center justify-center mb-2.5 text-slate-600 group-hover:text-brand-cyan transition">
                        <UtensilsCrossed className="w-5 h-5" />
                      </div>
                    )}
                    <div className="flex items-start gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                          item.foodType === 'non_veg'
                            ? 'bg-rose-500'
                            : item.foodType === 'beverage'
                            ? 'bg-sky-400'
                            : 'bg-emerald-400'
                        }`}
                      />
                      <h3 className="text-xs sm:text-sm font-bold text-white line-clamp-2 leading-tight">
                        {item.name}
                      </h3>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-sm font-extrabold text-brand-cyan">{formatMoney(item.price, sym)}</span>
                    <span className="w-7 h-7 rounded-lg bg-brand-blue/15 text-brand-cyan flex items-center justify-center group-hover:bg-brand-blue group-hover:text-white transition">
                      <Plus className="w-4 h-4" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Desktop Cart Sidebar */}
      <div className="hidden lg:flex w-96 shrink-0 sd-card overflow-hidden flex-col">{cartPanel}</div>

      {/* Mobile Floating Cart Bar */}
      <div className="lg:hidden fixed bottom-4 left-4 right-4 z-30">
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="w-full sd-btn-primary !justify-between !py-3.5 shadow-glow"
        >
          <span className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4" />
            <span>Bill ({cart.reduce((a, c) => a + c.quantity, 0)} items)</span>
          </span>
          <span className="font-extrabold">{formatMoney(calc.grandTotal, sym)}</span>
        </button>
      </div>

      <Modal open={mobileCartOpen} onClose={() => setMobileCartOpen(false)} title="POS Checkout" size="md">
        <div className="h-[72vh] flex flex-col">{cartPanel}</div>
      </Modal>

      {/* Variant & Add-on Modal */}
      <Modal
        open={Boolean(customizing)}
        onClose={() => setCustomizing(null)}
        title={customizing?.name || ''}
        subtitle="Select variant & add-ons"
        size="sm"
      >
        {customizing && (
          <div className="space-y-4">
            {customizing.variants?.length > 0 && (
              <div>
                <p className="sd-label">Variant</p>
                <div className="grid grid-cols-2 gap-2">
                  {customizing.variants.map((v) => (
                    <button
                      key={v.name}
                      type="button"
                      onClick={() => setSelectedVariant(v.name)}
                      className={`p-3 rounded-xl border text-left transition ${
                        selectedVariant === v.name
                          ? 'bg-brand-blue/20 border-brand-electric text-white'
                          : 'bg-navy-900 border-subtle text-slate-300'
                      }`}
                    >
                      <p className="text-xs font-bold">{v.name}</p>
                      <p className="text-xs text-brand-cyan font-semibold mt-0.5">{formatMoney(v.price, sym)}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {customizing.addons?.length > 0 && (
              <div>
                <p className="sd-label">Add-ons</p>
                <div className="space-y-2">
                  {customizing.addons.map((a) => {
                    const checked = selectedAddons.some((x) => x.name === a.name);
                    return (
                      <label
                        key={a.name}
                        className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer ${
                          checked ? 'bg-brand-blue/15 border-brand-electric text-white' : 'bg-navy-900 border-subtle text-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-2 text-xs font-medium">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedAddons((prev) =>
                                checked ? prev.filter((x) => x.name !== a.name) : [...prev, a]
                              )
                            }
                          />
                          {a.name}
                        </span>
                        <span className="text-xs font-semibold text-brand-cyan">+{formatMoney(a.price, sym)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => addToCart(customizing, selectedVariant, selectedAddons)}
              className="sd-btn-primary w-full"
            >
              Add to Bill
            </button>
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
