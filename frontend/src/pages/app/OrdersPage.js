import React, { useCallback, useEffect, useState } from 'react';
import { Search, Receipt, CreditCard, ShoppingBag, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import ReceiptModal from '../../components/pos/ReceiptModal';
import { formatDateTime, formatMoney, getOrderTypeLabel } from '../../utils/format';

const NEXT_STATUS = {
  pending: 'accepted',
  accepted: 'preparing',
  preparing: 'ready',
  ready: 'completed',
};

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'pending', label: 'Pending' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

const COLS = 'grid-cols-[1.1fr_1fr_1.5fr_.7fr_.7fr_.7fr_1.4fr] gap-x-4';
// Spelled out so Tailwind can see the class names.
const XL_COLS = 'xl:grid-cols-[1.1fr_1fr_1.5fr_.7fr_.7fr_.7fr_1.4fr]';

function OrdersPage() {
  const { restaurant, user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();
  const sym = restaurant?.currencySymbol || '₹';

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [receiptOrder, setReceiptOrder] = useState(null);
  const [payingOrder, setPayingOrder] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [completeOnPay, setCompleteOnPay] = useState(true);
  const [busyId, setBusyId] = useState('');

  const loadOrders = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (typeFilter !== 'all') params.set('orderType', typeFilter);
      if (search.trim()) params.set('search', search.trim());
      params.set('limit', '60');
      const res = await api.get(`/orders?${params.toString()}`);
      setOrders(res.data.data || []);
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
    if (!socket) return undefined;
    const onNew = () => loadOrders();
    const onUpd = (updated) => {
      setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
    };
    socket.on('order:new', onNew);
    // Events missed while disconnected are recovered by reloading after every re-join.
    socket.on('joined:restaurant', loadOrders);
    socket.on('order:updated', onUpd);
    return () => {
      socket.off('order:new', onNew);
      socket.off('joined:restaurant', loadOrders);
      socket.off('order:updated', onUpd);
    };
  }, [socket, loadOrders]);

  async function updateStatus(orderId, status) {
    setBusyId(orderId);
    try {
      const res = await api.patch(`/orders/${orderId}/status`, { status });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? res.data.data : o)));
      toast.success(`Order updated to ${status}.`);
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
      setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
      setPayingOrder(null);
      setReceiptOrder(updated);
      toast.success('Payment recorded and bill finalized!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Orders</h1>
          <p className="text-sm text-slate-400">Manage dine-in, takeaway, online and QR orders in real time.</p>
        </div>
        <button type="button" onClick={loadOrders} className="sd-btn-secondary self-start">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {STATUS_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setStatusFilter(t.id)}
            className={`px-3 py-2 -mb-px border-b-2 text-sm whitespace-nowrap ${
              statusFilter === t.id ? 'border-blue-600 text-blue-700 font-semibold' : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input className="sd-input pl-10" placeholder="Search order #, bill #, customer, table..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="sd-input sm:w-44" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Order type">
          <option value="all">All types</option>
          <option value="dine_in">Dine-In</option>
          <option value="takeaway">Takeaway</option>
          <option value="qr">QR Order</option>
          <option value="online">Online</option>
        </select>
      </div>

      {loading ? (
        <div className="sd-panel h-64 animate-pulse" />
      ) : orders.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No orders found" description="Orders placed via POS or table QR codes appear here live." />
      ) : (
        <div className="sd-panel overflow-hidden">
          <div className={`hidden xl:grid ${COLS} px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500`}>
            <span>Order</span><span>Type / Table</span><span>Items</span><span className="text-right">Total</span><span>Payment</span><span>Status</span><span>Actions</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {orders.map((order) => {
              const next = NEXT_STATUS[order.status];
              const canComplete = user?.role !== 'kitchen' || ['accepted', 'preparing', 'ready'].includes(next);
              const accent = order.status === 'pending' ? 'border-l-amber-500' : next ? 'border-l-blue-600' : 'border-l-transparent';
              return (
                <li key={order._id} className={`border-l-4 ${accent} px-4 py-3 grid grid-cols-2 gap-x-4 gap-y-2 items-start ${XL_COLS}`}>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 break-words">{order.orderNumber}</p>
                    <p className="text-xs text-slate-500">{formatDateTime(order.createdAt)}</p>
                  </div>
                  <div className="min-w-0 text-right xl:text-left">
                    <p className="text-sm font-semibold text-slate-900">{order.tableNumber ? `Table ${order.tableNumber}` : getOrderTypeLabel(order.orderType)}</p>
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
                  <p className="text-base xl:text-sm font-semibold text-slate-900 tabular-nums xl:text-right">{formatMoney(order.grandTotal, sym)}</p>
                  <div className="text-right xl:text-left">
                    <StatusBadge status={order.paymentStatus} />
                    {order.paymentMethod !== 'pending' && <p className="text-xs text-slate-500 uppercase mt-0.5">{order.paymentMethod}</p>}
                  </div>
                  <div className="col-span-2 xl:col-span-1"><StatusBadge status={order.status} /></div>
                  <div className="col-span-2 xl:col-span-1 flex flex-wrap gap-1.5">
                    {next && canComplete && (
                      <button type="button" disabled={busyId === order._id} onClick={() => updateStatus(order._id, next)} className="sd-btn-primary !py-1.5 !px-3 !text-xs">
                        Mark {next}
                      </button>
                    )}
                    {order.paymentStatus !== 'paid' && order.status !== 'cancelled' && user?.role !== 'kitchen' && (
                      <button type="button" onClick={() => setPayingOrder(order)} className="sd-btn-secondary !py-1.5 !px-3 !text-xs">
                        <CreditCard className="w-3.5 h-3.5" /> Pay
                      </button>
                    )}
                    <button type="button" onClick={() => setReceiptOrder(order)} className="sd-btn-secondary !py-1.5 !px-2.5 !text-xs" title="View / Print Receipt" aria-label="View receipt">
                      <Receipt className="w-3.5 h-3.5" />
                    </button>
                    {['pending', 'accepted'].includes(order.status) && user?.role !== 'kitchen' && (
                      <button type="button" disabled={busyId === order._id} onClick={() => updateStatus(order._id, 'cancelled')} className="sd-btn-danger !py-1.5 !px-2.5 !text-xs">
                        Cancel
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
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
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input type="checkbox" checked={completeOnPay} onChange={(e) => setCompleteOnPay(e.target.checked)} />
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
