import React, { useEffect, useState } from 'react';
import { Building2, CheckCircle2, Clock, Crown, IndianRupee, MessageSquare, ShoppingBag, Users } from 'lucide-react';
import superAdminApi from '../../services/superAdminApi';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';
import { CardsSkeleton } from '../../components/common/Skeletons';

function SuperAdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    superAdminApi
      .get('/overview')
      .then((res) => setData(res.data.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <CardsSkeleton count={4} />;
  const m = data?.metrics || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Platform Overview</h1>
        <p className="text-sm text-slate-400">Live SwiftDesk SaaS tenant, subscription, and usage statistics.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Registered Restaurants" value={m.totalRestaurants || 0} subtitle={`${m.activeRestaurants || 0} active · ${m.suspendedRestaurants || 0} suspended`} icon={Building2} accent="blue" />
        <StatCard title="Trial Workspaces" value={m.trialRestaurants || 0} subtitle="Currently in free trial" icon={Clock} accent="amber" />
        <StatCard title="Paid Subscriptions" value={m.paidSubscriptions || 0} subtitle={`${m.expiredSubscriptions || 0} expired/cancelled`} icon={Crown} accent="emerald" />
        <StatCard title="Subscription Revenue" value={`₹${Number(m.subscriptionRevenue || 0).toLocaleString('en-IN')}`} subtitle="Verified platform billing" icon={IndianRupee} accent="purple" />
        <StatCard title="Total Staff Users" value={m.totalStaffUsers || 0} icon={Users} accent="blue" />
        <StatCard title="Total Platform Orders" value={m.totalOrders || 0} icon={ShoppingBag} accent="emerald" />
        <StatCard title="Open Support Tickets" value={m.openSupportTickets || 0} icon={MessageSquare} accent="rose" />
        <StatCard title="Active Tenants" value={m.activeRestaurants || 0} icon={CheckCircle2} accent="emerald" />
      </div>

      <div className="sd-card p-5">
        <h2 className="text-base font-bold text-white mb-4">Recently Registered Restaurants</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-subtle">
                <th className="pb-2 pr-3">Restaurant</th>
                <th className="pb-2 pr-3">Owner</th>
                <th className="pb-2 pr-3">Type</th>
                <th className="pb-2 pr-3">Status</th>
                <th className="pb-2">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle/60">
              {(data?.recentRestaurants || []).map((r) => (
                <tr key={r._id}>
                  <td className="py-3 pr-3 font-semibold text-white">{r.name}</td>
                  <td className="py-3 pr-3 text-slate-300">{r.ownerName} ({r.email})</td>
                  <td className="py-3 pr-3 text-slate-400">{r.businessType}</td>
                  <td className="py-3 pr-3"><StatusBadge status={r.status} /></td>
                  <td className="py-3 text-slate-400">{formatDateTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default SuperAdminDashboardPage;
