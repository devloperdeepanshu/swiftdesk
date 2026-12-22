import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ShoppingBag, Plus, Minus, Search, UtensilsCrossed, CheckCircle2, MapPin } from 'lucide-react';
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

  function openAdd(item) {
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
    const addonsTotal = addons.reduce((acc, a) => acc + Number(a.price || 0), 0);
    const key = `${item._id}|${variantName}|${addons.map((a) => a.name).sort().join(',')}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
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
        },
      ];
    });
    setCustomizing(null);
    toast.success(`Added ${item.name}`);
  }

  function updateQty(key, delta) {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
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

  if (loading) return <LoadingScreen label="Loading digital menu..." />;

  if (error || !restaurant) {
    return (
      <div className="min-h-screen bg-navy-950 flex flex-col items-center justify-center p-6 text-center">
        <SwiftDeskLogo size="md" stacked />
        <h1 className="text-xl font-bold text-white mt-6">Menu Unavailable</h1>
        <p className="text-sm text-slate-400 mt-2 max-w-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-navy-950 pb-28">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-navy-900/90 backdrop-blur-xl border-b border-subtle">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {restaurant.logo ? (
              <img src={resolveAssetUrl(restaurant.logo)} alt={restaurant.name} className="w-10 h-10 rounded-xl object-cover border border-subtle" />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-brand-blue/15 border border-brand-blue/30 flex items-center justify-center text-brand-cyan shrink-0">
                <UtensilsCrossed className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base font-extrabold text-white truncate">{restaurant.name}</h1>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                {table ? (
                  <span className="inline-flex items-center gap-1 text-brand-cyan font-semibold">
                    <MapPin className="w-3 h-3" /> Table {table.tableNumber}
                  </span>
                ) : (
                  <span>Digital Menu</span>
                )}
                <span>• {restaurant.businessType}</span>
              </div>
            </div>
          </div>
          <SwiftDeskLogo size="xs" iconOnly />
        </div>

        <div className="max-w-3xl mx-auto px-4 pb-3 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className="sd-input pl-10 !py-2"
              placeholder="Search dishes, drinks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                activeCategory === 'all'
                  ? 'bg-brand-blue text-white'
                  : 'bg-navy-800 text-slate-300 border border-subtle'
              }`}
            >
              All Items
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setActiveCategory(cat._id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  activeCategory === cat._id
                    ? 'bg-brand-blue text-white'
                    : 'bg-navy-800 text-slate-300 border border-subtle'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Menu List */}
      <main className="max-w-3xl mx-auto px-4 py-5 space-y-3">
        {filteredItems.length === 0 ? (
          <div className="sd-card p-8 text-center text-slate-400 text-sm">
            No matching dishes found right now.
          </div>
        ) : (
          filteredItems.map((item) => (
            <div key={item._id} className="sd-card p-3.5 flex items-center gap-3.5">
              {item.image ? (
                <img
                  src={resolveAssetUrl(item.image)}
                  alt={item.name}
                  className="w-20 h-20 rounded-xl object-cover shrink-0 border border-subtle"
                />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-navy-900 border border-subtle flex items-center justify-center text-slate-600 shrink-0">
                  <UtensilsCrossed className="w-6 h-6" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      item.foodType === 'non_veg' ? 'bg-rose-500' : item.foodType === 'beverage' ? 'bg-sky-400' : 'bg-emerald-400'
                    }`}
                  />
                  <h3 className="text-sm font-bold text-white truncate">{item.name}</h3>
                </div>
                {item.description && (
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.description}</p>
                )}
                <div className="flex items-center justify-between mt-2.5 gap-2">
                  <span className="text-sm font-extrabold text-brand-cyan">{formatMoney(item.price, sym)}</span>
                  <button
                    type="button"
                    onClick={() => openAdd(item)}
                    className="sd-btn-primary !py-1.5 !px-3 !text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </main>

      {/* Floating Cart Button */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 left-0 right-0 px-4 z-40">
          <div className="max-w-3xl mx-auto">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="w-full sd-btn-primary !py-3.5 !justify-between shadow-glow"
            >
              <span className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4" />
                <span>{cartCount} item{cartCount > 1 ? 's' : ''} in order</span>
              </span>
              <span className="font-extrabold">{formatMoney(estimatedTotal, sym)} →</span>
            </button>
          </div>
        </div>
      )}

      {/* Customization Modal */}
      <Modal
        open={Boolean(customizing)}
        onClose={() => setCustomizing(null)}
        title={customizing?.name || ''}
        subtitle="Customize your selection"
        size="sm"
      >
        {customizing && (
          <div className="space-y-5">
            {customizing.variants?.length > 0 && (
              <div>
                <p className="sd-label">Choose Variant</p>
                <div className="space-y-2">
                  {customizing.variants.map((v) => (
                    <label
                      key={v.name}
                      className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                        selectedVariant === v.name
                          ? 'bg-brand-blue/15 border-brand-electric text-white'
                          : 'bg-navy-900 border-subtle text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-sm">
                        <input
                          type="radio"
                          checked={selectedVariant === v.name}
                          onChange={() => setSelectedVariant(v.name)}
                        />
                        {v.name}
                      </span>
                      <span className="text-sm font-bold text-brand-cyan">{formatMoney(v.price, sym)}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {customizing.addons?.length > 0 && (
              <div>
                <p className="sd-label">Extra Add-ons</p>
                <div className="space-y-2">
                  {customizing.addons.map((a) => {
                    const checked = selectedAddons.some((x) => x.name === a.name);
                    return (
                      <label
                        key={a.name}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                          checked
                            ? 'bg-brand-blue/15 border-brand-electric text-white'
                            : 'bg-navy-900 border-subtle text-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-2 text-sm">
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
              Add to Order
            </button>
          </div>
        )}
      </Modal>

      {/* Cart & Checkout Modal */}
      <Modal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title="Your Order"
        subtitle={table ? `Sending directly to kitchen for Table ${table.tableNumber}` : 'Place your QR order'}
        size="md"
      >
        <form onSubmit={handlePlaceOrder} className="space-y-4">
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {cart.map((c) => (
              <div key={c.key} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-navy-900 border border-subtle">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">
                    {c.name}
                    {c.variantName ? ` (${c.variantName})` : ''}
                  </p>
                  {c.addons.length > 0 && (
                    <p className="text-[11px] text-slate-400 truncate">+ {c.addons.map((a) => a.name).join(', ')}</p>
                  )}
                  <p className="text-xs text-brand-cyan font-bold mt-0.5">
                    {formatMoney((c.unitPrice + c.addonsTotal) * c.quantity, sym)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateQty(c.key, -1)}
                    className="w-7 h-7 rounded-lg bg-navy-800 border border-subtle flex items-center justify-center hover:border-brand-blue"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-5 text-center text-sm font-bold">{c.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(c.key, 1)}
                    className="w-7 h-7 rounded-lg bg-navy-800 border border-subtle flex items-center justify-center hover:border-brand-blue"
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
              <input
                className="sd-input"
                placeholder="e.g., Kabir"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>
            <div>
              <label className="sd-label">Phone (optional)</label>
              <input
                className="sd-input"
                placeholder="For order updates"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="sd-label">Special Instructions (optional)</label>
            <input
              className="sd-input"
              placeholder="Less spicy, no ice, allergies..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="rounded-xl bg-navy-900 border border-subtle p-3.5 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-400">
              <span>Subtotal</span>
              <span>{formatMoney(cartSubtotal, sym)}</span>
            </div>
            {estimatedTax > 0 && (
              <div className="flex justify-between text-slate-400">
                <span>
                  {restaurant.taxLabel || 'Tax'} ({restaurant.taxRate}%)
                </span>
                <span>{formatMoney(estimatedTax, sym)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-white border-t border-subtle pt-2">
              <span>Estimated Total</span>
              <span className="text-brand-cyan">{formatMoney(estimatedTotal, sym)}</span>
            </div>
          </div>

          <button type="submit" disabled={placing} className="sd-btn-primary w-full !py-3">
            <CheckCircle2 className="w-4 h-4" />
            {placing ? 'Sending order...' : 'Place Order Now'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

export default QrMenuPage;
