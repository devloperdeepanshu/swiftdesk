import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { Plus, QrCode, Edit3, Trash2, CheckCircle2, ExternalLink, Download, Users, Grid3X3 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { formatMoney } from '../../utils/format';

function TablesPage() {
  const { restaurant, user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();
  const sym = restaurant?.currencySymbol || '₹';

  const [tables, setTables] = useState([]);
  const [restaurantQrToken, setRestaurantQrToken] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ tableNumber: '', label: '', capacity: 4, zone: 'Main Hall' });
  const [qrView, setQrView] = useState(null);

  const loadTables = useCallback(async () => {
    try {
      const res = await api.get('/tables');
      setTables(res.data.data || []);
      setRestaurantQrToken(res.data.restaurantQrToken || restaurant?.qrCodeToken || '');
    } catch (err) {
      toast.error('Failed to load tables.');
    } finally {
      setLoading(false);
    }
  }, [restaurant?.qrCodeToken, toast]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  useEffect(() => {
    if (!socket) return undefined;
    const onUpd = () => loadTables();
    socket.on('table:updated', onUpd);
    // Events missed while disconnected are recovered by reloading after every re-join.
    socket.on('joined:restaurant', loadTables);
    socket.on('order:new', onUpd);
    return () => {
      socket.off('table:updated', onUpd);
      socket.off('joined:restaurant', loadTables);
      socket.off('order:new', onUpd);
    };
  }, [socket, loadTables]);

  async function handleSave(e) {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/tables/${editing._id}`, form);
        toast.success('Table updated.');
      } else {
        await api.post('/tables', form);
        toast.success('Table created with unique QR code!');
      }
      setModalOpen(false);
      setEditing(null);
      loadTables();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save table.');
    }
  }

  async function handleCloseTable(tbl, force = false) {
    try {
      await api.post(`/tables/${tbl._id}/close`, { force });
      toast.success(`Table ${tbl.tableNumber} marked available.`);
      loadTables();
    } catch (err) {
      if (err.response?.data?.code === 'UNPAID_ORDERS') {
        if (window.confirm(`${err.response.data.message}\nClose the table without recording payment?`)) {
          handleCloseTable(tbl, true);
        }
        return;
      }
      toast.error(err.response?.data?.message || 'Failed to close table.');
    }
  }

  async function handleDelete(tbl) {
    if (!window.confirm(`Delete Table ${tbl.tableNumber}?`)) return;
    try {
      await api.delete(`/tables/${tbl._id}`);
      toast.success('Table deleted.');
      loadTables();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot delete table.');
    }
  }

  function downloadQr() {
    const canvas = document.getElementById('swiftdesk-qr-canvas');
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(qrView?.title || 'swiftdesk-qr').replace(/\s+/g, '-').toLowerCase()}.png`;
    a.click();
  }

  const origin = window.location.origin;
  const masterQrUrl = restaurantQrToken ? `${origin}/m/${restaurantQrToken}` : '';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Tables & QR Ordering</h1>
          <p className="text-sm text-slate-500">Monitor occupied tables and share table-specific QR menu codes.</p>
        </div>
        <div className="flex items-center gap-2">
          {masterQrUrl && (
            <button
              type="button"
              onClick={() =>
                setQrView({
                  title: `${restaurant?.name} — Master Menu QR`,
                  subtitle: 'General restaurant digital menu (customers can browse & place orders)',
                  url: masterQrUrl,
                })
              }
              className="sd-btn-secondary"
            >
              <QrCode className="w-4 h-4" /> Restaurant QR
            </button>
          )}
          {(['owner', 'manager'].includes(user?.role) || user?.permissions?.manageTables) && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm({ tableNumber: String(tables.length + 1), label: `Table ${tables.length + 1}`, capacity: 4, zone: 'Main Hall' });
                setModalOpen(true);
              }}
              className="sd-btn-primary"
            >
              <Plus className="w-4 h-4" /> Add Table
            </button>
          )}
        </div>
      </div>

      {/* Status Legend */}
      <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Available (
          {tables.filter((t) => t.status === 'available').length})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Occupied (
          {tables.filter((t) => t.status === 'occupied').length})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-400" /> Reserved (
          {tables.filter((t) => t.status === 'reserved').length})
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="sd-card h-44" />
          ))}
        </div>
      ) : tables.length === 0 ? (
        <EmptyState
          icon={Grid3X3}
          title="No tables configured"
          description="Add dining tables to track dine-in orders and generate table-specific QR ordering links."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {tables.map((tbl) => {
            const tableQrUrl = `${origin}/m/${tbl.qrToken}`;
            const borderCls =
              tbl.status === 'occupied'
                ? '!border-amber-300 !bg-amber-50/40'
                : tbl.status === 'reserved'
                ? '!border-purple-300 !bg-purple-50/40'
                : '';
            return (
              <div key={tbl._id} className={`sd-card p-4 flex flex-col justify-between gap-3 ${borderCls}`}>
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900">Table {tbl.tableNumber}</h3>
                      <p className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <Users className="w-3 h-3" /> {tbl.capacity} seats · {tbl.zone}
                      </p>
                    </div>
                    <StatusBadge status={tbl.status} />
                  </div>

                  {tbl.activeOrder && (
                    <div className="mt-3 p-2.5 rounded-xl bg-white border border-amber-200 text-xs space-y-1">
                      <div className="flex justify-between font-bold text-slate-900">
                        <span>{tbl.activeOrder.orderNumber}</span>
                        <span className="text-emerald-700 tabular-nums">{formatMoney(tbl.activeOrder.grandTotal, sym)}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 capitalize">
                        Status: {tbl.activeOrder.status} · <strong className={tbl.activeOrder.paymentStatus === 'paid' ? 'text-emerald-700' : 'text-rose-600'}>{tbl.activeOrder.paymentStatus}</strong>
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-2 pt-2 border-t border-subtle">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setQrView({
                          title: `Table ${tbl.tableNumber} QR Code`,
                          subtitle: `Orders scanned here automatically attach to Table ${tbl.tableNumber}`,
                          url: tableQrUrl,
                        })
                      }
                      className="sd-btn-secondary !py-1.5 !px-2 !text-xs"
                    >
                      <QrCode className="w-3.5 h-3.5" /> QR Code
                    </button>
                    {tbl.status === 'occupied' ? (
                      tbl.activeOrder?.status === 'completed' && tbl.activeOrder?.paymentStatus === 'unpaid' ? (
                        <Link
                          to="/app/orders?tab=cashier"
                          className="sd-btn-primary !py-1.5 !px-2 !text-xs !bg-emerald-600 hover:!bg-emerald-700"
                        >
                          Collect {formatMoney(tbl.activeOrder.grandTotal, sym)}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCloseTable(tbl)}
                          className="sd-btn-primary !py-1.5 !px-2 !text-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Close
                        </button>
                      )
                    ) : (
                      <Link
                        to={`/app/pos?tableId=${tbl._id}`}
                        className="sd-btn-primary !py-1.5 !px-2 !text-xs"
                      >
                        New Order
                      </Link>
                    )}
                  </div>
                  {(['owner', 'manager'].includes(user?.role) || user?.permissions?.manageTables) && (
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(tbl);
                          setForm({
                            tableNumber: tbl.tableNumber,
                            label: tbl.label || '',
                            capacity: tbl.capacity,
                            zone: tbl.zone || 'Main Hall',
                          });
                          setModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tbl)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Table Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Table ${editing.tableNumber}` : 'Add New Table'}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="sd-label">Table Number *</label>
              <input
                required
                className="sd-input"
                value={form.tableNumber}
                onChange={(e) => setForm({ ...form, tableNumber: e.target.value })}
              />
            </div>
            <div>
              <label className="sd-label">Capacity</label>
              <input
                type="number"
                min="1"
                max="50"
                className="sd-input"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="sd-label">Label</label>
            <input className="sd-input" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          </div>
          <div>
            <label className="sd-label">Zone / Section</label>
            <input className="sd-input" placeholder="Main Hall, Outdoor, Rooftop..." value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} />
          </div>
          <button type="submit" className="sd-btn-primary w-full">
            Save Table
          </button>
        </form>
      </Modal>

      {/* QR Code Preview Modal */}
      <Modal
        open={Boolean(qrView)}
        onClose={() => setQrView(null)}
        title={qrView?.title || 'QR Code'}
        subtitle={qrView?.subtitle}
        size="sm"
      >
        {qrView && (
          <div className="flex flex-col items-center text-center gap-4">
            <div className="bg-white p-4 rounded-2xl shadow-lg">
              <QRCodeCanvas id="swiftdesk-qr-canvas" value={qrView.url} size={220} level="H" includeMargin />
            </div>
            <p className="text-xs text-slate-400 break-all bg-navy-900 border border-subtle rounded-xl px-3 py-2 w-full">
              {qrView.url}
            </p>
            <div className="grid grid-cols-2 gap-2 w-full">
              <button type="button" onClick={downloadQr} className="sd-btn-primary">
                <Download className="w-4 h-4" /> Download PNG
              </button>
              <a href={qrView.url} target="_blank" rel="noreferrer" className="sd-btn-secondary">
                <ExternalLink className="w-4 h-4" /> Open Menu
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default TablesPage;
