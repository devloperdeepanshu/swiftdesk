import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, IndianRupee, RefreshCw, ShoppingBag, Smartphone } from 'lucide-react';
import api from '../../services/api';
import { getCached, setCached } from '../../utils/pageCache';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import OrderAreaCard from '../../components/dashboard/OrderAreaCard';
import StatusBadge from '../../components/common/StatusBadge';
import { formatMoney, formatTimeAgo, getOrderTypeLabel } from '../../utils/format';

const METHODS = [
  { key: 'cash', label: 'Cash' },
  { key: 'upi', label: 'UPI' },
  { key: 'card', label: 'Card' },
  { key: 'other', label: 'Other' },
];

function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`sd-panel flex flex-col ${className}`}>
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
      <div className="p-5 flex-1">{children}</div>
    </section>
  );
}

const Blank = ({ children }) => <p className="text-sm text-slate-500 py-6 text-center">{children}</p>;

const PanelLink = ({ to, children }) => (
  <Link to={to} className="text-xs font-semibold text-blue-600 hover:underline shrink-0">{children}</Link>
);

function DashboardPage() {
  const { restaurant, user, subscription } = useAuth();
  const { socket } = useSocket();
  const [data, setData] = useState(() => getCached('dashboard:overview') || null);
  const [loading, setLoading] = useState(() => !getCached('dashboard:overview'));
  const [failed, setFailed] = useState(false);
  const sym = restaurant?.currencySymbol || '₹';

  const loadOverview = useCallback(async () => {
    try {
      const res = await api.get('/dashboard/overview');
      if (res.data?.success) {
        setData(res.data.data);
        setCached('dashboard:overview', res.data.data);
        setFailed(false);
      }
    } catch (err) {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!socket) return undefined;
    const events = ['order:new', 'order:updated', 'table:updated', 'joined:restaurant'];
    events.forEach((e) => socket.on(e, loadOverview));
    return () => events.forEach((e) => socket.off(e, loadOverview));
  }, [socket, loadOverview]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => <div key={i} className="sd-panel h-28" />)}
      </div>
    );
  }

  // Never show zeroes for figures that failed to load.
  if (!data) {
    return (
      <div className="sd-panel p-8 text-center">
        <p className="text-sm text-slate-600">We couldn't load your overview.</p>
        <button type="button" onClick={loadOverview} className="sd-btn-secondary mt-3">
          <RefreshCw className="w-4 h-4" /> Try again
        </button>
      </div>
    );
  }

  const { summary, paymentBreakdown = {}, salesSummary = [], popularItems = [], recentOrders = [], recentTransactions = [] } = data;
  const maxSales = Math.max(1, ...salesSummary.map((d) => d.sales || 0));
  const paidToday = METHODS.reduce((sum, m) => sum + (paymentBreakdown[m.key] || 0), 0);
  const freeTables = Math.max(0, summary.totalTables - summary.activeTables);

  const metrics = [
    { label: "Today's revenue", value: formatMoney(summary.todaySales, sym), note: `${formatMoney(summary.weekSales, sym)} in last 7 days`, icon: IndianRupee, tone: 'text-blue-600' },
    { label: 'Total orders today', value: summary.todayOrders, note: summary.cancelledOrders ? `${summary.cancelledOrders} cancelled` : 'No cancellations', icon: ShoppingBag, tone: 'text-slate-500' },
    { label: 'Pending orders', value: summary.pendingOrders, note: 'Not yet completed', icon: Clock, tone: 'text-amber-600' },
    { label: 'Completed orders', value: summary.completedOrders, note: 'Today', icon: CheckCircle2, tone: 'text-emerald-600' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-slate-500">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · Welcome back, {user?.name?.split(' ')[0]}
          </p>
        </div>
        <Link to="/app/tables" className="text-sm text-slate-600 hover:text-slate-900">
          <span className="font-semibold text-slate-900">{summary.activeTables}</span> of {summary.totalTables} tables occupied · {freeTables} free
        </Link>
      </div>

      {failed && <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">Couldn't refresh. Showing the last loaded figures.</p>}

      {(user?.role === 'owner' || user?.role === 'manager') && <OrderAreaCard />}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {metrics.map(({ label, value, note, icon: Icon, tone }, i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, delay: i * 0.04 }} className="sd-panel p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">{label}</p>
              <Icon className={`w-4 h-4 shrink-0 ${tone}`} />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 tabular-nums break-words">{value}</p>
            <p className="mt-1 text-xs text-slate-500">{note}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Sales overview · last 7 days" className="lg:col-span-2" action={<PanelLink to="/app/reports">Open reports</PanelLink>}>
          {summary.weekSales === 0 ? (
            <Blank>No paid bills in the last 7 days.</Blank>
          ) : (
            <div className="flex items-end gap-2 sm:gap-4 h-52">
              {salesSummary.map((day, i) => (
                <div key={day.date} className="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1.5" title={`${day.label}: ${formatMoney(day.sales, sym)}`}>
                  <span className="text-[10px] sm:text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {day.sales > 0 ? <>
                      <span className="hidden sm:inline">{formatMoney(day.sales, sym)}</span>
                      <span className="sm:hidden">{day.sales >= 1000 ? `${(day.sales / 1000).toFixed(1)}k` : Math.round(day.sales)}</span>
                    </> : '–'}
                  </span>
                  <div className={`w-full max-w-[44px] rounded-t-md ${i === salesSummary.length - 1 ? 'bg-blue-600' : 'bg-blue-200'}`} style={{ height: `${Math.max(1, (day.sales / maxSales) * 75)}%` }} />
                  <span className="text-[11px] text-slate-500 truncate max-w-full">{day.label}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Today's payments">
          <div className="space-y-3.5">
            {METHODS.map((m) => {
              const amount = paymentBreakdown[m.key] || 0;
              return (
                <div key={m.key}>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-600">{m.label}</span>
                    <span className="font-semibold text-slate-900 tabular-nums">{formatMoney(amount, sym)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${paidToday ? (amount / paidToday) * 100 : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <Panel title="Recent orders" action={<PanelLink to="/app/orders">View all orders</PanelLink>}>
        {recentOrders.length === 0 ? (
          <Blank>No orders yet. POS and table QR orders appear here.</Blank>
        ) : (
          <ul className="-my-3 divide-y divide-slate-100">
            {recentOrders.map((o) => (
              <li key={o._id} className="py-3 grid grid-cols-[1fr_auto] sm:grid-cols-[1.4fr_1fr_auto_7rem] items-center gap-x-4 gap-y-1">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {o.tableNumber ? `Table ${o.tableNumber}` : getOrderTypeLabel(o.orderType)}
                    <span className="font-normal text-slate-500"> · {o.customerName || 'Walk-in'}</span>
                  </p>
                  <p className="text-xs text-slate-500 truncate">{o.orderNumber} · {formatTimeAgo(o.createdAt)}</p>
                </div>
                <div className="hidden sm:block text-xs text-slate-500 capitalize">{o.paymentStatus === 'paid' ? `Paid · ${o.paymentMethod}` : o.paymentStatus}</div>
                <StatusBadge status={o.status} />
                <p className="text-sm font-semibold text-slate-900 text-right tabular-nums col-start-2 sm:col-start-auto">{formatMoney(o.grandTotal, sym)}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title="Recent transactions">
          {recentTransactions.length === 0 ? (
            <Blank>Payments you record will appear here.</Blank>
          ) : (
            <ul className="-my-2.5 divide-y divide-slate-100">
              {recentTransactions.map((t) => (
                <li key={t._id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-900 truncate">{t.billNumber || t.orderNumber}</p>
                    <p className="text-xs text-slate-500">
                      <span className="uppercase">{t.method}</span> · {formatTimeAgo(t.createdAt)}
                      {t.status === 'refunded' && <span className="text-rose-700"> · Refunded</span>}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-slate-900 tabular-nums">{formatMoney(t.amount, sym)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Best sellers · all time">
          {popularItems.length === 0 ? (
            <Blank>Your popular dishes show here after a few orders.</Blank>
          ) : (
            <ol className="-my-2.5 divide-y divide-slate-100">
              {popularItems.map((item, i) => (
                <li key={item.name} className="py-2.5 flex items-center gap-3">
                  <span className="w-5 text-xs text-slate-400">{i + 1}</span>
                  <span className="flex-1 min-w-0 text-sm text-slate-900 truncate">{item.name}</span>
                  <span className="text-xs text-slate-500">{item.quantity} sold</span>
                  <span className="text-sm font-semibold text-slate-900 tabular-nums w-20 text-right">{formatMoney(item.revenue, sym)}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      {(user?.role === 'owner' || user?.role === 'manager') && (
        <Link
          to={subscription?.modulesSnapshot?.mobileApp ? '/app/mobile-app' : '/app/subscription'}
          className="flex items-center gap-3 text-sm text-slate-600 hover:text-slate-900"
        >
          <Smartphone className="w-4 h-4 text-slate-400" />
          {subscription?.modulesSnapshot?.mobileApp
            ? 'Install your restaurant app on your phone'
            : 'Upgrade to Growth or Pro to install your own branded phone app'}
        </Link>
      )}
    </div>
  );
}

export default DashboardPage;
