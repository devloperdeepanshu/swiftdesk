import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, BarChart3, IndianRupee, ShoppingBag, Percent, Receipt } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { formatDateTime, formatMoney, getOrderTypeLabel } from '../../utils/format';

function ReportsPage() {
  const { restaurant } = useAuth();
  const toast = useToast();
  const sym = restaurant?.currencySymbol || '₹';

  const [period, setPeriod] = useState('weekly');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ period });
      if (period === 'custom' && from && to) {
        params.set('from', from);
        params.set('to', to);
      }
      const res = await api.get(`/reports?${params.toString()}`);
      setReport(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not load report.');
    } finally {
      setLoading(false);
    }
  }, [period, from, to, toast]);

  useEffect(() => {
    if (period !== 'custom' || (from && to)) {
      loadReport();
    }
  }, [loadReport, period, from, to]);

  async function handleExport(format) {
    setExporting(format);
    try {
      const params = new URLSearchParams({ period, format });
      if (period === 'custom' && from && to) {
        params.set('from', from);
        params.set('to', to);
      }
      const res = await api.get(`/reports/export?${params.toString()}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `swiftdesk-report-${period}.${format === 'xlsx' ? 'xlsx' : 'csv'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`${format.toUpperCase()} report downloaded.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Export failed or locked by your plan.');
    } finally {
      setExporting('');
    }
  }

  const s = report?.summary || {};
  const pay = report?.paymentBreakdown || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Reports & Analytics</h1>
          <p className="text-sm text-slate-400">Live sales, tax, discount and payment metrics calculated from your orders.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('csv')}
            className="sd-btn-secondary !text-xs"
          >
            <Download className="w-4 h-4" /> {exporting === 'csv' ? 'Exporting...' : 'Export CSV'}
          </button>
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('xlsx')}
            className="sd-btn-primary !text-xs"
          >
            <FileSpreadsheet className="w-4 h-4" /> {exporting === 'xlsx' ? 'Exporting...' : 'Export Excel'}
          </button>
        </div>
      </div>

      {/* Period Filters */}
      <div className="sd-card p-4 flex flex-wrap items-center gap-2.5">
        {[
          { id: 'today', label: 'Daily (Today)' },
          { id: 'weekly', label: 'Weekly (7 Days)' },
          { id: 'monthly', label: 'Monthly' },
          { id: 'custom', label: 'Custom Range' },
        ].map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPeriod(p.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              period === p.id ? 'bg-brand-blue text-white' : 'bg-navy-900 border border-subtle text-slate-300'
            }`}
          >
            {p.label}
          </button>
        ))}

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <input type="date" className="sd-input !py-1.5 !w-auto !text-xs" value={from} onChange={(e) => setFrom(e.target.value)} />
            <span className="text-xs text-slate-500">to</span>
            <input type="date" className="sd-input !py-1.5 !w-auto !text-xs" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="sd-card h-28" />
          ))}
        </div>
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
              title="Total Discounts"
              value={formatMoney(s.discountTotal, sym)}
              subtitle={`Avg Order Value: ${formatMoney(s.averageOrderValue, sym)}`}
              icon={Percent}
              accent="amber"
            />
            <StatCard
              title="Tax Collected"
              value={formatMoney(s.taxTotal, sym)}
              subtitle={`${restaurant?.taxLabel || 'GST'} summary`}
              icon={Receipt}
              accent="purple"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="sd-card p-5 space-y-3">
              <h2 className="text-base font-bold text-white">Payment Method Breakdown</h2>
              {['cash', 'upi', 'card', 'other'].map((m) => (
                <div key={m} className="flex items-center justify-between text-sm py-2 border-b border-subtle/50 last:border-0">
                  <span className="uppercase font-semibold text-slate-300 text-xs">{m}</span>
                  <span className="font-bold text-white">{formatMoney(pay[m] || 0, sym)}</span>
                </div>
              ))}
            </div>

            <div className="sd-card p-5 space-y-3">
              <h2 className="text-base font-bold text-white">Best-Selling Products</h2>
              {(report?.bestSellingItems || []).length === 0 ? (
                <p className="text-xs text-slate-500">No items sold during this period.</p>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {report.bestSellingItems.map((i) => (
                    <div key={i.name} className="flex items-center justify-between text-xs">
                      <div className="min-w-0 pr-2">
                        <p className="font-semibold text-white truncate">{i.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {i.category} · {i.quantity} sold
                        </p>
                      </div>
                      <span className="font-bold text-brand-cyan shrink-0">{formatMoney(i.revenue, sym)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sd-card p-5 space-y-3">
              <h2 className="text-base font-bold text-white">Category-Wise Sales</h2>
              {(report?.categoryBreakdown || []).length === 0 ? (
                <p className="text-xs text-slate-500">No category revenue for this period.</p>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {report.categoryBreakdown.map((c) => (
                    <div key={c.category} className="flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-white">{c.category}</p>
                        <p className="text-[11px] text-slate-500">{c.quantity} items sold</p>
                      </div>
                      <span className="font-bold text-emerald-400">{formatMoney(c.revenue, sym)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Transaction History */}
          <div className="sd-card p-5">
            <h2 className="text-base font-bold text-white mb-4">Transaction History</h2>
            {(report?.transactions || []).length === 0 ? (
              <EmptyState icon={BarChart3} title="No transactions in this range" description="Choose a wider date range or generate new bills in POS." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-subtle">
                      <th className="pb-2.5 pr-3">Order / Bill</th>
                      <th className="pb-2.5 pr-3">Date</th>
                      <th className="pb-2.5 pr-3">Type</th>
                      <th className="pb-2.5 pr-3">Customer</th>
                      <th className="pb-2.5 pr-3">Subtotal</th>
                      <th className="pb-2.5 pr-3">Tax</th>
                      <th className="pb-2.5 pr-3">Total</th>
                      <th className="pb-2.5 pr-3">Payment</th>
                      <th className="pb-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-subtle/60">
                    {report.transactions.map((t) => (
                      <tr key={t._id}>
                        <td className="py-2.5 pr-3 font-semibold text-white whitespace-nowrap">{t.orderNumber}</td>
                        <td className="py-2.5 pr-3 text-slate-400 whitespace-nowrap">{formatDateTime(t.createdAt)}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{getOrderTypeLabel(t.orderType)}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{t.customerName}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{formatMoney(t.subtotal, sym)}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{formatMoney(t.taxAmount, sym)}</td>
                        <td className="py-2.5 pr-3 font-bold text-brand-cyan">{formatMoney(t.grandTotal, sym)}</td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge status={t.paymentStatus} label={`${t.paymentMethod} • ${t.paymentStatus}`} />
                        </td>
                        <td className="py-2.5">
                          <StatusBadge status={t.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default ReportsPage;
