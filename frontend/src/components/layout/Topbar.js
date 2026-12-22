import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, Wifi, WifiOff, CreditCard } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { getRoleLabel } from '../../utils/format';
import api from '../../services/api';

function Topbar({ onOpenMenu }) {
  const { user, logout } = useAuth();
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

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <header className="sticky top-0 z-20 h-16 bg-navy-900/85 backdrop-blur-xl border-b border-subtle px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          className="lg:hidden p-2 rounded-xl bg-navy-800 border border-subtle text-slate-200 hover:text-white"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs font-medium px-2.5 py-1 rounded-full border border-subtle bg-navy-800/70">
          {connected ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300">Live Sync</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-400">Connecting...</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {user?.role !== 'kitchen' && (
          <Link to="/app/pos" className="hidden sm:inline-flex sd-btn-primary !py-2 !px-3.5 !text-xs">
            <CreditCard className="w-3.5 h-3.5" />
            Quick POS
          </Link>
        )}

        <Link
          to="/app/notifications"
          className="relative p-2.5 rounded-xl bg-navy-800/80 border border-subtle text-slate-300 hover:text-white hover:border-brand-blue/40 transition"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-electric text-white text-[10px] font-bold flex items-center justify-center shadow-glow-sm">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>

        <div className="hidden md:flex flex-col items-end leading-tight px-2">
          <span className="text-xs font-semibold text-white">{user?.name}</span>
          <span className="text-[10px] text-brand-cyan font-medium uppercase tracking-wide">
            {getRoleLabel(user?.role)}
          </span>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="p-2.5 rounded-xl bg-navy-800/80 border border-subtle text-slate-300 hover:text-rose-300 hover:border-rose-500/40 transition"
          title="Log out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

export default Topbar;
