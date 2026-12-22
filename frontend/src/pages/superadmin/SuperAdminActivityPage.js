import React, { useEffect, useState } from 'react';
import superAdminApi from '../../services/superAdminApi';
import { formatDateTime } from '../../utils/format';

function SuperAdminActivityPage() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    superAdminApi.get('/activity').then((res) => setLogs(res.data.data || []));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Platform Activity & Audit Logs</h1>
        <p className="text-sm text-slate-400">Recent security, tenant, and billing events across SwiftDesk.</p>
      </div>
      <div className="sd-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-subtle bg-navy-900/60">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle/60">
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                  <td className="px-4 py-3 font-semibold text-brand-cyan">{l.action}</td>
                  <td className="px-4 py-3 text-slate-200">{l.actorName} ({l.actorType})</td>
                  <td className="px-4 py-3 text-slate-400">{l.entity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default SuperAdminActivityPage;
