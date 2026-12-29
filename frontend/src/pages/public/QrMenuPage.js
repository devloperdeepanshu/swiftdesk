import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ShoppingBag,
  Plus,
  Minus,
  Search,
  UtensilsCrossed,
  CheckCircle2,
  MapPin,
  Sparkles,
  BellRing,
  GlassWater,
  Receipt,
  Flame,
  Gift,
  List,
  X,
  Clock,
} from 'lucide-react';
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

function FoodBadge({ foodType }) {
  if (foodType === 'beverage') {
    return (
      <span
        aria-label="Beverage"
        className="w-4 h-4 rounded-[4px] border border-sky-500 flex items-center justify-center shrink-0"
      >
        <span className="w-2 h-2 rounded-full bg-sky-500" />
      </span>
    );
  }
  const isNonVeg = foodType === 'non_veg';
  return (
    <span
      aria-label={isNonVeg ? 'Non-vegetarian' : 'Vegetarian'}
      className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 ${
        isNonVeg ? 'border-rose-600' : 'border-emerald-600'
      }`}
    >
      <span
        className={`w-2 h-2 rounded-full ${isNonVeg ? 'bg-rose-600' : 'bg-emerald-600'}`}
      />
    </span>
  );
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
  const [dietFilter, setDietFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [menuSheetOpen, setMenuSheetOpen] = useState(false);

  const cartStoreKey = `sd_cart_${qrToken}`;
  const [cart, setCart] = useState(() => readStore(cartStoreKey, []));
  const [orderingEnabled, setOrderingEnabled] = useState(true);
  const [comboOpen, setComboOpen] = useState(false);
  const [comboPrefs, setComboPrefs] = useState({ people: 2, budgetPerHead: 250, vegOnly: false });
  const [combo, setCombo] = useState(null);
  const lastOrder = readStore(`sd_last_${qrToken}`, null);
  const orderKey = useRef('');
  const lastAdd = useRef({});
  const [searchParams] = useSearchParams();
  const [welcome, setWelcome] = useState(false);
  const closeWelcome = useCallback(() => setWelcome(false), []);
  const [viewingItem, setViewingItem] = useState(null);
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

  const popularItems = useMemo(() => items.filter((i) => i.isPopular), [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const catMatch = activeCategory === 'all' || String(item.categoryId) === String(activeCategory);
      const dietMatch =
        dietFilter === 'all'
          ? true
          : dietFilter === 'popular'
          ? Boolean(item.isPopular)
          : item.foodType === dietFilter;
      const q = search.trim().toLowerCase();
      const qMatch =
        !q || item.name.toLowerCase().includes(q) || (item.description || '').toLowerCase().includes(q);
      return catMatch && dietMatch && qMatch;
    });
  }, [items, activeCategory, dietFilter, search]);

  const groupedSections = useMemo(() => {
    const catMap = new Map();
    for (const c of categories) {
      catMap.set(String(c._id), { id: String(c._id), name: c.name, items: [] });
    }
    const uncategorized = { id: 'other', name: 'More Dishes', items: [] };

    for (const item of filteredItems) {
      const key = String(item.categoryId || '');
      if (catMap.has(key)) catMap.get(key).items.push(item);
      else uncategorized.items.push(item);
    }

    const result = Array.from(catMap.values()).filter((s) => s.items.length > 0);
    if (uncategorized.items.length > 0) result.push(uncategorized);
    return result;
  }, [categories, filteredItems]);

  const sym = restaurant?.currencySymbol || '₹';

  function addToCart(item, variantName = '', addons = []) {
    const vObj = variantName ? (item.variants || []).find((v) => v.name === variantName) : null;
    const unitPrice = vObj ? Number(vObj.price) : Number(item.price);
    lastAdd.current[item._id] = Date.now();
    const addonsTotal = addons.reduce((acc, a) => acc + Number(a.price || 0), 0);
    const key = `${item._id}|${variantName}|${addons.map((a) => a.name).sort().join(',')}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) return prev;
      return [
        ...prev,
        { key, menuItemId: item._id, name: item.name, variantName, unitPrice, addons, addonsTotal, quantity: 1 },
      ];
    });
    setCustomizing(null);
    setViewingItem(null);
  }

  function openOptions(item) {
    setViewingItem(null);
    setCustomizing(item);
    setSelectedVariant(sizeOptions(item)[0]?.value || '');
    setSelectedAddons([]);
  }

  function handleAdd(item) {
    if (item.variants?.length) openOptions(item);
    else if (getItemQty(item._id) === 0) addToCart(item);
  }

  function handlePlus(item) {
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

  function jumpToCategory(catId) {
    setActiveCategory('all');
    setMenuSheetOpen(false);
    setTimeout(() => {
      const el = document.getElementById(`qr-sec-${catId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  if (loading) return <LoadingScreen label="Opening menu..." />;

  if (error || !restaurant) {
    return (
      <div className="sd-light min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <SwiftDeskLogo size="md" stacked theme="light" />
        <h1 className="text-xl font-bold text-slate-900 mt-6">Menu Unavailable</h1>
        <p className="text-sm text-slate-500 mt-2 max-w-sm">{error}</p>
      </div>
    );
  }

  const themeName = resolveTheme(restaurant);
  const showPopularRow =
    popularItems.length > 0 && activeCategory === 'all' && dietFilter === 'all' && !search.trim();

  return (
    <div
      className={`sd-light qr-${themeName} min-h-screen pb-32${restaurant.menuTheme?.accentColor ? ' qr-accent' : ''}`}
      style={{ '--qr-accent': restaurant.menuTheme?.accentColor || undefined }}
    >
      {welcome && (
        <TableWelcome
          theme={themeName}
          name={restaurant.name}
          table={table}
          text={restaurant.menuTheme?.welcomeText}
          onDone={closeWelcome}
        />
      )}

      {/* Calm Boutique Top Identity Card */}
      <div className="qr-hero-band border-b border-slate-200/80 bg-white">
        <div className="max-w-2xl mx-auto px-4 pt-5 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              {restaurant.logo ? (
                <img
                  src={resolveAssetUrl(restaurant.logo)}
                  alt={restaurant.name}
                  className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shadow-sm shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center shrink-0">
                  <UtensilsCrossed className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
                  {restaurant.name}
                </h1>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  {table ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-semibold">
                      <MapPin className="w-3 h-3" /> Table {table.tableNumber}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-slate-500">Digital Menu</span>
                  )}
                  {restaurant.businessType && (
                    <span className="text-xs text-slate-500">{restaurant.businessType}</span>
                  )}
                </div>
              </div>
            </div>
            <SwiftDeskLogo size="xs" iconOnly theme="light" />
          </div>

          {table && orderingEnabled && (
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                ['waiter', 'Call waiter', BellRing],
                ['water', 'Water', GlassWater],
                ['bill', 'Get bill', Receipt],
              ].map(([type, label, Icon]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => callStaff(type)}
                  className="py-2 px-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 active:scale-[0.97] transition"
                >
                  <Icon className="w-3.5 h-3.5 text-slate-600" />
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Clean Search + Dietary Filters */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-2xl mx-auto px-4 py-2.5 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className="sd-input pl-10 !py-2.5 !rounded-xl !bg-slate-50/90 !border-slate-200 focus:!bg-white"
              placeholder={`Search in ${restaurant.name}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
            {[
              { id: 'all', label: 'All' },
              { id: 'veg', label: 'Veg', dot: 'bg-emerald-600' },
              { id: 'non_veg', label: 'Non-Veg', dot: 'bg-rose-600' },
              { id: 'beverage', label: 'Drinks', dot: 'bg-sky-500' },
              ...(popularItems.length > 0 ? [{ id: 'popular', label: 'Bestsellers', flame: true }] : []),
            ].map((f) => {
              const active = dietFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDietFilter(f.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition active:scale-[0.97] ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {f.dot && (
                    <span className={`w-2 h-2 rounded-full ${active ? 'bg-white' : f.dot}`} />
                  )}
                  {f.flame && <Flame className={`w-3.5 h-3.5 ${active ? 'text-white' : 'text-amber-500'}`} />}
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-4 space-y-6">
        {!orderingEnabled && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm font-semibold text-amber-900">
            Online ordering is paused right now. Please order with our staff.
          </div>
        )}

        {/* Active Last Order Live Strip */}
        {lastOrder && Date.now() - lastOrder.at < 4 * 60 * 60 * 1000 && (
          <button
            type="button"
            onClick={() => navigate(`/track/${lastOrder.token}?m=${qrToken}`)}
            className="w-full p-3.5 rounded-2xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-sm font-semibold text-blue-800 flex items-center justify-between transition"
          >
            <span className="inline-flex items-center gap-2">
              <Clock className="w-4 h-4" /> Track your active order
            </span>
            <span>View live →</span>
          </button>
        )}

        {/* Swipeable Offers Strip */}
        {(restaurant.offers || []).length > 0 && (
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {(restaurant.offers || []).map((o) => (
              <div
                key={o.title}
                className="min-w-[230px] flex-1 rounded-2xl bg-white border border-dashed border-slate-300 p-3 flex items-start gap-2.5"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Gift className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{o.title}</p>
                  {o.detail && <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{o.detail}</p>}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Editorial Bestsellers Horizontal Photo Carousel */}
        {showPopularRow && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-500" /> Bestsellers
              </h2>
              <span className="text-xs text-slate-500">{popularItems.length} picks</span>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4">
              {popularItems.slice(0, 8).map((item) => {
                const qty = getItemQty(item._id);
                return (
                  <article
                    key={item._id}
                    className="w-44 shrink-0 rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-sm flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setViewingItem(item)}
                      className="relative h-28 w-full bg-slate-100 text-left"
                    >
                      {item.image ? (
                        <img
                          src={resolveAssetUrl(item.image)}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <UtensilsCrossed className="w-7 h-7" />
                        </div>
                      )}
                      <span className="absolute top-2 left-2 bg-white/95 rounded p-0.5 shadow-sm">
                        <FoodBadge foodType={item.foodType} />
                      </span>
                    </button>
                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingItem(item)}
                        className="text-left"
                      >
                        <h3 className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                          {item.name}
                        </h3>
                      </button>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-slate-900 tabular-nums">
                          {formatMoney(lowestPrice(item), sym)}
                          {item.variants?.length ? '+' : ''}
                        </span>
                        {qty > 0 ? (
                          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-900 text-white px-1.5 py-0.5 text-xs font-bold">
                            <button type="button" onClick={() => decrementItem(item._id)} aria-label="Remove one">−</button>
                            <span className="w-4 text-center tabular-nums">{qty}</span>
                            <button type="button" onClick={() => handlePlus(item)} aria-label="Add one">+</button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAdd(item)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 border border-emerald-200 hover:border-emerald-600 text-emerald-700 hover:text-white text-[11px] font-bold transition active:scale-95"
                          >
                            + ADD
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Calm Classy भूख मीटर Combo Banner */}
        <button
          type="button"
          onClick={() => {
            setComboOpen(true);
            suggestCombo();
          }}
          className="w-full p-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white sd-keep-white text-left flex items-center justify-between gap-3 shadow-sm transition active:scale-[0.99]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">Can&apos;t decide? भूख मीटर</p>
              <p className="text-xs text-slate-300">Pick people &amp; budget for an instant combo</p>
            </div>
          </div>
          <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-white/10 whitespace-nowrap shrink-0">
            Try →
          </span>
        </button>

        {/* Grouped Menu Sections (Swiggy / Boutique Café Card Style) */}
        {groupedSections.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            No matching dishes found right now.
          </div>
        ) : (
          <div className="space-y-7">
            {groupedSections.map((section) => (
              <section key={section.id} id={`qr-sec-${section.id}`} className="scroll-mt-32 space-y-3">
                <div className="flex items-baseline justify-between border-b border-slate-200 pb-2">
                  <h2 className="text-lg font-bold tracking-tight text-slate-900">
                    {section.name}
                  </h2>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {section.items.length} item{section.items.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="space-y-3">
                  {section.items.map((item) => {
                    const qty = getItemQty(item._id);
                    const hasExtras = (item.variants?.length || 0) > 0 || (item.addons?.length || 0) > 0;
                    return (
                      <article
                        key={item._id}
                        className="rounded-2xl bg-white border border-slate-200/90 p-3.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex items-start justify-between gap-4"
                      >
                        {/* Left Dish Info */}
                        <button
                          type="button"
                          onClick={() => setViewingItem(item)}
                          className="flex-1 min-w-0 text-left space-y-1.5"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <FoodBadge foodType={item.foodType} />
                            {item.isPopular && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                Bestseller
                              </span>
                            )}
                          </div>
                          <h3 className="text-[15px] font-bold text-slate-900 leading-snug">
                            {item.name}
                          </h3>
                          <p className="text-sm font-bold text-slate-900 tabular-nums">
                            {formatMoney(lowestPrice(item), sym)}
                            {item.variants?.length ? '+' : ''}
                          </p>
                          {item.description && (
                            <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
                              {item.description}
                            </p>
                          )}
                          {hasExtras && (
                            <p className="text-[11px] font-semibold text-blue-600">
                              Customisable
                            </p>
                          )}
                        </button>

                        {/* Right Photo + Overlapping Floating ADD / Qty Control */}
                        <div className="relative shrink-0 w-28 pb-3">
                          <button
                            type="button"
                            onClick={() => setViewingItem(item)}
                            className="block w-28 h-24 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200"
                          >
                            {item.image ? (
                              <img
                                src={resolveAssetUrl(item.image)}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-400">
                                <UtensilsCrossed className="w-7 h-7" />
                              </div>
                            )}
                          </button>

                          <div className="absolute left-1/2 -translate-x-1/2 bottom-0 w-24">
                            {qty > 0 ? (
                              <div className="h-9 rounded-xl bg-emerald-600 text-white shadow-md flex items-center justify-between px-2 sd-keep-white">
                                <button
                                  type="button"
                                  onClick={() => decrementItem(item._id)}
                                  aria-label={`Remove one ${item.name}`}
                                  className="w-6 h-6 flex items-center justify-center font-bold"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-sm font-bold tabular-nums">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => handlePlus(item)}
                                  aria-label={`Add one ${item.name}`}
                                  className="w-6 h-6 flex items-center justify-center font-bold"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAdd(item)}
                                className="h-9 w-full rounded-xl bg-white hover:bg-emerald-50 border border-slate-300 text-emerald-700 font-extrabold text-xs shadow-sm flex items-center justify-center gap-1 active:scale-95 transition"
                              >
                                <Plus className="w-3.5 h-3.5" /> ADD
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Floating Quick-Jump Menu Button */}
      {groupedSections.length > 1 && (
        <button
          type="button"
          onClick={() => setMenuSheetOpen(true)}
          className={`fixed right-4 z-30 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-slate-900 text-white text-xs font-bold shadow-lg active:scale-95 transition sd-keep-white ${
            cartCount > 0 ? 'bottom-24' : 'bottom-6'
          }`}
        >
          <List className="w-3.5 h-3.5" /> Menu
        </button>
      )}

      {/* Animated Floating Cart Bar */}
      <AnimatePresence>
        {cartCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="fixed bottom-4 left-0 right-0 px-4 z-40"
          >
            <div className="max-w-2xl mx-auto">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="w-full py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-between shadow-xl active:scale-[0.98] transition sd-keep-white"
              >
                <span className="flex items-center gap-2.5">
                  <ShoppingBag className="w-5 h-5" />
                  <span>{cartCount} item{cartCount > 1 ? 's' : ''}</span>
                  <span className="opacity-70">·</span>
                  <span className="tabular-nums">{formatMoney(estimatedTotal, sym)}</span>
                </span>
                <span>View Order →</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dish Detail Preview Modal */}
      <Modal
        open={Boolean(viewingItem)}
        onClose={() => setViewingItem(null)}
        title={viewingItem?.name || ''}
        subtitle={viewingItem ? `${formatMoney(lowestPrice(viewingItem), sym)}${viewingItem.variants?.length ? '+' : ''}` : ''}
        size="sm"
      >
        {viewingItem && (
          <div className="space-y-4">
            {viewingItem.image && (
              <img
                src={resolveAssetUrl(viewingItem.image)}
                alt={viewingItem.name}
                className="w-full h-52 object-cover rounded-2xl border border-slate-200"
              />
            )}
            <div className="flex items-center gap-2">
              <FoodBadge foodType={viewingItem.foodType} />
              <span className="text-xs font-semibold text-slate-600 capitalize">
                {viewingItem.foodType === 'non_veg' ? 'Non-Veg' : viewingItem.foodType === 'beverage' ? 'Beverage' : 'Veg'}
              </span>
              {viewingItem.isPopular && (
                <span className="text-[10px] font-bold uppercase text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                  Bestseller
                </span>
              )}
            </div>
            {viewingItem.description && (
              <p className="text-sm text-slate-600 leading-relaxed">{viewingItem.description}</p>
            )}
            <button
              type="button"
              onClick={() => {
                if ((viewingItem.variants?.length || 0) > 0 || (viewingItem.addons?.length || 0) > 0) {
                  openOptions(viewingItem);
                } else {
                  addToCart(viewingItem);
                }
              }}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sd-keep-white transition"
            >
              {(viewingItem.variants?.length || 0) > 0 || (viewingItem.addons?.length || 0) > 0
                ? 'Choose Options & Add'
                : `Add to Order · ${formatMoney(viewingItem.price, sym)}`}
            </button>
          </div>
        )}
      </Modal>

      {/* Quick Category Jump Sheet */}
      <Modal
        open={menuSheetOpen}
        onClose={() => setMenuSheetOpen(false)}
        title="Jump to category"
        size="sm"
      >
        <ul className="divide-y divide-slate-100">
          {groupedSections.map((sec) => (
            <li key={sec.id}>
              <button
                type="button"
                onClick={() => jumpToCategory(sec.id)}
                className="w-full py-3 flex items-center justify-between text-sm font-semibold text-slate-800 hover:text-blue-700"
              >
                <span>{sec.name}</span>
                <span className="text-xs font-bold text-slate-400 tabular-nums">{sec.items.length}</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>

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
                      className={`flex items-center justify-between p-3 rounded-xl border-2 cursor-pointer transition ${
                        selectedVariant === v.value
                          ? 'bg-blue-50 border-blue-500 text-slate-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-sm font-bold">
                        <input type="radio" checked={selectedVariant === v.value} onChange={() => setSelectedVariant(v.value)} />
                        {v.label}
                      </span>
                      <span className="text-sm font-bold text-emerald-700 tabular-nums">{formatMoney(v.price, sym)}</span>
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
                        className={`flex items-center justify-between p-3 rounded-xl border-2 cursor-pointer transition ${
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
                        <span className="text-xs font-bold text-emerald-700 tabular-nums">+{formatMoney(a.price, sym)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => addToCart(customizing, selectedVariant, selectedAddons)}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sd-keep-white"
            >
              Add to Order
            </button>
          </div>
        )}
      </Modal>

      {/* भूख मीटर Combo Picker */}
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
                      comboPrefs[field] === value ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600'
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
                    <span className="tabular-nums">{formatMoney(c.price, sym)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <button type="button" onClick={() => suggestCombo()} className="flex-1 py-3 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700">
                  Shuffle
                </button>
                <button type="button" onClick={addCombo} className="flex-1 py-3 rounded-xl bg-emerald-600 text-white sd-keep-white text-sm font-bold">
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
              <div key={c.key} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {c.name}
                    {c.variantName ? ` (${c.variantName})` : ''}
                  </p>
                  {c.addons.length > 0 && (
                    <p className="text-[11px] text-emerald-700 font-semibold truncate">+ {c.addons.map((a) => a.name).join(', ')}</p>
                  )}
                  <p className="text-xs text-slate-700 font-bold mt-0.5 tabular-nums">
                    {formatMoney((c.unitPrice + c.addonsTotal) * c.quantity, sym)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateQty(c.key, -1)}
                    className="w-7 h-7 rounded-lg bg-white border border-slate-300 flex items-center justify-center"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-5 text-center text-sm font-bold tabular-nums">{c.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(c.key, 1)}
                    className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center sd-keep-white"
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

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-bold tabular-nums">{formatMoney(cartSubtotal, sym)}</span>
            </div>
            {estimatedTax > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>
                  {restaurant.taxLabel || 'GST'} ({restaurant.taxRate}%)
                </span>
                <span className="font-bold tabular-nums">{formatMoney(estimatedTax, sym)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-extrabold text-slate-900 border-t border-slate-200 pt-2">
              <span>Total</span>
              <span className="text-emerald-700 tabular-nums">{formatMoney(estimatedTotal, sym)}</span>
            </div>
          </div>

          {restaurant.locationRequired && (
            <p className="text-xs text-center text-slate-500">Your phone may ask for location, to confirm you are at the restaurant.</p>
          )}
          <button
            type="submit"
            disabled={placing || !orderingEnabled}
            className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg sd-keep-white"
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
