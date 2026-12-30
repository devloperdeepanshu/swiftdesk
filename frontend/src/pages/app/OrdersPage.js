import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
  Wallet,
  Banknote,
  Smartphone,
  GlassWater,
  X,
  ArrowRight,
  Calendar,
} from 'lucide-react';
import api from '../../services/api';
import { getCached, setCached } from '../../utils/pageCache';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import ReceiptModal from '../../components/pos/ReceiptModal';
import { formatDateTime, formatMoney, formatTimeAgo, getOrderTypeLabel } from '../../utils/format';
import { CardsSkeleton } from '../../components/common/Skeletons';
import StationLogo from '../../components/common/StationLogo';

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
    label: 'Serve & Complete',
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

const PAY_METHODS = [
  { id: 'cash', label: 'Cash', icon: Banknote, cls: 'bg-emerald-50 hover:bg-emerald-600 border-emerald-200 hover:border-emerald-600 text-emerald-800 hover:text-white' },
  { id: 'upi', label: 'UPI', icon: Smartphone, cls: 'bg-blue-50 hover:bg-blue-600 border-blue-200 hover:border-blue-600 text-blue-800 hover:text-white' },
  { id: 'card', label: 'Card', icon: CreditCard, cls: 'bg-violet-50 hover:bg-violet-600 border-violet-200 hover:border-violet-600 text-violet-800 hover:text-white' },
];

const TABLE_REQ_META = {
  bill: { label: 'Bill chahiye · Jaldi jao', icon: Receipt, cls: 'bg-rose-600 text-white border-rose-700 sd-keep-white' },
  waiter: { label: 'Waiter needed', icon: BellRing, cls: 'bg-amber-500 text-white border-amber-600 sd-keep-white' },
  water: { label: 'Water needed', icon: GlassWater, cls: 'bg-sky-600 text-white border-sky-700 sd-keep-white' },
};

function getDayBounds(which = 'today') {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (which === 'yesterday') start.setDate(start.getDate() - 1);
  const end = new Date(start);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function getSourceMeta(order) {
  if (order.source === 'qr_customer' || order.orderType === 'qr') {
    return { label: 'QR Order', icon: QrCode, cls: 'bg-violet-50 text-violet-700 border-violet-200' };
  }
  if (order.source === 'online' || order.orderType === 'online') {
    return { label: 'Online', icon: Globe, cls: 'bg-sky-50 text-sky-700 border-sky-200' };
  }
  return { label: 'Counter', icon: Monitor, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
}

function getCashierStage(order) {
  if (order.status === 'completed') {
    return { label: 'Served · Collect Bill', rank: 0, cls: 'bg-emerald-100 text-emerald-800 border-emerald-300', bar: 'border-t-emerald-600' };
  }
  if (order.status === 'ready') {
    return { label: 'Food Ready', rank: 1, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: 'border-t-emerald-500' };
  }
  if (order.status === 'preparing') {
    return { label: 'Preparing', rank: 2, cls: 'bg-blue-50 text-blue-700 border-blue-200', bar: 'border-t-blue-500' };
  }
  if (order.status === 'accepted') {
    return { label: 'Accepted', rank: 3, cls: 'bg-sky-50 text-sky-700 border-sky-200', bar: 'border-t-sky-500' };
  }
  return { label: 'New Order', rank: 4, cls: 'bg-amber-50 text-amber-800 border-amber-200', bar: 'border-t-amber-500' };
}

function statusParamForView(v) {
  if (v === 'cashier') return 'ready_to_pay';
  if (v === 'history') return 'completed,cancelled';
  return 'active';
}

function OrdersPage() {
  const { restaurant, user, subscription } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const sym = restaurant?.currencySymbol || '₹';

  const canCollectPayment = user?.role !== 'kitchen';
  const kdsEnabled = subscription?.modulesSnapshot?.kds !== false;

  const resolveInitialView = () => {
    const param = searchParams.get('tab');
    if (param === 'cashier' && canCollectPayment) return 'cashier';
    if (param === 'history') return 'history';
    if (param === 'live') return 'live';
    return user?.role === 'cashier' ? 'cashier' : 'live';
  };

  const [view, setView] = useState(resolveInitialView);
  const [statusFilter, setStatusFilter] = useState(() => statusParamForView(resolveInitialView()));
  const [historyDay, setHistoryDay] = useState('today');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [orders, setOrders] = useState(() => {
    const k = `orders:${statusParamForView(resolveInitialView())}:today:all:`;
    return getCached(k)?.orders || [];
  });
  const [loading, setLoading] = useState(() => {
    const k = `orders:${statusParamForView(resolveInitialView())}:today:all:`;
    return !getCached(k);
  });
  const [counts, setCounts] = useState(() => {
    const cachedCounts = getCached('orders:counts');
    return (
      cachedCounts || {
        liveCount: 0,
        readyToPayCount: 0,
        readyToPayTotal: 0,
        inKitchenUnpaidCount: 0,
        unpaidCount: 0,
        unpaidTotal: 0,
      }
    );
  });
  const [, setTick] = useState(0);

  const [receiptOrder, setReceiptOrder] = useState(null);
  const [payingOrder, setPayingOrder] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [completeOnPay, setCompleteOnPay] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [busyMethod, setBusyMethod] = useState('');

  // Keep view synced when user clicks Sidebar links (?tab=cashier vs /app/orders)
  useEffect(() => {
    const param = searchParams.get('tab');
    if (param === 'cashier' && canCollectPayment && view !== 'cashier') {
      setView('cashier');
      setStatusFilter('ready_to_pay');
      setLoading(true);
    } else if (param === 'history' && view !== 'history') {
      setView('history');
      setStatusFilter('completed,cancelled');
      setLoading(true);
    } else if (param === 'live' && view !== 'live') {
      setView('live');
      setStatusFilter('active');
      setLoading(true);
    } else if (!param && user?.role !== 'cashier' && view === 'cashier') {
      setView('live');
      setStatusFilter('active');
      setLoading(true);
    }
  }, [searchParams, canCollectPayment, user?.role, view]);

  // Keep elapsed timers fresh every 30s
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      params.set('status', statusFilter);
      if (typeFilter !== 'all') params.set('orderType', typeFilter);
      if (search.trim()) params.set('search', search.trim());
      if (view === 'history') {
        const { start, end } = getDayBounds(historyDay);
        params.set('from', start.toISOString());
        params.set('to', end.toISOString());
      }
      params.set('limit', '80');
      const res = await api.get(`/orders?${params.toString()}`);
      let rows = res.data.data || [];
      if (view === 'history') {
        const { start, end } = getDayBounds(historyDay);
        rows = rows.filter((o) => {
          const ts = new Date(o.createdAt).getTime();
          return ts >= start.getTime() && ts <= end.getTime();
        });
      }
      setOrders(rows);
      if (res.data.counts) {
        setCounts(res.data.counts);
        setCached('orders:counts', res.data.counts);
      }
      const cacheKey = `orders:${statusFilter}:${view === 'history' ? historyDay : 'today'}:${typeFilter}:${search.trim()}`;
      setCached(cacheKey, { orders: rows });
    } catch (err) {
      toast.error('Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, search, view, historyDay, toast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = () => loadOrders();
    const onUpd = () => loadOrders();
    socket.on('order:new', onNew);
    // Events missed while disconnected are recovered by reloading after every re-join.
    socket.on('joined:restaurant', loadOrders);
    socket.on('order:updated', onUpd);
    socket.on('assist:new', onUpd);
    socket.on('assist:resolved', onUpd);
    socket.on('table:updated', onUpd);
    return () => {
      socket.off('order:new', onNew);
      socket.off('joined:restaurant', loadOrders);
      socket.off('order:updated', onUpd);
      socket.off('assist:new', onUpd);
      socket.off('assist:resolved', onUpd);
      socket.off('table:updated', onUpd);
    };
  }, [socket, loadOrders]);

  async function resolveTableAlert(tableId, type) {
    if (!tableId) return;
    try {
      await api.delete(`/tables/${tableId}/requests/${type}`);
      toast.success('Request marked done.');
      loadOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not clear alert.');
    }
  }

  function switchView(nextView) {
    const nextStatus = statusParamForView(nextView);
    const nextDay = nextView === 'history' ? 'today' : historyDay;
    const cacheKey = `orders:${nextStatus}:${nextView === 'history' ? nextDay : 'today'}:all:`;
    const cached = getCached(cacheKey);
    setView(nextView);
    setStatusFilter(nextStatus);
    if (nextView === 'history') setHistoryDay('today');
    setSearch('');
    setTypeFilter('all');
    if (cached) {
      setOrders(cached.orders || []);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setSearchParams(nextView === 'live' ? {} : { tab: nextView }, { replace: true });
  }

  async function updateStatus(orderId, status) {
    setBusyId(orderId);
    try {
      const res = await api.patch(`/orders/${orderId}/status`, { status });
      const updated = res.data.data;
          toast.success(
        status === 'completed'
          ? updated.paymentStatus === 'paid'
            ? 'Order completed & moved to Paid Bills.'
            : 'Order served! Now showing in Cashier / To Pay.'
          : `Order marked ${status}.`
      );
      loadOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status update failed.');
    } finally {
      setBusyId('');
    }
  }

  // One-tap payment straight from the Cashier card (zero modal!)
  async function handleQuickCollect(order, method) {
    if (busyId) return;
    setBusyId(order._id);
    setBusyMethod(method);
    const shouldComplete = ['ready', 'completed'].includes(order.status);
    try {
      const res = await api.post(`/orders/${order._id}/payment`, {
        paymentMethod: method,
        completeOrder: shouldComplete,
      });
      const updated = res.data.data.order;
      setReceiptOrder(updated);
      toast.success(
        `${formatMoney(updated.grandTotal, sym)} collected via ${method.toUpperCase()}!`
      );
      loadOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed.');
    } finally {
      setBusyId('');
      setBusyMethod('');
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
      setPayingOrder(null);
      setReceiptOrder(updated);
      toast.success('Payment recorded and bill finalized!');
      loadOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed.');
    } finally {
      setBusyId('');
    }
  }

  const orderedList = useMemo(() => {
    if (view === 'live') {
      return [...orders].sort((a, b) => {
        const aPending = a.status === 'pending' ? 0 : 1;
        const bPending = b.status === 'pending' ? 0 : 1;
        if (aPending !== bPending) return aPending - bPending;
        return new Date(a.createdAt) - new Date(b.createdAt);
      });
    }
    if (view === 'cashier') {
      return [...orders].sort((a, b) => {
        const rA = getCashierStage(a).rank;
        const rB = getCashierStage(b).rank;
        if (rA !== rB) return rA - rB;
        return new Date(a.createdAt) - new Date(b.createdAt);
      });
    }
    return orders;
  }, [orders, view]);

  const historySummary = useMemo(() => {
    if (view !== 'history') return { count: 0, paidTotal: 0 };
    const paidRows = orderedList.filter((o) => o.paymentStatus === 'paid' && o.status !== 'cancelled');
    return {
      count: orderedList.length,
      paidTotal: Math.round(paidRows.reduce((s, o) => s + Number(o.grandTotal || 0), 0) * 100) / 100,
    };
  }, [orderedList, view]);

  const subTabs = view === 'live' ? LIVE_FILTERS : view === 'history' ? HISTORY_FILTERS : [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 flex items-center gap-2.5"><StationLogo name={view === 'cashier' ? 'cashier' : 'orders'} />
            {view === 'cashier' ? 'Cashier / To Pay' : view === 'live' ? 'Live Orders' : 'Paid Bills'}
          </h1>
          <p className="text-sm text-slate-500">
            {view === 'cashier'
              ? 'Only served bills appear here by default. Tap Cash, UPI, or Card to collect & free the table.'
              : view === 'live'
              ? 'Incoming QR, unpaid and kitchen-sent orders. Counter bills auto-complete cleanly.'
              : 'Read-only history of paid POS counter bills and finished orders.'}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start flex-wrap">
          {kdsEnabled && view === 'live' && (
            <Link to="/app/kds" className="sd-btn-secondary">
              <ChefHat className="w-4 h-4 text-blue-600" /> Kitchen Screen
            </Link>
          )}
          {canCollectPayment && view === 'cashier' && (
            <Link to="/app/pos" className="sd-btn-primary">
              <CreditCard className="w-4 h-4" /> New POS Bill
            </Link>
          )}
          <button type="button" onClick={loadOrders} className="sd-btn-secondary">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </div>

      {/* To Pay tab badge */}
      <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 w-full sm:w-auto overflow-x-auto">
        <button
          type="button"
          onClick={() => switchView('live')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition ${
            view === 'live' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          Live Orders
          <span
            className={`min-w-[1.5rem] px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
              counts.liveCount > 0 ? 'bg-amber-500 text-white sd-keep-white' : 'bg-slate-200 text-slate-600'
            }`}
          >
            {counts.liveCount}
          </span>
        </button>

        {canCollectPayment && (
          <button
            type="button"
            onClick={() => switchView('cashier')}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition ${
              view === 'cashier' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wallet className="w-4 h-4" />
            To Pay
            <span
              className={`min-w-[1.5rem] px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                counts.unpaidCount > 0 ? 'bg-rose-600 text-white sd-keep-white' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {counts.unpaidCount}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => switchView('history')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition ${
            view === 'history' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-4 h-4" />
          Paid Bills
        </button>
      </div>

      {/* Cashier Live Summary Banner */}
      {view === 'cashier' && (
        <div className="space-y-3">
          <div className="sd-panel p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-50/70 via-white to-blue-50/50 border-emerald-200">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 sd-keep-white">
                <Wallet className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  {statusFilter === 'unpaid_kitchen' ? 'Still in Kitchen (Pay Early)' : 'Ready to Collect'}
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                  {statusFilter === 'unpaid_kitchen' ? (
                    <>
                      {counts.inKitchenUnpaidCount} order{counts.inKitchenUnpaidCount === 1 ? '' : 's'}
                      <span className="ml-2 text-sm font-medium text-slate-500">
                        · not served yet (early payment)
                      </span>
                    </>
                  ) : (
                    <>
                      {formatMoney(counts.readyToPayTotal, sym)}
                      <span className="ml-2 text-sm font-medium text-slate-500">
                        · {counts.readyToPayCount} served bill{counts.readyToPayCount === 1 ? '' : 's'}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className="sd-input pl-9 !py-2 !text-sm"
                placeholder="Find table #, guest, bill..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ready_to_pay');
                setLoading(true);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                statusFilter === 'ready_to_pay'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              Ready to Pay ({counts.readyToPayCount})
            </button>
            {counts.inKitchenUnpaidCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('unpaid_kitchen');
                  setLoading(true);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  statusFilter === 'unpaid_kitchen'
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'
                }`}
              >
                Still in Kitchen ({counts.inKitchenUnpaidCount})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Paid Bills Compact Summary + Today/Yesterday Switch + Reports Link */}
      {view === 'history' && (
        <div className="sd-panel p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-slate-50 via-white to-emerald-50/40">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 sd-keep-white">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                {historyDay === 'today' ? "Today's Bills" : "Yesterday's Bills"}
              </p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums leading-tight">
                {formatMoney(historySummary.paidTotal, sym)}
                <span className="ml-2 text-xs font-semibold text-slate-500">
                  · {historySummary.count} bill{historySummary.count === 1 ? '' : 's'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
              {[
                ['today', 'Today'],
                ['yesterday', 'Yesterday'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setHistoryDay(id);
                    setLoading(true);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    historyDay === id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <Link
              to="/app/reports"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-xs font-bold text-blue-700 transition whitespace-nowrap"
            >
              Older bills in Reports <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* Sub-status Filter + Search (Live & History) */}
      {view !== 'cashier' && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex gap-1 overflow-x-auto">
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
      )}

      {/* Body */}
      {loading ? (
        <CardsSkeleton variant="order" count={3} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" />
      ) : orderedList.length === 0 ? (
        <EmptyState
          icon={view === 'cashier' ? CheckCircle2 : ShoppingBag}
          title={
            view === 'cashier'
              ? statusFilter === 'unpaid_kitchen'
                ? 'No unpaid orders in kitchen'
                : 'No served bills waiting to pay'
              : view === 'live'
              ? 'No live orders right now'
              : historyDay === 'today'
              ? 'No paid bills today yet'
              : 'No paid bills yesterday'
          }
          description={
            view === 'cashier'
              ? statusFilter === 'unpaid_kitchen'
                ? 'Every active order in the kitchen is already paid.'
                : 'Orders move here automatically once marked Serve & Complete in Live Orders.'
              : view === 'live'
              ? 'All caught up! Incoming QR orders and unpaid kitchen orders will appear here automatically.'
              : 'For older bills, use the Older bills in Reports link above.'
          }
        />
      ) : view === 'cashier' ? (
        /* Ultra-Simple, Dynamic Cashier Payment Cards — ONE-TAP Collect */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {orderedList.map((order) => {
            const stage = getCashierStage(order);
            const sourceMeta = getSourceMeta(order);
            const SourceIcon = sourceMeta.icon;
            const shortCode = String(order.orderNumber || '').split('-').pop();
            const isBusy = busyId === order._id;
            const isReadyToClose = ['ready', 'completed'].includes(order.status);

            return (
              <article
                key={order._id}
                className={`sd-panel border-t-4 ${stage.bar} p-5 flex flex-col justify-between gap-4 sd-lift`}
              >
                <div className="space-y-3">
                  {/* Giant Table + Giant Total */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-2xl font-bold tracking-tight text-slate-900 truncate">
                        {order.tableNumber ? `Table ${order.tableNumber}` : getOrderTypeLabel(order.orderType)}
                      </h3>
                      <div className="flex items-center gap-2 flex-wrap mt-1">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${stage.cls}`}>
                          {stage.label}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="w-3.5 h-3.5" />
                          {formatTimeAgo(order.createdAt)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">To Pay</p>
                      <p className="text-2xl font-extrabold text-emerald-700 tabular-nums leading-tight">
                        {formatMoney(order.grandTotal, sym)}
                      </p>
                    </div>
                  </div>

                  {/* Guest / Source meta */}
                  <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold ${sourceMeta.cls}`}>
                      <SourceIcon className="w-3 h-3" />
                      {sourceMeta.label}
                    </span>
                    <span>#{shortCode || order.orderNumber}</span>
                    {order.customerName && (
                      <span className="font-semibold text-slate-700">· {order.customerName}</span>
                    )}
                  </div>

                  {/* Active Table Service Requests (auto-clears on payment!) */}
                  {(order.tableRequests || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {(order.tableRequests || []).map((req) => {
                        const meta = TABLE_REQ_META[req.type];
                        if (!meta) return null;
                        const RIcon = meta.icon;
                        return (
                          <span
                            key={req.type}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold border shadow-sm ${meta.cls}`}
                          >
                            <RIcon className="w-3 h-3 animate-pulse" />
                            <span>{meta.label}</span>
                            {canCollectPayment && order.tableId && (
                              <button
                                type="button"
                                onClick={() => resolveTableAlert(order.tableId, req.type)}
                                aria-label="Mark request done"
                                className="ml-0.5 p-0.5 rounded-full hover:bg-white/25 transition"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Compact Clean Item List */}
                  <ul className="pt-2.5 border-t border-slate-100 space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {(order.items || []).map((item, idx) => (
                      <li key={idx} className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="text-slate-800 truncate">
                          <strong className="text-slate-900 tabular-nums mr-1.5">{item.quantity}×</strong>
                          {item.name}
                          {item.variantName ? ` (${item.variantName})` : ''}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 tabular-nums shrink-0">
                          {formatMoney(item.lineTotal, sym)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* One-Tap Collect Buttons */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    {PAY_METHODS.map((m) => {
                      const MIcon = m.icon;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={Boolean(busyId)}
                          onClick={() => handleQuickCollect(order, m.id)}
                          className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-xl border-2 text-xs font-bold transition active:scale-[0.96] disabled:opacity-50 ${m.cls}`}
                        >
                          <MIcon className="w-5 h-5" />
                          <span>{isBusy && busyMethod === m.id ? 'Saving...' : m.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setReceiptOrder(order)}
                      className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-slate-900 px-2 py-1 rounded-lg hover:bg-slate-100 transition"
                    >
                      <Receipt className="w-3.5 h-3.5" /> View / Print Bill
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('other');
                        setCompleteOnPay(isReadyToClose);
                        setPayingOrder(order);
                      }}
                      className="font-semibold text-slate-500 hover:text-slate-800 px-2 py-1 rounded-lg hover:bg-slate-100 transition"
                    >
                      Other method
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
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

                  {/* Active Table Service Requests (Bill / Waiter / Water) */}
                  {(order.tableRequests || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {(order.tableRequests || []).map((req) => {
                        const meta = TABLE_REQ_META[req.type];
                        if (!meta) return null;
                        const RIcon = meta.icon;
                        return (
                          <span
                            key={req.type}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold border shadow-sm ${meta.cls}`}
                          >
                            <RIcon className="w-3 h-3 animate-pulse" />
                            <span>{meta.label}</span>
                            {canCollectPayment && order.tableId && (
                              <button
                                type="button"
                                onClick={() => resolveTableAlert(order.tableId, req.type)}
                                aria-label="Mark request done"
                                className="ml-0.5 p-0.5 rounded-full hover:bg-white/25 transition"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  )}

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

                    {order.paymentStatus !== 'paid' && canCollectPayment && (
                      <button
                        type="button"
                        onClick={() => {
                          setCompleteOnPay(['ready', 'completed'].includes(order.status));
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

                    {['pending', 'accepted'].includes(order.status) && canCollectPayment && (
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
        /* Paid Bills — Card-Based History (Today by default) */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {orderedList.map((order) => {
            const sourceMeta = getSourceMeta(order);
            const SourceIcon = sourceMeta.icon;
            const isCancelled = order.status === 'cancelled';
            const isPaid = order.paymentStatus === 'paid';
            const topBorder = isCancelled
              ? 'border-t-rose-400'
              : isPaid
              ? 'border-t-emerald-500'
              : 'border-t-amber-500';
            const shortCode = order.billNumber || String(order.orderNumber || '').split('-').pop();

            return (
              <article
                key={order._id}
                className={`sd-panel border-t-4 ${topBorder} p-4 flex flex-col justify-between gap-3 transition hover:shadow-md ${
                  isCancelled ? 'opacity-80' : ''
                }`}
              >
                <div className="space-y-3">
                  {/* Header: Table / Type + Total */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-xl font-bold tracking-tight text-slate-900 truncate">
                        {order.tableNumber ? `Table ${order.tableNumber}` : getOrderTypeLabel(order.orderType)}
                      </h3>
                      <p className="text-xs font-medium text-slate-500 mt-0.5 truncate">
                        {shortCode} · {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-xl font-extrabold tabular-nums leading-tight ${
                          isCancelled ? 'text-slate-400 line-through' : 'text-emerald-700'
                        }`}
                      >
                        {formatMoney(order.grandTotal, sym)}
                      </p>
                      <div className="mt-1">
                        <StatusBadge status={isCancelled ? 'cancelled' : order.status} />
                      </div>
                    </div>
                  </div>

                  {/* Badges Row */}
                  <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold ${sourceMeta.cls}`}>
                      <SourceIcon className="w-3 h-3" />
                      {sourceMeta.label}
                    </span>
                    <StatusBadge
                      status={order.paymentStatus}
                      label={
                        order.paymentMethod && order.paymentMethod !== 'pending'
                          ? `${order.paymentMethod.toUpperCase()} • ${order.paymentStatus}`
                          : order.paymentStatus
                      }
                    />
                    {order.rating ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-700 font-bold">
                        {order.rating}★
                      </span>
                    ) : null}
                  </div>

                  {order.customerName && (
                    <p className="text-xs text-slate-600 truncate">
                      Guest: <strong className="text-slate-900">{order.customerName}</strong>
                      {order.customerPhone ? ` · ${order.customerPhone}` : ''}
                    </p>
                  )}

                  {/* Item Summary */}
                  <ul className="pt-2.5 border-t border-slate-100 space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {(order.items || []).map((item, idx) => (
                      <li key={idx} className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="text-slate-800 truncate">
                          <strong className="text-slate-900 tabular-nums mr-1.5">{item.quantity}×</strong>
                          {item.name}
                          {item.variantName ? ` (${item.variantName})` : ''}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 tabular-nums shrink-0">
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

                {/* Actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReceiptOrder(order)}
                    className="sd-btn-secondary flex-1 !py-2 !px-3 !text-xs"
                  >
                    <Receipt className="w-3.5 h-3.5" /> View / Print Bill
                  </button>
                  {order.paymentStatus !== 'paid' && !isCancelled && canCollectPayment && (
                    <button
                      type="button"
                      onClick={() => {
                        setCompleteOnPay(true);
                        setPayingOrder(order);
                      }}
                      className="sd-btn-primary !py-2 !px-3 !text-xs"
                    >
                      <CreditCard className="w-3.5 h-3.5" /> Pay
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Fallback Payment Modal (for Other method / Live card Pay button) */}
      <Modal
        open={Boolean(payingOrder)}
        onClose={() => setPayingOrder(null)}
        title="Collect Payment"
        subtitle={payingOrder ? `${payingOrder.tableNumber ? `Table ${payingOrder.tableNumber}` : payingOrder.orderNumber} — ${formatMoney(payingOrder.grandTotal, sym)}` : ''}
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
