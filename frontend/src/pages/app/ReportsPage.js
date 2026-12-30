import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  BarChart3,
  IndianRupee,
  ShoppingBag,
  Percent,
  Receipt,
  Users,
  Calendar,
  Lock,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { getCached, setCached } from '../../utils/pageCache';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { formatDateTime, formatMoney, getOrderTypeLabel } from '../../utils/format';
import { CardsSkeleton } from '../../components/common/Skeletons';
import StationLogo from '../../components/common/StationLogo';

function ReportsPage() {
  const { restaurant, subscription } = useAuth();
  const canExport = subscription?.modulesSnapshot?.exports !== false;
  const toast = useToast();
  const sym = restaurant?.currencySymbol || '₹';

  const [period, setPeriod] = useState('weekly');
  const [singleDate, setSingleDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [staffId, setStaffId] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');

  const [report, setReport] = useState(() => getCached('reports:period=weekly') || null);
  const [loading, setLoading] = useState(() => !getCached('reports:period=weekly'));
  const [exporting, setExporting] = useState('');

  const buildParams = useCallback(
    (extra = {}) => {
      const params = new URLSearchParams({ period, ...extra });
      if (period === 'date' && singleDate) params.set('date', singleDate);
      if (period === 'custom' && from && to) {
        params.set('from', from);
        params.set('to', to);
      }
      if (staffId !== 'all') params.set('staffId', staffId);
      if (paymentMethod !== 'all') params.set('paymentMethod', paymentMethod);
      return params;
    },
    [period, singleDate, from, to, staffId, paymentMethod]
  );

  const loadReport = useCallback(async () => {
    const queryStr = buildParams().toString();
    const cached = getCached(`reports:${queryStr}`);
    if (cached) {
      setReport(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    try {
      const res = await api.get(`/reports?${queryStr}`);
      setReport(res.data.data);
      setCached(`reports:${queryStr}`, res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not load report.');
    } finally {
      setLoading(false);
    }
  }, [buildParams, toast]);

  useEffect(() => {
    if (period === 'custom' && (!from || !to)) return;
    loadReport();
  }, [loadReport, period, from, to]);

  async function handleExport(format) {
    setExporting(format);
    try {
      const res = await api.get(`/reports/export?${buildParams({ format }).toString()}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `swiftdesk-report-${period}.${format === 'xlsx' ? 'xlsx' : 'csv'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`${format.toUpperCase()} report downloaded!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Export failed or locked by your plan.');
    } finally {
      setExporting('');
    }
  }

  const s = report?.summary || {};
  const pay = report?.paymentBreakdown || {};
  const dailyTrend = report?.dailyTrend || [];
  const staffBreakdown = report?.staffBreakdown || [];
  const staffList = report?.staffList || [];
  const maxDaySales = Math.max(1, ...dailyTrend.map((d) => Number(d.gross || d.sales || 0)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 flex items-center gap-2.5"><StationLogo name="reports" />Sales Reports</h1>
          <p className="text-sm text-slate-500">Pick any day, any range, or any staff member to view clear live reports.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canExport ? (
            <>
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('csv')}
                className="sd-btn-secondary !text-xs"
              >
                <Download className="w-4 h-4" /> {exporting === 'csv' ? 'Exporting...' : 'Download CSV'}
              </button>
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('xlsx')}
                className="sd-btn-primary !text-xs"
              >
                <FileSpreadsheet className="w-4 h-4" /> {exporting === 'xlsx' ? 'Exporting...' : 'Download Excel'}
              </button>
            </>
          ) : (
            <Link
              to="/app/subscription"
              className="sd-btn-secondary !text-xs !border-amber-200 !bg-amber-50 !text-amber-800 hover:!bg-amber-100"
            >
              <Lock className="w-3.5 h-3.5" /> CSV & Excel Export (Growth+)
            </Link>
          )}
        </div>
      </div>

      {/* Friendly Filter Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'today', label: 'Today' },
            { id: 'yesterday', label: 'Yesterday' },
            { id: 'weekly', label: 'Last 7 Days' },
            { id: 'monthly', label: 'This Month' },
            { id: 'date', label: 'Pick Any Day' },
            { id: 'custom', label: 'Custom Range' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-4 py-2 rounded-2xl text-xs font-semibold border transition ${
                period === p.id
                  ? 'bg-blue-600 border-blue-600 text-white shadow-sm sd-keep-white'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-blue-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          {period === 'date' && (
            <div>
              <label className="sd-label flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Select Date
              </label>
              <input type="date" className="sd-input !py-2 !text-xs" value={singleDate} onChange={(e) => setSingleDate(e.target.value)} />
            </div>
          )}

          {period === 'custom' && (
            <>
              <div>
                <label className="sd-label">From Date</label>
                <input type="date" className="sd-input !py-2 !text-xs" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div>
                <label className="sd-label">To Date</label>
                <input type="date" className="sd-input !py-2 !text-xs" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
            </>
          )}

          <div>
            <label className="sd-label flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> Staff Member
            </label>
            <select className="sd-input !py-2 !text-xs font-semibold" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
              <option value="all">All Staff & QR Orders</option>
              <option value="qr_customer">QR Customer Self-Orders</option>
              {staffList.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} ({st.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="sd-label">Payment Method</label>
            <select className="sd-input !py-2 !text-xs font-semibold" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="all">All Methods</option>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <CardsSkeleton variant="stat" count={4} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Paid Sales"
              value={formatMoney(s.paidSales, sym)}
              subtitle={`Gross: ${formatMoney(s.grossSales, sym)} · Unpaid: ${formatMoney(s.unpaidTotal, sym)}`}
              icon={IndianRupee}
              accent="emerald"
            />
            <StatCard
              title="Total Orders"
              value={s.totalOrders || 0}
              subtitle={`${s.completedOrders || 0} completed · ${s.cancelledOrders || 0} cancelled`}
              icon={ShoppingBag}
              accent="blue"
            />
            <StatCard
              title="Avg Bill Value"
              value={formatMoney(s.averageOrderValue, sym)}
              subtitle={`Discounts: ${formatMoney(s.discountTotal, sym)}`}
              icon={Percent}
              accent="amber"
            />
            <StatCard
              title={`${restaurant?.taxLabel || 'GST'} Collected`}
              value={formatMoney(s.taxTotal, sym)}
              subtitle="Included in reports"
              icon={Receipt}
              accent="purple"
            />
          </div>

          {/* Dynamic Day-by-Day Bar Chart */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Day-by-Day Sales Chart</h2>
                <p className="text-xs text-slate-500">Every bar shows total ₹ sales and order count</p>
              </div>
            </div>
            {dailyTrend.length === 0 ? (
              <EmptyState icon={BarChart3} title="No data in selected range" description="Try picking another day or staff member." />
            ) : (
              <div className="overflow-x-auto pb-2">
                <div className="flex items-end gap-3 sm:gap-4 h-64 min-w-max px-1 pt-6">
                  {dailyTrend.map((d) => {
                    const val = Number(d.gross || d.sales || 0);
                    const pct = val > 0 ? Math.max(12, Math.round((val / maxDaySales) * 100)) : 4;
                    return (
                      <div key={d.date} className="w-16 sm:w-20 flex flex-col items-center h-full justify-end gap-1.5">
                        <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                          {val > 0 ? formatMoney(val, sym) : '₹0'}
                        </span>
                        <div className="w-full max-w-[54px] flex-1 bg-blue-50/70 border border-blue-100 rounded-2xl flex items-end overflow-hidden">
                          <div
                            className={`w-full rounded-2xl transition-all duration-300 ${
                              val > 0
                                ? 'bg-gradient-to-t from-blue-600 to-sky-400'
                                : 'bg-slate-200'
                            }`}
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-slate-700 whitespace-nowrap">{d.label}</span>
                        <span className="text-[10px] font-semibold text-slate-400">{d.orders} ord</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Staff-Wise Sales Cards */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-blue-600" /> Staff-Wise Sales
            </h2>
            {staffBreakdown.length === 0 ? (
              <p className="text-sm text-slate-500">No staff orders found for this filter.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {staffBreakdown.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStaffId(staffId === st.id ? 'all' : st.id)}
                    className={`text-left p-4 rounded-2xl border-2 transition ${
                      staffId === st.id
                        ? 'bg-blue-50 border-blue-500'
                        : 'bg-slate-50 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900 truncate">{st.name}</p>
                    <p className="text-xl font-semibold text-emerald-700 mt-1">{formatMoney(st.grossSales, sym)}</p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                      {st.orders} orders · Paid: {formatMoney(st.paidSales, sym)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Payment / Best Sellers / Categories */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Payment Breakdown</h2>
              {['cash', 'upi', 'card', 'other'].map((m) => (
                <div key={m} className="flex items-center justify-between text-sm py-2.5 px-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="uppercase font-semibold text-slate-600 text-xs">{m}</span>
                  <span className="font-semibold text-slate-900">{formatMoney(pay[m] || 0, sym)}</span>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Best-Selling Dishes</h2>
              {(report?.bestSellingItems || []).length === 0 ? (
                <p className="text-xs text-slate-500">No items sold during this period.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {report.bestSellingItems.map((i) => (
                    <div key={i.name} className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                      <div className="min-w-0 pr-2">
                        <p className="font-semibold text-slate-900 truncate">{i.name}</p>
                        <p className="text-[11px] text-slate-500">{i.category} · {i.quantity} sold</p>
                      </div>
                      <span className="font-semibold text-blue-600 shrink-0">{formatMoney(i.revenue, sym)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Category Sales</h2>
              {(report?.categoryBreakdown || []).length === 0 ? (
                <p className="text-xs text-slate-500">No category sales in this period.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {report.categoryBreakdown.map((c) => (
                    <div key={c.category} className="flex items-center justify-between p-2.5 rounded-2xl bg-emerald-50/60 border border-emerald-100 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">{c.category}</p>
                        <p className="text-[11px] text-slate-500">{c.quantity} items sold</p>
                      </div>
                      <span className="font-semibold text-emerald-700">{formatMoney(c.revenue, sym)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Spacious Transactions List */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Transactions ({(report?.transactions || []).length})
            </h2>
            {(report?.transactions || []).length === 0 ? (
              <EmptyState icon={BarChart3} title="No transactions found" description="Change date or staff filter to see more records." />
            ) : (
              <div className="space-y-2.5">
                {report.transactions.map((t) => (
                  <div
                    key={t._id}
                    className="p-4 rounded-2xl bg-slate-50/80 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900">
                          {t.tableNumber && t.tableNumber !== '-' ? `Table ${t.tableNumber}` : getOrderTypeLabel(t.orderType)}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">#{t.orderNumber}</span>
                        <StatusBadge status={t.status} />
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {formatDateTime(t.createdAt)} · Customer: <strong className="text-slate-700">{t.customerName}</strong> · By:{' '}
                        <strong className="text-blue-600">{t.createdByName}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <StatusBadge status={t.paymentStatus} label={`${t.paymentMethod} • ${t.paymentStatus}`} />
                      <span className="text-lg font-semibold text-emerald-700">{formatMoney(t.grandTotal, sym)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default ReportsPage;
