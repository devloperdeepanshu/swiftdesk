import React, { useEffect, useState } from 'react';
import { ArrowLeft, MailCheck, RefreshCw, ArrowRight } from 'lucide-react';

function EmailOtpCard({
  email,
  devOtp,
  loading,
  resending,
  onVerify,
  onResend,
  onBack,
  backLabel = 'Change email',
}) {
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(60);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function handleSubmit(e) {
    e.preventDefault();
    onVerify(otp.trim());
  }

  async function handleResend() {
    if (cooldown > 0 || resending) return;
    const ok = await onResend();
    if (ok) setCooldown(60);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
          <MailCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-slate-900">Verify your email</h2>
          <p className="text-sm text-slate-500 mt-0.5 break-words">
            Enter the 6-digit code sent to <strong className="text-slate-800">{email}</strong>.
          </p>
        </div>
      </div>

      {devOtp && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          Local dev mode (email not configured): your OTP is{' '}
          <strong className="font-mono text-sm tracking-widest">{devOtp}</strong>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="sd-label" htmlFor="sd-otp-input">6-Digit Verification Code</label>
          <input
            id="sd-otp-input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            autoFocus
            className="sd-input text-center text-2xl font-bold tracking-[0.5em] font-mono !py-3"
            placeholder="000000"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <p className="text-[11px] text-slate-500 mt-1.5">Code expires in 10 minutes. Check spam folder if not seen.</p>
        </div>

        <button type="submit" disabled={loading || otp.length !== 6} className="sd-btn-primary w-full !py-3">
          {loading ? 'Verifying...' : 'Verify & Continue'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="flex items-center justify-between text-xs pt-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> {backLabel}
        </button>

        <button
          type="button"
          disabled={cooldown > 0 || resending}
          onClick={handleResend}
          className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline disabled:text-slate-400 disabled:no-underline"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </button>
      </div>
    </div>
  );
}

export default EmailOtpCard;
