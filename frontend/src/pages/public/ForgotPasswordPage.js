import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';

function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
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
    <div className="min-h-screen flex items-center justify-center p-4 sd-light">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-6">
          <Link to="/">
            <SwiftDeskLogo size="md" theme="light" />
          </Link>
        </div>
        <div className="sd-card p-6 sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">Forgot password</h1>
          <p className="text-sm text-slate-400 mt-1">Enter your account email to generate a reset link.</p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="sd-label">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="email"
                  className="sd-input pl-10"
                  placeholder="you@restaurant.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            <button type="submit" disabled={loading} className="sd-btn-primary w-full">
              {loading ? 'Processing...' : 'Send Reset Link'}
            </button>
          </form>

          {result && (
            <div className="mt-4 p-3.5 rounded-xl bg-brand-blue/10 border border-brand-blue/30 text-xs text-sky-200 space-y-2">
              <p>{result.message}</p>
              {result.devResetUrl && (
                <div>
                  <p className="text-slate-400 mb-1">Development reset link:</p>
                  <a href={result.devResetUrl} className="text-blue-600 underline break-all">
                    {result.devResetUrl}
                  </a>
                </div>
              )}
            </div>
          )}

          <Link to="/login" className="mt-6 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-900">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
