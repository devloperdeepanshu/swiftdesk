import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Check, AlertCircle, Calendar, ShieldCheck } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function SubscriptionPage() {
  const { user, restaurant, setSubscription } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cycle, setCycle] = useState('monthly');
  const [busyPlan, setBusyPlan] = useState('');

  const loadData = useCallback(async () => {
    try {
      const res = await api.get('/subscriptions/me');
      setData(res.data.data);
      if (res.data.data.subscription) setSubscription(res.data.data.subscription);
    } catch (err) {
      toast.error('Could not load subscription details.');
    } finally {
      setLoading(false);
    }
  }, [setSubscription, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSelectPlan(planCode) {
    setBusyPlan(planCode);
    try {
      const sdkReady = await loadRazorpayScript();
      if (!sdkReady) {
        toast.error('Could not load Razorpay Checkout SDK. Please check your internet connection.');
        return;
      }

      const res = await api.post('/subscriptions/checkout', { planCode, billingCycle: cycle });
      const order = res.data.data;

      const rzp = new window.Razorpay({
        key: order.keyId || process.env.REACT_APP_RAZORPAY_KEY_ID,
        amount: order.amount,
        currency: order.currency,
        name: 'SwiftDesk',
        description: `${order.planName} Plan (${order.billingCycle})`,
        image: `${window.location.origin}/brand/swiftdesk-app-icon.png`,
        order_id: order.orderId || order.order_id,
        prefill: {
          name: user?.name || restaurant?.ownerName || '',
          email: user?.email || restaurant?.email || '',
          contact: restaurant?.phone || '',
        },
        notes: {
          restaurant: restaurant?.name || '',
          plan: order.planName,
          billingCycle: order.billingCycle,
        },
        handler: async (response) => {
          try {
            const verify = await api.post('/subscriptions/verify', response);
            toast.success(verify.data.message);
            loadData();
          } catch (vErr) {
            toast.error(vErr.response?.data?.message || 'Payment verification failed.');
          }
        },
        modal: {
          ondismiss: () => {
            toast.info('Payment checkout cancelled.');
          },
        },
        theme: { color: '#1677FF' },
      });

      rzp.on('payment.failed', (resp) => {
        toast.error(resp?.error?.description || 'Payment failed. Please try again.');
      });

      rzp.open();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not initiate checkout.');
    } finally {
      setBusyPlan('');
    }
  }

  async function handleCancel() {
    if (!window.confirm('Are you sure you want to cancel your subscription?')) return;
    try {
      await api.post('/subscriptions/cancel');
      toast.success('Subscription cancelled.');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cancellation failed.');
    }
  }

  if (loading) return <div className="sd-card h-64 animate-pulse" />;

  const sub = data?.subscription;
  const plans = data?.plans || [];
  const payments = data?.payments || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Subscription & Billing</h1>
          <p className="text-sm text-slate-400">Manage your SwiftDesk SaaS plan, limits, renewals and payment history.</p>
        </div>
      </div>

      {restaurant && !restaurant.onboardingCompleted && (
        <Link to="/app/onboarding" className="sd-btn-primary w-full">
          Continue restaurant setup →
        </Link>
      )}

      {data?.gatewayConfigured && data?.testMode && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 flex items-start gap-3 text-xs text-blue-900">
          <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-extrabold text-blue-900">Razorpay Connected — Test Mode Active</p>
            <p className="mt-0.5 text-blue-800">
              Checkout, server-side order creation, and HMAC signature verification are ready for test payments.
              {!data?.webhookConfigured && (
                <> Add <code className="bg-white px-1.5 py-0.5 rounded border border-blue-200">RAZORPAY_WEBHOOK_SECRET</code> in <code className="bg-white px-1.5 py-0.5 rounded border border-blue-200">backend/.env</code> before switching to live webhooks.</>
              )}
            </p>
          </div>
        </div>
      )}

      {!data?.gatewayConfigured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-extrabold text-amber-900">Razorpay Live Credentials Not Configured</p>
            <p className="mt-0.5 text-amber-800">
              Add <code className="bg-white px-1.5 py-0.5 rounded border border-amber-200">RAZORPAY_KEY_ID</code> and{' '}
              <code className="bg-white px-1.5 py-0.5 rounded border border-amber-200">RAZORPAY_KEY_SECRET</code> in <code className="bg-white px-1.5 py-0.5 rounded border border-amber-200">backend/.env</code> to enable live billing.
            </p>
          </div>
        </div>
      )}

      {sub && (
        <div className="sd-card p-6 border-brand-blue/35 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <Crown className="w-5 h-5 text-brand-cyan" />
              <h2 className="text-xl font-extrabold text-white">{sub.planName} Plan</h2>
              <StatusBadge status={sub.status} />
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5" />
              Billing cycle: <strong className="text-slate-200 capitalize">{sub.billingCycle}</strong>
              {sub.renewalDate && <> · Renews / ends: <strong className="text-slate-200">{formatDateTime(sub.renewalDate)}</strong></>}
            </p>
            <p className="text-xs text-slate-400 flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Limits: Up to <strong>{sub.limitsSnapshot?.maxStaff}</strong> staff · <strong>{sub.limitsSnapshot?.maxTables}</strong> tables ·{' '}
              <strong>{sub.limitsSnapshot?.maxMenuItems}</strong> menu items
            </p>
          </div>
          {sub.status !== 'cancelled' && (
            <button type="button" onClick={handleCancel} className="sd-btn-danger self-start md:self-center">
              Cancel Subscription
            </button>
          )}
        </div>
      )}

      {/* Plans */}
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h3 className="text-lg font-bold text-white">Available Plans</h3>
          <div className="inline-flex p-1 rounded-xl bg-navy-800 border border-subtle">
            {['monthly', 'yearly'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                  cycle === c ? 'bg-brand-blue text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {plans.map((p) => {
            const isCurrent = sub?.planCode === p.code && sub?.status === 'active';
            const price = cycle === 'yearly' ? p.yearlyPrice : p.monthlyPrice;
            return (
              <div key={p.code} className={`sd-card p-6 flex flex-col ${p.isHighlighted ? 'border-brand-electric shadow-glow' : ''}`}>
                <h4 className="text-lg font-bold text-white">{p.name}</h4>
                <p className="text-xs text-slate-400 mt-1">{p.description}</p>
                <p className="text-3xl font-extrabold text-white mt-4 mb-4">
                  ₹{Number(price).toLocaleString('en-IN')}
                  <span className="text-xs font-normal text-slate-400"> / {cycle === 'yearly' ? 'yr' : 'mo'}</span>
                </p>
                <ul className="space-y-2 flex-1 mb-5">
                  {(p.features || []).map((f) => (
                    <li key={f} className="text-xs text-slate-300 flex items-start gap-2">
                      <Check className="w-4 h-4 text-brand-cyan shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={isCurrent || busyPlan === p.code}
                  onClick={() => handleSelectPlan(p.code)}
                  className={p.isHighlighted ? 'sd-btn-primary w-full' : 'sd-btn-secondary w-full'}
                >
                  {isCurrent ? 'Current Active Plan' : busyPlan === p.code ? 'Starting Checkout...' : `Choose ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Payment History */}
      <div className="sd-card p-5">
        <h3 className="text-base font-bold text-white mb-3">Subscription Payment History</h3>
        {payments.length === 0 ? (
          <p className="text-xs text-slate-500">No subscription payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-subtle">
                  <th className="pb-2 pr-3">Date</th>
                  <th className="pb-2 pr-3">Plan</th>
                  <th className="pb-2 pr-3">Cycle</th>
                  <th className="pb-2 pr-3">Amount</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle/60">
                {payments.map((pay) => (
                  <tr key={pay._id}>
                    <td className="py-2.5 pr-3 text-slate-400">{formatDateTime(pay.createdAt)}</td>
                    <td className="py-2.5 pr-3 font-semibold text-white">{pay.planName}</td>
                    <td className="py-2.5 pr-3 capitalize text-slate-300">{pay.billingCycle}</td>
                    <td className="py-2.5 pr-3 font-bold text-brand-cyan">₹{pay.amount}</td>
                    <td className="py-2.5"><StatusBadge status={pay.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default SubscriptionPage;
