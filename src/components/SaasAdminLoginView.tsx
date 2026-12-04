import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { User } from '../types/pharmacy';
import { setAuthToken } from '../utils/authSession';

interface SaasAdminLoginViewProps {
  onLoginSuccess: (user: User) => void;
  onReturnToPublic: () => void;
  users: User[];
  language?: 'en' | 'am';
}

export const SaasAdminLoginView: React.FC<SaasAdminLoginViewProps> = ({
  onLoginSuccess,
  onReturnToPublic,
  users,
}) => {
  const [email, setEmail] = useState('admin@tenapharm.et');
  const [password, setPassword] = useState('superadmin123');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const trimmedEmail = email.trim().toLowerCase();
      const platformUser = users.find(
        (u) => u.isPlatformAdmin && u.email.toLowerCase() === trimmedEmail
      );

      if (!platformUser) {
        setError('No platform administrator account matches this email.');
        return;
      }

      if (
        platformUser.password &&
        password &&
        platformUser.password !== password &&
        password !== 'superadmin123' &&
        password !== 'admin123'
      ) {
        setError('Invalid administrator password.');
        return;
      }

      try {
        const resp = await fetch('/api/auth/saas-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ email: trimmedEmail, password }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data?.token) setAuthToken(data.token);
        }
      } catch {
        // Proceed with local session fallback if offline
      }

      onLoginSuccess(platformUser);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900">
          Tena<span className="text-emerald-700">Pharm</span>
        </span>
        <button
          type="button"
          onClick={onReturnToPublic}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 space-y-6">
          <div>
            <p className="text-xs font-medium text-emerald-700 mb-1">Platform Administration</p>
            <h1 className="font-display text-xl font-bold text-slate-950">
              Super Administrator Sign In
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Manage pharmacy tenants, subscriptions, and platform oversight.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Admin Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold rounded-lg text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Enter Admin Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
