import React from 'react';
import { useLocation } from 'react-router-dom';

const DARK_STYLES = {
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

const LIGHT_STYLES = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  accepted: 'bg-sky-50 text-sky-700 border-sky-200',
  preparing: 'bg-blue-50 text-blue-700 border-blue-200',
  ready: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  unpaid: 'bg-amber-50 text-amber-700 border-amber-200',
  refunded: 'bg-slate-100 text-slate-600 border-slate-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  trial: 'bg-blue-50 text-blue-700 border-blue-200',
  expired: 'bg-rose-50 text-rose-700 border-rose-200',
  suspended: 'bg-rose-50 text-rose-700 border-rose-200',
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  occupied: 'bg-amber-50 text-amber-700 border-amber-200',
  reserved: 'bg-purple-50 text-purple-700 border-purple-200',
  open: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-sky-50 text-sky-700 border-sky-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

function StatusBadge({ status, label }) {
  const { pathname } = useLocation();
  const isLight = /^\/(app|m|track)(\/|$)/.test(pathname);
  const key = String(status || '').toLowerCase();
  const display = label || String(status || '').replace(/_/g, ' ');
  const map = isLight ? LIGHT_STYLES : DARK_STYLES;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide border ${
        map[key] || (isLight ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-slate-500/15 text-slate-300 border-slate-500/30')
      }`}
    >
      <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
      {display}
    </span>
  );
}

export default StatusBadge;
