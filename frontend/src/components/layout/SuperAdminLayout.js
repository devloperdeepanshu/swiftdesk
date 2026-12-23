import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ShieldCheck, Building2, Layers, MessageSquare, Activity, LogOut, LayoutDashboard } from 'lucide-react';
import SwiftDeskLogo from '../brand/SwiftDeskLogo';
import { useSuperAdmin } from '../../context/SuperAdminContext';

function SuperAdminLayout({ children }) {
  const { admin, logout } = useSuperAdmin();
  const navigate = useNavigate();

  const items = [
    { to: '/super-admin/dashboard', label: 'Platform Overview', icon: LayoutDashboard },
    { to: '/super-admin/restaurants', label: 'Restaurants', icon: Building2 },
    { to: '/super-admin/plans', label: 'Subscription Plans', icon: Layers },
    { to: '/super-admin/support', label: 'Support Requests', icon: MessageSquare },
    { to: '/super-admin/activity', label: 'Activity Logs', icon: Activity },
  ];

  function handleLogout() {
    logout();
    navigate('/super-admin/login');
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-navy-950 text-slate-100">
      <aside className="lg:w-64 shrink-0 bg-navy-900 border-b lg:border-b-0 lg:border-r border-subtle flex flex-col">
        <div className="p-4 border-b border-subtle flex items-center justify-between lg:flex-col lg:items-start gap-2">
          <SwiftDeskLogo size="sm" />
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-blue/20 text-brand-cyan border border-brand-blue/35">
            <ShieldCheck className="w-3 h-3" /> Super Admin
          </span>
        </div>

        <nav className="flex flex-wrap content-start lg:flex-col lg:flex-nowrap gap-1 p-3 flex-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition ${
                    isActive
                      ? 'bg-brand-blue/20 text-white border border-brand-blue/40'
                      : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
          <button type="button" onClick={handleLogout} className="lg:hidden flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-300">
            <LogOut className="w-4 h-4" /> Log out
          </button>
        </nav>

        <div className="hidden lg:flex items-center justify-between p-4 border-t border-subtle">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">{admin?.name}</p>
            <p className="text-[10px] text-slate-400 truncate">{admin?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-white/5"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      <main className="flex-1 p-4 sm:p-6 max-w-[1500px] w-full mx-auto">{children}</main>
    </div>
  );
}

export default SuperAdminLayout;
