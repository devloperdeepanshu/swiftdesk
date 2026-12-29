import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Check, Clock, ChefHat, BellRing, GlassWater, Receipt, Sparkles, Plus, MapPin, Star } from 'lucide-react';
import api from '../../services/api';
import { createSocket } from '../../services/socket';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import LoadingScreen from '../../components/common/LoadingScreen';
import { useToast } from '../../context/ToastContext';
import { formatDateTime, formatMoney } from '../../utils/format';
import { buildQrThemeVars, resolveQrTheme } from '../../utils/qrTheme';
import { getCurrentLocation } from '../../utils/location';
import ChefCat from '../../components/qr/ChefCat';
import '../../components/qr/qr.css';

const STEPS = [
  { key: 'pending', label: 'Order Received', sub: 'Sent straight to the kitchen', icon: Clock },
  { key: 'accepted', label: 'Accepted by Kitchen', sub: 'Chef has confirmed your order', icon: CheckCircle2 },
  { key: 'preparing', label: 'Cooking Fresh Now', sub: 'Being prepared right now', icon: ChefHat },
  { key: 'ready', label: 'Ready to Serve!', sub: 'On the way to your table', icon: BellRing },
  { key: 'completed', label: 'Served & Completed', sub: 'Hope you enjoyed every bite', icon: Sparkles },
];

const STATUS_LABELS = {
  pending: 'Received',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready!',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

function OrderTrackPage() {
  const { trackingToken } = useParams();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [searchParams] = useSearchParams();
  const menuToken = searchParams.get('m');
  const [ratingMessage, setRatingMessage] = useState('');
  const [busyAssist, setBusyAssist] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(
    () =>
      api
        .get(`/public/track/${trackingToken}`)
        .then((res) => {
          setOrder(res.data.data);
          setError('');
        })
        .catch((err) => setError(err.response?.data?.message || 'Tracking link not found.'))
        .finally(() => setLoading(false)),
    [trackingToken]
  );

  useEffect(() => {
    load();
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  useEffect(() => {
    if (!trackingToken) return undefined;
    const s = createSocket();
    s.on('connect', () => {
      s.emit('join:track', { trackingToken });
      load();
    });
    s.on('order:track_update', (update) => {
      setOrder((prev) => (prev ? { ...prev, ...update } : prev));
    });
    return () => {
      s.emit('leave:track', { trackingToken });
      s.disconnect();
    };
  }, [trackingToken, load]);

  async function rate(rating) {
    try {
      const res = await api.post(`/public/track/${trackingToken}/rate`, { rating });
      setRatingMessage(res.data.message);
      setOrder((prev) => ({ ...prev, rating }));
    } catch (err) {
      setRatingMessage(err.response?.data?.message || 'Could not save your rating.');
    }
  }

  async function requestTableService(type) {
    if (busyAssist) return;
    setBusyAssist(type);
    try {
      const location = order?.restaurant?.locationRequired ? await getCurrentLocation() : undefined;
      const res = await api.post(`/public/track/${trackingToken}/assist`, { type, location });
      if (res.data?.data?.tableRequests) {
        setOrder((prev) => (prev ? { ...prev, tableRequests: res.data.data.tableRequests } : prev));
      }
      toast.success(res.data.message);
    } catch (err) {
      toast.error(err.response?.data?.message || err.locationMessage || 'Please call our staff directly.');
    } finally {
      setBusyAssist('');
    }
  }

  if (loading) return <LoadingScreen label="Checking your order status..." />;

  if (!order) {
    return (
      <div
        className="qrm-root flex flex-col items-center justify-center p-6 text-center"
        style={buildQrThemeVars(null, 'classic')}
      >
        <SwiftDeskLogo size="md" stacked theme="light" />
        <h1 className="qrm-heading text-xl font-extrabold mt-6">Order Not Found</h1>
        <p className="text-sm mt-2 max-w-sm" style={{ color: 'var(--qrm-muted)' }}>
          {error}
        </p>
      </div>
    );
  }

  const themeName = resolveQrTheme(order.restaurant);
  const themeVars = buildQrThemeVars(order.restaurant, themeName);
  const isDarkTheme = themeName === 'luxury';
  const sym = order.restaurant?.currencySymbol || '₹';
  const currentIdx = STEPS.findIndex((s) => s.key === order.status);
  const isCancelled = order.status === 'cancelled';

  return (
    <div className={`qrm-root qrm-theme-${themeName} px-4 py-6 pb-16`} style={themeVars}>
      <div className="max-w-lg mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <SwiftDeskLogo size="xs" theme={isDarkTheme ? 'dark' : 'light'} />
          {menuToken && (
            <Link
              to={`/m/${menuToken}?menu=1`}
              className="qrm-btn-soft qrm-focus px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Order more
            </Link>
          )}
        </div>

        <ChefCat status={order.status} />

        {/* Quick Table Assistance Buttons — right on the tracking screen */}
        {order.tableNumber && !isCancelled && (
          <div className="qrm-card rounded-3xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--qrm-muted)' }}>
                Need anything at Table {order.tableNumber}?
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                ['waiter', 'Call waiter', 'Called!', BellRing],
                ['water', 'Water', 'Sent!', GlassWater],
                ['bill', 'Get bill', 'Bill sent!', Receipt],
              ].map(([type, label, activeLabel, Icon]) => {
                const isActive = (order.tableRequests || []).some((r) => r.type === type);
                const isBusy = busyAssist === type;
                return (
                  <button
                    key={type}
                    type="button"
                    disabled={isBusy}
                    onClick={() => requestTableService(type)}
                    className={`qrm-focus min-h-[48px] px-2 rounded-2xl text-xs font-extrabold flex flex-col items-center justify-center gap-1 ${
                      isActive ? 'qrm-btn-accent' : 'qrm-btn-soft'
                    }`}
                  >
                    {isActive ? <Check className="w-4 h-4 shrink-0" /> : <Icon className="w-4 h-4 shrink-0" />}
                    <span>{isBusy ? 'Sending...' : isActive ? activeLabel : label}</span>
                  </button>
                );
              })}
            </div>
            {(order.tableRequests || []).length > 0 && (
              <p className="text-[11px] font-semibold text-center" style={{ color: 'var(--qrm-accent-text)' }}>
                Staff notified — this clears automatically once served or billed.
              </p>
            )}
          </div>
        )}

        {/* Main Live Progress Card */}
        <div className="qrm-card rounded-3xl p-5 sm:p-6 shadow-[0_8px_28px_rgba(15,23,42,0.06)]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold truncate" style={{ color: 'var(--qrm-muted)' }}>
                {order.restaurant?.name}
              </p>
              <h1 className="qrm-heading text-2xl font-extrabold mt-0.5 flex items-center gap-2">
                {order.tableNumber ? (
                  <>
                    <MapPin className="w-5 h-5 shrink-0" style={{ color: 'var(--qrm-accent-text)' }} />
                    Table {order.tableNumber}
                  </>
                ) : (
                  'Your Order'
                )}
              </h1>
              <p className="text-xs font-semibold mt-1 tabular-nums" style={{ color: 'var(--qrm-muted)' }}>
                Order #{order.orderNumber} · {formatDateTime(order.createdAt)}
              </p>
            </div>

            <span
              className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold shrink-0"
              style={
                isCancelled
                  ? { background: '#FEE2E2', color: '#991B1B', border: '1px solid #FCA5A5' }
                  : {
                      background: 'var(--qrm-accent-soft)',
                      color: 'var(--qrm-accent-text)',
                      border: '1px solid var(--qrm-accent-border)',
                    }
              }
            >
              {STATUS_LABELS[order.status] || order.status}
            </span>
          </div>

          {!isCancelled ? (
            <div className="mt-6 space-y-2.5">
              {STEPS.map((step, idx) => {
                const Icon = step.icon;
                const done = idx < currentIdx;
                const active = idx === currentIdx;
                return (
                  <div
                    key={step.key}
                    className="flex items-center gap-3.5 p-3.5 rounded-2xl transition"
                    style={
                      active
                        ? {
                            background: 'var(--qrm-accent-soft)',
                            border: '1.5px solid var(--qrm-accent)',
                            color: 'var(--qrm-ink)',
                          }
                        : done
                        ? {
                            background: 'var(--qrm-surface-soft)',
                            border: '1px solid var(--qrm-border)',
                            color: 'var(--qrm-ink-secondary)',
                          }
                        : {
                            background: 'transparent',
                            border: '1px dashed var(--qrm-border)',
                            color: 'var(--qrm-muted)',
                            opacity: 0.72,
                          }
                    }
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={
                        active
                          ? { background: 'var(--qrm-accent)', color: 'var(--qrm-accent-ink)' }
                          : done
                          ? { background: 'var(--qrm-surface)', color: 'var(--qrm-accent-text)' }
                          : { background: 'var(--qrm-surface-soft)', color: 'var(--qrm-muted)' }
                      }
                    >
                      <Icon className={`w-4 h-4 ${active ? 'animate-pulse' : ''}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold leading-tight">{step.label}</p>
                      <p className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--qrm-muted)' }}>
                        {step.sub}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              className="mt-5 p-4 rounded-2xl text-sm font-semibold"
              style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B' }}
            >
              This order was cancelled. Please ask our staff for help.
            </div>
          )}
        </div>

        {/* Post-meal Star Rating Card */}
        {order.status === 'completed' && (
          <div className="qrm-card rounded-3xl p-5 text-center space-y-3">
            <p className="qrm-heading text-base font-extrabold">How was your meal?</p>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => {
                const filled = n <= (order.rating || 0);
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={Boolean(order.rating)}
                    onClick={() => rate(n)}
                    aria-label={`Rate ${n} star${n > 1 ? 's' : ''}`}
                    className="qrm-focus w-11 h-11 rounded-2xl flex items-center justify-center transition active:scale-90 cursor-pointer disabled:cursor-default"
                    style={{
                      background: filled ? 'var(--qrm-offer-bg)' : 'var(--qrm-surface-soft)',
                      border: `1.5px solid ${filled ? 'var(--qrm-offer-border)' : 'var(--qrm-border)'}`,
                    }}
                  >
                    <Star
                      className="w-5 h-5"
                      fill={filled ? '#d97706' : 'none'}
                      stroke={filled ? '#d97706' : 'var(--qrm-muted)'}
                    />
                  </button>
                );
              })}
            </div>
            {ratingMessage && (
              <p className="text-xs font-bold" style={{ color: 'var(--qrm-accent-text)' }}>
                {ratingMessage}
              </p>
            )}
          </div>
        )}

        {/* Order Summary Receipt Card */}
        <div className="qrm-card rounded-3xl p-5 space-y-3">
          <h2
            className="text-xs font-extrabold uppercase tracking-wider"
            style={{ color: 'var(--qrm-muted)' }}
          >
            Order Summary
          </h2>
          <div className="space-y-2.5 text-sm">
            {(order.items || []).map((item, idx) => (
              <div key={idx} className="flex justify-between gap-3">
                <span className="font-semibold" style={{ color: 'var(--qrm-ink-secondary)' }}>
                  {item.quantity}× {item.name}
                  {item.variantName ? ` (${item.variantName})` : ''}
                </span>
                <span className="font-extrabold tabular-nums shrink-0" style={{ color: 'var(--qrm-ink)' }}>
                  {formatMoney(item.lineTotal, sym)}
                </span>
              </div>
            ))}
          </div>
          <div
            className="pt-3 flex justify-between text-base font-extrabold"
            style={{ borderTop: '1px solid var(--qrm-border)', color: 'var(--qrm-ink)' }}
          >
            <span>Total</span>
            <span className="tabular-nums" style={{ color: 'var(--qrm-accent-text)' }}>
              {formatMoney(order.grandTotal, sym)}
            </span>
          </div>
        </div>

        {menuToken && (
          <Link
            to={`/m/${menuToken}?menu=1`}
            className="qrm-btn-accent qrm-focus w-full min-h-[50px] rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 shadow-md"
          >
            <Plus className="w-4 h-4" /> Order Something More
          </Link>
        )}
      </div>
    </div>
  );
}

export default OrderTrackPage;
