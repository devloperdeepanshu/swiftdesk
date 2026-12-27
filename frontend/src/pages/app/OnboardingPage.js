import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Upload, CheckCircle2, ArrowRight, ArrowLeft, PartyPopper } from 'lucide-react';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api, { resolveAssetUrl } from '../../services/api';

import OffersEditor from '../../components/setup/OffersEditor';
import QuickMenu from '../../components/setup/QuickMenu';
import QuickStaff from '../../components/setup/QuickStaff';

const STEPS = ['Business', 'Style', 'Menu', 'Offers', 'Tax', 'Tables', 'Staff'];
const LAST = STEPS.length;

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
  const { restaurant, subscription, setRestaurant, refreshProfile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  // Step 0 is the "plan started" screen.
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [staff, setStaff] = useState([]);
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
    offers: (restaurant?.offers || []).map((o) => ({ title: o.title, detail: o.detail || '' })),
    menuTheme: { style: 'auto', welcomeText: '', showWelcome: true, accentColor: '' },
    billingPreferences: {
      billPrefix: restaurant?.billingPreferences?.billPrefix || 'SD',
      receiptHeader: restaurant?.billingPreferences?.receiptHeader || '',
      receiptFooter:
        restaurant?.billingPreferences?.receiptFooter || 'Thank you for dining with us! Powered by SwiftDesk.',
      showGstOnReceipt: true,
      roundOffGrandTotal: true,
    },
  });

  const loadMenu = useCallback(async () => {
    const [c, i] = await Promise.all([api.get('/categories'), api.get('/menu-items')]);
    setCategories(c.data.data || []);
    setItems(i.data.data || []);
  }, []);

  const loadStaff = useCallback(async () => {
    const res = await api.get('/staff');
    setStaff((res.data.data || []).filter((s) => s.role !== 'owner'));
  }, []);

  useEffect(() => {
    loadMenu().catch(() => toast.error('Could not load your menu.'));
    loadStaff().catch(() => toast.error('Could not load your staff.'));
  }, [loadMenu, loadStaff, toast]);

  function next() {
    if (step === 1 && (!form.name.trim() || !form.ownerName.trim())) {
      toast.error('Restaurant name and owner name are required.');
      return;
    }
    if (step === 3 && items.length === 0) {
      toast.error('Add at least one dish to continue.');
      return;
    }
    setStep(step + 1);
  }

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
    if (step < LAST) {
      next();
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/restaurant/onboarding', form);
      // Show the finish screen before the profile refresh marks onboarding complete.
      setDone(true);
      setRestaurant(res.data.data.restaurant);
      await refreshProfile();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not complete onboarding.');
    } finally {
      setSaving(false);
    }
  }

  const paid = subscription?.status === 'active';

  if (done || step === 0) {
    return (
      <div className="sd-light min-h-screen flex items-center justify-center px-4">
        <div className="sd-card p-8 max-w-md text-center space-y-4">
          <PartyPopper className="w-14 h-14 mx-auto text-orange-500" />
          <h1 className="text-2xl font-semibold text-slate-900">
            {done
              ? 'Your dashboard is ready!'
              : paid
              ? `Payment successful. Your ${subscription.planName} plan has started!`
              : `Your ${subscription?.planName || ''} free trial has started!`}
          </h1>
          <p className="text-sm text-slate-500">
            {done ? 'Menu, tables and staff are set up.' : 'A few quick steps to set up your menu, offers, tables and staff.'}
          </p>
          <button type="button" className="sd-btn-primary w-full !py-3" onClick={() => (done ? navigate('/app/dashboard') : setStep(1))}>
            {done ? 'Open Dashboard' : 'Start setup'} <ArrowRight className="w-4 h-4" />
          </button>
          {!done && !paid && (
            <Link to="/app/subscription" className="block text-xs font-bold text-blue-600 underline">
              Pay for the plan now
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="sd-light min-h-screen px-4 py-10">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-center mb-6">
          <SwiftDeskLogo size="md" showTagline theme="light" />
        </div>

        <div className="mb-5">
          <p className="text-xs font-semibold text-slate-500 mb-2">
            Step {step} of {LAST}: {STEPS[step - 1]}
          </p>
          <div className="h-2 rounded-full bg-slate-50">
            <div className="h-2 rounded-full bg-slate-500 transition-all" style={{ width: `${(step / LAST) * 100}%` }} />
          </div>
        </div>

        <form onSubmit={handleFinish} className="sd-card p-6 sm:p-8 space-y-5">
          {step === 1 && (
            <>
              <div>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Tell us about your business</h1>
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
              <h1 className="text-2xl font-semibold text-slate-900">How should your QR menu look?</h1>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['auto', 'Auto'],
                  ['classic', 'Classic'],
                  ['luxury', 'Luxury (fine dine)'],
                  ['funky', 'Funky (café)'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setForm({ ...form, menuTheme: { ...form.menuTheme, style: value } })}
                    className={`py-4 rounded-2xl border-2 text-sm font-semibold ${form.menuTheme.style === value ? 'border-orange-500 bg-slate-50 text-orange-700' : 'border-slate-200 text-slate-600'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="sd-label">Menu colour</label>
              <div className="flex items-center gap-3">
                <input type="color" className="w-14 h-10" value={form.menuTheme.accentColor || '#f97316'} onChange={(e) => setForm({ ...form, menuTheme: { ...form.menuTheme, accentColor: e.target.value } })} />
                <button type="button" className="text-xs font-bold text-blue-600 underline" onClick={() => setForm({ ...form, menuTheme: { ...form.menuTheme, accentColor: '' } })}>
                  Use theme colour
                </button>
              </div>
              <input className="sd-input" maxLength={80} placeholder="Welcome line (optional)" value={form.menuTheme.welcomeText} onChange={(e) => setForm({ ...form, menuTheme: { ...form.menuTheme, welcomeText: e.target.value } })} />
            </>
          )}

          {step === 3 && (
            <>
              <h1 className="text-2xl font-semibold text-slate-900">Add your menu</h1>
              <QuickMenu categories={categories} items={items} reload={loadMenu} />
            </>
          )}

          {step === 4 && (
            <>
              <h1 className="text-2xl font-semibold text-slate-900">Any offers? (optional)</h1>
              <OffersEditor offers={form.offers} onChange={(offers) => setForm({ ...form, offers })} />
            </>
          )}

          {step === 5 && (
            <>
              <div>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Currency, tax & billing</h1>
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

          {step === 6 && (
            <>
              <div>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Opening hours & tables</h1>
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

          {step === 7 && (
            <>
              <h1 className="text-2xl font-semibold text-slate-900">Add your staff (optional)</h1>
              <QuickStaff staff={staff} reload={loadStaff} />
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

            {step < LAST ? (
              <button key="next" type="button" onClick={next} className="sd-btn-primary">
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button key="finish" type="submit" disabled={saving} className="sd-btn-primary">
                <CheckCircle2 className="w-4 h-4" />
                {saving ? 'Saving...' : 'Finish setup'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default OnboardingPage;
