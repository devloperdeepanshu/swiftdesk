import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, ChefHat, BellRing, Sparkles } from 'lucide-react';
import api from '../../services/api';
import { createSocket } from '../../services/socket';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import LoadingScreen from '../../components/common/LoadingScreen';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDateTime, formatMoney } from '../../utils/format';
import ChefCat from '../../components/qr/ChefCat';
import '../../components/qr/qr.css';

const STEPS = [
  { key: 'pending', label: 'Order Received', icon: Clock },
  { key: 'accepted', label: 'Accepted by Kitchen', icon: CheckCircle2 },
  { key: 'preparing', label: 'Cooking Fresh Now', icon: ChefHat },
  { key: 'ready', label: 'Ready to Serve!', icon: BellRing },
  { key: 'completed', label: 'Completed', icon: Sparkles },
];

function OrderTrackPage() {
  const { trackingToken } = useParams();
  const [order, setOrder] = useState(null);
  const [searchParams] = useSearchParams();
  const menuToken = searchParams.get('m');
  const [ratingMessage, setRatingMessage] = useState('');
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
    // Phones pause sockets when the screen locks, so refresh on return.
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

  if (loading) return <LoadingScreen label="Checking your order status..." />;

  if (!order) {
    return (
      <div className="sd-light min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <SwiftDeskLogo size="md" stacked theme="light" />
        <h1 className="text-xl font-extrabold text-slate-900 mt-6">Order Not Found</h1>
        <p className="text-sm text-slate-500 mt-2">{error}</p>
      </div>
    );
  }

  const sym = order.restaurant?.currencySymbol || '₹';
  const currentIdx = STEPS.findIndex((s) => s.key === order.status);

  return (
    <div className="sd-light min-h-screen px-4 py-8">
      <div className="max-w-lg mx-auto space-y-5">
        <div className="flex justify-center">
          <SwiftDeskLogo size="sm" theme="light" />
        </div>

        <ChefCat status={order.status} />

        {order.status === 'completed' && (
          <div className="bg-white rounded-3xl border border-orange-100 p-4 text-center">
            <p className="text-sm font-extrabold text-slate-900">How was the food?</p>
            <div className="flex justify-center gap-1 mt-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" disabled={Boolean(order.rating)} onClick={() => rate(n)} aria-label={`${n} stars`} className={`text-4xl ${n <= (order.rating || 0) ? 'text-amber-500' : 'text-slate-300'}`}>
                  ★
                </button>
              ))}
            </div>
            {ratingMessage && <p className="text-xs font-bold text-slate-500 mt-1">{ratingMessage}</p>}
          </div>
        )}

        {menuToken && (
          <Link to={`/m/${menuToken}?menu=1`} className="block text-center py-3 rounded-2xl bg-orange-500 text-white sd-keep-white text-sm font-extrabold">
            + Order something more
          </Link>
        )}

        <div className="bg-white rounded-3xl border border-orange-100 p-6 shadow-[0_8px_28px_rgba(15,23,42,0.06)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">{order.restaurant?.name}</p>
              <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                {order.tableNumber ? `Table ${order.tableNumber}` : 'Your Order'}
              </h1>
              <p className="text-xs font-semibold text-slate-400 mt-0.5">#{order.orderNumber}</p>
            </div>
            <StatusBadge status={order.status} />
          </div>

          <p className="text-xs text-slate-400 mt-2">Placed {formatDateTime(order.createdAt)}</p>

          {order.status !== 'cancelled' ? (
            <div className="mt-6 space-y-3">
              {STEPS.map((step, idx) => {
                const Icon = step.icon;
                const done = idx <= currentIdx;
                const active = idx === currentIdx;
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-3.5 p-3.5 rounded-2xl border-2 transition ${
                      active
                        ? 'bg-blue-50 border-blue-500 text-blue-900'
                        : done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-slate-50 border-slate-100 text-slate-400'
                    }`}
                  >
                    <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-blue-600 animate-pulse' : ''}`} />
                    <span className="text-sm font-extrabold">{step.label}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-5 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm font-semibold text-rose-700">
              This order was cancelled. Please ask restaurant staff for help.
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl border border-orange-100 p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">Order Summary</h2>
          <div className="space-y-2 text-sm">
            {(order.items || []).map((item, idx) => (
              <div key={idx} className="flex justify-between gap-2 text-slate-700">
                <span className="font-semibold">
                  {item.quantity}× {item.name}
                  {item.variantName ? ` (${item.variantName})` : ''}
                </span>
                <span className="font-extrabold text-slate-900">{formatMoney(item.lineTotal, sym)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 pt-3 flex justify-between text-base font-extrabold text-slate-900">
            <span>Total</span>
            <span className="text-emerald-600">{formatMoney(order.grandTotal, sym)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OrderTrackPage;
