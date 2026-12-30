import React from 'react';
import { ArrowDownRight, ArrowUpRight, BellRing, X } from 'lucide-react';
import type { PriceAlertTriggerEvent } from '../types/trading';
import { formatPairPrice, inferPairSpecFromPrice } from '../config/pairs';

interface PriceAlertPopupToastProps {
  event: PriceAlertTriggerEvent | null;
  onDismiss: () => void;
  onOpenAlerts: () => void;
}

export const PriceAlertPopupToast: React.FC<PriceAlertPopupToastProps> = ({
  event,
  onDismiss,
  onOpenAlerts,
}) => {
  if (!event) return null;

  const isAbove = event.condition === 'above';
  const spec = inferPairSpecFromPrice(event.triggeredPrice, event.pair);

  return (
    <div
      role="alert"
      className="fixed bottom-5 left-5 z-[115] w-[calc(100vw-2.5rem)] max-w-[360px] rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] overflow-hidden"
      style={{ boxShadow: 'var(--skin-card-shadow)' }}
    >
      {/* Top accent strip */}
      <div
        className="px-3.5 py-2 flex items-center justify-between border-b-2 border-[var(--skin-border)]"
        style={{
          backgroundColor: 'var(--skin-cta-bg, var(--skin-accent))',
          color: 'var(--skin-cta-ink, var(--skin-accent-ink))',
        }}
      >
        <div className="flex items-center gap-2 font-display text-xs font-extrabold uppercase tracking-wider">
          <BellRing className="w-4 h-4 animate-bounce" />
          <span>{spec.label} Price Alert Hit!</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss price alert"
          className="p-0.5 rounded hover:opacity-75 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[11px] font-extrabold uppercase text-white border border-[var(--skin-border)]"
              style={{
                backgroundColor: isAbove ? 'var(--skin-bull)' : 'var(--skin-bear)',
              }}
            >
              {isAbove ? (
                <ArrowUpRight className="w-3.5 h-3.5" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5" />
              )}
              {isAbove ? 'Crossed Above' : 'Crossed Below'}
            </span>
          </div>
          <span className="text-[11px] font-mono text-[var(--skin-muted)]">
            {new Date(event.triggeredAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 font-mono">
          <div className="p-2.5 rounded-[3px] bg-[var(--skin-canvas)] border border-[var(--skin-border)]">
            <div className="text-[10px] uppercase font-bold text-[var(--skin-muted)]">
              Target Level
            </div>
            <div className="text-base font-extrabold text-[var(--skin-text)]">
              {formatPairPrice(event.targetPrice, spec)}
            </div>
          </div>
          <div className="p-2.5 rounded-[3px] bg-[var(--skin-canvas)] border border-[var(--skin-border)]">
            <div className="text-[10px] uppercase font-bold text-[var(--skin-muted)]">
              Live Trigger
            </div>
            <div
              className="text-base font-extrabold"
              style={{ color: isAbove ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
            >
              {formatPairPrice(event.triggeredPrice, spec)}
            </div>
          </div>
        </div>

        <p className="text-xs font-semibold text-[var(--skin-text-soft)]">
          {event.note}
        </p>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              onDismiss();
              onOpenAlerts();
            }}
            className="funky-btn-crimson flex-1 py-2 px-3 rounded-[3px] text-xs font-extrabold uppercase tracking-wider cursor-pointer"
          >
            Manage Alerts
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="funky-btn-secondary py-2 px-3 rounded-[3px] text-xs font-bold uppercase cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
