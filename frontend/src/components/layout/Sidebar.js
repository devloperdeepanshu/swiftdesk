import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  CreditCard,
  ShoppingBag,
  UtensilsCrossed,
  Grid3X3,
  ChefHat,
  Users,
  BarChart3,
  Crown,
  Bell,
  Settings,
  Smartphone,
  History,
  X,
} from 'lucide-react';
import SwiftDeskLogo from '../brand/SwiftDeskLogo';
import { useAuth } from '../../context/AuthContext';

function Sidebar({ open, onClose }) {
  const { user, restaurant, subscription } = useAuth();
  const role = user?.role || 'cashier';

  const navItems = [
    { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard, color: 'text-blue-600', roles: ['owner', 'manager', 'cashier'] },
    { to: '/app/pos', label: 'POS Billing', icon: CreditCard, color: 'text-emerald-600', roles: ['owner', 'manager', 'cashier'] },
    { to: '/app/orders', label: 'Orders', icon: ShoppingBag, color: 'text-amber-600', roles: ['owner', 'manager', 'cashier', 'kitchen'] },
    { to: '/app/kds', label: 'Kitchen Screen', icon: ChefHat, color: 'text-orange-600', roles: ['owner', 'manager', 'cashier', 'kitchen'], module: 'kds' },
    { to: '/app/tables', label: 'Tables & QR', icon: Grid3X3, color: 'text-violet-600', roles: ['owner', 'manager', 'cashier'] },
    { to: '/app/menu', label: 'Menu Items', icon: UtensilsCrossed, color: 'text-rose-500', roles: ['owner', 'manager', 'cashier', 'kitchen'], permission: 'manageMenu' },
    { to: '/app/staff', label: 'Staff & Access', icon: Users, color: 'text-sky-600', roles: ['owner', 'manager'] },
    { to: '/app/activity', label: 'Activity', icon: History, color: 'text-teal-600', roles: ['owner', 'manager'] },
    { to: '/app/reports', label: 'Reports', icon: BarChart3, color: 'text-indigo-600', roles: ['owner', 'manager', 'cashier', 'kitchen'], permission: 'viewReports', module: 'reports' },
    { to: '/app/mobile-app', label: 'Install App', icon: Smartphone, color: 'text-blue-500', roles: ['owner', 'manager'], module: 'mobileApp' },
    { to: '/app/subscription', label: 'Subscription', icon: Crown, color: 'text-amber-500', roles: ['owner'] },
    { to: '/app/notifications', label: 'Alerts', icon: Bell, color: 'text-pink-500', roles: ['owner', 'manager', 'cashier', 'kitchen'] },
    { to: '/app/settings', label: 'Settings', icon: Settings, color: 'text-slate-600', roles: ['owner', 'manager'] },
  ];

  const visibleItems = navItems.filter((item) => {
    if (!item.roles.includes(role)) return false;
    if (item.permission && role !== 'owner' && role !== 'manager' && !user?.permissions?.[item.permission]) return false;
    return true;
  });

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-orange-100 shadow-[4px_0_24px_rgba(15,23,42,0.03)]">
      <div className="h-16 px-4 flex items-center justify-between border-b border-orange-100 shrink-0">
        <SwiftDeskLogo size="sm" theme="light" />
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {restaurant && (
        <div className="px-4 py-3 border-b border-orange-100">
          <div className="rounded-2xl bg-gradient-to-br from-orange-50 to-sky-50 border border-orange-100 px-3.5 py-3">
            <p className="text-sm font-extrabold text-slate-900 truncate">{restaurant.name}</p>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[11px] font-medium text-slate-500 truncate">{restaurant.businessType}</span>
              {subscription && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-blue-600 border border-blue-200 uppercase shadow-sm">
                  {subscription.planName}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const locked = item.module && subscription?.modulesSnapshot?.[item.module] === false;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-[0_6px_16px_rgba(37,99,235,0.28)] sd-keep-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-orange-50/70'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-white' : item.color}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {locked && (
                    <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-700'}`}>
                      Pro
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="px-4 py-3 border-t border-orange-100 text-[11px] font-semibold text-slate-400 text-center">
        Run Smart. Serve Better.
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">{content}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
          <aside className="relative w-72 max-w-[82vw] h-full z-50">{content}</aside>
        </div>
      )}
    </>
  );
}

export default Sidebar;
