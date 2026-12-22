import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Clock, ChefHat, BellRing, Sparkles } from 'lucide-react';
import api from '../../services/api';
import { createSocket } from '../../services/socket';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import LoadingScreen from '../../components/common/LoadingScreen';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDateTime, formatMoney } from '../../utils/format';

const STEPS = [
  { key: 'pending', label: 'Order Received', icon: Clock },
  { key: 'accepted', label: 'Accepted', icon: CheckCircle2 },
  { key: 'preparing', label: 'Preparing in Kitchen', icon: ChefHat },
  { key: 'ready', label: 'Ready to Serve', icon: BellRing },
  { key: 'completed', label: 'Completed', icon: Sparkles },
];

function OrderTrackPage() {
  const { trackingToken } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/public/track/${trackingToken}`)
      .then((res) => setOrder(res.data.data))
      .catch((err) => setError(err.response?.data?.message || 'Tracking link not found.'))
      .finally(() => setLoading(false));
  }, [trackingToken]);

  useEffect(() => {
    if (!trackingToken) return undefined;
    const s = createSocket();
    s.on('connect', () => s.emit('join:track', { trackingToken }));
    s.on('order:track_update', (update) => {
      setOrder((prev) => (prev ? { ...prev, ...update } : prev));
    });
    return () => {
      s.emit('leave:track', { trackingToken });
      s.disconnect();
    };
  }, [trackingToken]);

  if (loading) return <LoadingScreen label="Loading live order status..." />;

  if (error || !order) {
    return (
      <div className="min-h-screen bg-navy-950 flex flex-col items-center justify-center p-6 text-center">
        <SwiftDeskLogo size="md" stacked />
        <h1 className="text-xl font-bold text-white mt-6">Order Not Found</h1>
        <p className="text-sm text-slate-400 mt-2">{error}</p>
      </div>
    );
  }

  const sym = order.restaurant?.currencySymbol || '₹';
  const currentIdx = STEPS.findIndex((s) => s.key === order.status);

  return (
    <div className="min-h-screen bg-navy-950 px-4 py-8">
      <div className="max-w-lg mx-auto space-y-5">
        <div className="flex justify-center">
          <SwiftDeskLogo size="sm" />
        </div>

        <div className="sd-card p-6 border-brand-blue/30 shadow-glow">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-400">{order.restaurant?.name}</p>
              <h1 className="text-xl font-extrabold text-white mt-0.5">{order.orderNumber}</h1>
              {order.tableNumber && (
                <p className="text-xs font-semibold text-brand-cyan mt-0.5">Table {order.tableNumber}</p>
              )}
            </div>
            <StatusBadge status={order.status} />
          </div>

          <p className="text-[11px] text-slate-500 mt-2">Placed {formatDateTime(order.createdAt)}</p>

          {order.status !== 'cancelled' ? (
            <div className="mt-6 space-y-3">
              {STEPS.map((step, idx) => {
                const Icon = step.icon;
                const done = idx <= currentIdx;
                const active = idx === currentIdx;
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-3.5 p-3 rounded-xl border transition ${
                      active
                        ? 'bg-brand-blue/15 border-brand-electric text-white'
                        : done
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                        : 'bg-navy-900/60 border-subtle text-slate-500'
                    }`}
                  >
                    <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-brand-cyan animate-pulse' : ''}`} />
                    <span className="text-sm font-semibold">{step.label}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-5 p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200">
              This order was cancelled. Please speak with restaurant staff if you have questions.
            </div>
          )}
        </div>

        <div className="sd-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider">Order Summary</h2>
          <div className="space-y-2 text-sm">
            {(order.items || []).map((item, idx) => (
              <div key={idx} className="flex justify-between gap-2 text-slate-300">
                <span>
                  {item.quantity}x {item.name}
                  {item.variantName ? ` (${item.variantName})` : ''}
                </span>
                <span className="font-semibold text-white">{formatMoney(item.lineTotal, sym)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-subtle pt-3 flex justify-between text-base font-extrabold text-white">
            <span>Total</span>
            <span className="text-brand-cyan">{formatMoney(order.grandTotal, sym)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OrderTrackPage;
