import React from 'react';

function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-navy-600/80 bg-navy-900/40">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-brand-blue/10 border border-brand-blue/25 flex items-center justify-center mb-3.5 text-brand-cyan">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h4 className="text-base font-semibold text-white">{title}</h4>
      {description && <p className="text-sm text-slate-400 mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export default EmptyState;
