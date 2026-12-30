import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Crown,
  Check,
  CheckCircle2,
  AlertCircle,
  Calendar,
  ShieldCheck,
  Clock,
  XCircle,
} from 'lucide-react';
import api from '../../services/api';
import { getCached, setCached } from '../../utils/pageCache';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';
import { ListSkeleton } from '../../components/common/Skeletons';
import StationLogo from '../../components/common/StationLogo';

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

function getDaysRemaining(dateValue) {
  if (!dateValue) return null;
  const diffMs = new Date(dateValue).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function SubscriptionPage() {
  const { user, restaurant, setSubscription } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(() => getCached('subscription:me') || null);
  const [loading, setLoading] = useState(() => !getCached('subscription:me'));
  const [cycle, setCycle] = useState('monthly');
  const [busyPlan, setBusyPlan] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await api.get('/subscriptions/me');
      setData(res.data.data);
      setCached('subscription:me', res.data.data);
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
            const activatedSub = verify.data?.data?.subscription;
            // Immediately reflect active subscription in UI & AuthContext cache
            if (activatedSub) {
              setSubscription(activatedSub);
              setData((prev) => (prev ? { ...prev, subscription: activatedSub } : prev));
            }
            toast.success(verify.data.message || 'Your subscription is now ACTIVE!');
            await loadData();
          } catch (vErr) {
            toast.error(vErr.response?.data?.message || 'Payment verification failed.');
          }
        },
        modal: {
          ondismiss: () => {
            toast.info('Payment checkout cancelled.');
          },
        },
        theme: { color: '#2563EB' },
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
    const confirmed = window.confirm(
      'Are you sure you want to cancel your subscription? Active billing access will stop immediately until you renew a plan.'
    );
    if (!confirmed) return;
    setCancelling(true);
    try {
      const res = await api.post('/subscriptions/cancel');
      const cancelledSub = res.data?.data;
      if (cancelledSub) {
        setSubscription(cancelledSub);
        setData((prev) => (prev ? { ...prev, subscription: cancelledSub } : prev));
      }
      toast.success('Subscription cancelled.');
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cancellation failed.');
    } finally {
      setCancelling(false);
    }
  }

  if (loading) return <ListSkeleton rows={4} />;

  const sub = data?.subscription;
  const plans = data?.plans || [];
  const payments = data?.payments || [];
  const endDate = sub?.status === 'trial' ? sub?.trialEndAt || sub?.renewalDate : sub?.currentPeriodEnd || sub?.renewalDate;
  const daysLeft = getDaysRemaining(endDate);

  const statusCardTheme =
    sub?.status === 'active'
      ? {
          wrap: 'bg-emerald-50 border-emerald-200',
          iconBg: 'bg-emerald-600 text-white',
          title: 'Your Subscription is ACTIVE',
          Icon: CheckCircle2,
          pill: 'bg-white text-emerald-700 border-emerald-200',
        }
      : sub?.status === 'trial'
      ? {
          wrap: 'bg-blue-50 border-blue-200',
          iconBg: 'bg-blue-600 text-white',
          title: 'Free Trial is Active',
          Icon: Clock,
          pill: 'bg-white text-blue-700 border-blue-200',
        }
      : {
          wrap: 'bg-rose-50 border-rose-200',
          iconBg: 'bg-rose-600 text-white',
          title: sub?.status === 'cancelled' ? 'Subscription Cancelled' : 'Subscription Expired',
          Icon: XCircle,
          pill: 'bg-white text-rose-700 border-rose-200',
        };

  const StatusIcon = statusCardTheme.Icon;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 flex items-center gap-2.5"><StationLogo name="plan" />Subscription & Billing</h1>
          <p className="text-sm text-slate-500">Manage your SwiftDesk plan, expiry date, upgrades and payment history.</p>
        </div>
        {data?.gatewayConfigured && (
          <span
            className={`self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${
              data.testMode
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            {data.testMode ? 'Razorpay Test Mode' : 'Razorpay Live Secure Payments'}
          </span>
        )}
      </div>

      {restaurant && !restaurant.onboardingCompleted && (
        <Link to="/app/onboarding" className="sd-btn-primary w-full">
          Continue restaurant setup →
        </Link>
      )}

      {!data?.gatewayConfigured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-900">Razorpay Credentials Not Configured</p>
            <p className="mt-0.5 text-amber-800">
              Add <code className="bg-white px-1.5 py-0.5 rounded border border-amber-200">RAZORPAY_KEY_ID</code> and{' '}
              <code className="bg-white px-1.5 py-0.5 rounded border border-amber-200">RAZORPAY_KEY_SECRET</code> in server environment variables to enable billing.
            </p>
          </div>
        </div>
      )}

      {/* Clear Active / Trial / Cancelled Status Banner */}
      {sub && (
        <div className={`rounded-xl border-2 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5 ${statusCardTheme.wrap}`}>
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm sd-keep-white ${statusCardTheme.iconBg}`}>
              <StatusIcon className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-semibold text-slate-900">{statusCardTheme.title}</h2>
                <StatusBadge status={sub.status} />
                {daysLeft !== null && (sub.status === 'active' || sub.status === 'trial') && (
                  <span className={`px-3 py-0.5 rounded-full text-xs font-semibold border ${statusCardTheme.pill}`}>
                    {daysLeft} day{daysLeft === 1 ? '' : 's'} remaining
                  </span>
                )}
              </div>

              <p className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500" />
                {sub.planName} Plan <span className="text-slate-500 font-semibold capitalize">({sub.billingCycle})</span>
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 font-medium">
                {sub.currentPeriodStart && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    Started: <strong>{formatDateTime(sub.currentPeriodStart)}</strong>
                  </span>
                )}
                {endDate && sub.status !== 'cancelled' && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    Valid until / Ends: <strong>{formatDateTime(endDate)}</strong>
                  </span>
                )}
                {sub.cancelledAt && sub.status === 'cancelled' && (
                  <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                    Cancelled on: {formatDateTime(sub.cancelledAt)}
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-600 flex items-center gap-1.5 pt-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Limits: Up to <strong>{sub.limitsSnapshot?.maxStaff}</strong> staff ·{' '}
                <strong>{sub.limitsSnapshot?.maxTables}</strong> tables ·{' '}
                <strong>{sub.limitsSnapshot?.maxMenuItems}</strong> menu items
              </p>
            </div>
          </div>

          {sub.status !== 'cancelled' && (
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancel}
              className="sd-btn-danger self-start md:self-center shrink-0"
            >
              {cancelling ? 'Cancelling...' : 'Cancel Subscription'}
            </button>
          )}
        </div>
      )}

      {/* Plans */}
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h3 className="text-lg font-semibold text-slate-900">Available Plans</h3>
          <div className="inline-flex p-1 rounded-2xl bg-white border border-slate-200 shadow-sm">
            {['monthly', 'yearly'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                className={`px-4 py-1.5 rounded-xl text-xs font-semibold capitalize transition ${
                  cycle === c ? 'bg-blue-600 text-white sd-keep-white' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {plans.map((p) => {
            const isCurrent = sub?.planCode === p.code && sub?.status === 'active' && sub?.billingCycle === cycle;
            const price = cycle === 'yearly' ? p.yearlyPrice : p.monthlyPrice;
            return (
              <div
                key={p.code}
                className={`bg-white rounded-xl p-6 flex flex-col border-2 shadow-sm ${
                  isCurrent
                    ? 'border-emerald-500 bg-emerald-50/30'
                    : p.isHighlighted
                    ? 'border-blue-500'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-lg font-semibold text-slate-900">{p.name}</h4>
                  {isCurrent && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-semibold uppercase">
                      Active
                    </span>
                  )}
                  {!isCurrent && p.isHighlighted && (
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-semibold uppercase">
                      Popular
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1">{p.description}</p>
                <p className="text-3xl font-semibold text-slate-900 mt-4 mb-3">
                  ₹{Number(price).toLocaleString('en-IN')}
                  <span className="text-xs font-semibold text-slate-500"> / {cycle === 'yearly' ? 'year' : 'month'}</span>
                </p>
                <div className="grid grid-cols-3 gap-1.5 mb-3 text-center">
                  <div className="rounded-lg bg-slate-50 border border-slate-100 py-1.5">
                    <p className="text-xs font-bold text-slate-900 tabular-nums">{p.limits?.maxStaff || '-'}</p>
                    <p className="text-[10px] text-slate-500">Staff</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-100 py-1.5">
                    <p className="text-xs font-bold text-slate-900 tabular-nums">{p.limits?.maxTables || '-'}</p>
                    <p className="text-[10px] text-slate-500">Tables</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-100 py-1.5">
                    <p className="text-xs font-bold text-slate-900 tabular-nums">{p.limits?.maxMenuItems || '-'}</p>
                    <p className="text-[10px] text-slate-500">Dishes</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${p.modules?.kds ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                    {p.modules?.kds ? '✓ Kitchen Screen' : 'No KDS'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${p.modules?.exports ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                    {p.modules?.exports ? '✓ Excel/CSV' : 'No Exports'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${p.modules?.mobileApp ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                    {p.modules?.mobileApp ? '✓ Branded App' : 'No App'}
                  </span>
                </div>
                <ul className="space-y-2 flex-1 mb-5">
                  {(p.features || []).map((f) => (
                    <li key={f} className="text-xs text-slate-700 font-medium flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={isCurrent || busyPlan === p.code}
                  onClick={() => handleSelectPlan(p.code)}
                  className={isCurrent ? 'sd-btn-secondary w-full !border-emerald-300 !text-emerald-700' : p.isHighlighted ? 'sd-btn-primary w-full' : 'sd-btn-secondary w-full'}
                >
                  {isCurrent
                    ? 'Current Active Plan'
                    : busyPlan === p.code
                    ? 'Opening Payment...'
                    : `Choose ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Payment History */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900 mb-3">Subscription Payment History</h3>
        {payments.length === 0 ? (
          <p className="text-xs text-slate-500">No subscription payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-100">
                  <th className="pb-2.5 pr-3">Date</th>
                  <th className="pb-2.5 pr-3">Plan</th>
                  <th className="pb-2.5 pr-3">Cycle</th>
                  <th className="pb-2.5 pr-3">Amount</th>
                  <th className="pb-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((pay) => (
                  <tr key={pay._id}>
                    <td className="py-3 pr-3 text-slate-600">{formatDateTime(pay.paidAt || pay.createdAt)}</td>
                    <td className="py-3 pr-3 font-semibold text-slate-900">{pay.planName}</td>
                    <td className="py-3 pr-3 capitalize text-slate-600">{pay.billingCycle}</td>
                    <td className="py-3 pr-3 font-semibold text-emerald-700">₹{Number(pay.amount).toLocaleString('en-IN')}</td>
                    <td className="py-3">
                      <StatusBadge
                        status={pay.status}
                        label={pay.status === 'created' ? 'Incomplete' : pay.status}
                      />
                    </td>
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
