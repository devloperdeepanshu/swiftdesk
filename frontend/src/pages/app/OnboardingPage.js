import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Receipt, Clock, Upload, CheckCircle2, ArrowRight, ArrowLeft } from 'lucide-react';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api, { resolveAssetUrl } from '../../services/api';

const BUSINESS_TYPES = [
  'Restaurant',
  'Cafe',
  'Bakery',
  'QSR',
  'Cloud Kitchen',
  'Food Truck',
  'Fine Dining',
  'Bar & Kitchen',
  'Other',
];

function OnboardingPage() {
  const { restaurant, setRestaurant, refreshProfile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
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
    openingHours: {
      open: restaurant?.openingHours?.open || '09:00',
      close: restaurant?.openingHours?.close || '23:00',
    },
    initialTableCount: 8,
    billingPreferences: {
      billPrefix: restaurant?.billingPreferences?.billPrefix || 'SD',
      receiptHeader: restaurant?.billingPreferences?.receiptHeader || '',
      receiptFooter:
        restaurant?.billingPreferences?.receiptFooter || 'Thank you for dining with us! Powered by SwiftDesk.',
      showGstOnReceipt: true,
      roundOffGrandTotal: true,
    },
  });

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api.post('/uploads/image?folder=logo', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((prev) => ({ ...prev, logo: res.data.data.url }));
      toast.success('Logo uploaded.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Logo upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleFinish(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/restaurant/onboarding', form);
      setRestaurant(res.data.data.restaurant);
      await refreshProfile();
      toast.success('Welcome aboard! Your workspace is ready.');
      navigate('/app/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not complete onboarding.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="sd-light min-h-screen px-4 py-10">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-center mb-6">
          <SwiftDeskLogo size="md" showTagline theme="light" />
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2 mb-6">
          {[
            { num: 1, label: 'Business Info', icon: Building2 },
            { num: 2, label: 'Tax & Billing', icon: Receipt },
            { num: 3, label: 'Hours & Tables', icon: Clock },
          ].map((s) => {
            const Icon = s.icon;
            const active = step === s.num;
            const done = step > s.num;
            return (
              <div
                key={s.num}
                className={`rounded-xl px-3 py-2.5 border flex items-center gap-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-brand-blue/20 border-brand-electric text-white'
                    : done
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-navy-900 border-subtle text-slate-500'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{s.label}</span>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleFinish} className="sd-card p-6 sm:p-8 space-y-5">
          {step === 1 && (
            <>
              <div>
                <h1 className="text-2xl font-extrabold text-white">Tell us about your business</h1>
                <p className="text-sm text-slate-400 mt-1">This appears on your bills and customer QR menu.</p>
              </div>
              <div className="flex items-center gap-4">
                {form.logo ? (
                  <img src={resolveAssetUrl(form.logo)} alt="Logo preview" className="w-16 h-16 rounded-2xl object-cover border border-subtle" />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-navy-900 border border-dashed border-navy-600 flex items-center justify-center text-slate-500 text-xs">
                    Logo
                  </div>
                )}
                <label className="sd-btn-secondary cursor-pointer !text-xs">
                  <Upload className="w-4 h-4" />
                  {uploading ? 'Uploading...' : 'Upload Restaurant Logo'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="sd-label">Restaurant Name *</label>
                  <input required className="sd-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div>
                  <label className="sd-label">Business Type</label>
                  <select className="sd-input" value={form.businessType} onChange={(e) => setForm({ ...form, businessType: e.target.value })}>
                    {BUSINESS_TYPES.map((bt) => (
                      <option key={bt} value={bt}>{bt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="sd-label">Owner Name *</label>
                  <input required className="sd-input" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} />
                </div>
                <div>
                  <label className="sd-label">Phone Number</label>
                  <input className="sd-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <label className="sd-label">Business Address</label>
                  <input className="sd-input" placeholder="Street, Area, City, PIN" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <h1 className="text-2xl font-extrabold text-white">Currency, tax & billing</h1>
                <p className="text-sm text-slate-400 mt-1">Configure how SwiftDesk calculates taxes and formats receipts.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  <label className="sd-label">GST Number (Optional)</label>
                  <input className="sd-input uppercase" placeholder="27AABCU9603R1ZM" value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value })} />
                </div>
                <div>
                  <label className="sd-label">Tax Label</label>
                  <input className="sd-input" value={form.taxLabel} onChange={(e) => setForm({ ...form, taxLabel: e.target.value })} />
                </div>
                <div>
                  <label className="sd-label">Tax Rate (%)</label>
                  <input type="number" step="0.1" min="0" max="100" className="sd-input" value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: e.target.value })} />
                </div>
                <div>
                  <label className="sd-label">Bill Prefix</label>
                  <input
                    className="sd-input uppercase"
                    maxLength={8}
                    value={form.billingPreferences.billPrefix}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        billingPreferences: { ...form.billingPreferences, billPrefix: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer pb-2">
                    <input
                      type="checkbox"
                      checked={form.taxInclusive}
                      onChange={(e) => setForm({ ...form, taxInclusive: e.target.checked })}
                    />
                    Menu prices are tax-inclusive
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label className="sd-label">Receipt Footer Message</label>
                  <input
                    className="sd-input"
                    value={form.billingPreferences.receiptFooter}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        billingPreferences: { ...form.billingPreferences, receiptFooter: e.target.value },
                      })
                    }
                  />
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <h1 className="text-2xl font-extrabold text-white">Opening hours & tables</h1>
                <p className="text-sm text-slate-400 mt-1">We will automatically generate tables and unique QR codes for you.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <div className="sm:col-span-2">
                  <label className="sd-label">Number of Dining Tables to Create</label>
                  <input
                    type="number"
                    min="0"
                    max="150"
                    className="sd-input"
                    value={form.initialTableCount}
                    onChange={(e) => setForm({ ...form, initialTableCount: e.target.value })}
                  />
                  <p className="text-xs text-slate-500 mt-1">You can add, edit, or remove tables anytime from Tables & QR.</p>
                </div>
              </div>
            </>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-subtle">
            {step > 1 ? (
              <button type="button" onClick={() => setStep(step - 1)} className="sd-btn-secondary">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            ) : (
              <span />
            )}

            {step < 3 ? (
              <button type="button" onClick={() => setStep(step + 1)} className="sd-btn-primary">
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button type="submit" disabled={saving} className="sd-btn-primary">
                <CheckCircle2 className="w-4 h-4" />
                {saving ? 'Launching Workspace...' : 'Launch My Dashboard'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default OnboardingPage;
