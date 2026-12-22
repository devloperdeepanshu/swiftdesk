import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  ShoppingBag,
  Clock,
  Grid3X3,
  CreditCard,
  ChefHat,
  QrCode,
  Flame,
  ArrowRight,
  Banknote,
  Smartphone,
  Wallet,
  Crown,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { formatMoney, formatTimeAgo, getOrderTypeLabel } from '../../utils/format';

function DashboardPage() {
  const { restaurant, user, subscription } = useAuth();
  const appUnlocked = Boolean(subscription?.modulesSnapshot?.mobileApp);
  const { socket } = useSocket();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const sym = restaurant?.currencySymbol || '₹';

  const loadOverview = useCallback(async () => {
    try {
      const res = await api.get('/dashboard/overview');
      if (res.data?.success) setData(res.data.data);
    } catch (err) {
      // handled cleanly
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
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-3xl h-32 border border-orange-100" />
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
  const maxDaySales = Math.max(1, ...salesSummary.map((d) => d.sales || 0));

  return (
    <div className="space-y-6">
      {/* Friendly Welcome Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-blue-600 via-blue-500 to-sky-500 p-6 sm:p-7 text-white shadow-[0_14px_34px_rgba(37,99,235,0.25)] flex flex-col lg:flex-row lg:items-center justify-between gap-5 sd-keep-white">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-100">
            {restaurant?.name}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1 tracking-tight">
            Hello, {user?.name?.split(' ')[0]}!
          </h1>
          <p className="text-sm text-blue-50 mt-1">
            Everything happening at your restaurant today — simple, clear, and live.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {user?.role !== 'kitchen' && (
            <Link
              to="/app/pos"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-blue-700 font-extrabold text-sm shadow-md hover:bg-blue-50 transition"
              style={{ color: '#1d4ed8' }}
            >
              <CreditCard className="w-4 h-4" /> + New Bill (POS)
            </Link>
          )}
          <Link
            to="/app/kds"
            className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-bold text-sm transition"
          >
            <ChefHat className="w-4 h-4" /> Kitchen Screen
          </Link>
          <Link
            to="/app/tables"
            className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-bold text-sm transition"
          >
            <QrCode className="w-4 h-4" /> Tables & QR
          </Link>
        </div>
      </div>

      {/* 4 Simple Big KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl border border-emerald-100 p-5 shadow-[0_6px_20px_rgba(16,185,129,0.08)] flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Today's Earning</p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">{formatMoney(summary.todaySales, sym)}</p>
            <p className="text-xs text-slate-500 mt-1">Last 7 days: {formatMoney(summary.weekSales, sym)}</p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <IndianRupee className="w-7 h-7" />
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-blue-100 p-5 shadow-[0_6px_20px_rgba(37,99,235,0.07)] flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Total Orders</p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">{summary.todayOrders}</p>
            <p className="text-xs text-slate-500 mt-1">{summary.completedOrders} completed today</p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-7 h-7" />
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-amber-100 p-5 shadow-[0_6px_20px_rgba(245,158,11,0.08)] flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Running Orders</p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">{summary.pendingOrders}</p>
            <p className="text-xs text-slate-500 mt-1">In kitchen or counter</p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-7 h-7" />
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-violet-100 p-5 shadow-[0_6px_20px_rgba(124,58,237,0.07)] flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-violet-700">Occupied Tables</p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">
              {summary.activeTables} <span className="text-lg text-slate-400 font-bold">/ {summary.totalTables}</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">{Math.max(0, summary.totalTables - summary.activeTables)} tables free</p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <Grid3X3 className="w-7 h-7" />
          </div>
        </div>
      </div>

      {/* Install Your App Now Banner (Growth / Pro unlocked, Starter upgrade prompt) */}
      {(user?.role === 'owner' || user?.role === 'manager') && (
        <div
          className={`rounded-3xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm ${
            appUnlocked
              ? 'bg-gradient-to-r from-indigo-50 via-blue-50 to-sky-50 border-blue-200'
              : 'bg-amber-50/70 border-amber-200'
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                appUnlocked ? 'bg-blue-600 text-white sd-keep-white' : 'bg-amber-500 text-white sd-keep-white'
              }`}
            >
              {appUnlocked ? <Smartphone className="w-6 h-6" /> : <Crown className="w-6 h-6" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900">
                {appUnlocked ? 'Install Your App Now' : 'Unlock Your Branded Phone App'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {appUnlocked
                  ? 'No Play Store needed — install with your own restaurant logo and manage all orders from your phone.'
                  : 'Upgrade to Growth (Mid Plan) or Pro to install your own branded phone app & Android APK.'}
              </p>
            </div>
          </div>
          <Link
            to={appUnlocked ? '/app/mobile-app' : '/app/subscription'}
            className="sd-btn-primary shrink-0 !px-5 !py-2.5 !text-xs"
          >
            <Smartphone className="w-4 h-4" />
            {appUnlocked ? 'Install App / APK' : 'Upgrade Plan'}
          </Link>
        </div>
      )}

      {/* Today's Payment Method Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { key: 'cash', label: 'Cash Received', icon: Banknote, cls: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
          { key: 'upi', label: 'UPI Payments', icon: Smartphone, cls: 'bg-blue-50 border-blue-200 text-blue-700' },
          { key: 'card', label: 'Card Payments', icon: CreditCard, cls: 'bg-violet-50 border-violet-200 text-violet-700' },
          { key: 'other', label: 'Other', icon: Wallet, cls: 'bg-slate-50 border-slate-200 text-slate-700' },
        ].map((p) => {
          const Icon = p.icon;
          return (
            <div key={p.key} className={`rounded-2xl border p-4 flex items-center gap-3 ${p.cls}`}>
              <Icon className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase opacity-80 truncate">{p.label}</p>
                <p className="text-lg font-extrabold text-slate-900">{formatMoney(paymentBreakdown[p.key] || 0, sym)}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sales Chart & Top Selling Dishes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-3xl border border-orange-100 p-6 shadow-[0_6px_24px_rgba(15,23,42,0.05)] lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Last 7 Days Earning</h2>
              <p className="text-xs text-slate-500">Easy daily comparison of paid bills</p>
            </div>
            <Link to="/app/reports" className="text-xs font-extrabold text-blue-600 hover:underline flex items-center gap-1">
              Open Reports <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {summary.weekSales === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="No bills yet"
              description="Make your first bill in POS to see daily sales bars here."
              action={
                <Link to="/app/pos" className="sd-btn-primary !text-xs">
                  Make First Bill
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-56 pt-4">
              {salesSummary.map((day) => {
                const pct = day.sales > 0 ? Math.max(10, Math.round((day.sales / maxDaySales) * 100)) : 4;
                return (
                  <div key={day.date} className="flex flex-col items-center h-full justify-end gap-2">
                    <span className="text-[10px] sm:text-xs font-extrabold text-slate-700 truncate max-w-full">
                      {day.sales > 0 ? formatMoney(day.sales, sym) : '-'}
                    </span>
                    <div className="w-full max-w-[54px] bg-blue-50/70 rounded-2xl overflow-hidden flex-1 flex items-end border border-blue-100/70">
                      <div
                        className={`w-full rounded-2xl transition-all duration-300 ${
                          day.sales > 0
                            ? 'bg-gradient-to-t from-blue-600 to-sky-400'
                            : 'bg-slate-200'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 truncate max-w-full">{day.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl border border-orange-100 p-6 shadow-[0_6px_24px_rgba(15,23,42,0.05)]">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2 mb-4">
            <Flame className="w-5 h-5 text-amber-500" /> Best-Selling Dishes
          </h2>
          {popularItems.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">Your popular dishes will show here after a few orders.</p>
          ) : (
            <div className="space-y-3">
              {popularItems.map((item, idx) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-orange-50/60 border border-orange-100"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-amber-500 text-white text-xs font-extrabold flex items-center justify-center shrink-0 sd-keep-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate">{item.name}</p>
                      <p className="text-[11px] font-semibold text-slate-500">{item.quantity} sold</p>
                    </div>
                  </div>
                  <span className="text-sm font-extrabold text-emerald-700 shrink-0">{formatMoney(item.revenue, sym)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders Clean List */}
      <div className="bg-white rounded-3xl border border-orange-100 p-6 shadow-[0_6px_24px_rgba(15,23,42,0.05)]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-extrabold text-slate-900">Recent Orders</h2>
          <Link to="/app/orders" className="text-xs font-extrabold text-blue-600 hover:underline">
            View All Orders →
          </Link>
        </div>
        {recentOrders.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No orders yet"
            description="Orders placed from POS or Table QR will show right here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recentOrders.slice(0, 6).map((o) => (
              <div
                key={o._id}
                className="p-4 rounded-2xl bg-slate-50/70 border border-slate-100 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-slate-900">
                      {o.tableNumber ? `Table ${o.tableNumber}` : getOrderTypeLabel(o.orderType)}
                    </span>
                    <StatusBadge status={o.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1 truncate">
                    {o.customerName || 'Walk-in'} · {o.orderNumber} · {formatTimeAgo(o.createdAt)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-base font-extrabold text-emerald-700">{formatMoney(o.grandTotal, sym)}</p>
                  <p className="text-[10px] font-bold uppercase text-slate-500">
                    {o.paymentMethod} • {o.paymentStatus}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default DashboardPage;
