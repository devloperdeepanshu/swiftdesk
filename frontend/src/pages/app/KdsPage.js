import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Clock, CheckCircle2, Flame, BellRing, Lock } from 'lucide-react';
import api from '../../services/api';
import { getCached, setCached } from '../../utils/pageCache';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import EmptyState from '../../components/common/EmptyState';
import { formatTimeAgo, getOrderTypeLabel } from '../../utils/format';
import { CardsSkeleton } from '../../components/common/Skeletons';
import StationLogo from '../../components/common/StationLogo';

function KdsPage() {
  const { socket } = useSocket();
  const toast = useToast();
  const [orders, setOrders] = useState(() => getCached('kds:orders') || []);
  const [loading, setLoading] = useState(() => !getCached('kds:orders'));
  const [lockedMessage, setLockedMessage] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadOrders = useCallback(async () => {
    try {
      const res = await api.get('/orders/kds');
      const rows = res.data.data || [];
      setOrders(rows);
      setCached('kds:orders', rows);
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

  const lanes = [
    { title: 'New Orders', emoji: '🔔', statuses: ['pending', 'accepted'], bar: 'border-t-amber-500', empty: 'No new orders' },
    { title: 'Preparing', emoji: '🍳', statuses: ['preparing'], bar: 'border-t-blue-600', empty: 'Nothing on the stove' },
    { title: 'Ready', emoji: '✅', statuses: ['ready'], bar: 'border-t-emerald-600', empty: 'Nothing waiting' },
  ];

  const renderTicket = (order) => {
    const shortCode = String(order.orderNumber || '').split('-').pop();
    const waiting = order.status === 'pending' || order.status === 'accepted';
    return (
      <motion.article
        key={order._id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="sd-panel overflow-hidden"
      >
        <header className="px-4 py-3 flex items-start justify-between gap-3 border-b border-slate-100">
          <div className="min-w-0">
            <h3 className="text-2xl font-bold tracking-tight truncate">
              {order.tableNumber ? `Table ${order.tableNumber}` : getOrderTypeLabel(order.orderType)}
            </h3>
            <p className="text-sm text-slate-500">
              {getOrderTypeLabel(order.orderType)}
              {shortCode ? ` · #${shortCode}` : ''}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-slate-700 shrink-0">
            <Clock className="w-4 h-4" /> {formatTimeAgo(order.createdAt)}
          </span>
        </header>

        <ul className="px-4 py-3 space-y-2.5">
          {(order.items || []).map((item, idx) => (
            <li key={idx} className="flex gap-3">
              <span className="w-10 shrink-0 text-xl font-bold text-slate-900 tabular-nums">{item.quantity}×</span>
              <div className="min-w-0">
                <p className="text-lg font-semibold leading-snug text-slate-900">
                  {item.name}
                  {item.variantName ? <span className="text-blue-700"> ({item.variantName})</span> : ''}
                </p>
                {item.addons?.length > 0 && <p className="text-sm font-medium text-emerald-700">+ {item.addons.map((a) => a.name).join(', ')}</p>}
                {item.notes && <p className="text-sm font-semibold text-amber-800">{item.notes}</p>}
              </div>
            </li>
          ))}
        </ul>

        {order.notes && (
          <p className="mx-4 mb-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-sm font-semibold text-amber-900">Note: {order.notes}</p>
        )}

        <div className="px-4 pb-4">
          {waiting && (
            <button type="button" disabled={busyId === order._id} onClick={() => changeStatus(order._id, 'preparing')} className="sd-btn-primary w-full !py-3.5 !text-base">
              <Flame className="w-5 h-5" /> Start preparing
            </button>
          )}
          {order.status === 'preparing' && (
            <button type="button" disabled={busyId === order._id} onClick={() => changeStatus(order._id, 'ready')} className="w-full py-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-base flex items-center justify-center gap-2 disabled:opacity-50">
              <BellRing className="w-5 h-5" /> Mark ready
            </button>
          )}
          {order.status === 'ready' && (
            <p className="py-2.5 rounded-lg bg-emerald-50 text-sm font-semibold text-emerald-800 flex items-center justify-center gap-2">
              <CheckCircle2 className="w-5 h-5" /> Ready to serve
            </p>
          )}
        </div>
      </motion.article>
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2.5"><StationLogo name="kitchen" />Kitchen Display</h1>
        <p className="text-sm text-slate-500">New orders appear here automatically, oldest first.</p>
      </div>

      {loading ? (
        <CardsSkeleton variant="order" count={3} className="grid md:grid-cols-3 gap-4" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          {lanes.map((lane) => {
            const list = orders
              .filter((o) => lane.statuses.includes(o.status))
              .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
            return (
              <section key={lane.title} className={`rounded-2xl bg-white/60 border border-slate-200 border-t-4 ${lane.bar} p-2.5 space-y-2.5`}>
                <h2 className="flex items-center justify-between px-1.5 py-1 text-base font-semibold">
                  <span><span aria-hidden="true">{lane.emoji}</span> {lane.title}</span>
                  <span className="min-w-[2rem] text-center rounded-md bg-white border border-slate-200 px-2 py-0.5 tabular-nums">{list.length}</span>
                </h2>
                <AnimatePresence initial={false}>{list.map(renderTicket)}</AnimatePresence>
                {list.length === 0 && <p className="py-8 text-center text-sm text-slate-500">{lane.empty}</p>}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default KdsPage;
