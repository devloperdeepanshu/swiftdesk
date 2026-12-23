import React, { useCallback, useEffect, useState } from 'react';
import { Search, ShieldAlert, CheckCircle2, Layers, Smartphone } from 'lucide-react';
import superAdminApi from '../../services/superAdminApi';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';
import Modal from '../../components/common/Modal';

function SuperAdminRestaurantsPage() {
  const toast = useToast();
  const [restaurants, setRestaurants] = useState([]);
  const [plans, setPlans] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [assignModal, setAssignModal] = useState(null);
  const [assignForm, setAssignForm] = useState({ planCode: 'growth', billingCycle: 'monthly', status: 'active', durationDays: 30 });
  const [apkModal, setApkModal] = useState(null);
  const [apkForm, setApkForm] = useState({ appDisplayName: '', androidApkUrl: '' });

  async function changeSubscription(r, body) {
    try {
      const res = await superAdminApi.patch(`/restaurants/${r._id}/subscription`, body);
      toast.success(res.data.message);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update subscription.');
    }
  }

  function extendPlan(r) {
    const days = window.prompt(`Extend ${r.name} by how many days?`, '30');
    if (days) changeSubscription(r, { action: 'extend', days: Number(days) });
  }

  function cancelPlan(r) {
    if (window.confirm(`Cancel the plan for ${r.name}? Their ordering stops immediately.`)) {
      changeSubscription(r, { action: 'cancel' });
    }
  }

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (statusFilter) params.set('status', statusFilter);
    const [rRes, pRes] = await Promise.all([
      superAdminApi.get(`/restaurants?${params.toString()}`),
      superAdminApi.get('/plans'),
    ]);
    setRestaurants(rRes.data.data || []);
    setPlans(pRes.data.data || []);
  }, [search, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleStatus(r) {
    const next = r.status === 'active' ? 'suspended' : 'active';
    const reason = next === 'suspended' ? window.prompt('Reason for suspending this account:', 'Policy or billing hold') : '';
    if (next === 'suspended' && reason === null) return;
    try {
      await superAdminApi.patch(`/restaurants/${r._id}/status`, { status: next, reason });
      toast.success(`Restaurant ${next}.`);
      load();
    } catch (err) {
      toast.error('Failed to update status.');
    }
  }

  async function handleAssignPlan(e) {
    e.preventDefault();
    try {
      await superAdminApi.patch(`/restaurants/${assignModal._id}/plan`, assignForm);
      toast.success('Plan assigned successfully.');
      setAssignModal(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to assign plan.');
    }
  }

  async function handleSaveApk(e) {
    e.preventDefault();
    try {
      await superAdminApi.patch(`/restaurants/${apkModal._id}/apk`, apkForm);
      toast.success('Android APK link saved for restaurant.');
      setApkModal(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save APK URL.');
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Manage Restaurants</h1>
        <p className="text-sm text-slate-400">Monitor tenant accounts, usage metrics, suspensions and plan assignments.</p>
      </div>

      <div className="sd-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input className="sd-input pl-10" placeholder="Search business, owner, or email..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="sd-input sm:w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {/* Cards, not a table: every action stays visible on a phone. */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {restaurants.length === 0 && <p className="text-sm text-slate-400">No restaurants found.</p>}
        {restaurants.map((r) => {
          const sub = r.subscription;
          const ends = sub && (sub.status === 'trial' ? sub.trialEndAt : sub.currentPeriodEnd);
          return (
            <div key={r._id} className="sd-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-white">{r.name}</p>
                  <p className="text-xs text-slate-400 break-all">{r.ownerName} · {r.email}</p>
                  <p className="text-xs text-slate-400">{r.phone}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-brand-cyan">{sub?.planName || 'No plan'}</span>
                {sub && <StatusBadge status={sub.status} />}
                {ends && <span className="text-slate-400">ends {formatDateTime(ends)}</span>}
              </div>
              <p className="text-xs text-slate-300">
                {r.usage.staffCount} staff · {r.usage.tableCount} tables · {r.usage.orderCount} orders
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAssignModal(r);
                    setAssignForm({ planCode: sub?.planCode || 'growth', billingCycle: 'monthly', status: 'active', durationDays: 30 });
                  }}
                  className="sd-btn-primary !py-2 !px-2 !text-xs"
                >
                  <Layers className="w-3.5 h-3.5" /> {sub ? 'Change plan' : 'Assign plan'}
                </button>
                <button type="button" disabled={!sub} onClick={() => extendPlan(r)} className="sd-btn-secondary !py-2 !px-2 !text-xs">
                  Extend
                </button>
                <button type="button" disabled={!sub || sub.status === 'cancelled'} onClick={() => cancelPlan(r)} className="sd-btn-danger !py-2 !px-2 !text-xs">
                  Cancel plan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setApkModal(r);
                    setApkForm({ appDisplayName: r.appDisplayName || r.name, androidApkUrl: r.androidApkUrl || '' });
                  }}
                  className="sd-btn-secondary !py-2 !px-2 !text-xs"
                >
                  <Smartphone className="w-3.5 h-3.5" /> APK
                </button>
                <button type="button" onClick={() => toggleStatus(r)} className={`${r.status === 'active' ? 'sd-btn-danger' : 'sd-btn-primary'} !py-2 !px-2 !text-xs`}>
                  {r.status === 'active' ? (
                    <><ShieldAlert className="w-3.5 h-3.5" /> Suspend</>
                  ) : (
                    <><CheckCircle2 className="w-3.5 h-3.5" /> Reactivate</>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={Boolean(assignModal)} onClose={() => setAssignModal(null)} title={`Assign Plan — ${assignModal?.name || ''}`} size="sm">
        <form onSubmit={handleAssignPlan} className="space-y-4">
          <div>
            <label className="sd-label">Plan</label>
            <select className="sd-input" value={assignForm.planCode} onChange={(e) => setAssignForm({ ...assignForm, planCode: e.target.value })}>
              {plans.map((p) => (
                <option key={p.code} value={p.code}>{p.name} (₹{p.monthlyPrice}/mo)</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="sd-label">Status</label>
              <select className="sd-input" value={assignForm.status} onChange={(e) => setAssignForm({ ...assignForm, status: e.target.value })}>
                <option value="active">Active</option>
                <option value="trial">Trial</option>
                <option value="expired">Expired</option>
              </select>
            </div>
            <div>
              <label className="sd-label">Duration (Days)</label>
              <input type="number" min="1" className="sd-input" value={assignForm.durationDays} onChange={(e) => setAssignForm({ ...assignForm, durationDays: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="sd-btn-primary w-full">Update Subscription</button>
        </form>
      </Modal>

      <Modal open={Boolean(apkModal)} onClose={() => setApkModal(null)} title={`Branded Android APK — ${apkModal?.name || ''}`} size="sm">
        <form onSubmit={handleSaveApk} className="space-y-4">
          <div>
            <label className="sd-label">App Name on Phone</label>
            <input className="sd-input" maxLength={40} value={apkForm.appDisplayName} onChange={(e) => setApkForm({ ...apkForm, appDisplayName: e.target.value })} />
          </div>
          <div>
            <label className="sd-label">Direct APK Download URL (.apk)</label>
            <input className="sd-input" placeholder="https://.../my-restaurant.apk" value={apkForm.androidApkUrl} onChange={(e) => setApkForm({ ...apkForm, androidApkUrl: e.target.value })} />
            <p className="text-[11px] text-slate-400 mt-1">Leave blank to show the Request APK form instead.</p>
          </div>
          <button type="submit" className="sd-btn-primary w-full">Save APK Link</button>
        </form>
      </Modal>
    </div>
  );
}

export default SuperAdminRestaurantsPage;
