import React, { useEffect, useState } from 'react';
import {
  Clock,
  MapPin,
  Monitor,
  RefreshCw,
  Shield,
  Smartphone,
  Tablet,
  Users,
  X,
} from 'lucide-react';

export interface ActiveSessionInfo {
  id: string;
  loginId: string;
  role: 'admin' | 'viewer';
  deviceType: 'phone' | 'tablet' | 'desktop';
  deviceLabel: string;
  os: string;
  browser: string;
  location: string;
  startedAt: number;
  lastSeenAt: number;
  isCurrent: boolean;
}

interface ActiveSessionsModalProps {
  open: boolean;
  onClose: () => void;
  sessions: ActiveSessionInfo[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

function formatAgo(ts: number, now: number): string {
  const sec = Math.max(0, Math.round((now - ts) / 1000));
  if (sec < 10) return 'Active now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  return `${hr}h ago`;
}

function formatStartTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const ActiveSessionsModal: React.FC<ActiveSessionsModalProps> = ({
  open,
  onClose,
  sessions,
  loading,
  error,
  onRefresh,
}) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const adminCount = sessions.filter((s) => s.role === 'admin').length;
  const viewerCount = sessions.filter((s) => s.role === 'viewer').length;

  return (
    <div
      className="fixed inset-0 z-[94] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Active Users and Devices"
    >
      <div
        className="brutal-card w-full sm:max-w-md max-h-[88dvh] rounded-t-[14px] sm:rounded-[10px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] flex flex-col overflow-hidden safe-pb"
        onClick={(e) => e.stopPropagation()}
        style={{ boxShadow: 'var(--skin-card-shadow)' }}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b-2 border-[var(--skin-border)] bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider min-w-0">
            <Users className="w-4 h-4 shrink-0" />
            <span className="truncate">Active Now ({sessions.length})</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Refresh active sessions"
              title="Refresh"
              className="w-8 h-8 rounded-[6px] border border-current/35 hover:bg-black/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Active Users"
              className="w-8 h-8 rounded-[6px] border border-current/35 hover:bg-black/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="px-4 py-2 border-b border-[var(--skin-border)] bg-[var(--skin-inset)] flex items-center justify-between gap-2 text-[10.5px] font-mono font-bold">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[var(--skin-bull)]">
              <span className="w-2 h-2 rounded-full bg-[var(--skin-bull)] animate-pulse" />
              <span>{sessions.length} Online</span>
            </span>
          </div>
          <div className="flex items-center gap-3 text-[var(--skin-muted)]">
            <span>Admin: <strong className="text-[var(--skin-text)]">{adminCount}</strong></span>
            <span>Login: <strong className="text-[var(--skin-text)]">{viewerCount}</strong></span>
          </div>
        </div>

        {/* Body */}
        <div className="p-3 sm:p-4 overflow-y-auto space-y-2.5 bg-[var(--skin-canvas)]">
          {error && (
            <div className="p-3 rounded-[8px] border border-[var(--skin-bear)] bg-[var(--skin-panel)] text-xs font-mono text-[var(--skin-bear)]">
              {error}
            </div>
          )}

          {sessions.length === 0 && !loading && !error ? (
            <div className="py-8 text-center text-xs font-mono text-[var(--skin-muted)]">
              No active sessions found.
            </div>
          ) : (
            sessions.map((s) => {
              const DeviceIcon =
                s.deviceType === 'phone'
                  ? Smartphone
                  : s.deviceType === 'tablet'
                    ? Tablet
                    : Monitor;
              const isAdmin = s.role === 'admin';
              const fresh = now - s.lastSeenAt < 35000;

              return (
                <div
                  key={s.id}
                  className="rounded-[9px] border border-[var(--skin-border)] bg-[var(--skin-panel)] p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-[7px] border border-[var(--skin-border)] bg-[var(--skin-inset)] flex items-center justify-center shrink-0"
                        style={{ color: fresh ? 'var(--skin-bull)' : 'var(--skin-muted)' }}
                      >
                        <DeviceIcon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-mono font-extrabold text-[var(--skin-text)] truncate">
                            {s.loginId}
                          </span>
                          {s.isCurrent && (
                            <span className="px-1.5 py-0.5 rounded-[3px] border border-[var(--skin-bull)] text-[9px] font-mono font-extrabold uppercase text-[var(--skin-bull)]">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-medium text-[var(--skin-muted)] truncate">
                          {s.deviceLabel} · {s.os} · {s.browser}
                        </div>
                      </div>
                    </div>

                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] border font-mono text-[9.5px] font-extrabold uppercase shrink-0"
                      style={{
                        borderColor: isAdmin ? 'var(--skin-pop)' : 'var(--skin-border)',
                        color: isAdmin ? 'var(--skin-pop)' : 'var(--skin-muted)',
                        backgroundColor: 'var(--skin-inset)',
                      }}
                    >
                      {isAdmin && <Shield className="w-2.5 h-2.5" />}
                      <span>{isAdmin ? 'Admin' : 'Login'}</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1.5 border-t border-dashed border-[var(--skin-divider-dashed)] text-[10.5px] font-mono">
                    <span className="inline-flex items-center gap-1 text-[var(--skin-text)] min-w-0">
                      <MapPin className="w-3 h-3 text-[var(--skin-pop)] shrink-0" />
                      <span className="truncate">{s.location}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--skin-muted)] shrink-0">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>
                        {formatAgo(s.lastSeenAt, now)}
                        {s.startedAt ? ` · ${formatStartTime(s.startedAt)}` : ''}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
