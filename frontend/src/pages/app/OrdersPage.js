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
          <h1 className="text-2xl font-extrabold text-white">Orders</h1>
          <p className="text-sm text-slate-400">Manage dine-in, takeaway, online and QR orders in real time.</p>
        </div>
        <button type="button" onClick={loadOrders} className="sd-btn-secondary self-start">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="sd-card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className="sd-input pl-10"
            placeholder="Search order #, bill #, customer, table..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="sd-input md:w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="preparing">Preparing</option>
          <option value="ready">Ready</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select className="sd-input md:w-40" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="all">All Types</option>
          <option value="dine_in">Dine-In</option>
          <option value="takeaway">Takeaway</option>
          <option value="qr">QR Order</option>
          <option value="online">Online</option>
        </select>
      </div>

      {loading ? (
        <div className="sd-card h-64 animate-pulse" />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No orders found"
          description="Orders placed via POS or customer Table QR codes will appear here live."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {orders.map((order) => {
            const next = NEXT_STATUS[order.status];
            const canComplete = user?.role !== 'kitchen' || ['accepted', 'preparing', 'ready'].includes(next);
            return (
              <div key={order._id} className="sd-card p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-extrabold text-slate-900">
                        {order.tableNumber ? `Table ${order.tableNumber}` : getOrderTypeLabel(order.orderType)}
                      </h3>
                      <p className="text-[11px] font-semibold text-slate-500">
                        {getOrderTypeLabel(order.orderType)} · #{order.orderNumber}{order.rating ? ` · ${order.rating}★` : ''} · {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>

                  {order.customerName && (
                    <p className="text-xs text-slate-300 mt-2">
                      Customer: <strong className="text-white">{order.customerName}</strong>
                      {order.customerPhone ? ` (${order.customerPhone})` : ''}
                    </p>
                  )}

                  <div className="mt-3 pt-2.5 border-t border-subtle space-y-1">
                    {(order.items || []).map((item, idx) => (
                      <div key={idx} className="flex justify-between text-xs text-slate-300">
                        <span>
                          <strong className="text-white">{item.quantity}x</strong> {item.name}
                          {item.variantName ? ` (${item.variantName})` : ''}
                        </span>
                        <span className="shrink-0">{formatMoney(item.lineTotal, sym)}</span>
                      </div>
                    ))}
                  </div>

                  {order.notes && (
                    <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 mt-2">
                      Note: {order.notes}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-subtle space-y-2.5">
                  <div className="flex items-center justify-between">
                    <StatusBadge
                      status={order.paymentStatus}
                      label={`${order.paymentMethod} • ${order.paymentStatus}`}
                    />
                    <span className="text-lg font-extrabold text-brand-cyan">{formatMoney(order.grandTotal, sym)}</span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {next && canComplete && (
                      <button
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => updateStatus(order._id, next)}
                        className="sd-btn-primary !py-1.5 !px-3 !text-xs flex-1 capitalize"
                      >
                        Mark {next}
                      </button>
                    )}
                    {order.paymentStatus !== 'paid' && order.status !== 'cancelled' && user?.role !== 'kitchen' && (
                      <button
                        type="button"
                        onClick={() => setPayingOrder(order)}
                        className="sd-btn-secondary !py-1.5 !px-3 !text-xs"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Pay
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setReceiptOrder(order)}
                      className="sd-btn-secondary !py-1.5 !px-2.5 !text-xs"
                      title="View / Print Receipt"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                    </button>
                    {['pending', 'accepted'].includes(order.status) && user?.role !== 'kitchen' && (
                      <button
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => updateStatus(order._id, 'cancelled')}
                        className="sd-btn-danger !py-1.5 !px-2.5 !text-xs"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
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
                      ? 'bg-brand-blue/20 border-brand-electric text-white'
                      : 'bg-navy-900 border-subtle text-slate-400'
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
