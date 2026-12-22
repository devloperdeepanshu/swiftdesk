import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ShoppingBag, Plus, Minus, Search, UtensilsCrossed, CheckCircle2, MapPin, SlidersHorizontal } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import LoadingScreen from '../../components/common/LoadingScreen';
import Modal from '../../components/common/Modal';
import { formatMoney } from '../../utils/format';
import { useToast } from '../../context/ToastContext';

function QrMenuPage() {
  const { qrToken } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restaurant, setRestaurant] = useState(null);
  const [table, setTable] = useState(null);
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');

  const [cart, setCart] = useState([]);
  const [customizing, setCustomizing] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/public/menu/${qrToken}`)
      .then((res) => {
        const d = res.data.data;
        setRestaurant(d.restaurant);
        setTable(d.table);
        setCategories(d.categories || []);
        setItems(d.items || []);
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'This QR menu link is unavailable.');
      })
      .finally(() => setLoading(false));
  }, [qrToken]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const catMatch = activeCategory === 'all' || String(item.categoryId) === String(activeCategory);
      const q = search.trim().toLowerCase();
      const qMatch =
        !q || item.name.toLowerCase().includes(q) || (item.description || '').toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [items, activeCategory, search]);

  const sym = restaurant?.currencySymbol || '₹';

  // Instant one-tap add to cart!
  function addToCart(item, variantName = '', addons = []) {
    const vObj = variantName ? (item.variants || []).find((v) => v.name === variantName) : null;
    const unitPrice = vObj ? Number(vObj.price) : Number(item.price);
    const addonsTotal = addons.reduce((acc, a) => acc + Number(a.price || 0), 0);
    const key = `${item._id}|${variantName}|${addons.map((a) => a.name).sort().join(',')}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        { key, menuItemId: item._id, name: item.name, variantName, unitPrice, addons, addonsTotal, quantity: 1 },
      ];
    });
    setCustomizing(null);
  }

  function getItemQty(itemId) {
    return cart.filter((c) => c.menuItemId === itemId).reduce((acc, c) => acc + c.quantity, 0);
  }

  function decrementItem(itemId) {
    setCart((prev) => {
      const idx = [...prev].reverse().findIndex((c) => c.menuItemId === itemId);
      if (idx === -1) return prev;
      const realIdx = prev.length - 1 - idx;
      if (prev[realIdx].quantity <= 1) return prev.filter((_, i) => i !== realIdx);
      return prev.map((c, i) => (i === realIdx ? { ...c, quantity: c.quantity - 1 } : c));
    });
  }

  function updateQty(key, delta) {
    setCart((prev) =>
      prev.map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c)).filter((c) => c.quantity > 0)
    );
  }

  const cartCount = cart.reduce((acc, c) => acc + c.quantity, 0);
  const cartSubtotal = cart.reduce((acc, c) => acc + (c.unitPrice + c.addonsTotal) * c.quantity, 0);
  const estimatedTax =
    restaurant?.taxRate > 0 && !restaurant?.taxInclusive ? (cartSubtotal * restaurant.taxRate) / 100 : 0;
  const estimatedTotal = Math.round(cartSubtotal + estimatedTax);

  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (cart.length === 0) return;
    setPlacing(true);
    try {
      const res = await api.post(`/public/menu/${qrToken}/order`, {
        idempotencyKey: `qr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        customerName,
        customerPhone,
        notes,
        items: cart.map((c) => ({
          menuItemId: c.menuItemId,
          variantName: c.variantName,
          addons: c.addons.map((a) => a.name),
          quantity: c.quantity,
        })),
      });
      const order = res.data.data;
      setCart([]);
      setCartOpen(false);
      toast.success('Order sent to the kitchen!');
      navigate(`/track/${order.trackingToken}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to place order.');
    } finally {
      setPlacing(false);
    }
  }

  if (loading) return <LoadingScreen label="Opening menu..." />;

  if (error || !restaurant) {
    return (
      <div className="sd-light min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <SwiftDeskLogo size="md" stacked theme="light" />
        <h1 className="text-xl font-extrabold text-slate-900 mt-6">Menu Unavailable</h1>
        <p className="text-sm text-slate-500 mt-2 max-w-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="sd-light min-h-screen pb-28">
      {/* Friendly Warm Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xl border-b border-orange-100 shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {restaurant.logo ? (
              <img src={resolveAssetUrl(restaurant.logo)} alt={restaurant.name} className="w-11 h-11 rounded-2xl object-cover border border-orange-100" />
            ) : (
              <div className="w-11 h-11 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">{restaurant.name}</h1>
              <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold">
                {table ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    <MapPin className="w-3 h-3" /> Table {table.tableNumber}
                  </span>
                ) : (
                  <span>Digital Menu</span>
                )}
              </div>
            </div>
          </div>
          <SwiftDeskLogo size="xs" iconOnly theme="light" />
        </div>

        <div className="max-w-3xl mx-auto px-4 pb-3 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className="sd-input pl-10 !py-2.5"
              placeholder="Search food or drinks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`px-4 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap border transition ${
                activeCategory === 'all'
                  ? 'bg-orange-500 border-orange-500 text-white sd-keep-white'
                  : 'bg-orange-50 border-orange-100 text-slate-700'
              }`}
            >
              All Dishes
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setActiveCategory(cat._id)}
                className={`px-4 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap border transition ${
                  activeCategory === cat._id
                    ? 'bg-orange-500 border-orange-500 text-white sd-keep-white'
                    : 'bg-orange-50 border-orange-100 text-slate-700'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Cute Easy Dish Cards */}
      <main className="max-w-3xl mx-auto px-4 py-5 space-y-3">
        {filteredItems.length === 0 ? (
          <div className="bg-white rounded-3xl border border-orange-100 p-8 text-center text-slate-500 text-sm">
            No matching dishes found right now.
          </div>
        ) : (
          filteredItems.map((item) => {
            const qty = getItemQty(item._id);
            const hasExtras = (item.variants?.length || 0) > 0 || (item.addons?.length || 0) > 0;
            const dotColor =
              item.foodType === 'non_veg' ? 'bg-rose-500' : item.foodType === 'beverage' ? 'bg-sky-500' : 'bg-emerald-500';
            return (
              <div
                key={item._id}
                className="bg-white rounded-3xl border border-orange-100 p-3.5 shadow-[0_4px_16px_rgba(15,23,42,0.04)] flex items-center gap-3.5"
              >
                {item.image ? (
                  <img
                    src={resolveAssetUrl(item.image)}
                    alt={item.name}
                    className="w-24 h-24 rounded-2xl object-cover shrink-0 border border-orange-100"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-100 flex items-center justify-center text-orange-400 shrink-0">
                    <UtensilsCrossed className="w-7 h-7" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} />
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">{item.name}</h3>
                  </div>
                  {item.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.description}</p>
                  )}
                  <div className="flex items-center justify-between mt-3 gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-slate-900">{formatMoney(item.price, sym)}</span>
                      {hasExtras && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomizing(item);
                            setSelectedVariant(item.variants?.[0]?.name || '');
                            setSelectedAddons([]);
                          }}
                          className="text-[11px] font-bold text-blue-600 inline-flex items-center gap-1 hover:underline"
                        >
                          <SlidersHorizontal className="w-3 h-3" /> Options
                        </button>
                      )}
                    </div>

                    {qty > 0 ? (
                      <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-2xl p-1">
                        <button
                          type="button"
                          onClick={() => decrementItem(item._id)}
                          className="w-7 h-7 rounded-xl bg-white text-emerald-700 flex items-center justify-center font-bold shadow-sm"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-5 text-center text-sm font-extrabold text-emerald-800">{qty}</span>
                        <button
                          type="button"
                          onClick={() => addToCart(item)}
                          className="w-7 h-7 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold sd-keep-white"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addToCart(item)}
                        className="px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm inline-flex items-center gap-1 active:scale-95 transition sd-keep-white"
                      >
                        <Plus className="w-3.5 h-3.5" /> ADD
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </main>

      {/* Cute Floating Cart Button */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 left-0 right-0 px-4 z-40">
          <div className="max-w-3xl mx-auto">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-extrabold text-sm flex items-center justify-between shadow-xl active:scale-[0.98] transition sd-keep-white"
            >
              <span className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5" />
                <span>{cartCount} item{cartCount > 1 ? 's' : ''} added</span>
              </span>
              <span>View Order • {formatMoney(estimatedTotal, sym)} →</span>
            </button>
          </div>
        </div>
      )}

      {/* Optional Customization Modal */}
      <Modal
        open={Boolean(customizing)}
        onClose={() => setCustomizing(null)}
        title={customizing?.name || ''}
        subtitle="Pick your size or extra toppings"
        size="sm"
      >
        {customizing && (
          <div className="space-y-4">
            {customizing.variants?.length > 0 && (
              <div>
                <p className="sd-label">Size / Option</p>
                <div className="space-y-2">
                  {customizing.variants.map((v) => (
                    <label
                      key={v.name}
                      className={`flex items-center justify-between p-3 rounded-2xl border-2 cursor-pointer transition ${
                        selectedVariant === v.name
                          ? 'bg-blue-50 border-blue-500 text-slate-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-sm font-bold">
                        <input type="radio" checked={selectedVariant === v.name} onChange={() => setSelectedVariant(v.name)} />
                        {v.name}
                      </span>
                      <span className="text-sm font-extrabold text-emerald-700">{formatMoney(v.price, sym)}</span>
                    </label>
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
                        className={`flex items-center justify-between p-3 rounded-2xl border-2 cursor-pointer transition ${
                          checked
                            ? 'bg-emerald-50 border-emerald-500 text-slate-900'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2 text-sm font-bold">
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
                        <span className="text-xs font-extrabold text-emerald-700">+{formatMoney(a.price, sym)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => addToCart(customizing, selectedVariant, selectedAddons)}
              className="sd-btn-primary w-full !py-3"
            >
              Add to Order
            </button>
          </div>
        )}
      </Modal>

      {/* Cart & Checkout Modal */}
      <Modal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title="Confirm Your Order"
        subtitle={table ? `Table ${table.tableNumber} • Goes straight to the kitchen` : 'Send order to kitchen'}
        size="md"
      >
        <form onSubmit={handlePlaceOrder} className="space-y-4">
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {cart.map((c) => (
              <div key={c.key} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-orange-50/70 border border-orange-100">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-slate-900 truncate">
                    {c.name}
                    {c.variantName ? ` (${c.variantName})` : ''}
                  </p>
                  {c.addons.length > 0 && (
                    <p className="text-[11px] text-emerald-700 font-semibold truncate">+ {c.addons.map((a) => a.name).join(', ')}</p>
                  )}
                  <p className="text-xs text-slate-700 font-extrabold mt-0.5">
                    {formatMoney((c.unitPrice + c.addonsTotal) * c.quantity, sym)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateQty(c.key, -1)}
                    className="w-7 h-7 rounded-xl bg-white border border-slate-300 flex items-center justify-center"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-5 text-center text-sm font-extrabold">{c.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(c.key, 1)}
                    className="w-7 h-7 rounded-xl bg-emerald-600 text-white flex items-center justify-center sd-keep-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="sd-label">Your Name (optional)</label>
              <input className="sd-input" placeholder="e.g., Kabir" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
            </div>
            <div>
              <label className="sd-label">Phone (optional)</label>
              <input className="sd-input" placeholder="Mobile number" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="sd-label">Special Note (optional)</label>
            <input className="sd-input" placeholder="Less spicy, no ice..." value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-bold">{formatMoney(cartSubtotal, sym)}</span>
            </div>
            {estimatedTax > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>
                  {restaurant.taxLabel || 'GST'} ({restaurant.taxRate}%)
                </span>
                <span className="font-bold">{formatMoney(estimatedTax, sym)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-extrabold text-slate-900 border-t border-slate-200 pt-2">
              <span>Total</span>
              <span className="text-emerald-600">{formatMoney(estimatedTotal, sym)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={placing}
            className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg sd-keep-white"
          >
            <CheckCircle2 className="w-5 h-5" />
            {placing ? 'Sending order...' : 'Place Order Now'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

export default QrMenuPage;
