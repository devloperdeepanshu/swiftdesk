import React from 'react';
import { useLocation } from 'react-router-dom';
import SwiftDeskLogo from '../brand/SwiftDeskLogo';

function LoadingScreen({ label = 'Loading SwiftDesk...' }) {
  const { pathname } = useLocation();
  const isLight = /^\/(app|m|track)(\/|$)/.test(pathname);

  if (isLight) {
    return (
      <div className="sd-light min-h-screen flex flex-col items-center justify-center gap-4 p-6">
        <SwiftDeskLogo size="lg" stacked theme="light" />
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
          <span className="w-4 h-4 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
          <span>{label}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-navy-950 gap-5 p-6">
      <div className="relative">
        <div className="absolute -inset-6 rounded-full bg-brand-blue/20 blur-2xl animate-pulse" />
        <SwiftDeskLogo size="lg" stacked />
      </div>
      <div className="flex items-center gap-2.5 text-sm text-slate-400">
        <span className="w-4 h-4 rounded-full border-2 border-brand-electric border-t-transparent animate-spin" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export default LoadingScreen;
