import React, { useState } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';

const EMPTY = { name: '', email: '', password: '', role: 'cashier' };

function QuickStaff({ staff, reload }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    try {
      await api.post('/staff', form);
      setForm(EMPTY);
      await reload();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add staff.');
    } finally {
      setBusy(false);
    }
  }

  const field = (key, placeholder, type = 'text') => (
    <input
      type={type}
      className="sd-input"
      placeholder={placeholder}
      autoComplete={type === 'password' ? 'new-password' : 'off'}
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          add();
        }
      }}
    />
  );

  return (
    <div className="space-y-2">
      {field('name', 'Staff name')}
      {field('email', 'Login email', 'email')}
      {field('password', 'Password (8+ characters)', 'password')}
      <select className="sd-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
        <option value="manager">Manager</option>
        <option value="cashier">Cashier</option>
        <option value="kitchen">Kitchen</option>
      </select>
      <button type="button" disabled={busy} onClick={add} className="sd-btn-primary w-full">
        + Add staff
      </button>
      <ul className="text-sm text-slate-700 divide-y divide-slate-100">
        {staff.map((s) => (
          <li key={s.id} className="flex justify-between py-1.5">
            <span>{s.name}</span>
            <span className="capitalize text-slate-500">{s.role}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default QuickStaff;
