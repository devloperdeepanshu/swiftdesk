import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Receipt,
  CreditCard,
  ShoppingBag,
  RefreshCw,
  Clock,
  CheckCircle2,
  ChefHat,
  Flame,
  BellRing,
  QrCode,
  Monitor,
  Globe,
  History,
  Sparkles,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import ReceiptModal from '../../components/pos/ReceiptModal';
import { formatDateTime, formatMoney, formatTimeAgo, getOrderTypeLabel } from '../../utils/format';

const ACTIVE_STATUSES = ['pending', 'accepted', 'preparing', 'ready'];

const NEXT_ACTION = {
  pending: {
    status: 'accepted',
    label: 'Accept Order',
    icon: CheckCircle2,
    btnClass: 'bg-blue-600 hover:bg-blue-700 text-white sd-keep-white',
  },
  accepted: {
    status: 'preparing',
    label: 'Start Preparing',
    icon: Flame,
    btnClass: 'bg-amber-600 hover:bg-amber-700 text-white sd-keep-white',
  },
  preparing: {
    status: 'ready',
    label: 'Mark Ready',
    icon: BellRing,
    btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white sd-keep-white',
  },
  ready: {
    status: 'completed',
    label: 'Complete Order',
    icon: CheckCircle2,
    btnClass: 'bg-slate-900 hover:bg-slate-800 text-white sd-keep-white',
  },
};

const LIVE_FILTERS = [
  { id: 'active', label: 'All Live' },
  { id: 'pending', label: 'New' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
];

const HISTORY_FILTERS = [
  { id: 'completed,cancelled', label: 'All Bills' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

const COLS = 'grid-cols-[1.15fr_1fr_1.6fr_.75fr_.8fr_.75fr_.9fr] gap-x-4';
const XL_COLS = 'xl:grid-cols-[1.15fr_1fr_1.6fr_.75fr_.8fr_.75fr_.9fr]';

function getSourceMeta(order) {
  if (order.source === 'qr_customer' || order.orderType === 'qr') {
    return { label: 'QR Order', icon: QrCode, cls: 'bg-violet-50 text-violet-700 border-violet-200' };
  }
  if (order.source === 'online' || order.orderType === 'online') {
    return { label: 'Online', icon: Globe, cls: 'bg-sky-50 text-sky-700 border-sky-200' };
  }
  return { label: 'Counter', icon: Monitor, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
}

function OrdersPage() {
  const { restaurant, user, subscription } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();
  const sym = restaurant?.currencySymbol || '₹';

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('live');
  const [statusFilter, setStatusFilter] = useState('active');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [liveCount, setLiveCount] = useState(0);
  const [, setTick] = useState(0);

  const [receiptOrder, setReceiptOrder] = useState(null);
  const [payingOrder, setPayingOrder] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [completeOnPay, setCompleteOnPay] = useState(true);
  const [busyId, setBusyId] = useState('');

  const kdsEnabled = subscription?.modulesSnapshot?.kds !== false;

  // Keep elapsed timers fresh every 30s on live orders
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const loadLiveCount = useCallback(async () => {
    try {
      const res = await api.get('/orders?status=active&limit=1');
      setLiveCount(res.data.pagination?.total ?? (res.data.data?.length || 0));
    } catch (e) {
      // ignore badge fetch errors
    }
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      params.set('status', statusFilter);
      if (typeFilter !== 'all') params.set('orderType', typeFilter);
      if (search.trim()) params.set('search', search.trim());
      params.set('limit', '80');
      const res = await api.get(`/orders?${params.toString()}`);
      const list = res.data.data || [];
      setOrders(list);
      if (statusFilter === 'active' && typeFilter === 'all' && !search.trim()) {
        setLiveCount(res.data.pagination?.total ?? list.length);
      }
    } catch (err) {
      toast.error('Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, search, toast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (view !== 'live') {
      loadLiveCount();
    }
  }, [view, loadLiveCount]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = (order) => {
      loadLiveCount();
      // Completed counter bills belong only in Completed Bills, never cluttering Live Orders.
      if (view === 'live' && !ACTIVE_STATUSES.includes(order?.status)) {
        return;
      }
      loadOrders();
    };
    const onUpd = (updated) => {
      loadLiveCount();
      setOrders((prev) => {
        const exists = prev.some((o) => o._id === updated._id);
        const matchesView =
          view === 'live'
            ? statusFilter === 'active'
              ? ACTIVE_STATUSES.includes(updated.status)
              : updated.status === statusFilter
            : statusFilter.split(',').includes(updated.status);
        if (exists) {
          return matchesView
            ? prev.map((o) => (o._id === updated._id ? updated : o))
            : prev.filter((o) => o._id !== updated._id);
        }
        return matchesView ? [updated, ...prev] : prev;
      });
    };
    const onRejoin = () => {
      loadOrders();
      loadLiveCount();
    };
    socket.on('order:new', onNew);
    // Events missed while disconnected are recovered by reloading after every re-join.
    socket.on('joined:restaurant', onRejoin);
    socket.on('order:updated', onUpd);
    return () => {
      socket.off('order:new', onNew);
      socket.off('joined:restaurant', onRejoin);
      socket.off('order:updated', onUpd);
    };
  }, [socket, loadOrders, loadLiveCount, view, statusFilter]);

  function switchView(nextView) {
    setView(nextView);
    setStatusFilter(nextView === 'live' ? 'active' : 'completed,cancelled');
    setLoading(true);
  }

  async function updateStatus(orderId, status) {
    setBusyId(orderId);
    try {
      const res = await api.patch(`/orders/${orderId}/status`, { status });
      const updated = res.data.data;
      setOrders((prev) => {
        const matchesView =
          view === 'live'
            ? statusFilter === 'active'
              ? ACTIVE_STATUSES.includes(updated.status)
              : updated.status === statusFilter
            : statusFilter.split(',').includes(updated.status);
        return matchesView
          ? prev.map((o) => (o._id === orderId ? updated : o))
          : prev.filter((o) => o._id !== orderId);
      });
      loadLiveCount();
      toast.success(
        status === 'completed'
          ? 'Order completed & moved to Completed Bills.'
          : `Order marked ${status}.`
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status update failed.');
    } finally {
      setBusyId('');
    }
  }

  async function handleRecordPayment(e) {
    e.preventDefault();
    if (!payingOrder) return;
    setBusyId(payingOrder._id);
    try {
      const res = await api.post(`/orders/${payingOrder._id}/payment`, {
        paymentMethod,
        completeOrder: completeOnPay,
      });
      const updated = res.data.data.order;
      setOrders((prev) => {
        const matchesView =
          view === 'live'
            ? statusFilter === 'active'
              ? ACTIVE_STATUSES.includes(updated.status)
              : updated.status === statusFilter
            : statusFilter.split(',').includes(updated.status);
        return matchesView
          ? prev.map((o) => (o._id === updated._id ? updated : o))
          : prev.filter((o) => o._id !== updated._id);
      });
      loadLiveCount();
      setPayingOrder(null);
      setReceiptOrder(updated);
      toast.success('Payment recorded and bill finalized!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed.');
    } finally {
      setBusyId('');
    }
  }

  const orderedList = useMemo(() => {
    if (view === 'live') {
      // Pending/newest urgency first while keeping oldest waiting orders clear
      return [...orders].sort((a, b) => {
        const aPending = a.status === 'pending' ? 0 : 1;
        const bPending = b.status === 'pending' ? 0 : 1;
        if (aPending !== bPending) return aPending - bPending;
        return new Date(a.createdAt) - new Date(b.createdAt);
      });
    }
    return orders;
  }, [orders, view]);

  const subTabs = view === 'live' ? LIVE_FILTERS : HISTORY_FILTERS;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            {view === 'live' ? 'Live Orders' : 'Completed Bills'}
          </h1>
          <p className="text-sm text-slate-500">
            {view === 'live'
              ? 'Incoming QR, unpaid and kitchen-sent orders. Counter bills auto-complete cleanly.'
              : 'Read-only history of completed POS counter bills and finished orders.'}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          {kdsEnabled && view === 'live' && (
            <Link to="/app/kds" className="sd-btn-secondary">
              <ChefHat className="w-4 h-4 text-blue-600" /> Kitchen Screen
            </Link>
          )}
          <button type="button" onClick={() => { loadOrders(); loadLiveCount(); }} className="sd-btn-secondary">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </div>

      {/* Primary Split: Live Orders vs Completed Bills */}
      <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 w-full sm:w-auto">
        <button
          type="button"
          onClick={() => switchView('live')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
            view === 'live'
              ? 'bg-white text-blue-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          Live Orders
          <span
            className={`min-w-[1.5rem] px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
              liveCount > 0
                ? 'bg-amber-500 text-white sd-keep-white'
                : 'bg-slate-200 text-slate-600'
            }`}
          >
            {liveCount}
          </span>
        </button>
        <button
          type="button"
          onClick={() => switchView('history')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
            view === 'history'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-4 h-4" />
          Completed Bills
        </button>
      </div>

      {/* Sub-status Filter + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 md:border-b-0">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatusFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition ${
                statusFilter === t.id
                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 flex-1 md:max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className="sd-input pl-9 !py-2 !text-sm"
              placeholder="Search bill #, table, customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="sd-input sm:w-36 !py-2 !text-sm"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Order type"
          >
            <option value="all">All types</option>
            <option value="dine_in">Dine-In</option>
            <option value="takeaway">Takeaway</option>
            <option value="qr">QR Order</option>
            <option value="online">Online</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="sd-panel h-52" />
          ))}
        </div>
      ) : orderedList.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={view === 'live' ? 'No live orders right now' : 'No completed bills yet'}
          description={
            view === 'live'
              ? 'All caught up! Incoming QR orders and unpaid kitchen orders will appear here automatically.'
              : 'Completed counter POS bills and finished orders will show up here for easy receipt reprinting.'
          }
        />
      ) : view === 'live' ? (
        /* Dynamic Live Action Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {orderedList.map((order) => {
            const action = NEXT_ACTION[order.status];
            const ActionIcon = action?.icon;
            const canAct =
              action && (user?.role !== 'kitchen' || ['accepted', 'preparing', 'ready'].includes(action.status));
            const sourceMeta = getSourceMeta(order);
            const SourceIcon = sourceMeta.icon;
            const isPending = order.status === 'pending';
            const shortCode = String(order.orderNumber || '').split('-').pop();
            const topBorder =
              order.status === 'pending'
                ? 'border-t-amber-500'
                : order.status === 'preparing'
                ? 'border-t-blue-600'
                : order.status === 'ready'
                ? 'border-t-emerald-600'
                : 'border-t-slate-400';

            return (
              <article
                key={order._id}
                className={`sd-panel border-t-4 ${topBorder} p-4 flex flex-col justify-between gap-3 ${
                  isPending ? 'ring-1 ring-amber-200 bg-amber-50/20' : ''
                }`}
              >
                <div className="space-y-3">
                  {/* Prominent Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-xl font-bold tracking-tight text-slate-900">
                          {order.tableNumber ? `Table ${order.tableNumber}` : getOrderTypeLabel(order.orderType)}
                        </h3>
                        {isPending && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold uppercase tracking-wide sd-keep-white">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            New
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap mt-1 text-xs text-slate-500">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold ${sourceMeta.cls}`}>
                          <SourceIcon className="w-3 h-3" />
                          {sourceMeta.label}
                        </span>
                        <span className="font-medium">#{shortCode || order.orderNumber}</span>
                        {order.rating ? <span className="font-semibold text-amber-600">{order.rating}★</span> : null}
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <StatusBadge status={order.status} />
                      <p className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 justify-end w-full">
                        <Clock className="w-3.5 h-3.5" />
                        {formatTimeAgo(order.createdAt)}
                      </p>
                    </div>
                  </div>

                  {order.customerName && (
                    <p className="text-xs text-slate-600">
                      Guest: <strong className="text-slate-900">{order.customerName}</strong>
                      {order.customerPhone ? ` · ${order.customerPhone}` : ''}
                    </p>
                  )}

                  {/* Items */}
                  <ul className="pt-2.5 border-t border-slate-100 space-y-1.5">
                    {(order.items || []).map((item, idx) => (
                      <li key={idx} className="flex items-start justify-between gap-2 text-sm">
                        <span className="text-slate-800 leading-snug">
                          <strong className="text-slate-900 tabular-nums mr-1.5">{item.quantity}×</strong>
                          {item.name}
                          {item.variantName ? <span className="text-blue-700 font-medium"> ({item.variantName})</span> : ''}
                          {item.addons?.length > 0 && (
                            <span className="block text-xs text-emerald-700 pl-6">
                              + {item.addons.map((a) => a.name).join(', ')}
                            </span>
                          )}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 tabular-nums shrink-0 pt-0.5">
                          {formatMoney(item.lineTotal, sym)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.notes && (
                    <p className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                      Note: {order.notes}
                    </p>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge
                      status={order.paymentStatus}
                      label={
                        order.paymentMethod !== 'pending'
                          ? `${order.paymentMethod.toUpperCase()} • ${order.paymentStatus}`
                          : order.paymentStatus
                      }
                    />
                    <span className="text-lg font-bold text-slate-900 tabular-nums">
                      {formatMoney(order.grandTotal, sym)}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {canAct && (
                      <button
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => updateStatus(order._id, action.status)}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-bold transition active:scale-[0.98] disabled:opacity-50 ${action.btnClass}`}
                      >
                        <ActionIcon className="w-4 h-4" />
                        {busyId === order._id ? 'Updating...' : action.label}
                      </button>
                    )}

                    {order.paymentStatus !== 'paid' && user?.role !== 'kitchen' && (
                      <button
                        type="button"
                        onClick={() => {
                          setCompleteOnPay(true);
                          setPayingOrder(order);
                        }}
                        className="sd-btn-secondary !py-2 !px-3 !text-xs"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Pay
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setReceiptOrder(order)}
                      className="sd-btn-secondary !py-2 !px-2.5 !text-xs"
                      title="View / Print Receipt"
                      aria-label="View receipt"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                    </button>

                    {['pending', 'accepted'].includes(order.status) && user?.role !== 'kitchen' && (
                      <button
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => updateStatus(order._id, 'cancelled')}
                        className="sd-btn-danger !py-2 !px-2.5 !text-xs"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Completed Bills — Read-Only History */
        <div className="sd-panel overflow-hidden">
          <div className={`hidden xl:grid ${COLS} px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500`}>
            <span>Bill / Order</span>
            <span>Type / Table</span>
            <span>Items</span>
            <span className="text-right">Total</span>
            <span>Payment</span>
            <span>Status</span>
            <span>Receipt</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {orderedList.map((order) => (
              <li
                key={order._id}
                className={`px-4 py-3 grid grid-cols-2 gap-x-4 gap-y-2 items-start ${XL_COLS}`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 break-words">
                    {order.billNumber || order.orderNumber}
                  </p>
                  <p className="text-xs text-slate-500">{formatDateTime(order.createdAt)}</p>
                </div>
                <div className="min-w-0 text-right xl:text-left">
                  <p className="text-sm font-semibold text-slate-900">
                    {order.tableNumber ? `Table ${order.tableNumber}` : getOrderTypeLabel(order.orderType)}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {getOrderTypeLabel(order.orderType)}
                    {order.customerName ? ` · ${order.customerName}` : ''}
                    {order.customerPhone ? ` (${order.customerPhone})` : ''}
                    {order.rating ? ` · ${order.rating}★` : ''}
                  </p>
                </div>
                <div className="col-span-2 xl:col-span-1 min-w-0 text-sm text-slate-700">
                  {(order.items || []).map((item, idx) => (
                    <p key={idx}>
                      {item.quantity}× {item.name}
                      {item.variantName ? ` (${item.variantName})` : ''}
                    </p>
                  ))}
                  {order.notes && <p className="mt-1 text-xs font-semibold text-amber-800">Note: {order.notes}</p>}
                </div>
                <p className="text-base xl:text-sm font-semibold text-slate-900 tabular-nums xl:text-right">
                  {formatMoney(order.grandTotal, sym)}
                </p>
                <div className="text-right xl:text-left">
                  <StatusBadge status={order.paymentStatus} />
                  {order.paymentMethod !== 'pending' && (
                    <p className="text-xs text-slate-500 uppercase mt-0.5">{order.paymentMethod}</p>
                  )}
                </div>
                <div className="col-span-2 xl:col-span-1">
                  <StatusBadge status={order.status} />
                </div>
                <div className="col-span-2 xl:col-span-1 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReceiptOrder(order)}
                    className="sd-btn-secondary !py-1.5 !px-3 !text-xs"
                  >
                    <Receipt className="w-3.5 h-3.5" /> Receipt
                  </button>
                  {order.paymentStatus !== 'paid' && order.status !== 'cancelled' && user?.role !== 'kitchen' && (
                    <button
                      type="button"
                      onClick={() => {
                        setCompleteOnPay(true);
                        setPayingOrder(order);
                      }}
                      className="sd-btn-primary !py-1.5 !px-3 !text-xs"
                    >
                      <CreditCard className="w-3.5 h-3.5" /> Pay
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Collect Payment Modal */}
      <Modal
        open={Boolean(payingOrder)}
        onClose={() => setPayingOrder(null)}
        title="Collect Payment"
        subtitle={payingOrder ? `Order ${payingOrder.orderNumber} — ${formatMoney(payingOrder.grandTotal, sym)}` : ''}
        size="sm"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className="sd-label">Payment Method</label>
            <div className="grid grid-cols-2 gap-2">
              {['cash', 'upi', 'card', 'other'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2.5 rounded-xl border text-xs font-bold uppercase transition ${
                    paymentMethod === m
                      ? 'bg-blue-50 border-blue-600 text-blue-700'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              className="accent-blue-600"
              checked={completeOnPay}
              onChange={(e) => setCompleteOnPay(e.target.checked)}
            />
            Mark order as completed & free table
          </label>
          <button type="submit" disabled={Boolean(busyId)} className="sd-btn-primary w-full">
            Confirm Payment & Print Receipt
          </button>
        </form>
      </Modal>

      <ReceiptModal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        order={receiptOrder}
        restaurant={restaurant}
      />
    </div>
  );
}

export default OrdersPage;
