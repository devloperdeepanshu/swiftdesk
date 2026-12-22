import React from 'react';

const STYLES = {
  pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  accepted: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  preparing: 'bg-brand-blue/20 text-brand-cyan border-brand-blue/40',
  ready: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  paid: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  unpaid: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  refunded: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  active: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  trial: 'bg-brand-blue/20 text-brand-cyan border-brand-blue/40',
  expired: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  suspended: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  available: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  occupied: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  reserved: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  open: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  in_progress: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

function StatusBadge({ status, label }) {
  const key = String(status || '').toLowerCase();
  const display = label || String(status || '').replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide border ${
        STYLES[key] || 'bg-slate-500/15 text-slate-300 border-slate-500/30'
      }`}
    >
      {display}
    </span>
  );
}

export default StatusBadge;
