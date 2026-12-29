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
  Check,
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
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import LoadingScreen from '../../components/common/LoadingScreen';
import { formatMoney } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import { pickCombo } from '../../utils/comboPicker';
import { sizeOptions, lowestPrice } from '../../utils/sizes';
import { buildQrThemeVars, resolveQrTheme } from '../../utils/qrTheme';
import QrSheet from '../../components/qr/QrSheet';
import TableWelcome from '../../components/qr/TableWelcome';
import '../../components/qr/qr.css';
import { getCurrentLocation } from '../../utils/location';

const ACTIVE_STATUSES = ['pending', 'accepted', 'preparing', 'ready'];
const NOTE_CHIPS = ['Less spicy', 'No onion', 'Jain', 'Extra crispy', 'No ice'];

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

function FoodBadge({ foodType, showLabel = false }) {
  const isBeverage = foodType === 'beverage';
  const isNonVeg = foodType === 'non_veg';
  const isVegan = foodType === 'vegan';
  const colorVar = isBeverage
    ? 'var(--qrm-beverage)'
    : isNonVeg
    ? 'var(--qrm-non-veg)'
    : 'var(--qrm-veg)';
  const label = isBeverage ? 'Beverage' : isNonVeg ? 'Non-Veg' : isVegan ? 'Vegan' : 'Veg';

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      <span
        aria-label={label}
        className="w-4 h-4 rounded-[4px] border-[1.5px] flex items-center justify-center shrink-0"
        style={{ borderColor: colorVar, background: 'var(--qrm-surface)' }}
      >
        <span className="w-2 h-2 rounded-full" style={{ background: colorVar }} />
      </span>
      {showLabel && (
        <span className="text-xs font-semibold" style={{ color: 'var(--qrm-ink-secondary)' }}>
          {label}
        </span>
      )}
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
  const [calledMap, setCalledMap] = useState({});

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
  const hasVeg = useMemo(() => items.some((i) => i.foodType === 'veg' || i.foodType === 'vegan'), [items]);
  const hasNonVeg = useMemo(() => items.some((i) => i.foodType === 'non_veg'), [items]);
  const hasDrinks = useMemo(() => items.some((i) => i.foodType === 'beverage'), [items]);

  const nonEmptyCategories = useMemo(() => {
    const counts = new Map();
    for (const i of items) {
      const k = String(i.categoryId || '');
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    return categories.filter((c) => (counts.get(String(c._id)) || 0) > 0);
  }, [categories, items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const catMatch = activeCategory === 'all' || String(item.categoryId) === String(activeCategory);
      const dietMatch =
        dietFilter === 'all'
          ? true
          : dietFilter === 'popular'
          ? Boolean(item.isPopular)
          : dietFilter === 'veg'
          ? item.foodType === 'veg' || item.foodType === 'vegan'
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
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, quantity: c.quantity + 1 } : c));
      }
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
    if (!orderingEnabled) return;
    if (item.variants?.length) openOptions(item);
    else addToCart(item);
  }

  function handlePlus(item) {
    if (!orderingEnabled) return;
    if (Date.now() - (lastAdd.current[item._id] || 0) < 320) return;
    const line = [...cart].reverse().find((c) => c.menuItemId === item._id);
    if (line) updateQty(line.key, 1);
  }

  function suggestCombo(prefs = comboPrefs) {
    setComboPrefs(prefs);
    setCombo(pickCombo(items, prefs));
  }

  function addCombo() {
    if (!combo) return;
    combo.forEach((c) => addToCart(c.item, c.variantName));
    setComboOpen(false);
    setCartOpen(true);
  }

  async function callStaff(type) {
    if (calledMap[type]) return;
    try {
      const location = restaurant.locationRequired ? await getCurrentLocation() : undefined;
      const res = await api.post(`/public/menu/${qrToken}/assist`, { type, location });
      toast.success(res.data.message);
      setCalledMap((prev) => ({ ...prev, [type]: true }));
      setTimeout(() => {
        setCalledMap((prev) => ({ ...prev, [type]: false }));
      }, 15000);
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

  function toggleNoteChip(chip) {
    setNotes((prev) => {
      const parts = prev
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.includes(chip)) return parts.filter((p) => p !== chip).join(', ');
      return [...parts, chip].join(', ');
    });
  }

  const cartCount = cart.reduce((acc, c) => acc + c.quantity, 0);
  const cartSubtotal = cart.reduce((acc, c) => acc + (c.unitPrice + c.addonsTotal) * c.quantity, 0);
  const estimatedTax =
    restaurant?.taxRate > 0 && !restaurant?.taxInclusive ? (cartSubtotal * restaurant.taxRate) / 100 : 0;
  const estimatedTotal = Math.round(cartSubtotal + estimatedTax);

  const customizingPrice = useMemo(() => {
    if (!customizing) return 0;
    const vObj = selectedVariant ? (customizing.variants || []).find((v) => v.name === selectedVariant) : null;
    const base = vObj ? Number(vObj.price) : Number(customizing.price);
    const extras = selectedAddons.reduce((acc, a) => acc + Number(a.price || 0), 0);
    return base + extras;
  }, [customizing, selectedVariant, selectedAddons]);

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

  function clearFilters() {
    setSearch('');
    setDietFilter('all');
    setActiveCategory('all');
  }

  if (loading) return <LoadingScreen label="Opening menu..." />;

  if (error || !restaurant) {
    return (
      <div
        className="qrm-root flex flex-col items-center justify-center p-6 text-center"
        style={buildQrThemeVars(null, 'classic')}
      >
        <SwiftDeskLogo size="md" stacked theme="light" />
        <h1 className="qrm-heading text-xl font-extrabold mt-6">Menu Unavailable</h1>
        <p className="text-sm mt-2 max-w-sm" style={{ color: 'var(--qrm-muted)' }}>
          {error}
        </p>
      </div>
    );
  }

  const themeName = resolveQrTheme(restaurant);
  const themeVars = buildQrThemeVars(restaurant, themeName);
  const isDarkTheme = themeName === 'luxury';
  const showPopularRow =
    popularItems.length > 0 && activeCategory === 'all' && dietFilter === 'all' && !search.trim();
  const hasFiltersActive = activeCategory !== 'all' || dietFilter !== 'all' || Boolean(search.trim());

  const dietFilters = [
    { id: 'all', label: 'All' },
    ...(hasVeg ? [{ id: 'veg', label: 'Veg', dotVar: 'var(--qrm-veg)' }] : []),
    ...(hasNonVeg ? [{ id: 'non_veg', label: 'Non-Veg', dotVar: 'var(--qrm-non-veg)' }] : []),
    ...(hasDrinks ? [{ id: 'beverage', label: 'Drinks', dotVar: 'var(--qrm-beverage)' }] : []),
    ...(popularItems.length > 0 ? [{ id: 'popular', label: 'Bestsellers', flame: true }] : []),
  ];

  return (
    <div className={`qrm-root qrm-theme-${themeName} pb-32`} style={themeVars}>
      {welcome && (
        <TableWelcome
          theme={themeName}
          name={restaurant.name}
          table={table}
          text={restaurant.menuTheme?.welcomeText}
          onDone={closeWelcome}
        />
      )}

      {/* Boutique Top Identity Card */}
      <div className="qrm-header border-b">
        <div className="max-w-2xl mx-auto px-4 pt-5 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              {restaurant.logo ? (
                <img
                  src={resolveAssetUrl(restaurant.logo)}
                  alt={restaurant.name}
                  className="w-14 h-14 rounded-2xl object-cover shrink-0 shadow-sm"
                  style={{ border: '1.5px solid var(--qrm-border)' }}
                />
              ) : (
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
                  style={{
                    background: 'var(--qrm-surface-soft)',
                    color: 'var(--qrm-accent-text)',
                    border: '1.5px solid var(--qrm-border)',
                  }}
                >
                  <UtensilsCrossed className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                <h1 className="qrm-heading text-xl sm:text-2xl font-extrabold tracking-tight truncate">
                  {restaurant.name}
                </h1>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  {table ? (
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                      style={{
                        background: 'var(--qrm-chip-active-bg)',
                        color: 'var(--qrm-chip-active-ink)',
                      }}
                    >
                      <MapPin className="w-3 h-3" /> Table {table.tableNumber}
                    </span>
                  ) : (
                    <span className="text-xs font-semibold" style={{ color: 'var(--qrm-muted)' }}>
                      Digital Menu
                    </span>
                  )}
                  {restaurant.businessType && (
                    <span className="text-xs font-medium" style={{ color: 'var(--qrm-muted)' }}>
                      {restaurant.businessType}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <SwiftDeskLogo size="xs" iconOnly theme={isDarkTheme ? 'dark' : 'light'} />
          </div>

          {/* Quick Table Service Buttons — 44px tactile touch targets with live "Called!" feedback */}
          {table && orderingEnabled && (
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                ['waiter', 'Call waiter', BellRing],
                ['water', 'Water', GlassWater],
                ['bill', 'Get bill', Receipt],
              ].map(([type, label, Icon]) => {
                const sent = Boolean(calledMap[type]);
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => callStaff(type)}
                    className={`qrm-focus min-h-[44px] px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                      sent ? 'qrm-btn-accent' : 'qrm-btn-soft'
                    }`}
                  >
                    {sent ? (
                      <>
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>Called!</span>
                      </>
                    ) : (
                      <>
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{label}</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Search + Dietary Filters + Category Quick Rail */}
      <header className="qrm-sticky sticky top-0 z-30 backdrop-blur-md border-b">
        <div className="max-w-2xl mx-auto px-4 py-3 space-y-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--qrm-muted)' }}
            />
            <input
              className="qrm-input pl-10 pr-10"
              placeholder={`Search dishes in ${restaurant.name}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search menu items"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="qrm-focus absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center"
                style={{ color: 'var(--qrm-muted)' }}
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
            {dietFilters.map((f) => {
              const active = dietFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDietFilter(f.id)}
                  className={`qrm-chip qrm-focus inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs font-bold whitespace-nowrap ${
                    active ? 'qrm-chip-active' : ''
                  }`}
                >
                  {f.dotVar && (
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        background: active ? 'var(--qrm-chip-active-ink)' : f.dotVar,
                      }}
                    />
                  )}
                  {f.flame && (
                    <Flame
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: active ? 'var(--qrm-chip-active-ink)' : '#d97706' }}
                    />
                  )}
                  <span>{f.label}</span>
                </button>
              );
            })}

            {nonEmptyCategories.length > 1 && (
              <span
                className="h-5 w-px mx-0.5 shrink-0"
                style={{ background: 'var(--qrm-border-strong)' }}
                aria-hidden="true"
              />
            )}

            {nonEmptyCategories.length > 1 &&
              nonEmptyCategories.map((cat) => {
                const active = String(activeCategory) === String(cat._id);
                return (
                  <button
                    key={cat._id}
                    type="button"
                    onClick={() => setActiveCategory(active ? 'all' : cat._id)}
                    className={`qrm-chip qrm-focus min-h-[36px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                      active ? 'qrm-chip-active' : ''
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-4 space-y-6">
        {!orderingEnabled && (
          <div
            className="rounded-2xl p-4 text-sm font-semibold"
            style={{
              background: 'var(--qrm-offer-bg)',
              border: '1.5px solid var(--qrm-offer-border)',
              color: 'var(--qrm-offer-ink)',
            }}
          >
            Online ordering is paused right now. Please place your order with our staff.
          </div>
        )}

        {/* Active Last Order Live Tracking Strip */}
        {lastOrder && Date.now() - lastOrder.at < 4 * 60 * 60 * 1000 && (
          <button
            type="button"
            onClick={() => navigate(`/track/${lastOrder.token}?m=${qrToken}`)}
            className="qrm-focus w-full p-4 rounded-2xl text-sm font-bold flex items-center justify-between gap-3 cursor-pointer transition active:scale-[0.99]"
            style={{
              background: 'var(--qrm-accent-soft)',
              border: '1.5px solid var(--qrm-accent-border)',
              color: 'var(--qrm-accent-text)',
            }}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full animate-pulse shrink-0"
                style={{ background: 'var(--qrm-accent)' }}
              />
              <Clock className="w-4 h-4 shrink-0" />
              <span className="truncate">Track your active order live</span>
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-extrabold">
              View <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        )}

        {/* Swipeable Offers Strip */}
        {(restaurant.offers || []).length > 0 && (
          <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
            {(restaurant.offers || []).map((o) => (
              <div
                key={o.title}
                className="qrm-offer-card min-w-[240px] flex-1 rounded-2xl p-3.5 flex items-start gap-3"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'var(--qrm-surface)', color: 'var(--qrm-offer-ink)' }}
                >
                  <Gift className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate" style={{ color: 'var(--qrm-offer-ink)' }}>
                    {o.title}
                  </p>
                  {o.detail && (
                    <p
                      className="text-[11px] font-medium mt-0.5 line-clamp-2"
                      style={{ color: 'var(--qrm-offer-muted)' }}
                    >
                      {o.detail}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Bestsellers Horizontal Photo Carousel */}
        {showPopularRow && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="qrm-heading text-base font-extrabold flex items-center gap-1.5">
                <Flame className="w-4 h-4" style={{ color: '#d97706' }} /> Bestsellers
              </h2>
              <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--qrm-muted)' }}>
                {popularItems.length} picks
              </span>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 no-scrollbar">
              {popularItems.slice(0, 8).map((item) => {
                const qty = getItemQty(item._id);
                return (
                  <article
                    key={item._id}
                    className="qrm-card w-44 shrink-0 rounded-2xl overflow-hidden shadow-sm flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setViewingItem(item)}
                      className="relative h-28 w-full text-left cursor-pointer"
                      style={{ background: 'var(--qrm-surface-soft)' }}
                    >
                      {item.image ? (
                        <img
                          src={resolveAssetUrl(item.image)}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{ color: 'var(--qrm-muted)' }}
                        >
                          <UtensilsCrossed className="w-7 h-7 opacity-60" />
                        </div>
                      )}
                      <span
                        className="absolute top-2 left-2 rounded-md p-0.5 shadow-sm"
                        style={{ background: 'var(--qrm-surface)' }}
                      >
                        <FoodBadge foodType={item.foodType} />
                      </span>
                    </button>

                    <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => setViewingItem(item)}
                        className="text-left cursor-pointer"
                      >
                        <h3 className="text-[13px] font-bold leading-snug line-clamp-2" style={{ color: 'var(--qrm-ink)' }}>
                          {item.name}
                        </h3>
                      </button>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-extrabold tabular-nums" style={{ color: 'var(--qrm-ink)' }}>
                          {formatMoney(lowestPrice(item), sym)}
                          {item.variants?.length ? '+' : ''}
                        </span>

                        {qty > 0 ? (
                          <div className="qrm-stepper inline-flex items-center rounded-xl h-8 px-1">
                            <button
                              type="button"
                              onClick={() => decrementItem(item._id)}
                              aria-label={`Remove one ${item.name}`}
                              className="w-6 h-7 flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-5 text-center text-xs font-extrabold tabular-nums">{qty}</span>
                            <button
                              type="button"
                              onClick={() => handlePlus(item)}
                              aria-label={`Add one ${item.name}`}
                              className="w-6 h-7 flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAdd(item)}
                            disabled={!orderingEnabled}
                            className="qrm-btn-add qrm-focus h-8 px-3 rounded-xl text-xs font-extrabold"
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

        {/* भूख मीटर Smart Combo Banner */}
        <button
          type="button"
          onClick={() => {
            setComboOpen(true);
            suggestCombo();
          }}
          className="qrm-banner qrm-focus w-full p-4 rounded-2xl text-left flex items-center justify-between gap-3 shadow-sm"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: 'rgba(255,255,255,0.12)', color: '#fcd34d' }}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold truncate" style={{ color: 'var(--qrm-banner-ink)' }}>
                Can&apos;t decide? भूख मीटर
              </p>
              <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--qrm-banner-sub)' }}>
                Pick people &amp; budget for an instant combo
              </p>
            </div>
          </div>
          <span className="qrm-banner-pill text-xs font-extrabold px-3.5 py-2 rounded-xl whitespace-nowrap shrink-0">
            Try now →
          </span>
        </button>

        {/* Grouped Menu Sections */}
        {groupedSections.length === 0 ? (
          <div className="qrm-card rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm font-bold" style={{ color: 'var(--qrm-ink)' }}>
              No matching dishes found
            </p>
            <p className="text-xs" style={{ color: 'var(--qrm-muted)' }}>
              Try a different keyword or clear your filters to browse the full menu.
            </p>
            {hasFiltersActive && (
              <button
                type="button"
                onClick={clearFilters}
                className="qrm-btn-accent qrm-focus px-4 py-2 rounded-xl text-xs font-extrabold"
              >
                Show all dishes
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-7">
            {groupedSections.map((section) => (
              <section key={section.id} id={`qr-sec-${section.id}`} className="scroll-mt-36 space-y-3">
                <div
                  className="flex items-baseline justify-between pb-2"
                  style={{ borderBottom: '1.5px solid var(--qrm-border)' }}
                >
                  <h2 className="qrm-heading text-lg font-extrabold tracking-tight">
                    {section.name}
                  </h2>
                  <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--qrm-muted)' }}>
                    {section.items.length} item{section.items.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="space-y-3">
                  {section.items.map((item) => {
                    const qty = getItemQty(item._id);
                    const hasVariants = (item.variants?.length || 0) > 0;
                    const hasAddons = (item.addons?.length || 0) > 0;
                    const hasExtras = hasVariants || hasAddons;
                    const hasImage = Boolean(item.image);

                    return (
                      <article
                        key={item._id}
                        className="qrm-card rounded-2xl p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)] flex items-center justify-between gap-4"
                      >
                        {/* Left Dish Info */}
                        <button
                          type="button"
                          onClick={() => (hasExtras ? openOptions(item) : setViewingItem(item))}
                          className="flex-1 min-w-0 text-left space-y-1.5 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <FoodBadge foodType={item.foodType} />
                            {item.isPopular && (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full"
                                style={{
                                  background: 'var(--qrm-offer-bg)',
                                  color: 'var(--qrm-offer-ink)',
                                  border: '1px solid var(--qrm-offer-border)',
                                }}
                              >
                                <Flame className="w-2.5 h-2.5" /> Bestseller
                              </span>
                            )}
                          </div>

                          <h3
                            className="text-[15px] font-extrabold leading-snug"
                            style={{ color: 'var(--qrm-ink)' }}
                          >
                            {item.name}
                          </h3>

                          <p
                            className="text-[15px] font-extrabold tabular-nums"
                            style={{ color: 'var(--qrm-ink)' }}
                          >
                            {formatMoney(lowestPrice(item), sym)}
                            {hasVariants ? '+' : ''}
                          </p>

                          {item.description && (
                            <p
                              className="text-xs leading-relaxed line-clamp-2"
                              style={{ color: 'var(--qrm-muted)' }}
                            >
                              {item.description}
                            </p>
                          )}

                          {hasExtras && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-bold pt-0.5"
                              style={{ color: 'var(--qrm-accent-text)' }}
                            >
                              <SlidersHorizontal className="w-3 h-3" />
                              {hasVariants ? 'Choose size' : 'Customisable'}
                              {hasAddons ? ' & add-ons' : ''}
                            </span>
                          )}
                        </button>

                        {/* Right Column: Photo + Overlapping ADD Button OR Clean Right Button when no photo */}
                        {hasImage ? (
                          <div className="relative shrink-0 w-28 pb-3.5">
                            <button
                              type="button"
                              onClick={() => setViewingItem(item)}
                              className="block w-28 h-24 rounded-2xl overflow-hidden cursor-pointer"
                              style={{
                                background: 'var(--qrm-surface-soft)',
                                border: '1px solid var(--qrm-border)',
                              }}
                            >
                              <img
                                src={resolveAssetUrl(item.image)}
                                alt={item.name}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                            </button>

                            <div className="absolute left-1/2 -translate-x-1/2 bottom-0 w-24">
                              {qty > 0 ? (
                                <div className="qrm-stepper h-9 rounded-xl flex items-center justify-between px-1">
                                  <button
                                    type="button"
                                    onClick={() => decrementItem(item._id)}
                                    aria-label={`Remove one ${item.name}`}
                                    className="w-7 h-8 flex items-center justify-center cursor-pointer"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="text-sm font-extrabold tabular-nums">{qty}</span>
                                  <button
                                    type="button"
                                    onClick={() => handlePlus(item)}
                                    aria-label={`Add one ${item.name}`}
                                    className="w-7 h-8 flex items-center justify-center cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleAdd(item)}
                                  disabled={!orderingEnabled}
                                  className="qrm-btn-add qrm-focus h-9 w-full rounded-xl font-extrabold text-xs flex items-center justify-center gap-1"
                                >
                                  <Plus className="w-3.5 h-3.5" /> ADD
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="shrink-0 w-24">
                            {qty > 0 ? (
                              <div className="qrm-stepper h-10 rounded-xl flex items-center justify-between px-1">
                                <button
                                  type="button"
                                  onClick={() => decrementItem(item._id)}
                                  aria-label={`Remove one ${item.name}`}
                                  className="w-7 h-9 flex items-center justify-center cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-sm font-extrabold tabular-nums">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => handlePlus(item)}
                                  aria-label={`Add one ${item.name}`}
                                  className="w-7 h-9 flex items-center justify-center cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAdd(item)}
                                disabled={!orderingEnabled}
                                className="qrm-btn-add qrm-focus h-10 w-full rounded-xl font-extrabold text-xs flex items-center justify-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" /> ADD
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Floating Quick-Jump Menu FAB */}
      {groupedSections.length > 1 && (
        <button
          type="button"
          onClick={() => setMenuSheetOpen(true)}
          className={`qrm-fab qrm-focus fixed right-4 z-30 inline-flex items-center gap-2 px-4 min-h-[44px] rounded-full text-xs font-extrabold ${
            cartCount > 0 ? 'bottom-24' : 'bottom-6'
          }`}
        >
          <List className="w-4 h-4" /> Menu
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
                className="qrm-cart-bar qrm-focus w-full min-h-[56px] px-5 rounded-2xl font-extrabold text-sm flex items-center justify-between"
              >
                <span className="flex items-center gap-2.5">
                  <ShoppingBag className="w-5 h-5" />
                  <span>
                    {cartCount} item{cartCount > 1 ? 's' : ''}
                  </span>
                  <span className="opacity-65">·</span>
                  <span className="tabular-nums">{formatMoney(estimatedTotal, sym)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  View Order <ArrowRight className="w-4 h-4" />
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dish Detail Bottom Sheet */}
      <QrSheet
        open={Boolean(viewingItem)}
        onClose={() => setViewingItem(null)}
        title={viewingItem?.name || ''}
        subtitle={
          viewingItem
            ? `${formatMoney(lowestPrice(viewingItem), sym)}${viewingItem.variants?.length ? ' onwards' : ''}`
            : ''
        }
        size="sm"
      >
        {viewingItem && (
          <div className="space-y-4">
            {viewingItem.image && (
              <img
                src={resolveAssetUrl(viewingItem.image)}
                alt={viewingItem.name}
                className="w-full h-56 object-cover rounded-2xl"
                style={{ border: '1px solid var(--qrm-border)' }}
              />
            )}
            <div className="flex items-center gap-2.5 flex-wrap">
              <FoodBadge foodType={viewingItem.foodType} showLabel />
              {viewingItem.isPopular && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full"
                  style={{
                    background: 'var(--qrm-offer-bg)',
                    color: 'var(--qrm-offer-ink)',
                    border: '1px solid var(--qrm-offer-border)',
                  }}
                >
                  <Flame className="w-3 h-3" /> Bestseller
                </span>
              )}
            </div>
            {viewingItem.description ? (
              <p className="text-sm leading-relaxed" style={{ color: 'var(--qrm-ink-secondary)' }}>
                {viewingItem.description}
              </p>
            ) : (
              <p className="text-sm" style={{ color: 'var(--qrm-muted)' }}>
                Freshly prepared at {restaurant.name}.
              </p>
            )}
            <button
              type="button"
              disabled={!orderingEnabled}
              onClick={() => {
                if ((viewingItem.variants?.length || 0) > 0 || (viewingItem.addons?.length || 0) > 0) {
                  openOptions(viewingItem);
                } else {
                  addToCart(viewingItem);
                }
              }}
              className="qrm-btn-accent qrm-focus w-full min-h-[48px] rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2"
            >
              {(viewingItem.variants?.length || 0) > 0 || (viewingItem.addons?.length || 0) > 0
                ? 'Choose Options & Add'
                : `Add to Order · ${formatMoney(viewingItem.price, sym)}`}
            </button>
          </div>
        )}
      </QrSheet>

      {/* Quick Category Jump Sheet */}
      <QrSheet
        open={menuSheetOpen}
        onClose={() => setMenuSheetOpen(false)}
        title="Jump to category"
        subtitle="Tap a section to scroll right there"
        size="sm"
      >
        <div className="space-y-2">
          {groupedSections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => jumpToCategory(sec.id)}
              className="qrm-btn-soft qrm-focus w-full min-h-[48px] px-4 rounded-2xl flex items-center justify-between text-sm font-bold"
            >
              <span>{sec.name}</span>
              <span
                className="text-xs font-extrabold tabular-nums px-2.5 py-0.5 rounded-full"
                style={{
                  background: 'var(--qrm-surface)',
                  color: 'var(--qrm-muted)',
                  border: '1px solid var(--qrm-border)',
                }}
              >
                {sec.items.length}
              </span>
            </button>
          ))}
        </div>
      </QrSheet>

      {/* Customise Size & Add-ons Sheet */}
      <QrSheet
        open={Boolean(customizing)}
        onClose={() => setCustomizing(null)}
        title={customizing?.name || ''}
        subtitle="Select your preferred size or extras"
        size="sm"
      >
        {customizing && (
          <div className="space-y-5">
            {customizing.variants?.length > 0 && (
              <div className="space-y-2.5">
                <p
                  className="text-xs font-extrabold uppercase tracking-wider"
                  style={{ color: 'var(--qrm-muted)' }}
                >
                  Size / Option
                </p>
                <div className="space-y-2">
                  {sizeOptions(customizing).map((v) => {
                    const active = selectedVariant === v.value;
                    return (
                      <label
                        key={v.label}
                        className={`qrm-option min-h-[48px] flex items-center justify-between p-3.5 rounded-2xl ${
                          active ? 'qrm-option-active' : ''
                        }`}
                      >
                        <span className="flex items-center gap-3 text-sm font-bold">
                          <input
                            type="radio"
                            checked={active}
                            onChange={() => setSelectedVariant(v.value)}
                            className="w-4 h-4 accent-current"
                            style={{ accentColor: 'var(--qrm-accent)' }}
                          />
                          <span>{v.label}</span>
                        </span>
                        <span
                          className="text-sm font-extrabold tabular-nums"
                          style={{ color: active ? 'var(--qrm-accent-text)' : 'var(--qrm-ink)' }}
                        >
                          {formatMoney(v.price, sym)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {customizing.addons?.length > 0 && (
              <div className="space-y-2.5">
                <p
                  className="text-xs font-extrabold uppercase tracking-wider"
                  style={{ color: 'var(--qrm-muted)' }}
                >
                  Extra Add-ons (optional)
                </p>
                <div className="space-y-2">
                  {customizing.addons.map((a) => {
                    const checked = selectedAddons.some((x) => x.name === a.name);
                    return (
                      <label
                        key={a.name}
                        className={`qrm-option min-h-[48px] flex items-center justify-between p-3.5 rounded-2xl ${
                          checked ? 'qrm-option-active' : ''
                        }`}
                      >
                        <span className="flex items-center gap-3 text-sm font-bold">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedAddons((prev) =>
                                checked ? prev.filter((x) => x.name !== a.name) : [...prev, a]
                              )
                            }
                            className="w-4 h-4"
                            style={{ accentColor: 'var(--qrm-accent)' }}
                          />
                          <span>{a.name}</span>
                        </span>
                        <span
                          className="text-xs font-extrabold tabular-nums"
                          style={{ color: checked ? 'var(--qrm-accent-text)' : 'var(--qrm-ink-secondary)' }}
                        >
                          +{formatMoney(a.price, sym)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => addToCart(customizing, selectedVariant, selectedAddons)}
              className="qrm-btn-accent qrm-focus w-full min-h-[50px] rounded-2xl font-extrabold text-sm tabular-nums"
            >
              Add to Order · {formatMoney(customizingPrice, sym)}
            </button>
          </div>
        )}
      </QrSheet>

      {/* भूख मीटर Combo Picker Sheet */}
      <QrSheet
        open={comboOpen}
        onClose={() => setComboOpen(false)}
        title="भूख मीटर"
        subtitle="Budget is per person, before tax"
        size="sm"
      >
        <div className="space-y-4">
          {[
            ['people', 'People', [[1, '1'], [2, '2'], [4, '4'], [6, '6']]],
            ['budgetPerHead', 'Budget each', [[150, `${sym}150`], [250, `${sym}250`], [500, `${sym}500`]]],
            ['vegOnly', 'Food preference', [[true, 'Veg only'], [false, 'Anything']]],
          ].map(([field, label, options]) => (
            <div key={field} className="space-y-2">
              <p
                className="text-xs font-extrabold uppercase tracking-wider"
                style={{ color: 'var(--qrm-muted)' }}
              >
                {label}
              </p>
              <div className="flex gap-2">
                {options.map(([value, text]) => {
                  const active = comboPrefs[field] === value;
                  return (
                    <button
                      key={text}
                      type="button"
                      onClick={() => suggestCombo({ ...comboPrefs, [field]: value })}
                      className={`qrm-chip qrm-focus flex-1 min-h-[42px] rounded-xl text-sm font-bold ${
                        active ? 'qrm-chip-active' : ''
                      }`}
                    >
                      {text}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {combo && combo.length === 0 && (
            <div className="qrm-card-soft rounded-2xl p-4 text-sm font-medium text-center" style={{ color: 'var(--qrm-muted)' }}>
              Nothing fits this budget right now. Try selecting a higher budget.
            </div>
          )}

          {combo && combo.length > 0 && (
            <div className="space-y-3 pt-1">
              <ul className="qrm-card-soft rounded-2xl p-3.5 space-y-2">
                {combo.map((c) => (
                  <li key={c.item._id} className="flex items-center justify-between gap-2 text-sm font-bold">
                    <span className="truncate" style={{ color: 'var(--qrm-ink)' }}>
                      {c.item.name}
                      {c.variantName ? ` (${c.variantName})` : ''}
                    </span>
                    <span className="tabular-nums shrink-0" style={{ color: 'var(--qrm-accent-text)' }}>
                      {formatMoney(c.price, sym)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => suggestCombo()}
                  className="qrm-btn-soft qrm-focus flex-1 min-h-[48px] rounded-2xl text-sm font-extrabold"
                >
                  Shuffle
                </button>
                <button
                  type="button"
                  onClick={addCombo}
                  disabled={!orderingEnabled}
                  className="qrm-btn-accent qrm-focus flex-[1.5] min-h-[48px] rounded-2xl text-sm font-extrabold tabular-nums"
                >
                  Add all · {formatMoney(combo.reduce((acc, c) => acc + c.price, 0), sym)}
                </button>
              </div>
            </div>
          )}
        </div>
      </QrSheet>

      {/* Cart & Checkout Sheet */}
      <QrSheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title="Confirm Your Order"
        subtitle={table ? `Table ${table.tableNumber} · Goes straight to the kitchen` : 'Send order to kitchen'}
        size="md"
      >
        <form onSubmit={handlePlaceOrder} className="space-y-4">
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {cart.map((c) => (
              <div
                key={c.key}
                className="qrm-card-soft flex items-center justify-between gap-3 p-3.5 rounded-2xl"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold truncate" style={{ color: 'var(--qrm-ink)' }}>
                    {c.name}
                    {c.variantName ? ` (${c.variantName})` : ''}
                  </p>
                  {c.addons.length > 0 && (
                    <p
                      className="text-[11px] font-bold truncate mt-0.5"
                      style={{ color: 'var(--qrm-accent-text)' }}
                    >
                      + {c.addons.map((a) => a.name).join(', ')}
                    </p>
                  )}
                  <p
                    className="text-xs font-extrabold mt-1 tabular-nums"
                    style={{ color: 'var(--qrm-ink-secondary)' }}
                  >
                    {formatMoney((c.unitPrice + c.addonsTotal) * c.quantity, sym)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateQty(c.key, -1)}
                    aria-label={`Remove one ${c.name}`}
                    className="qrm-btn-soft qrm-focus w-9 h-9 rounded-xl flex items-center justify-center"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span
                    className="w-6 text-center text-sm font-extrabold tabular-nums"
                    style={{ color: 'var(--qrm-ink)' }}
                  >
                    {c.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQty(c.key, 1)}
                    aria-label={`Add one ${c.name}`}
                    className="qrm-btn-accent qrm-focus w-9 h-9 rounded-xl flex items-center justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* 1-Tap Kitchen Preference Chips */}
          <div className="space-y-2">
            <label
              className="block text-xs font-extrabold uppercase tracking-wider"
              style={{ color: 'var(--qrm-muted)' }}
            >
              Kitchen Note (optional)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {NOTE_CHIPS.map((chip) => {
                const active = notes
                  .split(',')
                  .map((p) => p.trim())
                  .includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => toggleNoteChip(chip)}
                    className={`qrm-chip qrm-focus px-3 py-1.5 rounded-full text-xs font-bold ${
                      active ? 'qrm-chip-active' : ''
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
            <input
              className="qrm-input"
              placeholder="Or type a custom note (e.g., extra ketchup)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                className="block text-xs font-extrabold uppercase tracking-wider mb-1.5"
                style={{ color: 'var(--qrm-muted)' }}
              >
                Your Name (optional)
              </label>
              <input
                className="qrm-input"
                placeholder="e.g., Kabir"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>
            <div>
              <label
                className="block text-xs font-extrabold uppercase tracking-wider mb-1.5"
                style={{ color: 'var(--qrm-muted)' }}
              >
                Phone (optional)
              </label>
              <input
                className="qrm-input"
                placeholder="Mobile number"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="qrm-card-soft rounded-2xl p-4 space-y-2 text-sm">
            <div className="flex justify-between" style={{ color: 'var(--qrm-ink-secondary)' }}>
              <span className="font-medium">Subtotal</span>
              <span className="font-extrabold tabular-nums">{formatMoney(cartSubtotal, sym)}</span>
            </div>
            {estimatedTax > 0 && (
              <div className="flex justify-between" style={{ color: 'var(--qrm-ink-secondary)' }}>
                <span className="font-medium">
                  {restaurant.taxLabel || 'GST'} ({restaurant.taxRate}%)
                </span>
                <span className="font-extrabold tabular-nums">{formatMoney(estimatedTax, sym)}</span>
              </div>
            )}
            <div
              className="flex justify-between text-lg font-extrabold pt-2"
              style={{
                borderTop: '1px solid var(--qrm-border)',
                color: 'var(--qrm-ink)',
              }}
            >
              <span>Total</span>
              <span className="tabular-nums" style={{ color: 'var(--qrm-accent-text)' }}>
                {formatMoney(estimatedTotal, sym)}
              </span>
            </div>
          </div>

          {restaurant.locationRequired && (
            <p className="text-xs text-center font-medium" style={{ color: 'var(--qrm-muted)' }}>
              Your phone may ask for location to confirm you are at the restaurant.
            </p>
          )}

          <button
            type="submit"
            disabled={placing || !orderingEnabled}
            className="qrm-btn-accent qrm-focus w-full min-h-[52px] rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg tabular-nums"
          >
            <CheckCircle2 className="w-5 h-5" />
            {placing ? 'Sending to kitchen...' : `Place Order · ${formatMoney(estimatedTotal, sym)}`}
          </button>
        </form>
      </QrSheet>
    </div>
  );
}

export default QrMenuPage;
