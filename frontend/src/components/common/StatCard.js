import React from 'react';
import { useLocation } from 'react-router-dom';

function StatCard({ title, value, subtitle, icon: Icon, accent = 'blue' }) {
  const { pathname } = useLocation();
  const isLight = /^\/(app|m|track)(\/|$)/.test(pathname);

  const darkAccents = {
    blue: 'bg-brand-blue/15 text-brand-cyan border-brand-blue/30',
    emerald: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    amber: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    purple: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    rose: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  };

  const lightAccents = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    purple: 'bg-violet-50 text-violet-600 border-violet-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
  };

  const accents = isLight ? lightAccents : darkAccents;

  return (
    <div
      className={`p-5 flex items-start justify-between gap-4 transition ${
        isLight
          ? 'bg-white rounded-3xl border border-orange-100/90 shadow-[0_6px_22px_rgba(15,23,42,0.05)] hover:shadow-[0_10px_28px_rgba(37,99,235,0.09)]'
          : 'sd-card hover:border-brand-blue/30'
      }`}
    >
      <div className="min-w-0">
        <p className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
          {title}
        </p>
        <p className={`text-2xl sm:text-3xl font-extrabold mt-1.5 tracking-tight truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
          {value}
        </p>
        {subtitle && <p className={`text-xs mt-1 font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${accents[accent] || accents.blue}`}>
          <Icon className="w-6 h-6" />
        </div>
      )}
    </div>
  );
}

export default StatCard;
