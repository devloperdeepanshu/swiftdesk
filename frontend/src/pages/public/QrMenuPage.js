import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ShoppingBag, Plus, Minus, Search, UtensilsCrossed, CheckCircle2, MapPin, SlidersHorizontal, Sparkles, BellRing, GlassWater, Receipt } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import LoadingScreen from '../../components/common/LoadingScreen';
import Modal from '../../components/common/Modal';
import { formatMoney } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import { pickCombo } from '../../utils/comboPicker';
import { sizeOptions, lowestPrice } from '../../utils/sizes';
import TableWelcome from '../../components/qr/TableWelcome';
import '../../components/qr/qr.css';
import { getCurrentLocation } from '../../utils/location';

const ACTIVE_STATUSES = ['pending', 'accepted', 'preparing', 'ready'];

function resolveTheme(restaurant) {
  const style = restaurant.menuTheme?.style;
  if (style && style !== 'auto') return style;
  if (['Fine Dining', 'Bar & Kitchen'].includes(restaurant.businessType)) return 'luxury';
  if (['Cafe', 'Bakery', 'Food Truck', 'QSR'].includes(restaurant.businessType)) return 'funky';
  return 'classic';
}

// Storage can be blocked in private tabs; the menu must still work without it.
function readStore(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch (e) {
    return fallback;
  }
}
function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    /* non-essential */
  }
}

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

  const cartStoreKey = `sd_cart_${qrToken}`;
  const [cart, setCart] = useState(() => readStore(cartStoreKey, []));
  const [orderingEnabled, setOrderingEnabled] = useState(true);
  const [comboOpen, setComboOpen] = useState(false);
  const [comboPrefs, setComboPrefs] = useState({ people: 2, budgetPerHead: 250, vegOnly: false });
  const [combo, setCombo] = useState(null);
  const lastOrder = readStore(`sd_last_${qrToken}`, null);
  // One key per cart, so a retry after a lost response cannot create a second order.
  const orderKey = useRef('');
  const lastAdd = useRef({});
  const [searchParams] = useSearchParams();
  const [welcome, setWelcome] = useState(false);
  const closeWelcome = useCallback(() => setWelcome(false), []);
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
        const seenKey = `sd_welcome_${qrToken}`;
        let seen = false;
        try {
          seen = Boolean(sessionStorage.getItem(seenKey));
          sessionStorage.setItem(seenKey, '1');
        } catch (e) {
          /* show it anyway */
        }
        const preview = searchParams.get('preview') === '1';
        setWelcome(preview || (!seen && d.restaurant.menuTheme?.showWelcome !== false));
        setOrderingEnabled(d.orderingEnabled !== false);
        // Drop saved cart lines whose dish, size or price has changed since.
        setCart((prev) =>
          prev.filter((c) => {
            const item = (d.items || []).find((i) => i._id === c.menuItemId);
            if (!item) return false;
            const sizes = sizeOptions(item);
            if (!sizes.length) return !c.variantName && Number(item.price) === c.unitPrice;
            return sizes.some((o) => o.value === c.variantName && o.price === c.unitPrice);
          })
        );
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'This QR menu link is unavailable.');
      })
      .finally(() => setLoading(false));
  }, [qrToken, searchParams]);

  // Scanning again while an order is cooking shows its progress instead of the menu.
  useEffect(() => {
    const last = readStore(`sd_last_${qrToken}`, null);
    if (searchParams.get('menu') === '1' || !last || Date.now() - last.at > 4 * 60 * 60 * 1000) return;
    api
      .get(`/public/track/${last.token}`)
      .then((res) => {
        if (ACTIVE_STATUSES.includes(res.data.data.status)) {
          navigate(`/track/${last.token}?m=${qrToken}`, { replace: true });
        }
      })
      .catch(() => {});
  }, [qrToken, searchParams, navigate]);

  useEffect(() => {
    writeStore(cartStoreKey, cart);
    orderKey.current = '';
  }, [cart, cartStoreKey]);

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
    lastAdd.current[item._id] = Date.now();
    const addonsTotal = addons.reduce((acc, a) => acc + Number(a.price || 0), 0);
    const key = `${item._id}|${variantName}|${addons.map((a) => a.name).sort().join(',')}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev; // already in the cart; quantity changes only through +
      }
      return [
        ...prev,
        { key, menuItemId: item._id, name: item.name, variantName, unitPrice, addons, addonsTotal, quantity: 1 },
      ];
    });
    setCustomizing(null);
  }

  function openOptions(item) {
    setCustomizing(item);
    setSelectedVariant(sizeOptions(item)[0]?.value || '');
    setSelectedAddons([]);
  }

  // One tap adds one. More of the same only through the + button.
  function handleAdd(item) {
    if (item.variants?.length) openOptions(item);
    else if (getItemQty(item._id) === 0) addToCart(item);
  }

  function handlePlus(item) {
    // The + appears where ADD was, so ignore the second half of an accidental double tap.
    if (Date.now() - (lastAdd.current[item._id] || 0) < 700) return;
    const line = [...cart].reverse().find((c) => c.menuItemId === item._id);
    if (line) updateQty(line.key, 1);
  }

  function suggestCombo(prefs = comboPrefs) {
    setComboPrefs(prefs);
    setCombo(pickCombo(items, prefs));
  }

  function addCombo() {
    combo.forEach((c) => addToCart(c.item, c.variantName));
    setComboOpen(false);
    setCartOpen(true);
  }

  async function callStaff(type) {
    try {
      const location = restaurant.locationRequired ? await getCurrentLocation() : undefined;
      const res = await api.post(`/public/menu/${qrToken}/assist`, { type, location });
      toast.success(res.data.message);
    } catch (err) {
      toast.error(err.response?.data?.message || err.locationMessage || 'Please call the staff directly.');
    }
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
    if (cart.length === 0 || !orderingEnabled) return;
    if (!orderKey.current) orderKey.current = `qr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setPlacing(true);
    try {
      const location = restaurant.locationRequired ? await getCurrentLocation() : undefined;
      const res = await api.post(`/public/menu/${qrToken}/order`, {
        location,
        idempotencyKey: orderKey.current,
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
      writeStore(cartStoreKey, []);
      writeStore(`sd_last_${qrToken}`, { token: order.trackingToken, at: Date.now() });
      setCartOpen(false);
      toast.success('Order sent to the kitchen!');
      navigate(`/track/${order.trackingToken}?m=${qrToken}`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.locationMessage || 'Failed to place order.');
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
    <div
      className={`sd-light qr-${resolveTheme(restaurant)} min-h-screen pb-28${restaurant.menuTheme?.accentColor ? ' qr-accent' : ''}`}
      style={{ '--qr-accent': restaurant.menuTheme?.accentColor || undefined }}
    >
      {welcome && (
        <TableWelcome
          theme={resolveTheme(restaurant)}
          name={restaurant.name}
          table={table}
          text={restaurant.menuTheme?.welcomeText}
          onDone={closeWelcome}
        />
      )}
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
        {!orderingEnabled && (
          <div className="rounded-3xl bg-amber-50 border border-amber-200 p-4 text-sm font-bold text-amber-800">
            Online ordering is paused. Please order with the staff.
          </div>
        )}
        {(restaurant.offers || []).map((o) => (
          <div key={o.title} className="rounded-3xl bg-white border-2 border-dashed border-orange-300 p-3.5">
            <p className="text-sm font-extrabold text-slate-900">🎁 {o.title}</p>
            {o.detail && <p className="text-xs text-slate-500 mt-0.5">{o.detail}</p>}
          </div>
        ))}
        {lastOrder && Date.now() - lastOrder.at < 4 * 60 * 60 * 1000 && (
          <button type="button" onClick={() => navigate(`/track/${lastOrder.token}`)} className="w-full p-3 rounded-2xl bg-blue-50 border border-blue-200 text-sm font-extrabold text-blue-700">
            Track your last order →
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setComboOpen(true);
            suggestCombo();
          }}
          className="w-full p-4 rounded-3xl bg-gradient-to-r from-orange-500 to-rose-500 text-white sd-keep-white text-left flex items-center gap-3 shadow-lg"
        >
          <Sparkles className="w-7 h-7 shrink-0" />
          <span>
            <span className="block text-base font-extrabold">Can't decide? भूख मीटर</span>
            <span className="block text-xs">Tell us people and budget, get a combo</span>
          </span>
        </button>
        {table && orderingEnabled && (
          <div className="grid grid-cols-3 gap-2">
            {[
              ['waiter', 'Call waiter', BellRing],
              ['water', 'Water', GlassWater],
              ['bill', 'Get bill', Receipt],
            ].map(([type, label, Icon]) => (
              <button key={type} type="button" onClick={() => callStaff(type)} className="py-3 rounded-2xl bg-white border border-orange-100 text-xs font-extrabold text-slate-700 flex flex-col items-center gap-1 active:scale-95 transition">
                <Icon className="w-5 h-5 text-orange-500" />
                {label}
              </button>
            ))}
          </div>
        )}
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
                      <span className="text-base font-extrabold text-slate-900">{formatMoney(lowestPrice(item), sym)}{item.variants?.length ? '+' : ''}</span>
                      {hasExtras && (
                        <button
                          type="button"
                          onClick={() => openOptions(item)}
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
                          onClick={() => handlePlus(item)}
                          className="w-7 h-7 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold sd-keep-white"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAdd(item)}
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
                  {sizeOptions(customizing).map((v) => (
                    <label
                      key={v.label}
                      className={`flex items-center justify-between p-3 rounded-2xl border-2 cursor-pointer transition ${
                        selectedVariant === v.value
                          ? 'bg-blue-50 border-blue-500 text-slate-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-sm font-bold">
                        <input type="radio" checked={selectedVariant === v.value} onChange={() => setSelectedVariant(v.value)} />
                        {v.label}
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

      <Modal open={comboOpen} onClose={() => setComboOpen(false)} title="भूख मीटर" subtitle="Budget is per person, before tax" size="sm">
        <div className="space-y-4">
          {[
            ['people', 'People', [[1, '1'], [2, '2'], [4, '4'], [6, '6']]],
            ['budgetPerHead', 'Budget each', [[150, `${sym}150`], [250, `${sym}250`], [500, `${sym}500`]]],
            ['vegOnly', 'Food', [[true, 'Veg only'], [false, 'Anything']]],
          ].map(([field, label, options]) => (
            <div key={field}>
              <p className="sd-label">{label}</p>
              <div className="flex gap-2">
                {options.map(([value, text]) => (
                  <button
                    key={text}
                    type="button"
                    onClick={() => suggestCombo({ ...comboPrefs, [field]: value })}
                    className={`flex-1 py-2 rounded-xl border-2 text-sm font-bold ${
                      comboPrefs[field] === value ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {combo && combo.length === 0 && <p className="text-sm text-slate-500">Nothing fits this budget. Try a higher one.</p>}
          {combo && combo.length > 0 && (
            <>
              <ul className="space-y-1.5">
                {combo.map((c) => (
                  <li key={c.item._id} className="flex justify-between text-sm font-bold text-slate-800">
                    <span>{c.item.name}{c.variantName ? ` (${c.variantName})` : ''}</span>
                    <span>{formatMoney(c.price, sym)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <button type="button" onClick={() => suggestCombo()} className="flex-1 py-3 rounded-2xl border-2 border-slate-200 text-sm font-extrabold text-slate-700">
                  Shuffle
                </button>
                <button type="button" onClick={addCombo} className="flex-1 py-3 rounded-2xl bg-emerald-600 text-white sd-keep-white text-sm font-extrabold">
                  Add all • {formatMoney(combo.reduce((acc, c) => acc + c.price, 0), sym)}
                </button>
              </div>
            </>
          )}
        </div>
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

          {restaurant.locationRequired && (
            <p className="text-xs text-center text-slate-500">Your phone may ask for location, to confirm you are at the restaurant.</p>
          )}
          <button
            type="submit"
            disabled={placing || !orderingEnabled}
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
