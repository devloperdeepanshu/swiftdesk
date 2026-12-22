import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  ShoppingBag,
  Clock,
  CheckCircle2,
  Grid3X3,
  CreditCard,
  UtensilsCrossed,
  Flame,
  ArrowRight,
  Activity,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { formatMoney, formatTimeAgo, getOrderTypeLabel } from '../../utils/format';

function DashboardPage() {
  const { restaurant, user } = useAuth();
  const { socket } = useSocket();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const sym = restaurant?.currencySymbol || '₹';

  const loadOverview = useCallback(async () => {
    try {
      const res = await api.get('/dashboard/overview');
      if (res.data?.success) setData(res.data.data);
    } catch (err) {
      // handled cleanly below
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => loadOverview();
    socket.on('order:new', refresh);
    socket.on('order:updated', refresh);
    socket.on('table:updated', refresh);
    return () => {
      socket.off('order:new', refresh);
      socket.off('order:updated', refresh);
      socket.off('table:updated', refresh);
    };
  }, [socket, loadOverview]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 animate-pulse">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="sd-card h-28" />
        ))}
      </div>
    );
  }

  const summary = data?.summary || {
    todaySales: 0,
    todayOrders: 0,
    pendingOrders: 0,
    completedOrders: 0,
    activeTables: 0,
    totalTables: 0,
    weekSales: 0,
  };
  const paymentBreakdown = data?.paymentBreakdown || { cash: 0, upi: 0, card: 0, other: 0 };
  const salesSummary = data?.salesSummary || [];
  const popularItems = data?.popularItems || [];
  const recentOrders = data?.recentOrders || [];
  const recentActivity = data?.recentActivity || [];
  const maxDaySales = Math.max(1, ...salesSummary.map((d) => d.sales || 0));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Live overview for <strong className="text-slate-200">{restaurant?.name}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {user?.role !== 'kitchen' && (
            <Link to="/app/pos" className="sd-btn-primary">
              <CreditCard className="w-4 h-4" /> New Bill (POS)
            </Link>
          )}
          <Link to="/app/orders" className="sd-btn-secondary">
            View Orders
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          title="Today's Sales"
          value={formatMoney(summary.todaySales, sym)}
          subtitle={`7-day total: ${formatMoney(summary.weekSales, sym)}`}
          icon={IndianRupee}
          accent="emerald"
        />
        <StatCard
          title="Today's Orders"
          value={summary.todayOrders}
          subtitle={`${summary.cancelledOrders || 0} cancelled`}
          icon={ShoppingBag}
          accent="blue"
        />
        <StatCard
          title="Pending Orders"
          value={summary.pendingOrders}
          subtitle="Active in kitchen / counter"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Completed Orders"
          value={summary.completedOrders}
          subtitle="Closed today"
          icon={CheckCircle2}
          accent="purple"
        />
        <StatCard
          title="Active Tables"
          value={`${summary.activeTables} / ${summary.totalTables}`}
          subtitle="Currently occupied"
          icon={Grid3X3}
          accent="blue"
        />
      </div>

      {/* Middle Row: 7-Day Sales Summary & Payment Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="sd-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-white">7-Day Sales Summary</h2>
              <p className="text-xs text-slate-400">Actual paid transactions recorded in database</p>
            </div>
            <Link to="/app/reports" className="text-xs text-brand-cyan font-semibold hover:underline flex items-center gap-1">
              Full Reports <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {summary.weekSales === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="No sales recorded yet"
              description="Complete your first bill in POS or receive a QR order to see live sales activity here."
              action={
                <Link to="/app/pos" className="sd-btn-primary !text-xs">
                  Open Fast POS
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-44 pt-4">
              {salesSummary.map((day) => {
                const pct = Math.max(4, Math.round((day.sales / maxDaySales) * 100));
                return (
                  <div key={day.date} className="flex flex-col items-center h-full justify-end gap-2 group">
                    <span className="text-[10px] font-semibold text-slate-400 opacity-0 group-hover:opacity-100 transition truncate max-w-full">
                      {formatMoney(day.sales, sym)}
                    </span>
                    <div className="w-full max-w-[44px] bg-navy-900 rounded-t-lg overflow-hidden h-full flex items-end border border-subtle/50">
                      <div
                        className="w-full bg-gradient-to-t from-brand-blue to-brand-cyan rounded-t-lg transition-all duration-300"
                        style={{ height: `${day.sales > 0 ? pct : 3}%` }}
                        title={`${day.label}: ${formatMoney(day.sales, sym)} (${day.count} bills)`}
                      />
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium truncate max-w-full">{day.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="sd-card p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-white">Today's Payments</h2>
            <p className="text-xs text-slate-400">Breakdown by payment method</p>
          </div>
          <div className="space-y-3">
            {[
              { key: 'cash', label: 'Cash', color: 'bg-emerald-500' },
              { key: 'upi', label: 'UPI', color: 'bg-brand-electric' },
              { key: 'card', label: 'Card', color: 'bg-indigo-400' },
              { key: 'other', label: 'Other', color: 'bg-slate-400' },
            ].map((m) => {
              const amount = Number(paymentBreakdown[m.key] || 0);
              const pct = summary.todaySales > 0 ? Math.round((amount / summary.todaySales) * 100) : 0;
              return (
                <div key={m.key}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-300">{m.label}</span>
                    <span className="font-bold text-white">
                      {formatMoney(amount, sym)}{' '}
                      <span className="text-slate-500 font-normal">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-navy-900 overflow-hidden">
                    <div className={`h-full ${m.color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-subtle">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" /> Popular Items
              </h3>
            </div>
            {popularItems.length === 0 ? (
              <p className="text-xs text-slate-500">Top-selling menu items will appear here after your first orders.</p>
            ) : (
              <div className="space-y-2">
                {popularItems.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 truncate pr-2">{item.name}</span>
                    <span className="text-brand-cyan font-semibold shrink-0">
                      {item.quantity} sold
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Transactions & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="sd-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-white">Recent Orders & Transactions</h2>
            <Link to="/app/orders" className="text-xs text-brand-cyan font-semibold hover:underline">
              See all
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <EmptyState
              icon={UtensilsCrossed}
              title="No orders yet"
              description="Create your menu items and place your first order from POS or a Table QR code."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-subtle">
                    <th className="pb-2.5 pr-3">Order</th>
                    <th className="pb-2.5 pr-3">Type</th>
                    <th className="pb-2.5 pr-3">Customer</th>
                    <th className="pb-2.5 pr-3">Total</th>
                    <th className="pb-2.5 pr-3">Payment</th>
                    <th className="pb-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-subtle/60">
                  {recentOrders.map((o) => (
                    <tr key={o._id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-3 font-semibold text-white whitespace-nowrap">
                        {o.orderNumber}
                        <span className="block text-[10px] font-normal text-slate-500">{formatTimeAgo(o.createdAt)}</span>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-300 whitespace-nowrap">
                        {getOrderTypeLabel(o.orderType)}
                        {o.tableNumber ? ` • T-${o.tableNumber}` : ''}
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-300">{o.customerName || 'Walk-in'}</td>
                      <td className="py-3 pr-3 font-bold text-brand-cyan whitespace-nowrap">
                        {formatMoney(o.grandTotal, sym)}
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge status={o.paymentStatus} label={`${o.paymentMethod} • ${o.paymentStatus}`} />
                      </td>
                      <td className="py-3">
                        <StatusBadge status={o.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="sd-card p-5">
          <h2 className="text-base font-bold text-white flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-brand-cyan" /> Recent Activity
          </h2>
          {recentActivity.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Account and order events will appear here.</p>
          ) : (
            <div className="space-y-3">
              {recentActivity.map((act) => (
                <div key={act._id} className="text-xs border-b border-subtle/50 pb-2.5 last:border-0 last:pb-0">
                  <p className="text-slate-200 font-medium">{act.action.replace(/_/g, ' ')}</p>
                  <p className="text-slate-500 mt-0.5">
                    {act.actorName} · {formatTimeAgo(act.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
