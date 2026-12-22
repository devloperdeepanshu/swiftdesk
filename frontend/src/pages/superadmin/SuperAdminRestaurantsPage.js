import React, { useCallback, useEffect, useState } from 'react';
import { Search, ShieldAlert, CheckCircle2, Layers, Smartphone } from 'lucide-react';
import superAdminApi from '../../services/superAdminApi';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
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

      <div className="sd-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-subtle bg-navy-900/60">
                <th className="px-4 py-3">Restaurant</th>
                <th className="px-4 py-3">Plan / Sub</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle/60">
              {restaurants.map((r) => (
                <tr key={r._id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <p className="font-bold text-white">{r.name}</p>
                    <p className="text-slate-400">{r.ownerName} · {r.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-brand-cyan">{r.subscription?.planName || 'None'}</p>
                    {r.subscription && <StatusBadge status={r.subscription.status} />}
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    {r.usage.staffCount} staff · {r.usage.tableCount} tables · {r.usage.orderCount} orders
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setApkModal(r);
                          setApkForm({ appDisplayName: r.appDisplayName || r.name, androidApkUrl: r.androidApkUrl || '' });
                        }}
                        className="sd-btn-secondary !py-1.5 !px-2.5 !text-xs"
                        title="Set Branded Android APK URL"
                      >
                        <Smartphone className="w-3.5 h-3.5" /> APK
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAssignModal(r);
                          setAssignForm({
                            planCode: r.subscription?.planCode || 'growth',
                            billingCycle: 'monthly',
                            status: 'active',
                            durationDays: 30,
                          });
                        }}
                        className="sd-btn-secondary !py-1.5 !px-2.5 !text-xs"
                      >
                        <Layers className="w-3.5 h-3.5" /> Plan
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleStatus(r)}
                        className={r.status === 'active' ? 'sd-btn-danger !py-1.5 !px-2.5 !text-xs' : 'sd-btn-primary !py-1.5 !px-2.5 !text-xs'}
                      >
                        {r.status === 'active' ? (
                          <><ShieldAlert className="w-3.5 h-3.5" /> Suspend</>
                        ) : (
                          <><CheckCircle2 className="w-3.5 h-3.5" /> Reactivate</>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
