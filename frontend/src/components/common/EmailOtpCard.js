import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, ExternalLink, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react';

const BOX_COUNT = 6;

function formatTimer(totalSec) {
  const safe = Math.max(0, totalSec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function EmailOtpCard({
  email,
  devOtp,
  loading,
  resending,
  errorText = '',
  verified = false,
  onVerify,
  onResend,
  onBack,
  backLabel = 'Change email',
}) {
  const [digits, setDigits] = useState(Array(BOX_COUNT).fill(''));
  const [cooldown, setCooldown] = useState(60);
  const [expirySec, setExpirySec] = useState(600);
  const [shakeKey, setShakeKey] = useState(0);
  const inputsRef = useRef([]);
  const lastSubmittedRef = useRef('');

  const isGmail = String(email || '').toLowerCase().endsWith('@gmail.com');

  useEffect(() => {
    inputsRef.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (expirySec <= 0 || verified) return undefined;
    const t = setTimeout(() => setExpirySec((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [expirySec, verified]);

  // Shake & clear boxes cleanly whenever a wrong OTP error arrives
  useEffect(() => {
    if (!errorText) return;
    setShakeKey((k) => k + 1);
    setDigits(Array(BOX_COUNT).fill(''));
    lastSubmittedRef.current = '';
    setTimeout(() => inputsRef.current[0]?.focus(), 120);
  }, [errorText]);

  const code = digits.join('');

  function submitIfComplete(nextDigits) {
    const joined = nextDigits.join('');
    if (joined.length === BOX_COUNT && !loading && !verified && joined !== lastSubmittedRef.current) {
      lastSubmittedRef.current = joined;
      onVerify(joined);
    }
  }

  function handleChange(index, rawValue) {
    const onlyNums = String(rawValue || '').replace(/\D/g, '');
    if (!onlyNums) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    // Handle mobile autofill / multi-char typing inside a single box
    if (onlyNums.length > 1) {
      const next = [...digits];
      onlyNums.slice(0, BOX_COUNT).split('').forEach((ch, offset) => {
        if (index + offset < BOX_COUNT) next[index + offset] = ch;
      });
      setDigits(next);
      const focusIdx = Math.min(BOX_COUNT - 1, index + onlyNums.length);
      inputsRef.current[focusIdx]?.focus();
      submitIfComplete(next);
      return;
    }

    const next = [...digits];
    next[index] = onlyNums;
    setDigits(next);
    if (index < BOX_COUNT - 1) {
      inputsRef.current[index + 1]?.focus();
    }
    submitIfComplete(next);
  }

  function handleKeyDown(index, e) {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        inputsRef.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputsRef.current[index - 1]?.focus();
      e.preventDefault();
    } else if (e.key === 'ArrowRight' && index < BOX_COUNT - 1) {
      inputsRef.current[index + 1]?.focus();
      e.preventDefault();
    }
  }

  function handlePaste(e) {
    e.preventDefault();
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, BOX_COUNT);
    if (!pasted) return;
    const next = Array(BOX_COUNT).fill('');
    pasted.split('').forEach((ch, i) => {
      next[i] = ch;
    });
    setDigits(next);
    const focusIdx = Math.min(BOX_COUNT - 1, pasted.length - 1);
    inputsRef.current[focusIdx]?.focus();
    submitIfComplete(next);
  }

  async function handleResend() {
    if (cooldown > 0 || resending) return;
    const ok = await onResend();
    if (ok) {
      setCooldown(60);
      setExpirySec(600);
      setDigits(Array(BOX_COUNT).fill(''));
      lastSubmittedRef.current = '';
      inputsRef.current[0]?.focus();
    }
  }

  if (verified) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="py-8 text-center space-y-3"
      >
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Email Verified!</h2>
        <p className="text-sm text-slate-500">Opening your SwiftDesk workspace...</p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
          <MailCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold text-slate-900">Enter verification code</h2>
          <p className="text-sm text-slate-500 mt-0.5 break-words">
            We sent a 6-digit code to <strong className="text-slate-900">{email}</strong>
          </p>
        </div>
      </div>

      {devOtp && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          Local dev mode: your OTP is{' '}
          <strong className="font-mono text-sm tracking-widest">{devOtp}</strong>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === BOX_COUNT && !loading) {
            lastSubmittedRef.current = code;
            onVerify(code);
          }
        }}
        className="space-y-4"
      >
        <motion.div
          key={shakeKey}
          animate={errorText ? { x: [0, -8, 8, -6, 6, -3, 3, 0] } : { x: 0 }}
          transition={{ duration: 0.35 }}
          onPaste={handlePaste}
          className="grid grid-cols-6 gap-2 sm:gap-2.5"
          role="group"
          aria-label="6-digit verification code"
        >
          {digits.map((digit, i) => (
            <input
              key={i}
              ref={(el) => {
                inputsRef.current[i] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              maxLength={BOX_COUNT}
              aria-label={`Digit ${i + 1}`}
              disabled={loading}
              value={digit}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              onFocus={(e) => e.target.select()}
              className={`h-12 sm:h-14 w-full rounded-xl border-2 text-center text-xl sm:text-2xl font-bold font-mono outline-none transition-all ${
                errorText
                  ? 'border-rose-400 bg-rose-50/40 text-rose-700'
                  : digit
                  ? 'border-blue-600 bg-blue-50/40 text-slate-900 shadow-sm'
                  : 'border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
              }`}
            />
          ))}
        </motion.div>

        {errorText && (
          <p className="text-xs font-semibold text-rose-600 text-center">{errorText}</p>
        )}

        <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            {expirySec > 0 ? `Expires in ${formatTimer(expirySec)}` : 'Code expired — click resend'}
          </span>
          <span>Tip: Paste all 6 digits</span>
        </div>

        <button
          type="submit"
          disabled={loading || code.length !== BOX_COUNT}
          className="sd-btn-primary w-full !py-3"
        >
          {loading ? 'Verifying code...' : 'Verify & Activate Account'}
        </button>
      </form>

      {isGmail && (
        <a
          href="https://mail.google.com/mail/u/0/#inbox"
          target="_blank"
          rel="noreferrer"
          className="w-full py-2.5 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center justify-center gap-2 transition"
        >
          Open Gmail Inbox <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
        </a>
      )}

      <p className="text-[11px] text-center text-slate-500">
        Didn&apos;t see it? Check <strong>Promotions</strong> or <strong>Spam</strong> folder.
      </p>

      <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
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
