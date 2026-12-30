import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { useAuth } from '../../context/AuthContext';

function AppLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { subscription, user } = useAuth();
  const { pathname } = useLocation();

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
    <MotionConfig reducedMotion="user">
    <div className="sd-light sd-app min-h-screen flex text-slate-800">
      <div key={`bar-${pathname}`} className="sd-routebar" aria-hidden="true" />
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <Topbar onOpenMenu={() => setSidebarOpen(true)} />
        {isExpired && user?.role === 'owner' && (
          <div className="bg-rose-50 border-b border-rose-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-800">
            <span className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
              Your free trial or subscription has ended. Upgrade to keep billing uninterrupted.
            </span>
            <Link to="/app/subscription" className="underline font-semibold text-rose-700 hover:text-rose-900">
              Manage Plan
            </Link>
          </div>
        )}
        {!isExpired && trialDaysLeft !== null && trialDaysLeft <= 5 && user?.role === 'owner' && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800">
            <span className="font-medium">
              Your free trial ends in <strong>{trialDaysLeft}</strong> day{trialDaysLeft === 1 ? '' : 's'}.
            </span>
            <Link to="/app/subscription" className="font-bold text-blue-600 hover:underline">
              View Plans
            </Link>
          </div>
        )}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <motion.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }}>
            {children}
          </motion.div>
        </main>
      </div>
    </div>
    </MotionConfig>
  );
}

export default AppLayout;
