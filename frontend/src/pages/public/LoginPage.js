import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import AuthShell from '../../components/auth/AuthShell';
import { CREW } from '../../components/auth/CrewStage';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import EmailOtpCard from '../../components/common/EmailOtpCard';
import { useAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../utils/seo';
import { useToast } from '../../context/ToastContext';
import { getEmailSuggestion } from '../../utils/emailValidation';

const ALL_CREW = CREW.map((c) => c.id);

function LoginPage() {
  usePageMeta({ title: 'Sign in — SwiftDesk', description: 'Sign in to your SwiftDesk restaurant workspace.', path: '/login' });
  const { login, verifyOtp, resendOtp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpStep, setOtpStep] = useState(null);
  const [otpError, setOtpError] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [resending, setResending] = useState(false);
  const [failed, setFailed] = useState(false);

  const emailSuggestion = useMemo(() => getEmailSuggestion(email), [email]);

  function goAfterAuth(data) {
    toast.success(`Welcome back, ${data.user.name}!`);
    if (data.user.role === 'owner' && !data.restaurant.onboardingCompleted) {
      navigate('/app/onboarding');
    } else if (data.user.role === 'kitchen') {
      navigate('/app/kds');
    } else if (data.user.role === 'cashier') {
      navigate('/app/orders?tab=cashier');
    } else {
      navigate('/app/dashboard');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setFailed(false);
    try {
      const data = await login(email, password);
      goAfterAuth(data);
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'EMAIL_NOT_VERIFIED') {
        const d = err.response.data.data || {};
        setOtpStep({ email: d.email || email, devOtp: d.devOtp || null });
        toast.info(err.response.data.message || 'Please verify your email to continue.');
        return;
      }
      setFailed(true);
      toast.error(err.response?.data?.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(otp) {
    setOtpError('');
    setLoading(true);
    try {
      const data = await verifyOtp(otpStep.email, otp);
      setOtpVerified(true);
      setTimeout(() => goAfterAuth(data), 450);
    } catch (err) {
      setOtpError(err.response?.data?.message || 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    setResending(true);
    try {
      const res = await resendOtp(otpStep.email);
      setOtpStep((prev) => ({ ...prev, devOtp: res.devOtp || prev?.devOtp || null }));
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
    <AuthShell mode="login" hired={ALL_CREW} showPw={showPw} error={failed} success={otpVerified}>
      <div className="w-full max-w-md relative z-10">
        <div className="flex justify-center mb-7">
          <Link to="/">
            <SwiftDeskLogo size="lg" showTagline theme="light" />
          </Link>
        </div>

        <div className="sd-card p-6 sm:p-8 ">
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
                setOtpStep(null);
                setOtpError('');
              }}
              backLabel="Back to login"
            />
          ) : (
            <>
          <h1 className="text-2xl font-semibold text-slate-900">Sign in</h1>
          <p className="text-sm text-slate-500 mt-1">Access your restaurant or café workspace.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="sd-label">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  className={`sd-input pl-10 ${emailSuggestion ? '!border-amber-400' : ''}`}
                  placeholder="owner@yourrestaurant.com"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setFailed(false); }}
                />
              </div>
              {emailSuggestion && (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs text-amber-900">
                  <span>
                    Did you mean <strong>{emailSuggestion.suggestedEmail}</strong>?
                  </span>
                  <button
                    type="button"
                    onClick={() => setEmail(emailSuggestion.suggestedEmail)}
                    className="font-bold text-blue-700 hover:underline whitespace-nowrap"
                  >
                    Fix it
                  </button>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="sd-label !mb-0">Password</label>
                <Link to="/forgot-password" className="text-xs text-blue-600 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  className="sd-input pl-10 pr-10"
                  placeholder="Enter your password"
                  value={password}
                  data-secret="true"
                  onChange={(e) => { setPassword(e.target.value); setFailed(false); }}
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
            </div>

            <button type="submit" disabled={loading} className="sd-btn-primary w-full !py-3 mt-2">
              {loading ? 'Signing in...' : 'Sign in to SwiftDesk'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-xs text-center text-slate-500 mt-6">
            New to SwiftDesk?{' '}
            <Link to="/register" className="text-blue-600 font-semibold hover:underline">
              Create your restaurant account
            </Link>
          </p>
            </>
          )}
        </div>

        <p className="text-[11px] text-center text-slate-500 mt-5">
          Run Smart. Serve Better. ·{' '}
          <Link to="/super-admin/login" className="hover:text-slate-800 transition">
            Platform Admin
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

export default LoginPage;
