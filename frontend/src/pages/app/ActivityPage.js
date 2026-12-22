import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/format';

function ActivityPage() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [who, setWho] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/restaurant/activity')
      .then((res) => setLogs(res.data.data || []))
      .catch(() => toast.error('Failed to load activity.'))
      .finally(() => setLoading(false));
  }, [toast]);

  const people = [...new Set(logs.map((l) => l.actorName))];
  const shown = who ? logs.filter((l) => l.actorName === who) : logs;

  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Staff Activity</h1>
        <p className="text-sm text-slate-500">Last 200 actions: logins, orders, payments and changes.</p>
      </div>
      <select className="sd-input" value={who} onChange={(e) => setWho(e.target.value)}>
        <option value="">Everyone</option>
        {people.map((p) => (
          <option key={p} value={p}>{p}</option>
        ))}
      </select>
      <div className="sd-card divide-y divide-slate-100">
        {loading && <p className="p-4 text-sm text-slate-500">Loading…</p>}
        {!loading && shown.length === 0 && <p className="p-4 text-sm text-slate-500">No activity yet.</p>}
        {shown.map((l) => (
          <div key={l._id} className="p-3 flex justify-between gap-3 text-sm">
            <div className="min-w-0">
              <p className="font-extrabold text-slate-900">{l.actorName}</p>
              <p className="text-slate-600 capitalize">
                {l.action.replace(/_/g, ' ').toLowerCase()}
                {l.details?.orderNumber ? ` · #${l.details.orderNumber}` : ''}
                {l.details?.name ? ` · ${l.details.name}` : ''}
              </p>
            </div>
            <span className="text-xs text-slate-400 shrink-0">{formatDateTime(l.createdAt)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default ActivityPage;
