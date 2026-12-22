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
  X,
} from 'lucide-react';
import SwiftDeskLogo from '../brand/SwiftDeskLogo';
import { useAuth } from '../../context/AuthContext';

function Sidebar({ open, onClose }) {
  const { user, restaurant, subscription } = useAuth();
  const role = user?.role || 'cashier';

  const navItems = [
    { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['owner', 'manager', 'cashier'] },
    { to: '/app/pos', label: 'POS & Billing', icon: CreditCard, roles: ['owner', 'manager', 'cashier'] },
    { to: '/app/orders', label: 'Orders', icon: ShoppingBag, roles: ['owner', 'manager', 'cashier', 'kitchen'] },
    { to: '/app/kds', label: 'Kitchen Display', icon: ChefHat, roles: ['owner', 'manager', 'cashier', 'kitchen'], module: 'kds' },
    { to: '/app/tables', label: 'Tables & QR', icon: Grid3X3, roles: ['owner', 'manager', 'cashier'] },
    { to: '/app/menu', label: 'Menu & Items', icon: UtensilsCrossed, roles: ['owner', 'manager'], permission: 'manageMenu' },
    { to: '/app/staff', label: 'Staff & Roles', icon: Users, roles: ['owner'] },
    { to: '/app/reports', label: 'Reports', icon: BarChart3, roles: ['owner', 'manager'], permission: 'viewReports', module: 'reports' },
    { to: '/app/subscription', label: 'Subscription', icon: Crown, roles: ['owner'] },
    { to: '/app/notifications', label: 'Notifications', icon: Bell, roles: ['owner', 'manager', 'cashier', 'kitchen'] },
    { to: '/app/settings', label: 'Settings', icon: Settings, roles: ['owner'] },
  ];

  const visibleItems = navItems.filter((item) => {
    if (!item.roles.includes(role)) return false;
    if (item.permission && role !== 'owner' && !user?.permissions?.[item.permission]) return false;
    return true;
  });

  const content = (
    <div className="flex flex-col h-full bg-navy-900/95 border-r border-subtle backdrop-blur-xl">
      <div className="h-16 px-4 flex items-center justify-between border-b border-subtle shrink-0">
        <SwiftDeskLogo size="sm" />
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {restaurant && (
        <div className="px-4 py-3 border-b border-subtle">
          <div className="rounded-xl bg-navy-800/80 border border-subtle px-3 py-2.5">
            <p className="text-xs font-bold text-white truncate">{restaurant.name}</p>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[11px] text-slate-400 truncate">{restaurant.businessType}</span>
              {subscription && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-brand-blue/15 text-brand-cyan border border-brand-blue/30 uppercase">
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
                `flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-brand-blue/25 to-brand-electric/10 text-white border border-brand-blue/35 shadow-glow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`
              }
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {locked && (
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                  Pro
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="px-4 py-3 border-t border-subtle text-[11px] text-slate-500">
        Run Smart. Serve Better.
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">{content}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <aside className="relative w-72 max-w-[82vw] h-full z-50">{content}</aside>
        </div>
      )}
    </>
  );
}

export default Sidebar;
