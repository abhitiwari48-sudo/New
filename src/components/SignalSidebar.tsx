import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type {
  BacktestStats,
  ConfluenceFactor,
  PairSymbol,
  SignalEngineMode,
  SlSettingDiagnostic,
  Timeframe,
  TradeSignal,
} from '../types/trading';
import { getBestTimeframeProfile } from '../engine/presets';
import type { PreTradeVerifyRecord } from '../engine/fakeTradeFilter';
import {
  DEFAULT_LOT_SIZE,
  formatLotMoveReference,
  formatLotSizeLabel,
  formatPairDollarMove,
  formatPairMove,
  formatPairPrice,
  getPairSpec,
} from '../config/pairs';
import {
  formatSignalIstDateTime,
  formatSignalRelativeAge,
  useLiveNow,
} from '../utils/timeAgo';

interface SignalSidebarProps {
  pair?: PairSymbol;
  timeframe?: Timeframe;
  livePrice?: number | null;
  lotSize?: number;
  directCall: 'BUY' | 'SELL' | 'WAIT';
  directSummary: string;
  liveScore: number;
  maxScore: number;
  liveFactors: ConfluenceFactor[];
  signals: TradeSignal[];
  selectedSignalId: string | null;
  onSelectSignal: (signal: TradeSignal) => void;
  stats: BacktestStats;
  signalEngineMode?: SignalEngineMode;
  slDiagnostics?: SlSettingDiagnostic[];
  onApplySlFix?: (action: NonNullable<SlSettingDiagnostic['fixAction']>) => void;
  fakeFilterEnabled?: boolean;
  preTradeVerifyMs?: number;
  preTradeVerifyStatus?: PreTradeVerifyRecord | null;
}

function formatOutcome(
  outcome: TradeSignal['outcome'],
  exitReasonType?: TradeSignal['exitReasonType']
): { label: string; color: string } {
  if (exitReasonType === 'MANUAL_CLOSE') {
    return { label: 'CLOSED', color: outcome === 'LOSS' ? 'var(--skin-bear)' : 'var(--skin-bull)' };
  }
  if (exitReasonType === 'BE_EXIT') {
    return { label: 'BE EXIT', color: outcome === 'LOSS' ? 'var(--skin-bear)' : 'var(--skin-bull)' };
  }
  if (exitReasonType === 'EMA_EXIT') {
    return { label: 'EMA EXIT', color: outcome === 'LOSS' ? 'var(--skin-bear)' : 'var(--skin-bull)' };
  }
  if (exitReasonType === 'RSI_EXIT') {
    return { label: 'RSI EXIT', color: outcome === 'LOSS' ? 'var(--skin-bear)' : 'var(--skin-bull)' };
  }
  switch (outcome) {
    case 'WIN_TP3':
    case 'WIN_TP2':
      return { label: 'FULL TP HIT', color: 'var(--skin-bull)' };
    case 'WIN_TP1':
      return { label: 'TP1 HIT', color: 'var(--skin-cyan)' };
    case 'LOSS':
      return { label: 'SL HIT', color: 'var(--skin-bear)' };
    default:
      return { label: 'RUNNING', color: 'var(--skin-accent)' };
  }
}

const SignalSidebarInner: React.FC<SignalSidebarProps> = ({
  pair = 'XAUUSD',
  timeframe,
  livePrice = null,
  lotSize = DEFAULT_LOT_SIZE,
  directCall,
  directSummary,
  liveScore,
  maxScore,
  liveFactors,
  signals,
  selectedSignalId,
  onSelectSignal,
  stats,
  signalEngineMode = 'amb_zona',
  slDiagnostics = [],
  onApplySlFix,
  fakeFilterEnabled,
  preTradeVerifyMs,
  preTradeVerifyStatus,
}) => {
  const isMacdV64Mode = signalEngineMode === 'amb_zona';
  const isAmbiMode = signalEngineMode === 'ambi';
  const tfProfile = getBestTimeframeProfile(timeframe);
  const spec = getPairSpec(pair);
  const nowMs = useLiveNow(10000);
  const focusedSignal =
    (selectedSignalId && signals.find((s) => s.id === selectedSignalId)) ||
    (signals.length > 0 ? signals[signals.length - 1] : null);

  const isBuy = directCall === 'BUY';
  const isSell = directCall === 'SELL';
  const scorePct = Math.round((liveScore / Math.max(1, maxScore)) * 100);

  return (
    <aside className="flex flex-col h-full bg-[var(--skin-panel)] border-l border-[var(--skin-border)] overflow-y-auto">
      {/* Direct Confirmed BUY / SELL Signal Block */}
      <div className="p-4 border-b border-[var(--skin-border)]">
        <div className="flex items-center justify-between text-xs text-[var(--skin-muted)] mb-2">
          <span className="font-semibold">Direct Confirmed Signal</span>
          <span className="font-mono font-bold tabular-nums text-[var(--skin-accent)]">
            {liveScore}/{maxScore} Aligned
          </span>
        </div>

        {/* Auto Timeframe-Calibrated Profile Strip */}
        <div className="mb-2.5 px-2.5 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] flex items-center justify-between gap-2 text-[10px]">
          <span className="font-display font-extrabold uppercase tracking-wide text-[var(--skin-pop)] shrink-0">
            {tfProfile.badge}
          </span>
          <span className="font-mono font-bold text-[var(--skin-muted)] truncate">
            {tfProfile.label}
          </span>
        </div>

        {/* Fake Trade Filter & 0–5000ms Pre-Trade Logic Verifier Status */}
        {(signalEngineMode === 'ark' || signalEngineMode === 'amb_zona') &&
          typeof fakeFilterEnabled === 'boolean' && (
            <div
              className="mb-2.5 px-2.5 py-1.5 rounded-[3px] border flex items-center justify-between gap-2 text-[10px]"
              style={{
                borderColor:
                  preTradeVerifyStatus &&
                  preTradeVerifyStatus.engineMode === signalEngineMode &&
                  preTradeVerifyStatus.status === 'BLOCKED'
                    ? 'var(--skin-bear)'
                    : preTradeVerifyStatus &&
                      preTradeVerifyStatus.engineMode === signalEngineMode &&
                      preTradeVerifyStatus.status === 'VERIFYING'
                    ? 'var(--skin-accent)'
                    : fakeFilterEnabled
                    ? 'var(--skin-bull)'
                    : 'var(--skin-border)',
                backgroundColor: 'var(--skin-canvas)',
              }}
            >
              <span className="inline-flex items-center gap-1 font-display font-extrabold uppercase tracking-wide min-w-0 truncate">
                {preTradeVerifyStatus &&
                preTradeVerifyStatus.engineMode === signalEngineMode &&
                preTradeVerifyStatus.status === 'BLOCKED' ? (
                  <ShieldAlert className="w-3 h-3 text-[var(--skin-bear)] shrink-0" />
                ) : (
                  <ShieldCheck
                    className="w-3 h-3 shrink-0"
                    style={{ color: fakeFilterEnabled ? 'var(--skin-bull)' : 'var(--skin-dim)' }}
                  />
                )}
                <span className="truncate text-[var(--skin-text)]">
                  Fake Filter {fakeFilterEnabled ? 'ON' : 'OFF'}
                </span>
              </span>
              <span className="font-mono font-bold text-[var(--skin-muted)] shrink-0">
                {preTradeVerifyStatus &&
                preTradeVerifyStatus.engineMode === signalEngineMode &&
                Date.now() - preTradeVerifyStatus.updatedAt < 60_000
                  ? preTradeVerifyStatus.status === 'VERIFYING'
                    ? `VERIFYING ${preTradeVerifyStatus.elapsedMs}/${preTradeVerifyStatus.targetVerifyMs}ms`
                    : preTradeVerifyStatus.status === 'BLOCKED'
                    ? `BLOCKED (${preTradeVerifyStatus.elapsedMs}ms)`
                    : `VERIFIED (${preTradeVerifyStatus.elapsedMs}ms)`
                  : fakeFilterEnabled
                  ? `${preTradeVerifyMs ?? 1500}ms · ${spec.id === 'XAUUSD' ? '10K' : '5K'}`
                  : 'BYPASSED'}
              </span>
            </div>
          )}

        {/* Expressive Funky Callout Card */}
        <div
          className="rounded-xl border px-4 py-3.5 flex items-center justify-between gap-3 transition-all"
          style={{
            backgroundColor: isBuy
              ? 'color-mix(in srgb, var(--skin-bull) 12%, var(--skin-inset))'
              : isSell
              ? 'color-mix(in srgb, var(--skin-bear) 12%, var(--skin-inset))'
              : 'var(--skin-inset)',
            borderColor: isBuy
              ? 'var(--skin-bull)'
              : isSell
              ? 'var(--skin-bear)'
              : 'var(--skin-border-strong)',
            boxShadow: isBuy
              ? '3px 3px 0px var(--skin-bull)'
              : isSell
              ? '3px 3px 0px var(--skin-bear)'
              : 'var(--skin-pop-shadow-sm)',
          }}
        >
          <div className="flex items-center gap-2.5">
            {isBuy ? (
              <ArrowUpRight className="w-7 h-7 text-[var(--skin-bull)] shrink-0" />
            ) : isSell ? (
              <ArrowDownRight className="w-7 h-7 text-[var(--skin-bear)] shrink-0" />
            ) : (
              <Clock className="w-5 h-5 text-[var(--skin-accent)] shrink-0" />
            )}
            <div>
              <div
                className="text-2xl font-display font-extrabold tracking-tight leading-none"
                style={{
                  color: isBuy
                    ? 'var(--skin-bull)'
                    : isSell
                    ? 'var(--skin-bear)'
                    : 'var(--skin-text)',
                }}
              >
                {isBuy ? 'BUY NOW' : isSell ? 'SELL NOW' : 'WAIT'}
              </div>
              <div className="text-[11px] text-[var(--skin-muted)] mt-1">
                {isMacdV64Mode
                  ? isBuy || isSell
                    ? 'AMB-2.0 · Climax & Rejection Verified'
                    : 'AMB-2.0 Scanner Active'
                  : isAmbiMode
                  ? isBuy || isSell
                    ? 'AMB · Retest & Confluence Verified'
                    : 'AMB Scanner Active'
                  : isBuy || isSell
                  ? 'Volume Qty + Ark Algo Verified'
                  : 'Anti-Fake-Momentum Guard Active'}
              </div>
            </div>
          </div>

          <span className="text-[11px] font-mono font-bold text-[var(--skin-accent)] whitespace-nowrap shrink-0">
            {isMacdV64Mode ? 'AMB-2.0' : isAmbiMode ? 'AMB' : 'Ark Algo'}
          </span>
        </div>

        {/* Live Confluence Strength Bar */}
        <div className="mt-3">
          <div className="h-2 w-full rounded-full bg-[var(--skin-inset)] border border-[var(--skin-border)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${scorePct}%`,
                background: isBuy
                  ? 'linear-gradient(90deg, var(--skin-cyan), var(--skin-bull))'
                  : isSell
                  ? 'linear-gradient(90deg, var(--skin-pop), var(--skin-bear))'
                  : 'linear-gradient(90deg, var(--skin-accent), var(--skin-pop))',
              }}
            />
          </div>
          <p className="text-xs text-[var(--skin-muted)] leading-relaxed mt-2">
            {directSummary}
          </p>
        </div>

        {/* Verified Backtest Strip */}
        <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-[var(--skin-border)] font-mono tabular-nums">
          <div>
            <div className="text-[11px] font-sans text-[var(--skin-dim)]">Win Rate</div>
            <div
              className="text-base font-extrabold mt-0.5"
              style={{ color: stats.winRate >= 70 ? 'var(--skin-bull)' : 'var(--skin-accent)' }}
            >
              {stats.totalClosed > 0 ? `${stats.winRate.toFixed(1)}%` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-sans text-[var(--skin-dim)]">TP / SL</div>
            <div className="text-base font-extrabold text-[var(--skin-text)] mt-0.5">
              <span className="text-[var(--skin-bull)]">{stats.wins}</span>
              <span className="text-[var(--skin-dim)]"> / </span>
              <span className="text-[var(--skin-bear)]">{stats.losses}</span>
            </div>
          </div>
          <div>
            <div className="text-[11px] font-sans text-[var(--skin-dim)]">Profit Factor</div>
            <div className="text-base font-extrabold text-[var(--skin-cyan)] mt-0.5">
              {stats.totalClosed > 0 ? stats.profitFactor.toFixed(2) : '—'}
            </div>
          </div>
        </div>

        {/* USD P&L Summary at Active Lot Size */}
        <div className="mt-2.5 pt-2.5 border-t border-dashed border-[var(--skin-divider-dashed)] flex items-center justify-between gap-2 font-mono tabular-nums text-xs">
          <div className="font-sans text-[11px] text-[var(--skin-muted)]">
            Net Profit ({formatLotSizeLabel(lotSize)} Lot · {formatLotMoveReference(lotSize, spec, livePrice)})
          </div>
          <div
            className="font-extrabold shrink-0"
            style={{ color: stats.netPoints >= 0 ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
          >
            {formatPairDollarMove(stats.netPoints, lotSize, spec, livePrice)}
          </div>
        </div>

        {/* SL Trap Settings Diagnostics (1m / 5m) */}
        {slDiagnostics.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-dashed border-[var(--skin-divider-dashed)] space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-muted)]">
              <span className="inline-flex items-center gap-1">
                <Zap className="w-3 h-3 text-[var(--skin-pop)]" />
                SL Trap Guard · {spec.id === 'XAUUSD' ? '10,000-Run Gold Audit' : '5,000-Run Audit'}
              </span>
            </div>
            {slDiagnostics.slice(0, 3).map((diag) => (
              <div
                key={diag.code}
                className="rounded-[3px] border px-2.5 py-1.5 flex items-start justify-between gap-2"
                style={{
                  borderColor:
                    diag.severity === 'critical'
                      ? 'var(--skin-bear)'
                      : diag.severity === 'warn'
                      ? 'var(--skin-accent)'
                      : 'var(--skin-bull)',
                  backgroundColor:
                    diag.severity === 'critical'
                      ? 'color-mix(in srgb, var(--skin-bear) 10%, var(--skin-canvas))'
                      : diag.severity === 'warn'
                      ? 'color-mix(in srgb, var(--skin-accent) 9%, var(--skin-canvas))'
                      : 'color-mix(in srgb, var(--skin-bull) 8%, var(--skin-canvas))',
                }}
              >
                <div className="min-w-0">
                  <div
                    className="text-[11px] font-bold leading-tight flex items-center gap-1"
                    style={{
                      color:
                        diag.severity === 'critical'
                          ? 'var(--skin-bear)'
                          : diag.severity === 'warn'
                          ? 'var(--skin-accent)'
                          : 'var(--skin-bull)',
                    }}
                  >
                    {diag.severity === 'critical' ? (
                      <ShieldAlert className="w-3 h-3 shrink-0" />
                    ) : diag.severity === 'warn' ? (
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                    ) : (
                      <ShieldCheck className="w-3 h-3 shrink-0" />
                    )}
                    <span className="truncate">{diag.title}</span>
                  </div>
                  <p className="text-[10px] text-[var(--skin-text-soft)] leading-snug mt-0.5">
                    {diag.detail}
                  </p>
                </div>
                {diag.fixAction && onApplySlFix && (
                  <button
                    type="button"
                    onClick={() => onApplySlFix(diag.fixAction!)}
                    className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-panel)] hover:border-[var(--skin-accent)] text-[9.5px] font-display font-extrabold uppercase text-[var(--skin-text)] cursor-pointer"
                  >
                    <Wrench className="w-2.5 h-2.5" />
                    <span>{diag.fixLabel ?? 'Fix'}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Focused Trade Levels & Reason */}
      <div className="p-4 border-b border-[var(--skin-border)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-display font-bold text-[var(--skin-text)]">
            {focusedSignal ? `Selected Trade · ${focusedSignal.side}` : 'Latest Trade Setup'}
          </h3>
          {focusedSignal && (
            <span
              className="text-xs font-mono font-bold"
              style={{ color: formatOutcome(focusedSignal.outcome, focusedSignal.exitReasonType).color }}
            >
              {formatOutcome(focusedSignal.outcome, focusedSignal.exitReasonType).label}
            </span>
          )}
        </div>

        {focusedSignal ? (
          <div className="space-y-2 font-mono tabular-nums text-xs">
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[3px] bg-[var(--skin-inset)] border border-[var(--skin-border)]">
              <span className="inline-flex items-center gap-1.5 font-sans text-[11px] font-bold text-[var(--skin-muted)]">
                <Clock className="w-3 h-3 text-[var(--skin-pop)] shrink-0" />
                <span>{formatSignalIstDateTime(focusedSignal.detectedAt ?? focusedSignal.time, nowMs)}</span>
              </span>
              <span className="font-mono text-[11px] font-extrabold text-[var(--skin-pop)]">
                {formatSignalRelativeAge(focusedSignal.detectedAt ?? focusedSignal.time, nowMs)}
              </span>
            </div>
            {focusedSignal.candlePattern && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-[3px] border border-dashed border-[var(--skin-border)] bg-[var(--skin-canvas)]">
                <span className="font-sans text-[11px] font-semibold text-[var(--skin-muted)]">
                  Candle Psychology
                </span>
                <span className="font-mono text-[11px] font-extrabold text-[var(--skin-accent)]">
                  {focusedSignal.candlePattern.name}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between py-1.5 border-b border-[var(--skin-border)]/70">
              <span className="font-sans text-[var(--skin-muted)]">Entry Price</span>
              <span className="font-bold text-[var(--skin-accent)]">
                {formatPairPrice(focusedSignal.entry, spec)}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[var(--skin-border)]/70">
              <span className="font-sans text-[var(--skin-muted)]">Stop Loss</span>
              <span className="font-bold text-[var(--skin-bear)]">
                {formatPairPrice(focusedSignal.stopLoss, spec)} (
                {formatPairDollarMove(-focusedSignal.riskPoints, lotSize, spec, livePrice)} ·{' '}
                {formatPairMove(focusedSignal.riskPoints, spec, false)})
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[var(--skin-border)]/70">
              <span className="font-sans text-[var(--skin-muted)]">TP1 (Profit Lock)</span>
              <span className="font-bold text-[var(--skin-cyan)]">
                {formatPairPrice(focusedSignal.tp1, spec)} (
                {formatPairDollarMove(Math.abs(focusedSignal.tp1 - focusedSignal.entry), lotSize, spec, livePrice)})
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[var(--skin-border)]/70">
              <span className="font-sans text-[var(--skin-muted)]">Full TP (Final Target)</span>
              <span className="font-bold text-[var(--skin-bull)]">
                {formatPairPrice(focusedSignal.tp2, spec)} (
                {formatPairDollarMove(Math.abs(focusedSignal.tp2 - focusedSignal.entry), lotSize, spec, livePrice)})
              </span>
            </div>

            {focusedSignal.analysis && (
              <div
                className="p-2.5 rounded-[3px] border space-y-1.5 font-sans"
                style={{
                  borderColor:
                    focusedSignal.analysis.verdict === 'DANGER'
                      ? 'var(--skin-bear)'
                      : focusedSignal.analysis.verdict === 'CAUTION'
                      ? 'var(--skin-accent)'
                      : 'var(--skin-bull)',
                  backgroundColor: 'var(--skin-inset)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[10.5px] font-display font-extrabold uppercase tracking-wide"
                    style={{
                      color:
                        focusedSignal.analysis.verdict === 'DANGER'
                          ? 'var(--skin-bear)'
                          : focusedSignal.analysis.verdict === 'CAUTION'
                          ? 'var(--skin-accent)'
                          : 'var(--skin-bull)',
                    }}
                  >
                    {focusedSignal.analysis.verdictLabel}
                  </span>
                  <span className="font-mono text-[9.5px] text-[var(--skin-muted)]">
                    {focusedSignal.analysis.iterations.toLocaleString()} runs · {focusedSignal.analysis.elapsedMs}ms
                    {focusedSignal.analysis.isGoldAudit && focusedSignal.analysis.elapsedUs
                      ? ` (${focusedSignal.analysis.elapsedUs.toLocaleString()}µs)`
                      : ''}
                  </span>
                </div>
                <div
                  className={`grid ${
                    focusedSignal.analysis.isGoldAudit ? 'grid-cols-4' : 'grid-cols-3'
                  } gap-1.5 font-mono text-[10px] text-center`}
                >
                  <div className="rounded-[2px] bg-[var(--skin-canvas)] py-1 border border-[var(--skin-border)]/70">
                    <span className="block text-[8px] font-sans uppercase text-[var(--skin-muted)]">Win Odds</span>
                    <span className="font-extrabold text-[var(--skin-bull)]">{focusedSignal.analysis.winProbPct}%</span>
                  </div>
                  <div className="rounded-[2px] bg-[var(--skin-canvas)] py-1 border border-[var(--skin-border)]/70">
                    <span className="block text-[8px] font-sans uppercase text-[var(--skin-muted)]">SL Risk</span>
                    <span
                      className="font-extrabold"
                      style={{
                        color: focusedSignal.analysis.slRiskPct >= 45 ? 'var(--skin-bear)' : 'var(--skin-text)',
                      }}
                    >
                      {focusedSignal.analysis.slRiskPct}%
                    </span>
                  </div>
                  {focusedSignal.analysis.isGoldAudit && (
                    <div className="rounded-[2px] bg-[var(--skin-canvas)] py-1 border border-[var(--skin-border)]/70">
                      <span className="block text-[8px] font-sans uppercase text-[var(--skin-muted)]">Fake Mom</span>
                      <span
                        className="font-extrabold"
                        style={{
                          color:
                            (focusedSignal.analysis.fakeMomentumPct ?? 0) >= 34
                              ? 'var(--skin-bear)'
                              : (focusedSignal.analysis.fakeMomentumPct ?? 0) >= 28
                              ? 'var(--skin-accent)'
                              : 'var(--skin-bull)',
                        }}
                      >
                        {focusedSignal.analysis.fakeMomentumPct ?? 0}%
                      </span>
                    </div>
                  )}
                  <div className="rounded-[2px] bg-[var(--skin-canvas)] py-1 border border-[var(--skin-border)]/70">
                    <span className="block text-[8px] font-sans uppercase text-[var(--skin-muted)]">SL / ATR</span>
                    <span className="font-extrabold text-[var(--skin-text)]">{focusedSignal.analysis.atrRatio}x</span>
                  </div>
                </div>
                {focusedSignal.analysis.warnings.length > 0 && (
                  <div className="space-y-0.5 pt-0.5">
                    {focusedSignal.analysis.warnings.map((w) => (
                      <p
                        key={w.code}
                        className="text-[10px] leading-snug font-medium"
                        style={{
                          color: w.severity === 'critical' ? 'var(--skin-bear)' : 'var(--skin-accent)',
                        }}
                      >
                        • <span className="font-bold">{w.title}:</span> {w.detail}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 space-y-2 font-sans">
              <div>
                <div className="text-[11px] font-semibold text-[var(--skin-dim)]">Entry Reason</div>
                <p className="text-xs text-[var(--skin-text-soft)] leading-snug mt-0.5">
                  {focusedSignal.entryReason}
                </p>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--skin-dim)]">TP / SL Reason</div>
                <p
                  className="text-xs leading-snug mt-0.5 font-medium"
                  style={{
                    color:
                      focusedSignal.outcome === 'LOSS'
                        ? 'var(--skin-bear)'
                        : focusedSignal.outcome.startsWith('WIN')
                        ? 'var(--skin-bull)'
                        : 'var(--skin-accent)',
                  }}
                >
                  {focusedSignal.outcomeReason}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 text-[11px] font-sans text-[var(--skin-muted)]">
              <span>
                {focusedSignal.session} Session · {focusedSignal.confluenceScore}/8
              </span>
              <span className="flex items-center gap-1 text-[var(--skin-text)] font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--skin-accent)]" />
                {isMacdV64Mode
                  ? 'AMB-2.0 Confirmed'
                  : isAmbiMode
                  ? 'AMB Confirmed'
                  : focusedSignal.luxConfirmed
                  ? 'Ark Algo Confirmed'
                  : 'Core Confirmed'}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--skin-dim)] py-2">
            No confirmed trade signal triggered yet on the current timeframe.
          </p>
        )}
      </div>

      {/* 8-Factor Live Confluence Checklist */}
      <div className="p-4 flex-1">
        <h3 className="text-xs font-display font-bold text-[var(--skin-text)] mb-2.5">
          Live 8-Factor Confirmation Checklist
        </h3>
        <div className="space-y-1.5">
          {liveFactors.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between gap-2 text-xs py-1"
            >
              <div className="flex items-center gap-2 min-w-0">
                {f.passed ? (
                  <Check className="w-3.5 h-3.5 text-[var(--skin-bull)] shrink-0" />
                ) : (
                  <X className="w-3.5 h-3.5 text-[var(--skin-dim)] shrink-0" />
                )}
                <span
                  className={
                    f.passed
                      ? 'text-[var(--skin-text)] font-medium truncate'
                      : 'text-[var(--skin-dim)] truncate'
                  }
                >
                  {f.label}
                </span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[var(--skin-muted)] shrink-0">
                {f.detail.split(' ').slice(0, 2).join(' ')}
              </span>
            </div>
          ))}
        </div>

        {/* Quick Select Latest Signals */}
        {signals.length > 1 && (
          <div className="mt-4 pt-3 border-t border-[var(--skin-border)]">
            <div className="text-[11px] text-[var(--skin-dim)] mb-2">Jump to Latest Signals</div>
            <div className="flex flex-wrap gap-1.5">
              {[...signals]
                .reverse()
                .slice(0, 4)
                .map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectSignal(s)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold border transition-all cursor-pointer ${
                      focusedSignal?.id === s.id
                        ? 'border-[var(--skin-accent)] bg-[var(--skin-elevated)] text-[var(--skin-accent)] shadow-[var(--skin-pop-shadow-sm)]'
                        : 'border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)] hover:text-[var(--skin-text)] hover:border-[var(--skin-border-strong)]'
                    }`}
                  >
                    {s.side} {formatPairPrice(s.entry, spec)} · {formatSignalRelativeAge(s.detectedAt ?? s.time, nowMs)}
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

export const SignalSidebar = React.memo(SignalSidebarInner);
