import React, { useState } from 'react';
import { Save, Upload, Printer } from 'lucide-react';
import ThermalPrinterModal from '../../components/pos/ThermalPrinterModal';
import api, { resolveAssetUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import OffersEditor from '../../components/setup/OffersEditor';
import StationLogo from '../../components/common/StationLogo';

function SettingsPage() {
  const { restaurant, setRestaurant } = useAuth();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [printerOpen, setPrinterOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    name: restaurant?.name || '',
    ownerName: restaurant?.ownerName || '',
    email: restaurant?.email || '',
    phone: restaurant?.phone || '',
    logo: restaurant?.logo || '',
    address: restaurant?.address || '',
    businessType: restaurant?.businessType || 'Restaurant',
    gstNumber: restaurant?.gstNumber || '',
    currency: restaurant?.currency || 'INR',
    taxLabel: restaurant?.taxLabel || 'GST',
    taxRate: restaurant?.taxRate ?? 5,
    taxInclusive: Boolean(restaurant?.taxInclusive),
    offers: (restaurant?.offers || []).map((o) => ({ title: o.title, detail: o.detail || '' })),
    menuTheme: {
      style: restaurant?.menuTheme?.style || 'auto',
      welcomeText: restaurant?.menuTheme?.welcomeText || '',
      showWelcome: restaurant?.menuTheme?.showWelcome !== false,
      accentColor: restaurant?.menuTheme?.accentColor || '',
    },
    openingHours: {
      open: restaurant?.openingHours?.open || '09:00',
      close: restaurant?.openingHours?.close || '23:00',
    },
    billingPreferences: {
      billPrefix: restaurant?.billingPreferences?.billPrefix || 'SD',
      receiptHeader: restaurant?.billingPreferences?.receiptHeader || '',
      receiptFooter: restaurant?.billingPreferences?.receiptFooter || '',
      showGstOnReceipt: restaurant?.billingPreferences?.showGstOnReceipt !== false,
      roundOffGrandTotal: restaurant?.billingPreferences?.roundOffGrandTotal !== false,
    },
  });

  async function handleLogo(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api.post('/uploads/image?folder=logo', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setForm((prev) => ({ ...prev, logo: res.data.data.url }));
      toast.success('Logo uploaded.');
    } catch (err) {
      toast.error('Logo upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/restaurant/settings', form);
      setRestaurant(res.data.data.restaurant);
      toast.success('Restaurant settings saved!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2.5"><StationLogo name="settings" />Restaurant Settings</h1>
        <p className="text-sm text-slate-400">Update business info, tax configuration, opening hours, and receipt layout.</p>
      </div>

      <form onSubmit={handleSave} className="sd-card p-6 space-y-6">
        <div className="flex items-center gap-4">
          {form.logo ? (
            <img src={resolveAssetUrl(form.logo)} alt="Logo" className="w-16 h-16 rounded-2xl object-cover border border-subtle" />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-navy-900 border border-subtle flex items-center justify-center text-xs text-slate-500">
              No Logo
            </div>
          )}
          <label className="sd-btn-secondary cursor-pointer !text-xs">
            <Upload className="w-4 h-4" /> {uploading ? 'Uploading...' : 'Change Logo'}
            <input type="file" accept="image/*" className="hidden" onChange={handleLogo} />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="sd-label">Restaurant Name</label>
            <input required className="sd-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="sd-label">Business Type</label>
            <select className="sd-input" value={form.businessType} onChange={(e) => setForm({ ...form, businessType: e.target.value })}>
              {['Restaurant', 'Cafe', 'Bakery', 'QSR', 'Cloud Kitchen', 'Food Truck', 'Fine Dining', 'Bar & Kitchen', 'Other'].map((bt) => (
                <option key={bt} value={bt}>{bt}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="sd-label">Phone</label>
            <input className="sd-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="sd-label">GST Number</label>
            <input className="sd-input uppercase" value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="sd-label">Address</label>
            <input className="sd-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <label className="sd-label">Currency</label>
            <select className="sd-input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="AED">AED</option>
              <option value="SGD">SGD (S$)</option>
            </select>
          </div>
          <div>
            <label className="sd-label">Tax Label & Rate (%)</label>
            <div className="flex gap-2">
              <input className="sd-input w-24" value={form.taxLabel} onChange={(e) => setForm({ ...form, taxLabel: e.target.value })} />
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                className="sd-input flex-1"
                value={form.taxRate}
                onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="sd-label">Opening Time</label>
            <input
              type="time"
              className="sd-input"
              value={form.openingHours.open}
              onChange={(e) => setForm({ ...form, openingHours: { ...form.openingHours, open: e.target.value } })}
            />
          </div>
          <div>
            <label className="sd-label">Closing Time</label>
            <input
              type="time"
              className="sd-input"
              value={form.openingHours.close}
              onChange={(e) => setForm({ ...form, openingHours: { ...form.openingHours, close: e.target.value } })}
            />
          </div>
          <div>
            <label className="sd-label">Bill Prefix</label>
            <input
              maxLength={8}
              className="sd-input uppercase"
              value={form.billingPreferences.billPrefix}
              onChange={(e) =>
                setForm({ ...form, billingPreferences: { ...form.billingPreferences, billPrefix: e.target.value } })
              }
            />
          </div>
          <div className="sm:col-span-2">
            <label className="sd-label">Receipt Footer</label>
            <input
              className="sd-input"
              value={form.billingPreferences.receiptFooter}
              onChange={(e) =>
                setForm({ ...form, billingPreferences: { ...form.billingPreferences, receiptFooter: e.target.value } })
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 text-xs text-slate-300">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.taxInclusive} onChange={(e) => setForm({ ...form, taxInclusive: e.target.checked })} />
            Prices include tax
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.billingPreferences.showGstOnReceipt}
              onChange={(e) =>
                setForm({
                  ...form,
                  billingPreferences: { ...form.billingPreferences, showGstOnReceipt: e.target.checked },
                })
              }
            />
            Show GST on receipts
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.billingPreferences.roundOffGrandTotal}
              onChange={(e) =>
                setForm({
                  ...form,
                  billingPreferences: { ...form.billingPreferences, roundOffGrandTotal: e.target.checked },
                })
              }
            />
            Round off grand total
          </label>
        </div>

        <div className="pt-4 border-t border-subtle grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="sd-label">QR Menu Look</label>
            <select className="sd-input" value={form.menuTheme.style} onChange={(e) => setForm({ ...form, menuTheme: { ...form.menuTheme, style: e.target.value } })}>
              <option value="auto">Auto (from business type)</option>
              <option value="classic">Classic</option>
              <option value="luxury">Luxury (fine dining)</option>
              <option value="funky">Funky (café)</option>
            </select>
          </div>
          <div>
            <label className="sd-label">Welcome Line</label>
            <input maxLength={80} className="sd-input" placeholder="Welcome to" value={form.menuTheme.welcomeText} onChange={(e) => setForm({ ...form, menuTheme: { ...form.menuTheme, welcomeText: e.target.value } })} />
          </div>
          <div>
            <label className="sd-label">Menu Colour</label>
            <div className="flex items-center gap-3">
              <input type="color" className="w-14 h-10 rounded-lg" value={form.menuTheme.accentColor || '#f97316'} onChange={(e) => setForm({ ...form, menuTheme: { ...form.menuTheme, accentColor: e.target.value } })} />
              <button type="button" className="text-xs font-bold text-blue-600 underline" onClick={() => setForm({ ...form, menuTheme: { ...form.menuTheme, accentColor: '' } })}>
                Use theme colour
              </button>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={form.menuTheme.showWelcome} onChange={(e) => setForm({ ...form, menuTheme: { ...form.menuTheme, showWelcome: e.target.checked } })} />
            Show table welcome animation
          </label>
          {restaurant?.qrCodeToken && (
            <a href={`/m/${restaurant.qrCodeToken}?preview=1&menu=1`} target="_blank" rel="noreferrer" className="text-xs font-bold text-blue-600 underline">
              Preview menu (save first)
            </a>
          )}
        </div>

        <div className="pt-4 border-t border-subtle">
          <label className="sd-label">Offers on QR menu</label>
          <OffersEditor offers={form.offers} onChange={(offers) => setForm({ ...form, offers })} />
        </div>

        <div className="pt-4 border-t border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-slate-900">Thermal Receipt Printer (Bluetooth / COM)</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Connect a 58mm or 80mm thermal printer via Windows COM port, USB Serial, or Bluetooth for 1-tap billing.
            </p>
          </div>
          <button type="button" onClick={() => setPrinterOpen(true)} className="sd-btn-secondary shrink-0">
            <Printer className="w-4 h-4" /> Configure Printer
          </button>
        </div>

        <div className="flex justify-end pt-4 border-t border-subtle">
          <button type="submit" disabled={saving} className="sd-btn-primary">
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
      <ThermalPrinterModal open={printerOpen} onClose={() => setPrinterOpen(false)} restaurant={restaurant} />
    </div>
  );
}

export default SettingsPage;
