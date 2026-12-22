import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Smartphone,
  Download,
  Lock,
  CheckCircle2,
  Sparkles,
  UtensilsCrossed,
  Send,
  Crown,
  Share2,
} from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

function MobileAppPage() {
  const { restaurant, subscription, user } = useAuth();
  const toast = useToast();

  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [appName, setAppName] = useState(restaurant?.appDisplayName || restaurant?.name || '');
  const [notes, setNotes] = useState('');
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    api
      .get('/restaurant/mobile-app')
      .then((res) => {
        const d = res.data.data;
        setStatus(d);
        setAppName(d.appName || restaurant?.name || '');
        // Dynamically point browser manifest to this restaurant's own branded manifest
        if (d.unlocked && d.manifestUrl) {
          let link = document.querySelector('link[rel="manifest"]');
          if (!link) {
            link = document.createElement('link');
            link.rel = 'manifest';
            document.head.appendChild(link);
          }
          link.href = d.manifestUrl;
        }
      })
      .catch(() => toast.error('Could not load mobile app status.'))
      .finally(() => setLoading(false));
  }, [restaurant?.name, toast]);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      toast.success('App installed on your device!');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [toast]);

  async function handleInstallNow() {
    if (installPrompt) {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setInstalled(true);
      }
      setInstallPrompt(null);
      return;
    }
    toast.info('Tap browser menu (⋮ or Share) → "Install app" / "Add to Home Screen" to install with your logo!');
  }

  async function handleRequestApk(e) {
    e.preventDefault();
    setRequesting(true);
    try {
      const res = await api.post('/restaurant/request-apk', { appName, notes });
      toast.success(res.data?.message || 'Branded APK request sent!');
      setNotes('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send request.');
    } finally {
      setRequesting(false);
    }
  }

  if (loading) return <div className="bg-white rounded-3xl h-64 animate-pulse border border-orange-100" />;

  const unlocked = Boolean(status?.unlocked || subscription?.modulesSnapshot?.mobileApp);
  const logoUrl = status?.logo ? resolveAssetUrl(status.logo) : '';
  const apkUrl = status?.androidApkUrl || '';

  if (!unlocked) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-3xl border border-amber-200 p-8 text-center shadow-[0_8px_28px_rgba(15,23,42,0.06)] space-y-4">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Install Your App Now</h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Get your own branded phone app with <strong>your restaurant logo</strong> — no Play Store needed! Manage all orders, billing, tables and kitchen right from your phone.
          </p>
          <p className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-2 inline-flex items-center gap-1.5">
            <Crown className="w-4 h-4" /> Available on Growth (Mid Plan) & Pro Plan
          </p>
          <div className="pt-2">
            <Link to="/app/subscription" className="sd-btn-primary !px-6 !py-3">
              Upgrade to Growth Plan
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
            <Smartphone className="w-5 h-5" />
          </span>
          Install Your App Now
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          No Play Store needed! Run all orders, POS billing, kitchen display & reports directly from your phone with your own restaurant logo.
        </p>
      </div>

      {/* Hero Phone Preview Card */}
      <div className="bg-gradient-to-br from-blue-600 via-blue-500 to-sky-500 rounded-3xl p-6 sm:p-8 text-white shadow-[0_14px_34px_rgba(37,99,235,0.25)] grid grid-cols-1 md:grid-cols-12 gap-6 items-center sd-keep-white">
        <div className="md:col-span-7 space-y-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" /> Unlocked on {status?.planName || subscription?.planName} Plan
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
            {appName || restaurant?.name} App on Your Phone
          </h2>
          <p className="text-sm text-blue-50">
            One tap to open your full restaurant panel in full-screen app mode — instant orders, billing, tables, staff & live sales alerts.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            {installed ? (
              <span className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm">
                <CheckCircle2 className="w-5 h-5" /> Installed on Device
              </span>
            ) : (
              <button
                type="button"
                onClick={handleInstallNow}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white hover:bg-blue-50 font-extrabold text-sm shadow-lg transition active:scale-95"
                style={{ color: '#1d4ed8' }}
              >
                <Smartphone className="w-5 h-5" /> Install Your App Now
              </button>
            )}

            {apkUrl && (
              <a
                href={apkUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-sm shadow-lg transition"
              >
                <Download className="w-5 h-5" /> Download Android APK
              </a>
            )}
          </div>
        </div>

        {/* Live Branded Phone Icon Preview */}
        <div className="md:col-span-5 flex justify-center">
          <div className="w-48 rounded-[2.2rem] bg-slate-900 p-3 shadow-2xl border-4 border-white/20">
            <div className="bg-[#FFFBF5] rounded-[1.7rem] p-5 flex flex-col items-center text-center gap-3">
              <div className="w-12 h-1 rounded-full bg-slate-300 mb-2" />
              {logoUrl ? (
                <img src={logoUrl} alt={restaurant?.name} className="w-20 h-20 rounded-[1.4rem] object-cover shadow-lg border-2 border-white" />
              ) : (
                <div className="w-20 h-20 rounded-[1.4rem] bg-gradient-to-br from-blue-600 to-sky-400 text-white flex items-center justify-center shadow-lg">
                  <UtensilsCrossed className="w-9 h-9" />
                </div>
              )}
              <p className="text-xs font-extrabold text-slate-900 line-clamp-1">{appName || restaurant?.name}</p>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                Your Branded App Icon
              </span>
              {!logoUrl && (
                <Link to="/app/settings" className="text-[10px] font-bold text-blue-600 underline" style={{ color: '#2563eb' }}>
                  Upload logo in Settings
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Simple 2-Step Install Instructions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-3xl border border-orange-100 p-5 shadow-sm space-y-2">
          <h3 className="text-base font-extrabold text-slate-900">Android (Chrome) — Instant Install</h3>
          <ol className="text-xs text-slate-600 space-y-1.5 list-decimal pl-4">
            <li>Open this website in Chrome on your phone.</li>
            <li>Tap <strong>Install Your App Now</strong> above (or Chrome menu <strong>⋮ → Install app</strong>).</li>
            <li>Your restaurant logo icon appears directly on your home screen!</li>
          </ol>
        </div>

        <div className="bg-white rounded-3xl border border-orange-100 p-5 shadow-sm space-y-2">
          <h3 className="text-base font-extrabold text-slate-900">iPhone (Safari) — Instant Install</h3>
          <ol className="text-xs text-slate-600 space-y-1.5 list-decimal pl-4">
            <li>Open this website in Safari on your iPhone.</li>
            <li>Tap the <Share2 className="w-3 h-3 inline mx-0.5" /> <strong>Share</strong> icon at the bottom.</li>
            <li>Choose <strong>Add to Home Screen</strong> → tap <strong>Add</strong>.</li>
          </ol>
        </div>
      </div>

      {/* Custom Branded Capacitor Android APK Section */}
      <div className="bg-white rounded-3xl border border-orange-100 p-6 shadow-[0_6px_24px_rgba(15,23,42,0.05)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Android APK Download (Capacitor Build)</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Direct installable <code>.apk</code> packaged with your own restaurant logo and app name — no Play Store required.
            </p>
          </div>
          {apkUrl ? (
            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold">
              APK Ready
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-extrabold">
              On-Demand Build
            </span>
          )}
        </div>

        {apkUrl ? (
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-xs text-emerald-900">
              <p className="font-extrabold">Your Android APK is ready to download!</p>
              <p className="mt-0.5">Download on your Android phone, tap the file, allow "Install unknown apps", and start managing orders.</p>
            </div>
            <a href={apkUrl} target="_blank" rel="noreferrer" className="sd-btn-primary !bg-emerald-600 shrink-0">
              <Download className="w-4 h-4" /> Download APK
            </a>
          </div>
        ) : (
          user?.role === 'owner' && (
            <form onSubmit={handleRequestApk} className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="sd-label">App Name on Phone</label>
                <input
                  required
                  maxLength={40}
                  className="sd-input"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="e.g., Trial Restro"
                />
              </div>
              <div>
                <label className="sd-label">Extra Notes (Optional)</label>
                <input
                  className="sd-input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any color/logo preference"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  Make sure your logo is uploaded in <Link to="/app/settings" className="text-blue-600 font-bold underline">Settings</Link> first.
                </p>
                <button type="submit" disabled={requesting} className="sd-btn-primary">
                  <Send className="w-4 h-4" />
                  {requesting ? 'Sending Request...' : 'Request Branded Android APK'}
                </button>
              </div>
            </form>
          )
        )}
      </div>
    </div>
  );
}

export default MobileAppPage;
