import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChefHat, Clock, CheckCircle2, Flame, BellRing, Lock } from 'lucide-react';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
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
        toast.error('Failed to load kitchen queue.');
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
        toast.info(`New kitchen order: ${order.orderNumber}`);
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
    socket.on('order:updated', onUpdated);
    return () => {
      socket.off('order:new', onNew);
      socket.off('order:updated', onUpdated);
    };
  }, [socket, toast]);

  async function changeStatus(orderId, status) {
    setBusyId(orderId);
    try {
      await api.patch(`/orders/${orderId}/status`, { status });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? { ...o, status } : o)));
      toast.success(`Marked ${status}.`);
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
        title="Kitchen Display System Locked"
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
  const preparingCount = orders.filter((o) => o.status === 'preparing' || o.status === 'accepted').length;
  const readyCount = orders.filter((o) => o.status === 'ready').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <ChefHat className="w-6 h-6 text-brand-cyan" /> Kitchen Display System
          </h1>
          <p className="text-sm text-slate-400">Live incoming order tickets synced automatically in real time.</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300">
            {pendingCount} New
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-brand-blue/20 border border-brand-blue/40 text-brand-cyan">
            {preparingCount} Cooking
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-500/40 text-indigo-300">
            {readyCount} Ready
          </span>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="sd-card h-64" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title="Kitchen queue is clear!"
          description="Incoming POS and Table QR orders will pop up automatically on this display."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {orders.map((order) => {
            const borderCls =
              order.status === 'pending'
                ? 'border-amber-500/50 shadow-[0_0_20px_rgba(245,158,11,0.12)]'
                : order.status === 'ready'
                ? 'border-emerald-500/50'
                : 'border-brand-blue/45';
            return (
              <div key={order._id} className={`sd-card p-5 flex flex-col justify-between gap-4 border-2 ${borderCls}`}>
                <div>
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-subtle">
                    <div>
                      <h2 className="text-xl font-extrabold text-white tracking-tight">{order.orderNumber}</h2>
                      <p className="text-xs text-slate-300 font-semibold mt-0.5">
                        {order.tableNumber ? `TABLE ${order.tableNumber}` : getOrderTypeLabel(order.orderType).toUpperCase()}
                      </p>
                    </div>
                    <div className="text-right">
                      <StatusBadge status={order.status} />
                      <p className="text-[11px] text-slate-400 flex items-center justify-end gap-1 mt-1">
                        <Clock className="w-3 h-3" /> {formatTimeAgo(order.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {(order.items || []).map((item, idx) => (
                      <div key={idx} className="flex items-start gap-2.5">
                        <span className="min-w-[28px] h-7 px-1.5 rounded-lg bg-brand-blue/20 text-brand-cyan font-extrabold text-sm flex items-center justify-center">
                          {item.quantity}x
                        </span>
                        <div>
                          <p className="text-sm font-bold text-white leading-tight">
                            {item.name}
                            {item.variantName ? <span className="text-slate-400 font-normal"> ({item.variantName})</span> : ''}
                          </p>
                          {item.addons?.length > 0 && (
                            <p className="text-xs text-sky-300">+ {item.addons.map((a) => a.name).join(', ')}</p>
                          )}
                          {item.notes && <p className="text-xs text-amber-300 italic">{item.notes}</p>}
                        </div>
                      </div>
                    ))}
                  </div>

                  {order.notes && (
                    <div className="mt-3 p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs font-medium text-amber-200">
                      Order Note: {order.notes}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 pt-3 border-t border-subtle">
                  {order.status === 'pending' && (
                    <button
                      type="button"
                      disabled={busyId === order._id}
                      onClick={() => changeStatus(order._id, 'accepted')}
                      className="sd-btn-primary !py-3"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Accept Order
                    </button>
                  )}
                  {(order.status === 'accepted' || order.status === 'pending') && (
                    <button
                      type="button"
                      disabled={busyId === order._id}
                      onClick={() => changeStatus(order._id, 'preparing')}
                      className="sd-btn-secondary !py-3 !border-brand-blue/40 hover:!bg-brand-blue/20"
                    >
                      <Flame className="w-4 h-4 text-amber-400" /> Start Preparing
                    </button>
                  )}
                  {order.status === 'preparing' && (
                    <button
                      type="button"
                      disabled={busyId === order._id}
                      onClick={() => changeStatus(order._id, 'ready')}
                      className="sd-btn-primary !py-3 !from-emerald-600 !to-emerald-500"
                    >
                      <BellRing className="w-4 h-4" /> Mark as Ready
                    </button>
                  )}
                  {order.status === 'ready' && (
                    <div className="text-center py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300">
                      Ready for Pickup / Table Service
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
