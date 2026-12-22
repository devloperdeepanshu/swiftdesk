import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Users, Shield } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDateTime, getRoleLabel } from '../../utils/format';

function StaffPage() {
  const toast = useToast();
  const [staff, setStaff] = useState([]);
  const [limit, setLimit] = useState(15);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'cashier',
    isActive: true,
    permissions: { manageMenu: false, viewReports: false, manageTables: true, manageOrders: true },
  });

  const loadStaff = useCallback(async () => {
    try {
      const res = await api.get('/staff');
      setStaff(res.data.data || []);
      setLimit(res.data.limit || 15);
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
      permissions: { manageMenu: false, viewReports: false, manageTables: true, manageOrders: true },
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
        toast.success('Staff member updated.');
      } else {
        await api.post('/staff', payload);
        toast.success('Staff account created.');
      }
      setModalOpen(false);
      loadStaff();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save staff member.');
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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Staff & Role Permissions</h1>
          <p className="text-sm text-slate-400">
            Active accounts: <strong className="text-white">{staff.filter((s) => s.isActive).length}</strong> / {limit} plan limit
          </p>
        </div>
        <button type="button" onClick={openAdd} className="sd-btn-primary">
          <Plus className="w-4 h-4" /> Add Staff Member
        </button>
      </div>

      {/* Role Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { role: 'Owner', desc: 'Full workspace, staff, reports & billing' },
          { role: 'Manager', desc: 'Operations, orders, tables & allowed modules' },
          { role: 'Cashier', desc: 'Fast POS billing, orders & tables' },
          { role: 'Kitchen Staff', desc: 'Kitchen Display & order prep updates' },
        ].map((r) => (
          <div key={r.role} className="sd-card p-3.5">
            <p className="text-xs font-bold text-brand-cyan flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" /> {r.role}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">{r.desc}</p>
          </div>
        ))}
      </div>

      <div className="sd-card overflow-hidden">
        {loading ? (
          <div className="h-48 animate-pulse" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-subtle bg-navy-900/60">
                  <th className="px-4 py-3">Staff Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle/60">
                {staff.map((m) => (
                  <tr key={m.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-white flex items-center gap-2">
                        <Users className="w-4 h-4 text-slate-500" /> {m.name}
                      </p>
                      <p className="text-xs text-slate-400">{m.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-semibold text-brand-cyan uppercase">{getRoleLabel(m.role)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={m.isActive ? 'active' : 'suspended'} label={m.isActive ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{m.lastLoginAt ? formatDateTime(m.lastLoginAt) : 'Never'}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button type="button" onClick={() => openEdit(m)} className="sd-btn-secondary !py-1.5 !px-2.5 !text-xs">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {m.role !== 'owner' && (
                          <button type="button" onClick={() => handleDelete(m)} className="sd-btn-danger !py-1.5 !px-2.5 !text-xs">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Staff Member' : 'Add Staff Member'} size="md">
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
            <div>
              <label className="sd-label">{editing ? 'New Password (Optional)' : 'Password *'}</label>
              <input
                required={!editing}
                minLength={8}
                type="password"
                className="sd-input"
                placeholder="Min 8 chars"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            {editing?.role !== 'owner' && (
              <div>
                <label className="sd-label">Role</label>
                <select className="sd-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="manager">Manager</option>
                  <option value="cashier">Cashier</option>
                  <option value="kitchen">Kitchen Staff</option>
                </select>
              </div>
            )}
          </div>

          {form.role === 'manager' && (
            <div className="p-3.5 rounded-xl bg-navy-900 border border-subtle space-y-2">
              <p className="sd-label !mb-1">Manager Permissions (Enforced on Backend)</p>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
                {[
                  { key: 'manageMenu', label: 'Manage Menu' },
                  { key: 'viewReports', label: 'View Sales Reports' },
                  { key: 'manageTables', label: 'Manage Tables' },
                  { key: 'manageOrders', label: 'Manage Orders' },
                ].map((p) => (
                  <label key={p.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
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
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Account active (can sign in)
            </label>
          )}

          <button type="submit" className="sd-btn-primary w-full">
            {editing ? 'Save Changes' : 'Create Staff Account'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

export default StaffPage;
