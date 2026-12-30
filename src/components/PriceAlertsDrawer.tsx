import React, { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { PairSymbol, PriceAlert, PriceAlertCondition } from '../types/trading';
import { formatPairMove, formatPairPrice, getPairSpec, roundForPair } from '../config/pairs';

interface PriceAlertsDrawerProps {
  open: boolean;
  onClose: () => void;
  pair?: PairSymbol;
  livePrice: number | null;
  alerts: PriceAlert[];
  onAddAlert: (alert: Omit<PriceAlert, 'id' | 'createdAt' | 'triggeredAt' | 'triggeredPrice'>) => void;
  onToggleAlert: (id: string) => void;
  onRearmAlert: (id: string) => void;
  onDeleteAlert: (id: string) => void;
  onClearTriggered: () => void;
}

export const PriceAlertsDrawer: React.FC<PriceAlertsDrawerProps> = ({
  open,
  onClose,
  pair = 'XAUUSD',
  livePrice,
  alerts,
  onAddAlert,
  onToggleAlert,
  onRearmAlert,
  onDeleteAlert,
  onClearTriggered,
}) => {
  const spec = getPairSpec(pair);
  const [targetInput, setTargetInput] = useState<string>('');
  const [condition, setCondition] = useState<PriceAlertCondition>('above');
  const [note, setNote] = useState<string>('');
  const [repeat, setRepeat] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (livePrice) {
      setTargetInput(roundForPair(livePrice + spec.alertStep, spec).toFixed(spec.decimals));
      setCondition('above');
    } else {
      setTargetInput('');
    }
    setFormError(null);
    // Reset default target input cleanly whenever switching pairs or opening drawer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pair, open]);

  if (!open) return null;

  const quickOffsets = [
    -3 * spec.alertStep,
    -spec.alertStep,
    -0.4 * spec.alertStep,
    0.4 * spec.alertStep,
    spec.alertStep,
    3 * spec.alertStep,
  ].map((d) => roundForPair(d, spec));

  const applyQuickOffset = (delta: number) => {
    if (!livePrice) return;
    const next = roundForPair(livePrice + delta, spec);
    setTargetInput(next.toFixed(spec.decimals));
    setCondition(delta >= 0 ? 'above' : 'below');
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(targetInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFormError(`Enter a valid ${spec.label} price level.`);
      return;
    }
    onAddAlert({
      pair,
      targetPrice: roundForPair(parsed, spec),
      condition,
      note: note.trim() || (condition === 'above' ? 'Breakout Alert' : 'Support Alert'),
      repeat,
      active: true,
    });
    setNote('');
    setFormError(null);
    if (livePrice) {
      const nextStep = condition === 'above' ? spec.alertStep : -spec.alertStep;
      setTargetInput(roundForPair(livePrice + nextStep, spec).toFixed(spec.decimals));
    }
  };

  const pairAlerts = alerts.filter((a) => (a.pair ?? 'XAUUSD') === pair);
  const activeAlerts = pairAlerts.filter((a) => a.active);
  const triggeredAlerts = pairAlerts.filter((a) => !a.active && a.triggeredAt !== null);
  const pausedAlerts = pairAlerts.filter((a) => !a.active && a.triggeredAt === null);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 w-full max-w-[440px] h-full bg-[var(--skin-panel)] border-l-2 border-[var(--skin-border)] flex flex-col shadow-2xl overflow-hidden">
        {/* Top Crimson Strip */}
        <div className="h-[4px] w-full bg-[var(--skin-pop)] shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 border-b-2 border-[var(--skin-border)] bg-[var(--skin-canvas)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[3px] bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))] border-2 border-[var(--skin-border)] shadow-[var(--skin-pop-shadow-sm)] flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-extrabold uppercase tracking-tight text-[var(--skin-text)] truncate">
                Price Alerts · {spec.label}
              </h2>
              <p className="text-[11px] font-mono text-[var(--skin-muted)]">
                Live {spec.label}:{' '}
                <span className="font-bold text-[var(--skin-pop)]">
                  {formatPairPrice(livePrice, spec)}
                </span>{' '}
                · {activeAlerts.length} Active
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Price Alerts"
            className="funky-btn-secondary p-2 rounded-[3px] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Create Alert Form Card */}
          <form
            onSubmit={handleSubmit}
            className="brutal-card bg-[var(--skin-canvas)] border-2 border-[var(--skin-border)] rounded-[3px] p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                Create New {spec.label} Alert
              </span>
              <span className="text-[10px] font-mono font-bold uppercase text-[var(--skin-pop)]">
                Draws on Chart
              </span>
            </div>

            {/* Condition Toggle */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCondition('above')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-[3px] text-xs font-extrabold uppercase tracking-wide border-2 transition-all cursor-pointer ${
                  condition === 'above'
                    ? 'bg-[var(--skin-bull)] text-white border-[var(--skin-border)] shadow-[var(--skin-pop-shadow-sm)]'
                    : 'bg-[var(--skin-panel)] text-[var(--skin-muted)] border-[var(--skin-border)]/50 hover:text-[var(--skin-text)]'
                }`}
              >
                <ArrowUpRight className="w-4 h-4" />
                Crosses Above
              </button>
              <button
                type="button"
                onClick={() => setCondition('below')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-[3px] text-xs font-extrabold uppercase tracking-wide border-2 transition-all cursor-pointer ${
                  condition === 'below'
                    ? 'bg-[var(--skin-bear)] text-white border-[var(--skin-border)] shadow-[var(--skin-pop-shadow-sm)]'
                    : 'bg-[var(--skin-panel)] text-[var(--skin-muted)] border-[var(--skin-border)]/50 hover:text-[var(--skin-text)]'
                }`}
              >
                <ArrowDownRight className="w-4 h-4" />
                Crosses Below
              </button>
            </div>

            {/* Target Price Input + Quick Offsets */}
            <div className="space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--skin-muted)]">
                Target Price ({spec.label})
              </label>
              <input
                type="text"
                dir="ltr"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                value={targetInput}
                onChange={(e) => {
                  const raw = e.target.value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
                  const parts = raw.split('.');
                  const cleaned = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : raw;
                  setTargetInput(cleaned);
                  setFormError(null);
                  const val = Number(cleaned);
                  if (cleaned && livePrice && Number.isFinite(val)) {
                    setCondition(val >= livePrice ? 'above' : 'below');
                  }
                }}
                placeholder={
                  livePrice
                    ? formatPairPrice(livePrice, spec)
                    : formatPairPrice(spec.defaultAnchorPrice, spec)
                }
                className="w-full px-3 py-2.5 rounded-[3px] bg-[var(--skin-panel)] border-2 border-[var(--skin-border)] font-mono tabular-nums text-base font-extrabold text-[var(--skin-text)] focus:outline-none focus:ring-2 focus:ring-[var(--skin-pop)]"
              />
              {livePrice && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {quickOffsets.map((delta) => {
                    const quickDec =
                      spec.decimals <= 2 && Math.abs(delta) >= 1 && Number.isInteger(delta)
                        ? 0
                        : Math.max(0, spec.decimals - 1);
                    return (
                      <button
                        key={delta}
                        type="button"
                        onClick={() => applyQuickOffset(delta)}
                        className="px-2 py-1 rounded-[3px] bg-[var(--skin-panel)] border border-[var(--skin-border)] text-[11px] font-mono font-bold text-[var(--skin-text)] hover:bg-[var(--skin-accent)] hover:text-[var(--skin-accent-ink)] transition-colors cursor-pointer"
                      >
                        {delta > 0 ? `+${delta.toFixed(quickDec)}` : delta.toFixed(quickDec)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Custom Note */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--skin-muted)]">
                Alert Label / Note
              </label>
              <input
                type="text"
                maxLength={48}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. London Breakout, Support Retest..."
                className="w-full px-3 py-2 rounded-[3px] bg-[var(--skin-panel)] border-2 border-[var(--skin-border)] text-xs font-medium text-[var(--skin-text)] placeholder:text-[var(--skin-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--skin-pop)]"
              />
            </div>

            {/* Trigger Frequency */}
            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--skin-muted)]">
                Trigger Mode
              </span>
              <div className="inline-flex border-2 border-[var(--skin-border)] rounded-[3px] overflow-hidden bg-[var(--skin-panel)]">
                <button
                  type="button"
                  onClick={() => setRepeat(false)}
                  className={`px-2.5 py-1 text-[11px] font-bold uppercase cursor-pointer ${
                    !repeat
                      ? 'bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))]'
                      : 'text-[var(--skin-muted)]'
                  }`}
                >
                  Once
                </button>
                <button
                  type="button"
                  onClick={() => setRepeat(true)}
                  className={`px-2.5 py-1 text-[11px] font-bold uppercase cursor-pointer border-l-2 border-[var(--skin-border)] ${
                    repeat
                      ? 'bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))]'
                      : 'text-[var(--skin-muted)]'
                  }`}
                >
                  Every Cross
                </button>
              </div>
            </div>

            {formError && (
              <p className="text-xs font-bold text-[var(--skin-bear)]">{formError}</p>
            )}

            <button
              type="submit"
              className="funky-btn-crimson w-full py-2.5 px-4 rounded-[3px] flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Set Price Alert</span>
            </button>
          </form>

          {/* Active Alerts Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                Active Watchlist ({activeAlerts.length})
              </h3>
              {pausedAlerts.length > 0 && (
                <span className="text-[11px] font-mono text-[var(--skin-muted)]">
                  {pausedAlerts.length} Paused
                </span>
              )}
            </div>

            {activeAlerts.length === 0 && pausedAlerts.length === 0 ? (
              <div className="border-2 border-dashed border-[var(--skin-divider-dashed)] rounded-[3px] p-5 text-center space-y-1.5 bg-[var(--skin-canvas)]/50">
                <Bell className="w-5 h-5 mx-auto text-[var(--skin-muted)]" />
                <p className="text-xs font-bold text-[var(--skin-text)]">No active price alerts yet</p>
                <p className="text-[11px] text-[var(--skin-muted)]">
                  Add a target {spec.label} level above. Active alerts show directly on your chart and pop up with sound when crossed.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {[...activeAlerts, ...pausedAlerts].map((alert) => {
                  const diff = livePrice ? alert.targetPrice - livePrice : null;
                  const isAbove = alert.condition === 'above';
                  return (
                    <div
                      key={alert.id}
                      className={`p-3 rounded-[3px] border-2 border-[var(--skin-border)] transition-all ${
                        alert.active
                          ? 'bg-[var(--skin-canvas)] shadow-[var(--skin-pop-shadow-sm)]'
                          : 'bg-[var(--skin-inset)] opacity-70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] text-[10px] font-extrabold uppercase text-white border border-[var(--skin-border)]"
                              style={{
                                backgroundColor: isAbove ? 'var(--skin-bull)' : 'var(--skin-bear)',
                              }}
                            >
                              {isAbove ? (
                                <ArrowUpRight className="w-3 h-3" />
                              ) : (
                                <ArrowDownRight className="w-3 h-3" />
                              )}
                              {isAbove ? 'Above' : 'Below'}
                            </span>
                            <span className="font-mono text-sm font-extrabold text-[var(--skin-text)]">
                              {formatPairPrice(alert.targetPrice, spec)}
                            </span>
                            {alert.repeat && (
                              <span className="text-[10px] font-mono font-bold uppercase text-[var(--skin-cyan)]">
                                · Repeat
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-[var(--skin-text-soft)] mt-1 truncate">
                            {alert.note}
                          </p>
                          {diff !== null && (
                            <p className="text-[11px] font-mono text-[var(--skin-muted)] mt-0.5">
                              {formatPairMove(diff, spec)} from live price
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleAlert(alert.id)}
                            title={alert.active ? 'Pause alert' : 'Resume alert'}
                            className="p-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[var(--skin-text)] hover:bg-[var(--skin-accent)] hover:text-[var(--skin-accent-ink)] cursor-pointer"
                          >
                            {alert.active ? (
                              <Bell className="w-3.5 h-3.5" />
                            ) : (
                              <BellOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAlert(alert.id)}
                            title="Delete alert"
                            className="p-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[var(--skin-bear)] hover:bg-[var(--skin-bear)] hover:text-white cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Triggered Alerts History */}
          {triggeredAlerts.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t-2 border-dashed border-[var(--skin-divider-dashed)]">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[var(--skin-text)] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--skin-bull)]" />
                  <span>Triggered ({triggeredAlerts.length})</span>
                </h3>
                <button
                  type="button"
                  onClick={onClearTriggered}
                  className="text-[11px] font-bold uppercase text-[var(--skin-bear)] hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              </div>

              <div className="space-y-2">
                {triggeredAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="p-3 rounded-[3px] border-2 border-[var(--skin-border)]/70 bg-[var(--skin-inset)] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-mono text-xs font-bold text-[var(--skin-text)]">
                        <span>
                          {alert.condition === 'above' ? '≥' : '≤'}{' '}
                          {formatPairPrice(alert.targetPrice, spec)}
                        </span>
                        <span className="text-[10px] text-[var(--skin-bull)]">
                          Hit @ {formatPairPrice(alert.triggeredPrice, spec)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--skin-muted)] truncate">
                        {alert.note} ·{' '}
                        {alert.triggeredAt
                          ? new Date(alert.triggeredAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })
                          : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRearmAlert(alert.id)}
                        title="Re-arm alert"
                        className="p-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[var(--skin-text)] hover:bg-[var(--skin-accent)] hover:text-[var(--skin-accent-ink)] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAlert(alert.id)}
                        title="Delete"
                        className="p-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[var(--skin-bear)] hover:bg-[var(--skin-bear)] hover:text-white cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
