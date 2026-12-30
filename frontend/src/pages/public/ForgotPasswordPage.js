import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { getEmailSuggestion } from '../../utils/emailValidation';

function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const emailSuggestion = useMemo(() => getEmailSuggestion(email), [email]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (emailSuggestion) {
      toast.error(`Did you mean ${emailSuggestion.suggestedEmail}? Please fix the email typo.`);
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setResult(res.data);
      toast.success('Password reset request processed.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to process request.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sd-light sd-auth">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-6">
          <Link to="/">
            <SwiftDeskLogo size="md" theme="light" />
          </Link>
        </div>
        <div className="sd-card p-6 sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">Forgot password</h1>
          <p className="text-sm text-slate-500 mt-1">Enter your account email to receive a reset link.</p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="sd-label">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="email"
                  className={`sd-input pl-10 ${emailSuggestion ? '!border-amber-400' : ''}`}
                  placeholder="you@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {emailSuggestion && (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs text-amber-900">
                  <span>Did you mean <strong>{emailSuggestion.suggestedEmail}</strong>?</span>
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
            <button type="submit" disabled={loading} className="sd-btn-primary w-full">
              {loading ? 'Processing...' : 'Send Reset Link'}
            </button>
          </form>

          {result && (
            <div className="mt-4 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-2">
              <p className="font-medium">{result.message}</p>
              {result.devResetUrl && (
                <div>
                  <p className="text-slate-600 mb-1">Development reset link:</p>
                  <a href={result.devResetUrl} className="text-blue-700 font-semibold underline break-all">
                    {result.devResetUrl}
                  </a>
                </div>
              )}
            </div>
          )}

          <Link to="/login" className="mt-6 inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
