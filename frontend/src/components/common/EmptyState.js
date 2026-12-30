import React from 'react';
import { useLocation } from 'react-router-dom';

function EmptyState({ icon: Icon, title, description, action }) {
  const { pathname } = useLocation();
  const isLight = /^\/(app|m|track)(\/|$)/.test(pathname);

  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-12 px-6 rounded-xl border border-dashed ${
        isLight
          ? 'border-slate-200 bg-white/80'
          : 'border-navy-600/80 bg-navy-900/40'
      }`}
    >
      {Icon && isLight && (
        <div className="sd-empty-art" aria-hidden="true">
          <i /><i /><i />
          <span className="sd-empty-icon"><Icon className="w-7 h-7" /></span>
        </div>
      )}
      {Icon && !isLight && (
        <div className="w-14 h-14 rounded-2xl border flex items-center justify-center mb-3.5 bg-brand-blue/10 border-brand-blue/25 text-brand-cyan">
          <Icon className="w-7 h-7" />
        </div>
      )}
      <h4 className={`text-base font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>{title}</h4>
      {description && (
        <p className={`text-sm mt-1 max-w-md ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export default EmptyState;
