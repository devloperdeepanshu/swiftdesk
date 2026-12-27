import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, CreditCard, ShoppingBag, UtensilsCrossed, Grid3X3, ChefHat, Users,
  BarChart3, Crown, Bell, Settings, Smartphone, History, Wallet, X,
} from 'lucide-react';
import SwiftDeskLogo from '../brand/SwiftDeskLogo';
import { useAuth } from '../../context/AuthContext';

const STAFF = ['owner', 'manager', 'cashier', 'kitchen'];
const FRONT = ['owner', 'manager', 'cashier'];
const ADMIN = ['owner', 'manager'];

const SECTIONS = [
  {
    title: 'Daily operations',
    items: [
      { to: '/app/dashboard', label: 'Overview', icon: LayoutDashboard, roles: FRONT },
      { to: '/app/orders', label: 'Live Orders', icon: ShoppingBag, roles: STAFF },
      { to: '/app/orders?tab=cashier', label: 'Cashier / To Pay', icon: Wallet, roles: FRONT },
      { to: '/app/pos', label: 'POS / Billing', icon: CreditCard, roles: FRONT },
      { to: '/app/kds', label: 'Kitchen Display', icon: ChefHat, roles: STAFF, module: 'kds' },
      { to: '/app/tables', label: 'Tables & QR Ordering', icon: Grid3X3, roles: FRONT },
    ],
  },
  {
    title: 'Manage',
    items: [
      { to: '/app/menu', label: 'Menu', icon: UtensilsCrossed, roles: STAFF, permission: 'manageMenu' },
      { to: '/app/reports', label: 'Reports', icon: BarChart3, roles: STAFF, permission: 'viewReports', module: 'reports' },
      { to: '/app/staff', label: 'Staff & Access', icon: Users, roles: ADMIN },
      { to: '/app/activity', label: 'Activity', icon: History, roles: ADMIN },
    ],
  },
  {
    title: 'Account',
    items: [
      { to: '/app/notifications', label: 'Alerts', icon: Bell, roles: STAFF },
      { to: '/app/mobile-app', label: 'Install App', icon: Smartphone, roles: ADMIN, module: 'mobileApp' },
      { to: '/app/subscription', label: 'Subscription', icon: Crown, roles: ['owner'] },
      { to: '/app/settings', label: 'Settings', icon: Settings, roles: ADMIN },
    ],
  },
];

function Sidebar({ open, onClose }) {
  const { user, restaurant, subscription } = useAuth();
  const location = useLocation();
  const role = user?.role || 'cashier';

  const isNavItemActive = (to, defaultActive) => {
    const [targetPath, targetSearch] = to.split('?');
    if (location.pathname !== targetPath) return false;
    if (targetPath === '/app/orders') {
      const tab = new URLSearchParams(location.search).get('tab');
      if (targetSearch === 'tab=cashier') {
        return tab === 'cashier' || (!tab && role === 'cashier');
      }
      return tab === 'live' || (!tab && role !== 'cashier');
    }
    return defaultActive;
  };

  const canSee = (item) => {
    if (!item.roles.includes(role)) return false;
    if (item.permission && !ADMIN.includes(role) && !user?.permissions?.[item.permission]) return false;
    return true;
  };

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 shrink-0">
        <SwiftDeskLogo size="sm" theme="light" />
        <button type="button" onClick={onClose} className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Close sidebar">
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {SECTIONS.map((section) => {
          const items = section.items.filter(canSee);
          if (!items.length) return null;
          return (
            <div key={section.title}>
              <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{section.title}</p>
              <div className="space-y-0.5">
                {items.map(({ to, label, icon: Icon, module }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                        isNavItemActive(to, isActive) ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    <span className="truncate flex-1">{label}</span>
                    {module && subscription?.modulesSnapshot?.[module] === false && (
                      <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                        {module === 'mobileApp' ? 'Growth' : 'Upgrade'}
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      {restaurant && (
        <div className="px-4 py-3 border-t border-slate-200">
          <p className="text-sm font-semibold text-slate-900 truncate">{restaurant.name}</p>
          <p className="text-xs text-slate-500 truncate">
            {restaurant.businessType}
            {subscription?.planName ? ` · ${subscription.planName} plan` : ''}
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 fixed inset-y-0 left-0 z-30">{content}</aside>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-slate-900/30" onClick={onClose} />
            <motion.aside initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: 0.2 }} className="relative w-72 max-w-[82vw] h-full z-50">
              {content}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

export default Sidebar;
