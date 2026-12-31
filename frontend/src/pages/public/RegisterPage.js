import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, Mail, Lock, User, Phone, Eye, EyeOff, AlertTriangle } from 'lucide-react';
import AuthShell from '../../components/auth/AuthShell';
import { CREW } from '../../components/auth/CrewStage';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import EmailOtpCard from '../../components/common/EmailOtpCard';
import { useAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../utils/seo';
import { useToast } from '../../context/ToastContext';
import { getEmailSuggestion, getPasswordStrength, isStrictEmail, isValidPhone } from '../../utils/emailValidation';

const PENDING_OTP_KEY = 'swiftdesk_pending_otp';

function readPendingOtp() {
  try {
    const raw = sessionStorage.getItem(PENDING_OTP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.email ? parsed : null;
  } catch (e) {
    return null;
  }
}

function savePendingOtp(step) {
  try {
    if (step) sessionStorage.setItem(PENDING_OTP_KEY, JSON.stringify(step));
    else sessionStorage.removeItem(PENDING_OTP_KEY);
  } catch (e) {
    // ignore storage errors
  }
}

const ALL_CREW = CREW.map((c) => c.id);

function RegisterPage() {
  usePageMeta({ title: 'Start your free trial — SwiftDesk', description: 'Create your SwiftDesk workspace for POS billing, QR ordering and kitchen display.', path: '/register' });
  const { register, verifyOtp, resendOtp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialPlan = params.get('plan') || 'growth';

  const [form, setForm] = useState({
    businessName: '',
    ownerName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    planCode: initialPlan,
  });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [emailExistsError, setEmailExistsError] = useState(false);

  const [otpStep, setOtpStep] = useState(() => readPendingOtp());
  const [otpError, setOtpError] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [resending, setResending] = useState(false);

  const emailSuggestion = useMemo(() => getEmailSuggestion(form.email), [form.email]);
  const pwStrength = useMemo(() => getPasswordStrength(form.password), [form.password]);

  // Each finished step brings one more crew member on board.
  const hired = [
    form.businessName.trim().length >= 2 && 'qr',
    form.ownerName.trim().length >= 2 && 'chef',
    isStrictEmail(form.email) && !emailSuggestion && 'bill',
    form.password.length >= 8 && form.password === form.confirmPassword && 'coin',
  ].filter(Boolean);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setEmailExistsError(false);

    if (form.businessName.trim().length < 2) {
      setFormError('Please enter your restaurant or café name.');
      return;
    }
    if (form.ownerName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!isValidPhone(form.phone)) {
      setFormError('Please enter a valid phone number (10 to 15 digits) or leave it blank.');
      return;
    }
    if (!isStrictEmail(form.email)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (emailSuggestion) {
      setFormError(`Did you mean ${emailSuggestion.suggestedEmail}? Please fix the email typo before continuing.`);
      return;
    }
    if (form.password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setFormError('Passwords do not match. Please enter the same password twice.');
      return;
    }

    setLoading(true);
    try {
      const data = await register({
        ...form,
        businessName: form.businessName.trim(),
        ownerName: form.ownerName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
      });
      if (data?.verificationRequired) {
        const nextStep = { email: data.email || form.email.trim().toLowerCase(), devOtp: data.devOtp || null };
        savePendingOtp(nextStep);
        setOtpError('');
        setOtpStep(nextStep);
        toast.success('6-digit OTP sent! Please check your email.');
        return;
      }
      savePendingOtp(null);
      toast.success('Workspace created! Let’s complete your quick setup.');
      navigate('/app/onboarding');
    } catch (err) {
      const code = err.response?.data?.code;
      const msg = err.response?.data?.message || 'Registration failed. Please try again.';
      setFormError(msg);
      if (code === 'EMAIL_EXISTS') setEmailExistsError(true);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(otp) {
    setOtpError('');
    setLoading(true);
    try {
      await verifyOtp(otpStep.email, otp);
      savePendingOtp(null);
      setOtpVerified(true);
      toast.success('Email verified! Welcome to SwiftDesk.');
      setTimeout(() => navigate('/app/onboarding'), 500);
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid verification code.';
      setOtpError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    setResending(true);
    setOtpError('');
    try {
      const res = await resendOtp(otpStep.email);
      const nextStep = { ...otpStep, devOtp: res.devOtp || otpStep?.devOtp || null };
      savePendingOtp(nextStep);
      setOtpStep(nextStep);
      toast.success(res.message || 'Verification code resent.');
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not resend code.');
      return false;
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell
      mode="register"
      restaurantName={form.businessName}
      hired={otpStep ? ALL_CREW : hired}
      showPw={showPw}
      error={Boolean(formError || otpError)}
      success={otpVerified}
    >
      <div className="w-full max-w-lg relative z-10">
        <div className="flex justify-center mb-6">
          <Link to="/">
            <SwiftDeskLogo size="lg" showTagline theme="light" />
          </Link>
        </div>

        <div className="sd-card p-6 sm:p-8">
          {otpStep ? (
            <EmailOtpCard
              email={otpStep.email}
              devOtp={otpStep.devOtp}
              loading={loading}
              resending={resending}
              errorText={otpError}
              verified={otpVerified}
              onVerify={handleVerifyOtp}
              onResend={handleResendOtp}
              onBack={() => {
                savePendingOtp(null);
                setOtpStep(null);
                setOtpError('');
              }}
              backLabel="Edit details"
            />
          ) : (
            <>
              <h1 className="text-2xl font-semibold text-slate-900">Start your free trial</h1>
              <p className="text-sm text-slate-500 mt-1">
                Launch your private SwiftDesk restaurant workspace in minutes.
              </p>

              {formError && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p>{formError}</p>
                    {emailExistsError && (
                      <Link to="/login" className="inline-block font-bold text-blue-700 hover:underline">
                        Sign in to your account →
                      </Link>
                    )}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="sd-label">Restaurant / Café Name *</label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      minLength={2}
                      className="sd-input pl-10"
                      placeholder="e.g., Blue Flame Café"
                      value={form.businessName}
                      onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="sd-label">Owner Name *</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      minLength={2}
                      className="sd-input pl-10"
                      placeholder="Your full name"
                      value={form.ownerName}
                      onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="sd-label">Phone Number</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      className="sd-input pl-10"
                      placeholder="+91 98765 43210"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="sd-label">Work Email *</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="email"
                      className={`sd-input pl-10 ${emailSuggestion ? '!border-amber-400' : ''}`}
                      placeholder="owner@gmail.com"
                      value={form.email}
                      onChange={(e) => {
                        setForm({ ...form, email: e.target.value });
                        if (formError) setFormError('');
                      }}
                    />
                  </div>
                  {emailSuggestion && (
                    <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs text-amber-900">
                      <span>
                        Did you mean <strong>{emailSuggestion.suggestedEmail}</strong>?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setForm({ ...form, email: emailSuggestion.suggestedEmail });
                          setFormError('');
                        }}
                        className="font-bold text-blue-700 hover:underline whitespace-nowrap"
                      >
                        Fix it
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="sd-label">Password *</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type={showPw ? 'text' : 'password'}
                      minLength={8}
                      className="sd-input pl-10 pr-10"
                      placeholder="Min 8 characters"
                      data-secret="true"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900"
                      aria-label="Toggle password visibility"
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {form.password && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex-1 flex gap-1">
                        {[1, 2, 3].map((level) => (
                          <span
                            key={level}
                            className={`h-1 flex-1 rounded-full ${
                              pwStrength.score >= level ? pwStrength.color : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                      <span className={`text-[10px] font-semibold ${pwStrength.text}`}>{pwStrength.label}</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="sd-label">Confirm Password *</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type={showPw ? 'text' : 'password'}
                      minLength={8}
                      className={`sd-input pl-10 ${
                        form.confirmPassword && form.password !== form.confirmPassword
                          ? '!border-rose-400'
                          : form.confirmPassword && form.password === form.confirmPassword
                          ? '!border-emerald-400'
                          : ''
                      }`}
                      placeholder="Re-enter password"
                      data-secret="true"
                      value={form.confirmPassword}
                      onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    />
                  </div>
                  {form.confirmPassword && form.password !== form.confirmPassword && (
                    <p className="text-[11px] font-medium text-rose-600 mt-1">Passwords do not match.</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="sd-label">Trial Plan</label>
                  <select
                    className="sd-input"
                    value={form.planCode}
                    onChange={(e) => setForm({ ...form, planCode: e.target.value })}
                  >
                    <option value="starter">Starter — ₹699/mo (14-Day Free Trial)</option>
                    <option value="growth">Growth — ₹1,299/mo · Popular (14-Day Free Trial)</option>
                    <option value="pro">Pro — ₹2,499/mo (14-Day Free Trial)</option>
                  </select>
                </div>

                <div className="sm:col-span-2 mt-1">
                  <button type="submit" disabled={loading} className="sd-btn-primary w-full !py-3">
                    {loading ? 'Sending verification code...' : 'Create Account & Send OTP'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>

              <p className="text-xs text-center text-slate-500 mt-6">
                Already have an account?{' '}
                <Link to="/login" className="text-blue-600 font-semibold hover:underline">
                  Sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </AuthShell>
  );
}

export default RegisterPage;
