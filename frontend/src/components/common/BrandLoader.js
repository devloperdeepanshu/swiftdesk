import React from 'react';

// SwiftDesk branded loading animation, used wherever a whole screen is waiting.
function BrandLoader({ label, dark = false }) {
  return (
    <div className="flex flex-col items-center gap-5" role="status">
      <div className="sd-loader-orbit" aria-hidden="true">
        <span className="sd-loader-ring"><i /><i /><i /></span>
        <img src="/brand/swiftdesk-mark.png" alt="" width={148} height={128} className="sd-loader-mark" />
      </div>
      <p className={`text-lg font-extrabold tracking-tight ${dark ? 'text-white' : 'text-slate-900'}`}>
        Swift<span className={dark ? 'text-brand-electric' : 'text-blue-600'}>Desk</span>
      </p>
      <div className="sd-loader-track" aria-hidden="true"><span /></div>
      <p className={`text-sm font-medium ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
        {label}
        <span className="sd-dots" aria-hidden="true"><i /><i /><i /></span>
      </p>
    </div>
  );
}

export default BrandLoader;
