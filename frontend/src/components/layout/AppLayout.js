import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { useAuth } from '../../context/AuthContext';

function AppLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { subscription, user } = useAuth();

  const trialDaysLeft = (() => {
    if (!subscription || subscription.status !== 'trial' || !subscription.trialEndAt) return null;
    const diff = new Date(subscription.trialEndAt).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  })();

  const isExpired =
    subscription &&
    (subscription.status === 'expired' ||
      subscription.status === 'cancelled' ||
      (trialDaysLeft !== null && trialDaysLeft <= 0));

  return (
    <div className="min-h-screen flex bg-navy-950 text-slate-100">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <Topbar onOpenMenu={() => setSidebarOpen(true)} />
        {isExpired && user?.role === 'owner' && (
          <div className="bg-rose-500/15 border-b border-rose-500/30 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-200">
            <span className="flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              Your SwiftDesk subscription or free trial has ended. Upgrade to keep billing uninterrupted.
            </span>
            <Link to="/app/subscription" className="underline font-bold text-white hover:text-brand-cyan">
              Manage Subscription
            </Link>
          </div>
        )}
        {!isExpired && trialDaysLeft !== null && trialDaysLeft <= 5 && user?.role === 'owner' && (
          <div className="bg-brand-blue/15 border-b border-brand-blue/30 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-200">
            <span>
              Free trial ends in <strong>{trialDaysLeft}</strong> day{trialDaysLeft === 1 ? '' : 's'}.
            </span>
            <Link to="/app/subscription" className="font-semibold text-brand-cyan hover:underline">
              View Plans
            </Link>
          </div>
        )}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}

export default AppLayout;
