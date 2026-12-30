import React from 'react';
import { Cloud, CloudOff, LogIn, LogOut, RefreshCw, X } from 'lucide-react';
import type { User } from 'firebase/auth';

interface CloudSyncModalProps {
  open: boolean;
  firebaseUser: User | null;
  syncState: 'idle' | 'syncing' | 'saved' | 'error';
  lastSyncedAt: number | null;
  errorMsg: string | null;
  onConnectGoogle: () => void;
  onDisconnectGoogle: () => void;
  onForceSyncNow: () => void;
  onClose: () => void;
}

function formatSyncTime(ts: number | null): string {
  if (!ts) return 'Not synced yet';
  return new Date(ts).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  open,
  firebaseUser,
  syncState,
  lastSyncedAt,
  errorMsg,
  onConnectGoogle,
  onDisconnectGoogle,
  onForceSyncNow,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-4 bg-black/65"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cloud Save & Sync"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] shadow-[var(--skin-pop-shadow)] overflow-hidden"
      >
        <div className="px-4 py-3 border-b-2 border-[var(--skin-border)] bg-[var(--skin-header)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-8 h-8 rounded-[3px] border-2 border-[var(--skin-border)] flex items-center justify-center shrink-0"
              style={{
                backgroundColor: firebaseUser ? 'var(--skin-bull)' : 'var(--skin-pop)',
                color: firebaseUser ? '#FFFFFF' : 'var(--skin-pop-ink)',
              }}
            >
              {firebaseUser ? <Cloud className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)] truncate">
                Cloud Save &amp; Sync
              </div>
              <div className="text-[10.5px] font-mono text-[var(--skin-muted)]">
                {firebaseUser ? 'Synced to your account' : 'Saved on this device only'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cloud Sync"
            className="p-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] hover:bg-[var(--skin-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 bg-[var(--skin-canvas)]">
          <p className="text-xs text-[var(--skin-muted)] leading-relaxed">
            Aapke saare ON/OFF toggles (<b>Ark Algo</b>, <b>M1 AMB ZONA</b>, <b>Sound</b>, <b>Clean Chart</b>), <b>Theme</b>, <b>Font</b>, <b>Pair</b>, <b>Timeframe</b>, <b>Lot Size</b> aur <b>Price Alerts</b> hamesha save rehte hain. Google se link karne par yeh har phone aur PC par automatic same rahenge.
          </p>

          {errorMsg && (
            <div className="px-3 py-2 rounded-[3px] border border-[var(--skin-bear)] bg-[var(--skin-inset)] text-[11px] font-medium text-[var(--skin-bear)]">
              {errorMsg}
            </div>
          )}

          {firebaseUser ? (
            <div className="p-3 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-mono font-bold text-[var(--skin-text)] truncate">
                    {firebaseUser.displayName || firebaseUser.email}
                  </div>
                  <div className="text-[10.5px] font-mono text-[var(--skin-muted)] truncate">
                    {firebaseUser.email}
                  </div>
                </div>
                <span
                  className="px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-extrabold uppercase shrink-0"
                  style={{
                    backgroundColor:
                      syncState === 'error' ? 'var(--skin-bear)' : 'var(--skin-bull)',
                    color: '#FFFFFF',
                  }}
                >
                  {syncState === 'syncing'
                    ? 'Saving...'
                    : syncState === 'error'
                    ? 'Error'
                    : 'Active'}
                </span>
              </div>
              <div className="text-[10.5px] font-mono text-[var(--skin-muted)]">
                Last cloud save: {formatSyncTime(lastSyncedAt)}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={syncState === 'syncing'}
                  onClick={onForceSyncNow}
                  className="funky-btn-secondary flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[3px] text-[11px] font-display font-extrabold uppercase cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
                  <span>Sync Now</span>
                </button>
                <button
                  type="button"
                  onClick={onDisconnectGoogle}
                  className="funky-btn-crimson inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[3px] text-[11px] font-display font-extrabold uppercase cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Unlink</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onConnectGoogle}
              className="funky-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[3px] text-xs font-display font-extrabold uppercase tracking-wide cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Link Google Cloud Save</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
