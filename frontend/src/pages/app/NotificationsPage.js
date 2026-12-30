import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { getCached, setCached } from '../../utils/pageCache';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import EmptyState from '../../components/common/EmptyState';
import { formatTimeAgo } from '../../utils/format';
import { ListSkeleton } from '../../components/common/Skeletons';
import StationLogo from '../../components/common/StationLogo';

function NotificationsPage() {
  const { socket } = useSocket();
  const toast = useToast();
  const [items, setItems] = useState(() => getCached('notifications:list') || []);
  const [loading, setLoading] = useState(() => !getCached('notifications:list'));

  const load = useCallback(async () => {
    try {
      const res = await api.get('/notifications');
      const rows = res.data.data || [];
      setItems(rows);
      setCached('notifications:list', rows);
    } catch (err) {
      toast.error('Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = (doc) => setItems((prev) => [doc, ...prev]);
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket]);

  async function markRead(id) {
    try {
      await api.patch(`/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      // ignore
    }
  }

  async function markAllRead() {
    try {
      await api.patch('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      toast.success('All marked as read.');
    } catch (err) {
      toast.error('Action failed.');
    }
  }

  async function clearAll() {
    if (!window.confirm('Clear all notifications?')) return;
    try {
      await api.delete('/notifications');
      setItems([]);
      toast.success('Notifications cleared.');
    } catch (err) {
      toast.error('Failed to clear notifications.');
    }
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2.5"><StationLogo name="alerts" />Notifications</h1>
          <p className="text-sm text-slate-400">Real-time order, payment, and account alerts.</p>
        </div>
        {items.length > 0 && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={markAllRead} className="sd-btn-secondary !text-xs">
              <CheckCheck className="w-4 h-4" /> Mark all read
            </button>
            <button type="button" onClick={clearAll} className="sd-btn-danger !text-xs">
              <Trash2 className="w-4 h-4" /> Clear
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <ListSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications yet" description="New orders, ready alerts, and payments will show up here." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <button
              key={n._id}
              type="button"
              onClick={() => !n.isRead && markRead(n._id)}
              className={`w-full text-left sd-card p-4 flex items-start justify-between gap-3 transition ${
                n.isRead ? 'opacity-70' : 'border-brand-blue/40 bg-brand-blue/[0.06]'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${n.isRead ? 'bg-slate-600' : 'bg-brand-cyan'}`} />
                <div>
                  <p className="text-sm font-bold text-white">{n.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{n.message}</p>
                </div>
              </div>
              <span className="text-[11px] text-slate-500 shrink-0">{formatTimeAgo(n.createdAt)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default NotificationsPage;
