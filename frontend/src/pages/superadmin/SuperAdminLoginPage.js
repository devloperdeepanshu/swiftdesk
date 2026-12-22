import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, Mail } from 'lucide-react';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import { useSuperAdmin } from '../../context/SuperAdminContext';
import { useToast } from '../../context/ToastContext';

function SuperAdminLoginPage() {
  const { login } = useSuperAdmin();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.success('Platform Admin signed in.');
      navigate('/super-admin/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid admin credentials.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-navy-950">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2">
          <SwiftDeskLogo size="lg" />
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-brand-blue/15 text-brand-cyan border border-brand-blue/30">
            <ShieldCheck className="w-3.5 h-3.5" /> Platform Administration
          </span>
        </div>

        <form onSubmit={handleSubmit} className="sd-card p-6 sm:p-8 space-y-4 border-brand-blue/30">
          <div>
            <h1 className="text-xl font-extrabold text-white">Super Admin Login</h1>
            <p className="text-xs text-slate-400 mt-1">Separate authentication for SwiftDesk platform owners.</p>
          </div>
          <div>
            <label className="sd-label">Admin Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                required
                type="email"
                className="sd-input pl-10"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@swiftdesk.in"
              />
            </div>
          </div>
          <div>
            <label className="sd-label">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                required
                type="password"
                className="sd-input pl-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
              />
            </div>
          </div>
          <button type="submit" disabled={loading} className="sd-btn-primary w-full !py-3">
            {loading ? 'Verifying...' : 'Access Platform Panel'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500">
          <Link to="/" className="hover:text-slate-300">← Back to SwiftDesk website</Link>
        </p>
      </div>
    </div>
  );
}

export default SuperAdminLoginPage;
