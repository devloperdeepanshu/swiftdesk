import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Users, Shield, KeyRound, Eye, EyeOff } from 'lucide-react';
import api from '../../services/api';
import { getCached, setCached } from '../../utils/pageCache';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDateTime, getRoleLabel } from '../../utils/format';
import { CardsSkeleton } from '../../components/common/Skeletons';
import StationLogo from '../../components/common/StationLogo';

const DEFAULT_PERMS = {
  manager: { manageMenu: true, viewReports: true, manageTables: true, manageOrders: true },
  cashier: { manageMenu: false, viewReports: false, manageTables: true, manageOrders: true },
  kitchen: { manageMenu: false, viewReports: false, manageTables: false, manageOrders: true },
};

function StaffPage() {
  const toast = useToast();
  const [staff, setStaff] = useState(() => getCached('staff:list')?.staff || []);
  const [limit, setLimit] = useState(() => getCached('staff:list')?.limit || 15);
  const [loading, setLoading] = useState(() => !getCached('staff:list'));

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'cashier',
    isActive: true,
    permissions: { ...DEFAULT_PERMS.cashier },
  });

  // Quick Reset Password modal
  const [pwTarget, setPwTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const loadStaff = useCallback(async () => {
    try {
      const res = await api.get('/staff');
      const list = res.data.data || [];
      const lim = res.data.limit || 15;
      setStaff(list);
      setLimit(lim);
      setCached('staff:list', { staff: list, limit: lim });
    } catch (err) {
      toast.error('Failed to load staff accounts.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  function openAdd() {
    setEditing(null);
    setForm({
      name: '',
      email: '',
      phone: '',
      password: '',
      role: 'cashier',
      isActive: true,
      permissions: { ...DEFAULT_PERMS.cashier },
    });
    setModalOpen(true);
  }

  function openEdit(member) {
    setEditing(member);
    setForm({
      name: member.name,
      email: member.email,
      phone: member.phone || '',
      password: '',
      role: member.role,
      isActive: member.isActive,
      permissions: {
        manageMenu: Boolean(member.permissions?.manageMenu),
        viewReports: Boolean(member.permissions?.viewReports),
        manageTables: Boolean(member.permissions?.manageTables),
        manageOrders: Boolean(member.permissions?.manageOrders),
      },
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (editing && !payload.password) delete payload.password;
      if (editing) {
        await api.put(`/staff/${editing.id}`, payload);
        toast.success('Staff details & access saved!');
      } else {
        await api.post('/staff', payload);
        toast.success('Staff account created!');
      }
      setModalOpen(false);
      loadStaff();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save staff member.');
    }
  }

  async function handleQuickPasswordReset(e) {
    e.preventDefault();
    if (!pwTarget) return;
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    setSavingPw(true);
    try {
      await api.put(`/staff/${pwTarget.id}`, { password: newPassword });
      toast.success(`Password updated for ${pwTarget.name}!`);
      setPwTarget(null);
      setNewPassword('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update password.');
    } finally {
      setSavingPw(false);
    }
  }

  async function handleDelete(member) {
    if (!window.confirm(`Remove staff account "${member.name}"?`)) return;
    try {
      await api.delete(`/staff/${member.id}`);
      toast.success('Staff member removed.');
      loadStaff();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove staff.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 flex items-center gap-2.5"><StationLogo name="staff" />Staff & Access Control</h1>
          <p className="text-sm text-slate-500">
            Active staff: <strong className="text-slate-900">{staff.filter((s) => s.isActive).length}</strong> / {limit} plan limit. Change passwords & control access anytime.
          </p>
        </div>
        <button type="button" onClick={openAdd} className="sd-btn-primary">
          <Plus className="w-4 h-4" /> Add Staff Member
        </button>
      </div>

      {/* Role Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { role: 'Owner', desc: 'Full control over restaurant, staff & billing', cls: 'bg-blue-50 border-blue-200 text-blue-700' },
          { role: 'Manager', desc: 'Operations, orders, tables, menu & reports', cls: 'bg-violet-50 border-violet-200 text-violet-700' },
          { role: 'Cashier', desc: 'Fast POS billing, orders & tables', cls: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
          { role: 'Kitchen Staff', desc: 'Kitchen screen & order status updates', cls: 'bg-amber-50 border-amber-200 text-amber-700' },
        ].map((r) => (
          <div key={r.role} className={`rounded-2xl border p-4 ${r.cls}`}>
            <p className="text-xs font-semibold flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" /> {r.role}
            </p>
            <p className="text-xs text-slate-600 mt-1">{r.desc}</p>
          </div>
        ))}
      </div>

      {/* Staff Cards List */}
      {loading ? (
        <CardsSkeleton variant="person" count={4} className="grid grid-cols-1 md:grid-cols-2 gap-4" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {staff.map((m) => (
            <div
              key={m.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-sky-400 text-white font-semibold text-base flex items-center justify-center shrink-0 uppercase sd-keep-white">
                    {(m.name || 'S').slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-slate-900 truncate flex items-center gap-2">
                      {m.name}
                    </h3>
                    <p className="text-xs text-slate-500 truncate">{m.email}</p>
                    <p className="text-[11px] font-bold text-blue-600 uppercase mt-0.5">{getRoleLabel(m.role)}</p>
                  </div>
                </div>
                <StatusBadge status={m.isActive ? 'active' : 'suspended'} label={m.isActive ? 'Active' : 'Off'} />
              </div>

              {/* Clear Access Pills */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Allowed Access</p>
                <div className="flex flex-wrap gap-1.5">
                  {m.role === 'owner' ? (
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      Full Admin Access
                    </span>
                  ) : (
                    <>
                      {m.permissions?.manageOrders && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          Orders / KDS
                        </span>
                      )}
                      {m.permissions?.manageTables && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-violet-50 text-violet-700 border border-violet-200">
                          Tables
                        </span>
                      )}
                      {m.permissions?.manageMenu && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          Menu Edit
                        </span>
                      )}
                      {m.permissions?.viewReports && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Reports
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <span className="text-[11px] text-slate-400">
                  Last login: {m.lastLoginAt ? formatDateTime(m.lastLoginAt) : 'Never'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPwTarget(m);
                      setNewPassword('');
                      setShowNewPw(false);
                    }}
                    className="sd-btn-secondary !py-1.5 !px-3 !text-xs !border-amber-200 !bg-amber-50 !text-amber-800 hover:!bg-amber-100"
                    title="Change Password"
                  >
                    <KeyRound className="w-3.5 h-3.5" /> Password
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(m)}
                    className="sd-btn-secondary !py-1.5 !px-3 !text-xs"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Access
                  </button>
                  {m.role !== 'owner' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(m)}
                      className="sd-btn-danger !py-1.5 !px-2.5 !text-xs"
                      title="Delete staff"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Quick Change Password Modal */}
      <Modal
        open={Boolean(pwTarget)}
        onClose={() => setPwTarget(null)}
        title={`Change Password — ${pwTarget?.name || ''}`}
        subtitle={`Login email: ${pwTarget?.email || ''}`}
        size="sm"
      >
        <form onSubmit={handleQuickPasswordReset} className="space-y-4">
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
            For security, existing passwords cannot be viewed — set a fresh password below and share it with {pwTarget?.name}.
          </div>
          <div>
            <label className="sd-label">New Password *</label>
            <div className="relative">
              <input
                required
                minLength={8}
                type={showNewPw ? 'text' : 'password'}
                className="sd-input pr-10"
                placeholder="Minimum 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowNewPw((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={savingPw} className="sd-btn-primary w-full !py-3">
            <KeyRound className="w-4 h-4" />
            {savingPw ? 'Updating Password...' : 'Save New Password'}
          </button>
        </form>
      </Modal>

      {/* Add / Edit Access Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Access — ${editing.name}` : 'Add Staff Member'}
        subtitle="Choose role and exactly which panels this person can use"
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="sd-label">Full Name *</label>
              <input required className="sd-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="sd-label">Phone</label>
              <input className="sd-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="sd-label">Email Address *</label>
              <input
                required
                disabled={Boolean(editing)}
                type="email"
                className="sd-input disabled:opacity-60"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            {!editing && (
              <div>
                <label className="sd-label">Password *</label>
                <input
                  required
                  minLength={8}
                  type="password"
                  className="sd-input"
                  placeholder="Min 8 characters"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
            )}
            {editing?.role !== 'owner' && (
              <div>
                <label className="sd-label">Role</label>
                <select
                  className="sd-input"
                  value={form.role}
                  onChange={(e) => {
                    const nextRole = e.target.value;
                    setForm({
                      ...form,
                      role: nextRole,
                      permissions: { ...(DEFAULT_PERMS[nextRole] || DEFAULT_PERMS.cashier) },
                    });
                  }}
                >
                  <option value="manager">Manager</option>
                  <option value="cashier">Cashier</option>
                  <option value="kitchen">Kitchen Staff</option>
                </select>
              </div>
            )}
          </div>

          {editing?.role !== 'owner' && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <p className="sd-label !mb-0 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-600" /> Panel Permissions (Backend Enforced)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-bold text-slate-700">
                {[
                  { key: 'manageOrders', label: 'Manage Orders & KDS' },
                  { key: 'manageTables', label: 'Manage Tables & QR' },
                  { key: 'manageMenu', label: 'Add / Edit Menu Items' },
                  { key: 'viewReports', label: 'View Sales Reports' },
                ].map((p) => (
                  <label key={p.key} className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      className="w-4 h-4 accent-blue-600"
                      checked={form.permissions[p.key]}
                      onChange={(e) =>
                        setForm({ ...form, permissions: { ...form.permissions, [p.key]: e.target.checked } })
                      }
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            </div>
          )}

          {editing?.role !== 'owner' && (
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 accent-blue-600"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Account active (allowed to log in)
            </label>
          )}

          <button type="submit" className="sd-btn-primary w-full !py-3">
            {editing ? 'Save Access Changes' : 'Create Staff Account'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

export default StaffPage;
