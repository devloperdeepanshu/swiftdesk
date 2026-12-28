import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, Mail, Lock, User, Phone, Eye, EyeOff } from 'lucide-react';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import EmailOtpCard from '../../components/common/EmailOtpCard';
import { useAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../utils/seo';
import { useToast } from '../../context/ToastContext';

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
  const [otpStep, setOtpStep] = useState(null);
  const [resending, setResending] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (form.password.length < 8) {
      toast.error('Password must be at least 8 characters long.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      toast.error('Passwords do not match. Please enter the same password twice.');
      return;
    }
    setLoading(true);
    try {
      const data = await register(form);
      if (data?.verificationRequired) {
        setOtpStep({ email: data.email || form.email, devOtp: data.devOtp || null });
        toast.success('Verification code sent! Enter the 6-digit OTP.');
        return;
      }
      toast.success('Workspace created! Let’s complete your quick setup.');
      navigate('/app/onboarding');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(otp) {
    setLoading(true);
    try {
      await verifyOtp(otpStep.email, otp);
      toast.success('Email verified! Let’s complete your quick setup.');
      navigate('/app/onboarding');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid verification code.');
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
    <div className="min-h-screen flex items-center justify-center p-4 sd-light relative overflow-hidden">
      <div className="w-full max-w-lg relative z-10">
        <div className="flex justify-center mb-6">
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
              onVerify={handleVerifyOtp}
              onResend={handleResendOtp}
              onBack={() => setOtpStep(null)}
              backLabel="Edit details"
            />
          ) : (
            <>
          <h1 className="text-2xl font-semibold text-slate-900">Start your free trial</h1>
          <p className="text-sm text-slate-500 mt-1">
            Launch your private SwiftDesk restaurant workspace in minutes.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="sd-label">Restaurant / Café Name *</label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  required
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
                  className="sd-input pl-10"
                  placeholder="owner@yourrestaurant.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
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
                  placeholder="Minimum 8 characters"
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
                <option value="starter">Starter (14-Day Free Trial)</option>
                <option value="growth">Growth — Recommended (14-Day Free Trial)</option>
                <option value="pro">Pro (14-Day Free Trial)</option>
              </select>
            </div>

            <div className="sm:col-span-2 mt-1">
              <button type="submit" disabled={loading} className="sd-btn-primary w-full !py-3">
                {loading ? 'Creating workspace...' : 'Create Restaurant Account'}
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
    </div>
  );
}

export default RegisterPage;
