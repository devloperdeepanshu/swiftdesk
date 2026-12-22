import React, { useEffect, useState } from 'react';
import superAdminApi from '../../services/superAdminApi';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';

function SuperAdminSupportPage() {
  const toast = useToast();
  const [tickets, setTickets] = useState([]);

  async function load() {
    const res = await superAdminApi.get('/support');
    setTickets(res.data.data || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function updateStatus(id, status) {
    try {
      await superAdminApi.patch(`/support/${id}`, { status });
      toast.success('Ticket updated.');
      load();
    } catch (err) {
      toast.error('Update failed.');
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Support Requests</h1>
        <p className="text-sm text-slate-400">Inbound inquiries submitted from the public website and tenants.</p>
      </div>
      <div className="space-y-3">
        {tickets.length === 0 ? (
          <div className="sd-card p-8 text-center text-sm text-slate-400">No support tickets yet.</div>
        ) : (
          tickets.map((t) => (
            <div key={t._id} className="sd-card p-5 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">{t.subject}</h3>
                  <p className="text-xs text-slate-400">
                    {t.name} ({t.email}){t.businessName ? ` · ${t.businessName}` : ''} · {formatDateTime(t.createdAt)}
                  </p>
                </div>
                <StatusBadge status={t.status} />
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">{t.message}</p>
              <div className="flex gap-2 pt-2">
                {['open', 'in_progress', 'resolved'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateStatus(t._id, st)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize border transition ${
                      t.status === st ? 'bg-brand-blue text-white border-brand-blue' : 'bg-navy-900 text-slate-400 border-subtle'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default SuperAdminSupportPage;
