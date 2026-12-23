import React, { useEffect, useState } from 'react';
import { Edit3, Plus } from 'lucide-react';
import superAdminApi from '../../services/superAdminApi';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/common/Modal';

function SuperAdminPlansPage() {
  const toast = useToast();
  const [plans, setPlans] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    monthlyPrice: 999,
    yearlyPrice: 9990,
    trialDays: 14,
    featuresText: '',
    limits: { maxStaff: 10, maxTables: 25, maxMenuItems: 300 },
    modules: { pos: true, qrMenu: true, kds: true, reports: true, exports: true, multiStaff: true },
    isHighlighted: false,
    isActive: true,
  });

  async function load() {
    const res = await superAdminApi.get('/plans');
    setPlans(res.data.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  function openEdit(p) {
    setForm({
      ...p,
      featuresText: (p.features || []).join('\n'),
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    try {
      await superAdminApi.post('/plans', {
        ...form,
        features: form.featuresText.split('\n').map((s) => s.trim()).filter(Boolean),
      });
      toast.success('Subscription plan saved.');
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Subscription Plans</h1>
          <p className="text-sm text-slate-400">Configure pricing, trial days, limits and enabled SaaS modules.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm({
              code: '',
              name: '',
              description: '',
              monthlyPrice: 999,
              yearlyPrice: 9990,
              trialDays: 14,
              featuresText: '',
              limits: { maxStaff: 10, maxTables: 25, maxMenuItems: 300 },
              modules: { pos: true, qrMenu: true, kds: true, reports: true, exports: true, multiStaff: true },
              isHighlighted: false,
              isActive: true,
            });
            setModalOpen(true);
          }}
          className="sd-btn-primary"
        >
          <Plus className="w-4 h-4" /> New Plan
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((p) => (
          <div key={p.code} className="sd-card p-5 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">{p.name}{p.isActive === false ? ' (hidden)' : ''}</h3>
                <p className="text-[11px] uppercase text-slate-500">code: {p.code}</p>
              </div>
              <button type="button" onClick={() => openEdit(p)} className="sd-btn-secondary !py-1.5 !px-2.5 !text-xs">
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-2xl font-extrabold text-brand-cyan">
              ₹{p.monthlyPrice}/mo <span className="text-xs font-normal text-slate-400">· ₹{p.yearlyPrice}/yr</span>
            </p>
            <p className="text-xs text-slate-400">
              Trial: {p.trialDays} days · Staff: {p.limits?.maxStaff} · Tables: {p.limits?.maxTables}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(p.modules || {}).map(([k, v]) => (
                <span key={k} className={`text-[10px] px-2 py-0.5 rounded-full border ${v ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-slate-600 text-slate-500 line-through'}`}>
                  {k}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Save Subscription Plan" size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="sd-label">Plan Code *</label>
              <input required className="sd-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </div>
            <div>
              <label className="sd-label">Plan Name *</label>
              <input required className="sd-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="sd-label">Monthly Price (₹)</label>
              <input type="number" className="sd-input" value={form.monthlyPrice} onChange={(e) => setForm({ ...form, monthlyPrice: e.target.value })} />
            </div>
            <div>
              <label className="sd-label">Yearly Price (₹)</label>
              <input type="number" className="sd-input" value={form.yearlyPrice} onChange={(e) => setForm({ ...form, yearlyPrice: e.target.value })} />
            </div>
            <div>
              <label className="sd-label">Free Trial Days</label>
              <input type="number" className="sd-input" value={form.trialDays} onChange={(e) => setForm({ ...form, trialDays: e.target.value })} />
            </div>
            <div>
              <label className="sd-label">Max Staff / Tables / Items</label>
              <div className="grid grid-cols-3 gap-1.5">
                <input type="number" className="sd-input !px-2" value={form.limits.maxStaff} onChange={(e) => setForm({ ...form, limits: { ...form.limits, maxStaff: Number(e.target.value) } })} />
                <input type="number" className="sd-input !px-2" value={form.limits.maxTables} onChange={(e) => setForm({ ...form, limits: { ...form.limits, maxTables: Number(e.target.value) } })} />
                <input type="number" className="sd-input !px-2" value={form.limits.maxMenuItems} onChange={(e) => setForm({ ...form, limits: { ...form.limits, maxMenuItems: Number(e.target.value) } })} />
              </div>
            </div>
          </div>
          <div>
            <label className="sd-label">Description</label>
            <input className="sd-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <label className="sd-label">Features (one per line)</label>
            <textarea rows={4} className="sd-input" value={form.featuresText} onChange={(e) => setForm({ ...form, featuresText: e.target.value })} />
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-300">
            {['pos', 'qrMenu', 'kds', 'reports', 'exports', 'mobileApp'].map((mod) => (
              <label key={mod} className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.modules[mod])}
                  onChange={(e) => setForm({ ...form, modules: { ...form.modules, [mod]: e.target.checked } })}
                />
                {mod === 'mobileApp' ? 'mobileApp (Install App / APK)' : mod}
              </label>
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={form.isActive !== false} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Plan is available to buy
          </label>
          <button type="submit" className="sd-btn-primary w-full">Save Plan</button>
        </form>
      </Modal>
    </div>
  );
}

export default SuperAdminPlansPage;
