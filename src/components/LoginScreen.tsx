import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck, User } from 'lucide-react';
import { ArkAlgoLogo } from './ArkAlgoLogo';

export type UserRole = 'admin' | 'viewer';

interface LoginScreenProps {
  onAuthenticated: (token: string, loginId: string, role: UserRole) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated }) => {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = loginId.trim();
    if (!trimmedId || !password) {
      setError('Please enter both Login ID and Password.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ArkAlgo',
        },
        body: JSON.stringify({ loginId: trimmedId, password }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: { loginId?: string; role?: UserRole };
        error?: string;
      };

      if (!res.ok || !data.token) {
        setError(data.error || 'Invalid Login ID or Password.');
        return;
      }

      const role: UserRole = data.user?.role === 'admin' ? 'admin' : 'viewer';
      onAuthenticated(data.token, data.user?.loginId || trimmedId, role);
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full funky-surface-grid text-[var(--skin-text)] flex items-center justify-center p-5">
      <div className="w-full max-w-[420px] space-y-5">
        {/* Top Tag Pill (matching reference street-poster header badge) */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[3px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] shadow-[var(--skin-pop-shadow-sm)] text-[11px] font-mono font-extrabold uppercase tracking-[0.16em] text-[var(--skin-text)]">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--skin-pop)]" />
            <span>Private XAU/USD Terminal</span>
          </div>
        </div>

        {/* Main Brutalist Login Card */}
        <div
          className="brutal-card rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] overflow-hidden"
          style={{ boxShadow: 'var(--skin-card-shadow)' }}
        >
          {/* Card Header Banner */}
          <div className="px-6 py-5 border-b-2 border-dashed border-[var(--skin-divider-dashed)] bg-[var(--skin-canvas)] flex flex-col items-center text-center gap-2.5">
            <ArkAlgoLogo size="lg" showSublabel />
            <p className="text-xs font-medium text-[var(--skin-muted)] max-w-[300px]">
              Sign in with your authorized Login ID &amp; Password to unlock live Spot Gold signals, 3-pane indicators &amp; price alerts.
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="ark-login-id"
                className="block text-[11px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]"
              >
                Login ID
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[var(--skin-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="ark-login-id"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  value={loginId}
                  onChange={(e) => {
                    setLoginId(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter Login ID"
                  className="w-full pl-9 pr-3 py-2.5 rounded-[3px] bg-[var(--skin-canvas)] border-2 border-[var(--skin-border)] font-mono text-sm font-bold text-[var(--skin-text)] placeholder:text-[var(--skin-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--skin-pop)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ark-login-password"
                className="block text-[11px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--skin-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="ark-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter Password"
                  className="w-full pl-9 pr-10 py-2.5 rounded-[3px] bg-[var(--skin-canvas)] border-2 border-[var(--skin-border)] font-mono text-sm font-bold text-[var(--skin-text)] placeholder:text-[var(--skin-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--skin-pop)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="px-3 py-2 rounded-[3px] border-2 border-[var(--skin-bear)] bg-[var(--skin-bear)]/10 text-xs font-bold text-[var(--skin-bear)]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="funky-btn-crimson w-full py-3 px-4 rounded-[3px] flex items-center justify-center gap-2 text-xs font-display font-extrabold uppercase tracking-widest cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{submitting ? 'Verifying...' : 'Login to Ark Algo'}</span>
            </button>
          </form>
        </div>

        {/* Footer note */}
        <p className="text-center text-[11px] font-mono text-[var(--skin-muted)]">
          Protected session · Live Spot XAU/USD feed activates after login
        </p>
      </div>
    </div>
  );
};
