import React, { useState } from 'react';
import { Lock, LogIn } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { ThemeToggle } from './ThemeToggle';

export const LoginView: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInErr) {
        setError(signInErr.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <div className="border-b border-rule bg-surface px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-20 border border-rule bg-white p-0.5">
            <img
              src={`${import.meta.env.BASE_URL}images/brand/jagati-logo.jpg`}
              alt="JAGATI Foundation"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <div className="font-display text-sm font-bold uppercase tracking-[0.08em] text-ink">
              JAGATI Foundation
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-ocean">
              Trustee Admin Console
            </div>
          </div>
        </div>
        <ThemeToggle />
      </div>

      <div className="flex-1 flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md border border-rule bg-surface border-t-4 border-t-saffron p-7 sm:p-8 space-y-6 shadow-sm"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-emerald font-semibold">
              <Lock className="h-3.5 w-3.5 text-saffron" />
              <span>RESTRICTED TRUST PORTAL</span>
            </div>
            <h1 className="font-display text-2xl font-bold uppercase text-ink">
              Admin Sign In
            </h1>
            <p className="text-xs text-ink-muted leading-relaxed">
              Sign in with your authorized JAGATI Foundation admin account to verify donations, email A4 receipts, and update website content.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted mb-1.5">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@jagatifoundation.org"
                className="w-full border border-rule bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-ocean focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full border border-rule bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-ocean focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="border border-saffron bg-canvas p-3 text-xs text-saffron font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 bg-ocean px-5 py-3 font-display text-xs font-bold uppercase tracking-[0.14em] text-white hover:bg-emerald disabled:opacity-50 transition-colors cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            <span>{loading ? 'Signing In...' : 'Sign In to Portal'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
