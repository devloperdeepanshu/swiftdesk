import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChefHat, Clock, CheckCircle2, Flame, BellRing, Lock, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import EmptyState from '../../components/common/EmptyState';
import { formatTimeAgo, getOrderTypeLabel } from '../../utils/format';

function KdsPage() {
  const { socket } = useSocket();
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lockedMessage, setLockedMessage] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadOrders = useCallback(async () => {
    try {
      const res = await api.get('/orders/kds');
      setOrders(res.data.data || []);
      setLockedMessage('');
    } catch (err) {
      if (err.response?.data?.code === 'MODULE_LOCKED') {
        setLockedMessage(err.response.data.message);
      } else {
        toast.error('Failed to load kitchen orders.');
      }
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = (order) => {
      setOrders((prev) => {
        if (prev.some((o) => o._id === order._id)) return prev;
        toast.info(`New order received${order.tableNumber ? ` for Table ${order.tableNumber}` : ''}!`);
        return [...prev, order];
      });
    };
    const onUpdated = (order) => {
      if (['completed', 'cancelled'].includes(order.status)) {
        setOrders((prev) => prev.filter((o) => o._id !== order._id));
      } else {
        setOrders((prev) => {
          const exists = prev.some((o) => o._id === order._id);
          return exists ? prev.map((o) => (o._id === order._id ? order : o)) : [...prev, order];
        });
      }
    };
    socket.on('order:new', onNew);
    // Events missed while disconnected are recovered by reloading after every re-join.
    socket.on('joined:restaurant', loadOrders);
    socket.on('order:updated', onUpdated);
    return () => {
      socket.off('order:new', onNew);
      socket.off('joined:restaurant', loadOrders);
      socket.off('order:updated', onUpdated);
    };
  }, [socket, toast, loadOrders]);

  async function changeStatus(orderId, status) {
    setBusyId(orderId);
    try {
      await api.patch(`/orders/${orderId}/status`, { status });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? { ...o, status } : o)));
      toast.success(`Order marked ${status}!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed.');
    } finally {
      setBusyId('');
    }
  }

  if (lockedMessage) {
    return (
      <EmptyState
        icon={Lock}
        title="Kitchen Screen Locked"
        description={lockedMessage}
        action={
          <Link to="/app/subscription" className="sd-btn-primary">
            Upgrade Plan
          </Link>
        }
      />
    );
  }

  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const cookingCount = orders.filter((o) => o.status === 'preparing' || o.status === 'accepted').length;
  const readyCount = orders.filter((o) => o.status === 'ready').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <ChefHat className="w-6 h-6" />
            </span>
            Kitchen Screen
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">Clear view of which table or takeaway needs cooking right now.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <span className="px-3.5 py-2 rounded-2xl bg-amber-100 text-amber-800 border border-amber-200">
            New: {pendingCount}
          </span>
          <span className="px-3.5 py-2 rounded-2xl bg-blue-100 text-blue-800 border border-blue-200">
            Cooking: {cookingCount}
          </span>
          <span className="px-3.5 py-2 rounded-2xl bg-emerald-100 text-emerald-800 border border-emerald-200">
            Ready: {readyCount}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-3xl h-64 border border-orange-100" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title="All caught up!"
          description="No active orders in the kitchen right now. New orders will appear here automatically."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {orders.map((order) => {
            const isPending = order.status === 'pending';
            const isReady = order.status === 'ready';
            const headerStyle = isPending
              ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white'
              : isReady
              ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white'
              : 'bg-gradient-to-r from-blue-600 to-sky-500 text-white';

            const borderStyle = isPending
              ? 'border-amber-300'
              : isReady
              ? 'border-emerald-300'
              : 'border-blue-300';

            const primaryHeading = order.tableNumber
              ? `Table ${order.tableNumber}`
              : getOrderTypeLabel(order.orderType);

            const HeadingIcon = order.tableNumber ? UtensilsCrossed : ShoppingBag;
            const shortCode = String(order.orderNumber || '').split('-').pop();

            return (
              <div
                key={order._id}
                className={`bg-white rounded-3xl border-2 ${borderStyle} overflow-hidden shadow-[0_8px_24px_rgba(15,23,42,0.06)] flex flex-col justify-between`}
              >
                <div>
                  {/* Big Obvious Top Banner: Table / Order Type FIRST, tiny Order # */}
                  <div className={`px-5 py-4 flex items-center justify-between gap-3 ${headerStyle} sd-keep-white`}>
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold uppercase tracking-wide">
                        {getOrderTypeLabel(order.orderType)}
                        {shortCode ? ` · #${shortCode}` : ''}
                      </span>
                      <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 flex items-center gap-2">
                        <HeadingIcon className="w-6 h-6 shrink-0" />
                        <span className="truncate">{primaryHeading}</span>
                      </h2>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block text-[11px] font-extrabold uppercase bg-white/25 px-2.5 py-1 rounded-xl">
                        {order.status === 'pending'
                          ? 'NEW'
                          : order.status === 'accepted'
                          ? 'ACCEPTED'
                          : order.status === 'preparing'
                          ? 'COOKING'
                          : 'READY'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold mt-1.5 opacity-95">
                        <Clock className="w-3.5 h-3.5" /> {formatTimeAgo(order.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Clean Big Dish List */}
                  <div className="p-5 space-y-3">
                    {(order.items || []).map((item, idx) => (
                      <div key={idx} className="flex items-start gap-3">
                        <span className="min-w-[38px] h-9 px-2 rounded-2xl bg-orange-50 border border-orange-200 text-orange-700 font-extrabold text-base flex items-center justify-center shrink-0">
                          {item.quantity}×
                        </span>
                        <div className="pt-0.5">
                          <p className="text-base font-extrabold text-slate-900 leading-snug">
                            {item.name}
                            {item.variantName ? (
                              <span className="text-blue-600 font-bold"> ({item.variantName})</span>
                            ) : (
                              ''
                            )}
                          </p>
                          {item.addons?.length > 0 && (
                            <p className="text-xs font-semibold text-emerald-700 mt-0.5">
                              + {item.addons.map((a) => a.name).join(', ')}
                            </p>
                          )}
                          {item.notes && (
                            <p className="text-xs font-semibold text-amber-700 italic mt-0.5">{item.notes}</p>
                          )}
                        </div>
                      </div>
                    ))}

                    {order.notes && (
                      <div className="mt-3 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
                        Note: {order.notes}
                      </div>
                    )}
                  </div>
                </div>

                {/* Big Single Friendly Action Button */}
                <div className="px-5 pb-5 pt-2">
                  {order.status === 'pending' && (
                    <button
                      type="button"
                      disabled={busyId === order._id}
                      onClick={() => changeStatus(order._id, 'preparing')}
                      className="w-full py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition active:scale-[0.98] sd-keep-white"
                    >
                      <Flame className="w-5 h-5" /> Accept & Start Cooking
                    </button>
                  )}
                  {order.status === 'accepted' && (
                    <button
                      type="button"
                      disabled={busyId === order._id}
                      onClick={() => changeStatus(order._id, 'preparing')}
                      className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition active:scale-[0.98] sd-keep-white"
                    >
                      <Flame className="w-5 h-5" /> Start Cooking
                    </button>
                  )}
                  {order.status === 'preparing' && (
                    <button
                      type="button"
                      disabled={busyId === order._id}
                      onClick={() => changeStatus(order._id, 'ready')}
                      className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition active:scale-[0.98] sd-keep-white"
                    >
                      <BellRing className="w-5 h-5" /> Mark Ready!
                    </button>
                  )}
                  {order.status === 'ready' && (
                    <div className="py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-center text-sm font-extrabold text-emerald-700 flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-5 h-5" /> Ready to Serve
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default KdsPage;
