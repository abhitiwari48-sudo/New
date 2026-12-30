import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Radio,
  ShieldAlert,
  X,
  Zap,
} from 'lucide-react';
import type { PairSymbol, Timeframe, TradeSignal } from '../types/trading';
import {
  DEFAULT_LOT_SIZE,
  formatLotSizeLabel,
  formatPairDollarMove,
  formatPairMove,
  formatPairPrice,
  inferPairSpecFromPrice,
} from '../config/pairs';
import {
  formatSignalIstDateTime,
  formatSignalRelativeAge,
  useLiveNow,
} from '../utils/timeAgo';

interface SignalPopupToastProps {
  signal: TradeSignal | null;
  pair?: PairSymbol;
  timeframe: Timeframe;
  livePrice: number | null;
  lotSize?: number;
  isNewSignal?: boolean;
  onDismiss: () => void;
  onFocusChart: (signal: TradeSignal) => void;
}

export const SignalPopupToast: React.FC<SignalPopupToastProps> = ({
  signal,
  pair,
  timeframe,
  livePrice,
  lotSize = DEFAULT_LOT_SIZE,
  isNewSignal = false,
  onDismiss,
  onFocusChart,
}) => {
  const [expanded, setExpanded] = useState(false);
  const nowMs = useLiveNow(5000);

  if (!signal) return null;

  const spec = inferPairSpecFromPrice(signal.entry, pair);
  const isBuy = signal.side === 'BUY';
  const isActive = signal.outcome === 'ACTIVE';
  const signalTs = signal.detectedAt ?? signal.time;
  const istTimeLabel = formatSignalIstDateTime(signalTs, nowMs);
  const relativeAgeLabel = formatSignalRelativeAge(signalTs, nowMs);

  const currentPnl =
    isActive && livePrice !== null
      ? isBuy
        ? livePrice - signal.entry
        : signal.entry - livePrice
      : signal.pnlPoints;

  const pnlPositive = currentPnl >= 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full px-4 sm:px-6 py-2 bg-[var(--skin-canvas)] border-b-2 border-[var(--skin-border)] shrink-0"
    >
      <div
        className="brutal-card rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] overflow-hidden"
        style={{ boxShadow: 'var(--skin-pop-shadow-sm)' }}
      >
        {/* Docked Single-Strip Compact Row — Zero Overlap Over Header or Chart */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2">
          {/* Left: Status Badge + Direction + Live P&L + Exact Time & Ago */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] border border-[var(--skin-border)] font-display text-[11px] font-extrabold uppercase tracking-wider text-white shrink-0"
              style={{ backgroundColor: isBuy ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
            >
              <Radio className="w-3 h-3 animate-pulse" />
              <span>
                {isNewSignal
                  ? `NEW ${signal.side}`
                  : isActive
                  ? `LIVE ${signal.side}`
                  : `LAST ${signal.side}`}
              </span>
              <span className="font-mono opacity-90">· {timeframe}</span>
            </span>

            <span className="inline-flex items-center gap-1 font-display text-sm font-extrabold uppercase tracking-tight text-[var(--skin-text)]">
              {isBuy ? (
                <ArrowUpRight className="w-4 h-4 text-[var(--skin-bull)] shrink-0" />
              ) : (
                <ArrowDownRight className="w-4 h-4 text-[var(--skin-bear)] shrink-0" />
              )}
              <span>{spec.label}</span>
            </span>

            <span
              className="px-2 py-0.5 rounded-[2px] border border-[var(--skin-border)] font-mono text-xs font-extrabold tabular-nums"
              style={{
                backgroundColor: pnlPositive
                  ? 'color-mix(in srgb, var(--skin-bull) 16%, var(--skin-canvas))'
                  : 'color-mix(in srgb, var(--skin-bear) 16%, var(--skin-canvas))',
                color: pnlPositive ? 'var(--skin-bull)' : 'var(--skin-bear)',
              }}
              title={`${formatLotSizeLabel(lotSize)} lot P&L`}
            >
              {formatPairDollarMove(currentPnl, lotSize, spec, livePrice)}
              <span className="text-[10px] font-bold opacity-75 ml-1">
                ({formatPairMove(currentPnl, spec)})
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] font-mono text-[11px] font-bold text-[var(--skin-text)]">
              <Clock className="w-3 h-3 text-[var(--skin-pop)] shrink-0" />
              <span className="text-[var(--skin-pop)] font-extrabold">{relativeAgeLabel}</span>
              <span className="text-[var(--skin-muted)]">· {istTimeLabel}</span>
            </span>

            {signal.candlePattern && (
              <span
                title={`${signal.candlePattern.name} (${signal.candlePattern.category})`}
                className="px-2 py-0.5 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-inset)] font-mono text-[10.5px] font-extrabold text-[var(--skin-accent)]"
              >
                {signal.candlePattern.shortLabel}
              </span>
            )}

            {signal.analysis && (
              <span
                title={
                  signal.analysis.isGoldAudit
                    ? `10,000× Gold Audit in ${signal.analysis.elapsedMs}ms${
                        signal.analysis.elapsedUs ? ` (${signal.analysis.elapsedUs.toLocaleString()}µs)` : ''
                      } · Fake Mom ${signal.analysis.fakeMomentumPct ?? 0}% · Win ${signal.analysis.winProbPct}% · SL Risk ${signal.analysis.slRiskPct}%`
                    : `${signal.analysis.iterations.toLocaleString()} runs in ${signal.analysis.elapsedMs}ms · Win ${signal.analysis.winProbPct}% · SL Risk ${signal.analysis.slRiskPct}%`
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] border font-mono text-[10px] font-extrabold uppercase shrink-0"
                style={{
                  borderColor:
                    signal.analysis.verdict === 'DANGER'
                      ? 'var(--skin-bear)'
                      : signal.analysis.verdict === 'CAUTION'
                      ? 'var(--skin-accent)'
                      : 'var(--skin-bull)',
                  color:
                    signal.analysis.verdict === 'DANGER'
                      ? 'var(--skin-bear)'
                      : signal.analysis.verdict === 'CAUTION'
                      ? 'var(--skin-accent)'
                      : 'var(--skin-bull)',
                  backgroundColor:
                    signal.analysis.verdict === 'DANGER'
                      ? 'color-mix(in srgb, var(--skin-bear) 14%, var(--skin-canvas))'
                      : signal.analysis.verdict === 'CAUTION'
                      ? 'color-mix(in srgb, var(--skin-accent) 14%, var(--skin-canvas))'
                      : 'color-mix(in srgb, var(--skin-bull) 12%, var(--skin-canvas))',
                }}
              >
                {signal.analysis.verdict === 'DANGER' ? (
                  <ShieldAlert className="w-3 h-3 shrink-0" />
                ) : signal.analysis.verdict === 'CAUTION' ? (
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                ) : (
                  <Zap className="w-3 h-3 shrink-0" />
                )}
                <span>
                  {signal.analysis.isGoldAudit
                    ? `${
                        signal.analysis.momentumVerdict === 'FAKE_MOMENTUM'
                          ? '10K FAKE MOM'
                          : signal.analysis.momentumVerdict === 'MIXED_CAUTION'
                          ? '10K CAUTION'
                          : '10K REAL'
                      } · ${signal.analysis.fakeMomentumPct ?? 0}%FM`
                    : `${signal.analysis.verdict} · ${signal.analysis.winProbPct}%W/${signal.analysis.slRiskPct}%SL`}
                </span>
              </span>
            )}
          </div>

          {/* Center: Compact Entry / SL / TP1 Readout */}
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 font-mono tabular-nums text-xs">
            <span>
              <span className="text-[10px] font-sans font-bold uppercase text-[var(--skin-muted)] mr-1">
                Entry
              </span>
              <span className="font-extrabold text-[var(--skin-text)]">
                {formatPairPrice(signal.entry, spec)}
              </span>
            </span>
            <span className="text-[var(--skin-divider-dashed)]" aria-hidden="true">|</span>
            <span>
              <span className="text-[10px] font-sans font-bold uppercase text-[var(--skin-muted)] mr-1">
                SL
              </span>
              <span className="font-extrabold text-[var(--skin-bear)]">
                {formatPairPrice(signal.stopLoss, spec)}
              </span>
            </span>
            <span className="text-[var(--skin-divider-dashed)]" aria-hidden="true">|</span>
            <span>
              <span className="text-[10px] font-sans font-bold uppercase text-[var(--skin-muted)] mr-1">
                TP1
              </span>
              <span className="font-extrabold text-[var(--skin-bull)]">
                {formatPairPrice(signal.tp1, spec)}
              </span>
            </span>
            <span className="hidden sm:inline text-[var(--skin-divider-dashed)]" aria-hidden="true">|</span>
            <span className="hidden sm:inline">
              <span className="text-[10px] font-sans font-bold uppercase text-[var(--skin-muted)] mr-1">
                Full TP
              </span>
              <span className="font-extrabold text-[var(--skin-bull)]">
                {formatPairPrice(signal.tp2, spec)}
              </span>
            </span>
          </div>

          {/* Right: Quick Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onFocusChart(signal)}
              className="funky-btn-primary inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-[11px] font-display font-extrabold uppercase tracking-wide cursor-pointer"
            >
              <Crosshair className="w-3 h-3" />
              <span>Chart</span>
            </button>
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              aria-label={expanded ? 'Hide details' : 'Show full TP1, Full TP and reason'}
              className="funky-btn-secondary inline-flex items-center gap-1 px-2 py-1 rounded-[3px] text-[11px] font-bold uppercase cursor-pointer"
            >
              <span>{expanded ? 'Less' : 'Details'}</span>
              {expanded ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close live trade strip"
              title="Close trade bar"
              className="funky-btn-secondary p-1 rounded-[3px] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Optional Inline Expandable Details (TP1 / Full TP + Time + Reason) */}
        {expanded && (
          <div className="px-3 py-2 border-t-2 border-dashed border-[var(--skin-divider-dashed)] bg-[var(--skin-canvas)] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
              <span>
                <span className="text-[10px] font-sans font-bold uppercase text-[var(--skin-muted)] mr-1">
                  TP1
                </span>
                <span className="font-extrabold text-[var(--skin-cyan)]">{formatPairPrice(signal.tp1, spec)}</span>
              </span>
              <span>
                <span className="text-[10px] font-sans font-bold uppercase text-[var(--skin-muted)] mr-1">
                  Full TP
                </span>
                <span className="font-extrabold text-[var(--skin-bull)]">{formatPairPrice(signal.tp2, spec)}</span>
              </span>
              <span className="text-[11px] font-bold text-[var(--skin-pop)]">
                {signal.confluenceScore}/{signal.maxScore} Aligned
              </span>
              {signal.candlePattern && (
                <span className="text-[11px] font-bold text-[var(--skin-accent)]">
                  Candle: {signal.candlePattern.name} ({signal.candlePattern.category})
                </span>
              )}
              <span className="text-[11px] font-bold text-[var(--skin-muted)]">
                Triggered {relativeAgeLabel} ({istTimeLabel})
              </span>
            </div>
            <p className="text-[11px] font-medium text-[var(--skin-text-soft)]">
              {signal.entryReason}
            </p>
            {signal.analysis && signal.analysis.warnings.length > 0 && (
              <div className="w-full flex flex-wrap gap-1.5 pt-1 border-t border-dashed border-[var(--skin-divider-dashed)]">
                {signal.analysis.warnings.map((w) => (
                  <span
                    key={w.code}
                    title={w.detail}
                    className="px-2 py-0.5 rounded-[2px] border font-sans text-[10.5px] font-bold"
                    style={{
                      borderColor: w.severity === 'critical' ? 'var(--skin-bear)' : 'var(--skin-accent)',
                      color: w.severity === 'critical' ? 'var(--skin-bear)' : 'var(--skin-accent)',
                    }}
                  >
                    {w.title}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
