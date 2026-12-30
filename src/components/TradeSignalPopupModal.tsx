import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  Crosshair,
  Radio,
  ShieldAlert,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import type { PairSymbol, SignalStressAnalysis, Timeframe } from '../types/trading';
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

export interface UnifiedSignalPopupItem {
  popupKey: string;
  pair?: PairSymbol;
  source: 'main';
  id: string;
  timeframe: Timeframe;
  side: 'BUY' | 'SELL';
  setupBadge: string;
  entry: number;
  stopLoss: number;
  tp1: number;
  tp2: number;
  tp3: number;
  pnlPoints: number;
  outcome: 'WIN_TP3' | 'WIN_TP2' | 'WIN_TP1' | 'LOSS' | 'ACTIVE';
  confidenceLabel: string;
  entryReason: string;
  candlePattern?: {
    name: string;
    shortLabel: string;
    category: string;
  } | null;
  time: number;
  isNew: boolean;
  analysis?: SignalStressAnalysis;
}

interface TradeSignalPopupModalProps {
  items: UnifiedSignalPopupItem[];
  livePrice: number | null;
  lotSize?: number;
  onDismissItem: (popupKey: string) => void;
  onFocusChart: (item: UnifiedSignalPopupItem) => void;
}

export const TradeSignalPopupModal: React.FC<TradeSignalPopupModalProps> = ({
  items,
  livePrice,
  lotSize = DEFAULT_LOT_SIZE,
  onDismissItem,
  onFocusChart,
}) => {
  const nowMs = useLiveNow(5000);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="assertive"
      className="fixed bottom-5 right-5 z-[120] w-[calc(100vw-2rem)] max-w-[400px] flex flex-col gap-3 pointer-events-none"
    >
      {items.slice(-1).map((item) => {
        const spec = inferPairSpecFromPrice(item.entry, item.pair);
        const isBuy = item.side === 'BUY';
        const isActive = item.outcome === 'ACTIVE';

        const rawPnl =
          isActive && livePrice !== null
            ? isBuy
              ? livePrice - item.entry
              : item.entry - livePrice
            : item.pnlPoints;
        const currentPnl =
          isActive && item.pnlPoints > 0 && rawPnl < 0 && Math.abs(item.tp1 - item.entry) > 0
            ? Math.max(item.pnlPoints, rawPnl)
            : rawPnl;
        const pnlPositive = currentPnl >= 0;

        const istTimeLabel = formatSignalIstDateTime(item.time, nowMs);
        const relativeAgeLabel = formatSignalRelativeAge(item.time, nowMs);

        return (
          <div
            key={item.popupKey}
            role="alert"
            className="pointer-events-auto rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] overflow-hidden"
            style={{
              boxShadow: isBuy
                ? '4px 4px 0px var(--skin-bull)'
                : '4px 4px 0px var(--skin-bear)',
            }}
          >
            {/* Header Strip */}
            <div
              className="px-3.5 py-2 flex items-center justify-between gap-2 border-b-2 border-[var(--skin-border)] text-white"
              style={{
                backgroundColor: isBuy ? 'var(--skin-bull)' : 'var(--skin-bear)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Radio className="w-3.5 h-3.5 animate-pulse shrink-0" />
                <span className="font-display text-xs font-extrabold uppercase tracking-wider truncate">
                  {item.isNew ? 'NEW ' : 'LIVE '}
                  ARK {item.side} · {spec.label}
                </span>
                <span className="px-1.5 py-0.2 rounded-[2px] bg-black/25 font-mono text-[10px] font-bold shrink-0">
                  {item.timeframe}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-1.5 py-0.5 rounded-[2px] bg-black/25 font-mono text-[10px] font-extrabold">
                  {relativeAgeLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onDismissItem(item.popupKey)}
                  aria-label="Close trade signal popup"
                  className="p-0.5 rounded hover:bg-black/20 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-3.5 space-y-2.5 bg-[var(--skin-panel)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-[var(--skin-accent)] shrink-0" />
                  <span className="font-mono text-[11px] font-extrabold uppercase text-[var(--skin-pop)] truncate">
                    {item.setupBadge}
                  </span>
                  {item.candlePattern && (
                    <span
                      title={`${item.candlePattern.name} (${item.candlePattern.category})`}
                      className="px-1.5 py-0.2 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] font-mono text-[9.5px] font-extrabold text-[var(--skin-accent)] shrink-0"
                    >
                      {item.candlePattern.shortLabel}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-[2px] border border-[var(--skin-border)] font-mono text-[11px] font-extrabold tabular-nums"
                    style={{
                      backgroundColor: pnlPositive
                        ? 'color-mix(in srgb, var(--skin-bull) 14%, var(--skin-canvas))'
                        : 'color-mix(in srgb, var(--skin-bear) 14%, var(--skin-canvas))',
                      color: pnlPositive ? 'var(--skin-bull)' : 'var(--skin-bear)',
                    }}
                    title={`${formatLotSizeLabel(lotSize)} lot`}
                  >
                    {isBuy ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    <span>{formatPairDollarMove(currentPnl, lotSize, spec, livePrice)}</span>
                    <span className="text-[9.5px] font-bold opacity-75 ml-0.5">
                      ({formatPairMove(currentPnl, spec)})
                    </span>
                  </span>
                </div>
              </div>

              {/* Dedicated Signal Arrival Time + Live Relative Age Strip */}
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[3px] border border-dashed border-[var(--skin-divider-dashed)] bg-[var(--skin-canvas)]">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[var(--skin-text)]">
                  <Clock className="w-3.5 h-3.5 text-[var(--skin-pop)] shrink-0" />
                  <span>Signal Time: {istTimeLabel}</span>
                </div>
                <span className="px-1.5 py-0.5 rounded-[2px] bg-[var(--skin-pop)] text-[var(--skin-pop-ink)] font-mono text-[10px] font-extrabold shrink-0">
                  {relativeAgeLabel}
                </span>
              </div>

              {/* Entry / SL / TP1 / Full TP Strip */}
              <div className="grid grid-cols-4 gap-1 font-mono text-[10px] bg-[var(--skin-canvas)] p-2 rounded-[3px] border border-[var(--skin-border)] text-center tabular-nums">
                <div>
                  <span className="block text-[8.5px] font-sans font-bold uppercase text-[var(--skin-muted)]">
                    Entry
                  </span>
                  <span className="font-extrabold text-[var(--skin-text)]">
                    {formatPairPrice(item.entry, spec)}
                  </span>
                </div>
                <div>
                  <span className="block text-[8.5px] font-sans font-bold uppercase text-[var(--skin-muted)]">
                    SL
                  </span>
                  <span className="font-extrabold text-[var(--skin-bear)]">
                    {formatPairPrice(item.stopLoss, spec)}
                  </span>
                </div>
                <div>
                  <span className="block text-[8.5px] font-sans font-bold uppercase text-[var(--skin-muted)]">
                    TP1
                  </span>
                  <span className="font-extrabold text-[var(--skin-cyan)]">
                    {formatPairPrice(item.tp1, spec)}
                  </span>
                </div>
                <div>
                  <span className="block text-[8.5px] font-sans font-bold uppercase text-[var(--skin-muted)]">
                    Full TP
                  </span>
                  <span className="font-extrabold text-[var(--skin-bull)]">
                    {formatPairPrice(item.tp2, spec)}
                  </span>
                </div>
              </div>

              {/* 5,000-Run Millisecond Pre-Trade Stress Test */}
              {item.analysis && (
                <div
                  className="p-2 rounded-[3px] border space-y-1.5"
                  style={{
                    borderColor:
                      item.analysis.verdict === 'DANGER'
                        ? 'var(--skin-bear)'
                        : item.analysis.verdict === 'CAUTION'
                        ? 'var(--skin-accent)'
                        : 'var(--skin-bull)',
                    backgroundColor:
                      item.analysis.verdict === 'DANGER'
                        ? 'color-mix(in srgb, var(--skin-bear) 10%, var(--skin-canvas))'
                        : item.analysis.verdict === 'CAUTION'
                        ? 'color-mix(in srgb, var(--skin-accent) 10%, var(--skin-canvas))'
                        : 'color-mix(in srgb, var(--skin-bull) 8%, var(--skin-canvas))',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1 font-display text-[10px] font-extrabold uppercase tracking-wide"
                      style={{
                        color:
                          item.analysis.verdict === 'DANGER'
                            ? 'var(--skin-bear)'
                            : item.analysis.verdict === 'CAUTION'
                            ? 'var(--skin-accent)'
                            : 'var(--skin-bull)',
                      }}
                    >
                      {item.analysis.verdict === 'DANGER' ? (
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      ) : item.analysis.verdict === 'CAUTION' ? (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Zap className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{item.analysis.verdictLabel}</span>
                    </span>
                    <span className="font-mono text-[9.5px] font-bold text-[var(--skin-muted)] shrink-0">
                      {item.analysis.isGoldAudit
                        ? `10,000× GOLD AUDIT · ${item.analysis.elapsedMs}ms${
                            item.analysis.elapsedUs ? ` (${item.analysis.elapsedUs.toLocaleString()}µs)` : ''
                          }`
                        : `${item.analysis.iterations.toLocaleString()} runs · ${item.analysis.elapsedMs}ms`}
                    </span>
                  </div>

                  <div
                    className={`grid ${
                      item.analysis.isGoldAudit ? 'grid-cols-4' : 'grid-cols-3'
                    } gap-1 font-mono text-[10px] tabular-nums text-center`}
                  >
                    <div className="rounded-[2px] bg-[var(--skin-panel)] border border-[var(--skin-border)]/70 py-0.5">
                      <span className="block text-[8px] font-sans uppercase text-[var(--skin-muted)]">Win Odds</span>
                      <span className="font-extrabold text-[var(--skin-bull)]">{item.analysis.winProbPct}%</span>
                    </div>
                    <div className="rounded-[2px] bg-[var(--skin-panel)] border border-[var(--skin-border)]/70 py-0.5">
                      <span className="block text-[8px] font-sans uppercase text-[var(--skin-muted)]">SL Risk</span>
                      <span
                        className="font-extrabold"
                        style={{
                          color: item.analysis.slRiskPct >= 45 ? 'var(--skin-bear)' : 'var(--skin-text)',
                        }}
                      >
                        {item.analysis.slRiskPct}%
                      </span>
                    </div>
                    {item.analysis.isGoldAudit && (
                      <div className="rounded-[2px] bg-[var(--skin-panel)] border border-[var(--skin-border)]/70 py-0.5">
                        <span className="block text-[8px] font-sans uppercase text-[var(--skin-muted)]">Fake Mom</span>
                        <span
                          className="font-extrabold"
                          style={{
                            color:
                              (item.analysis.fakeMomentumPct ?? 0) >= 34
                                ? 'var(--skin-bear)'
                                : (item.analysis.fakeMomentumPct ?? 0) >= 28
                                ? 'var(--skin-accent)'
                                : 'var(--skin-bull)',
                          }}
                        >
                          {item.analysis.fakeMomentumPct ?? 0}%
                        </span>
                      </div>
                    )}
                    <div className="rounded-[2px] bg-[var(--skin-panel)] border border-[var(--skin-border)]/70 py-0.5">
                      <span className="block text-[8px] font-sans uppercase text-[var(--skin-muted)]">SL Cushion</span>
                      <span className="font-extrabold text-[var(--skin-text)]">{item.analysis.atrRatio}x ATR</span>
                    </div>
                  </div>

                  {item.analysis.warnings.length > 0 && (
                    <div className="space-y-0.5 pt-0.5">
                      {item.analysis.warnings.slice(0, 3).map((w) => (
                        <p
                          key={w.code}
                          className="text-[10px] leading-snug font-semibold"
                          style={{
                            color: w.severity === 'critical' ? 'var(--skin-bear)' : 'var(--skin-accent)',
                          }}
                        >
                          • {w.title}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <p className="text-[11px] leading-snug text-[var(--skin-text-soft)] line-clamp-2">
                {item.entryReason}
              </p>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="font-mono text-[10px] font-bold text-[var(--skin-muted)]">
                  {item.confidenceLabel}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onFocusChart(item)}
                    className="funky-btn-primary inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-[10.5px] font-display font-extrabold uppercase cursor-pointer"
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>View Chart</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissItem(item.popupKey)}
                    className="funky-btn-secondary px-2 py-1 rounded-[3px] text-[10.5px] font-bold uppercase cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
