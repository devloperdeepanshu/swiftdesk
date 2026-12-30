import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, Crown, LogOut, Menu, Plus, Settings } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { getRoleLabel } from '../../utils/format';
import api from '../../services/api';

function Topbar({ onOpenMenu }) {
  const { user, restaurant, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const { socket, connected } = useSocket();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    api
      .get('/notifications')
      .then((res) => {
        if (mounted && res.data?.success) setUnreadCount(res.data.unreadCount || 0);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = () => setUnreadCount((c) => c + 1);
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !menuRef.current?.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menuOpen]);

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const accountLinks = [
    { to: '/app/settings', label: 'Restaurant settings', icon: Settings, roles: ['owner', 'manager'] },
    { to: '/app/subscription', label: 'Subscription', icon: Crown, roles: ['owner'] },
  ].filter((l) => l.roles.includes(user?.role));

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/85 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button type="button" onClick={onOpenMenu} className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100" aria-label="Open menu">
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">{restaurant?.name}</p>
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'sd-live-dot bg-emerald-500' : 'bg-slate-300'}`} />
            {connected ? 'Live updates on' : 'Connecting…'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {user?.role !== 'kitchen' && (
          <Link to="/app/pos" className="hidden sm:inline-flex sd-btn-primary !py-2">
            <Plus className="w-4 h-4" /> New bill
          </Link>
        )}
        <Link to="/app/notifications" className="relative p-2.5 rounded-lg text-slate-600 hover:bg-slate-100" aria-label="Notifications">
          <Bell key={unreadCount} className={`w-5 h-5 ${unreadCount > 0 ? 'sd-ring' : ''}`} />
          {unreadCount > 0 && (
            <span key={unreadCount} className="sd-pop absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold flex items-center justify-center">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>

        <div className="relative" ref={menuRef}>
          <button type="button" onClick={() => setMenuOpen((v) => !v)} className="flex items-center gap-2 p-1 rounded-lg hover:bg-slate-100" aria-haspopup="menu" aria-expanded={menuOpen} aria-label="Account menu">
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-100 to-violet-100 text-blue-800 border border-violet-200 text-sm font-semibold flex items-center justify-center uppercase">
              {(user?.name || 'U').slice(0, 1)}
            </span>
            <span className="hidden md:block text-sm font-medium text-slate-800 max-w-[140px] truncate">{user?.name}</span>
            <ChevronDown className="hidden md:block w-4 h-4 text-slate-400" />
          </button>
          <AnimatePresence>
            {menuOpen && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }} role="menu" className="absolute right-0 mt-2 w-60 sd-panel !shadow-lg py-1.5">
                <div className="px-4 py-2 border-b border-slate-100">
                  <p className="text-sm font-semibold text-slate-900 truncate">{user?.name}</p>
                  <p className="text-xs text-slate-500 truncate">{getRoleLabel(user?.role)} · {user?.email}</p>
                </div>
                {accountLinks.map(({ to, label, icon: Icon }) => (
                  <Link key={to} to={to} role="menuitem" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
                    <Icon className="w-4 h-4 text-slate-400" /> {label}
                  </Link>
                ))}
                <button type="button" role="menuitem" onClick={handleLogout} className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-rose-700 hover:bg-rose-50">
                  <LogOut className="w-4 h-4" /> Log out
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}

export default Topbar;
