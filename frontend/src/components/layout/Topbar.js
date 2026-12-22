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
    <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-xl border-b border-orange-100 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          className="lg:hidden p-2 rounded-xl bg-orange-50 border border-orange-100 text-slate-700 hover:bg-orange-100"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div
          className={`hidden sm:flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${
            connected
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-slate-50 border-slate-200 text-slate-500'
          }`}
        >
          {connected ? (
            <>
              <Wifi className="w-3.5 h-3.5" />
              <span>Live</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5" />
              <span>Connecting</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {user?.role !== 'kitchen' && (
          <Link to="/app/pos" className="hidden sm:inline-flex sd-btn-primary !py-2 !px-4 !text-xs">
            <CreditCard className="w-4 h-4" />
            New Bill (POS)
          </Link>
        )}

        <Link
          to="/app/notifications"
          className="relative p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50 transition"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>

        <div className="hidden md:flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-2xl bg-orange-50/70 border border-orange-100">
          <div className="w-8 h-8 rounded-xl bg-blue-600 text-white font-extrabold text-xs flex items-center justify-center uppercase sd-keep-white">
            {(user?.name || 'U').slice(0, 1)}
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-xs font-extrabold text-slate-900">{user?.name}</span>
            <span className="text-[10px] text-blue-600 font-bold uppercase tracking-wide">
              {getRoleLabel(user?.role)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition"
          title="Log out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

export default Topbar;
