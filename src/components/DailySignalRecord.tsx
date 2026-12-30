import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarRange,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import type { PairSymbol, TradeSignal } from '../types/trading';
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
  formatSignalIstShortDate,
  formatSignalRelativeAge,
  getIstDayKey,
  getYesterdayIstDayKey,
  normalizeTimestampMs,
  useLiveNow,
} from '../utils/timeAgo';
import { LotSizeStepper } from './LotSizeStepper';

interface DailySignalRecordProps {
  pair?: PairSymbol;
  signals: TradeSignal[];
  activeRunningSignal?: TradeSignal | null;
  livePrice?: number | null;
  lotSize?: number;
  onChangeLotSize?: (nextLot: number) => void;
  selectedSignalId: string | null;
  onSelectSignal: (signal: TradeSignal) => void;
  onOpenWeeklyMonthly?: () => void;
}

type OutcomeFilter = 'all' | 'tp' | 'sl' | 'active';
type RecordDayTab = 'today' | 'yesterday';

export function getSignalEngineMeta(sig: TradeSignal): {
  mode: 'ark' | 'amb_zona' | 'ambi';
  shortLabel: string;
  fullLabel: string;
  color: string;
  bg: string;
} {
  if (
    sig.engineMode === 'ambi' ||
    sig.id.startsWith('ambi-') ||
    sig.entryReason.startsWith('AMB ') ||
    sig.entryReason.startsWith('Ambi ')
  ) {
    return {
      mode: 'ambi',
      shortLabel: 'AMB',
      fullLabel: 'AMB',
      color: 'var(--skin-pop)',
      bg: 'color-mix(in srgb, var(--skin-pop) 14%, var(--skin-inset))',
    };
  }
  const isAmb =
    sig.engineMode === 'amb_zona' ||
    sig.id.startsWith('mv64-') ||
    sig.id.startsWith('amb-') ||
    sig.entryReason.startsWith('AMB-2.0') ||
    sig.entryReason.startsWith('MACD V6.4') ||
    sig.entryReason.startsWith('M1 AMB');
  if (isAmb) {
    return {
      mode: 'amb_zona',
      shortLabel: 'AMB-2.0',
      fullLabel: 'AMB-2.0',
      color: 'var(--skin-cyan)',
      bg: 'color-mix(in srgb, var(--skin-cyan) 14%, var(--skin-inset))',
    };
  }
  return {
    mode: 'ark',
    shortLabel: 'ARK ALGO',
    fullLabel: 'Ark Algo Engine',
    color: 'var(--skin-accent)',
    bg: 'color-mix(in srgb, var(--skin-accent) 12%, var(--skin-inset))',
  };
}

function formatIstTime(ts: number): string {
  return new Date(normalizeTimestampMs(ts)).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

const DailySignalRecordInner: React.FC<DailySignalRecordProps> = ({
  pair = 'XAUUSD',
  signals,
  activeRunningSignal = null,
  livePrice = null,
  lotSize = DEFAULT_LOT_SIZE,
  onChangeLotSize,
  selectedSignalId,
  onSelectSignal,
  onOpenWeeklyMonthly,
}) => {
  const spec = getPairSpec(pair);
  const nowMs = useLiveNow(10000);
  const todayIstKey = getIstDayKey(nowMs);
  const yesterdayIstKey = getYesterdayIstDayKey(nowMs);
  const todayDateLabel = formatSignalIstShortDate(nowMs);
  const yesterdayDateLabel = formatSignalIstShortDate(nowMs - 86_400_000);

  const [selectedDay, setSelectedDay] = useState<RecordDayTab>('today');
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('all');

  // Auto-reset view back to Running Day whenever IST calendar date rolls over at 12:00 AM IST
  useEffect(() => {
    setSelectedDay('today');
  }, [todayIstKey]);

  // Strictly retain ONLY Running Day (Today) and Previous Day (Yesterday) in daily view
  const todaySignals = useMemo(
    () => signals.filter((s) => getIstDayKey(s.time) === todayIstKey),
    [signals, todayIstKey]
  );

  const yesterdaySignals = useMemo(
    () => signals.filter((s) => getIstDayKey(s.time) === yesterdayIstKey),
    [signals, yesterdayIstKey]
  );

  const activeDaySignals = useMemo(
    () => (selectedDay === 'today' ? todaySignals : yesterdaySignals),
    [selectedDay, todaySignals, yesterdaySignals]
  );

  const filteredSignals = useMemo(() => {
    const rev = [...activeDaySignals].reverse();
    // Always keep RUNNING (ACTIVE) trades pinned at the very top when visible
    rev.sort((a, b) => {
      if (a.outcome === 'ACTIVE' && b.outcome !== 'ACTIVE') return -1;
      if (a.outcome !== 'ACTIVE' && b.outcome === 'ACTIVE') return 1;
      return 0;
    });
    return rev.filter((s) => {
      if (outcomeFilter === 'tp') return s.outcome.startsWith('WIN');
      if (outcomeFilter === 'sl') return s.outcome === 'LOSS';
      if (outcomeFilter === 'active') return s.outcome === 'ACTIVE';
      return true;
    });
  }, [activeDaySignals, outcomeFilter]);

  const summary = useMemo(() => {
    const src = activeDaySignals;
    const tp1 = src.filter((s) => s.outcome === 'WIN_TP1').length;
    const fullTp = src.filter((s) => s.outcome === 'WIN_TP2' || s.outcome === 'WIN_TP3').length;
    const totalTp = tp1 + fullTp;
    const beWins = src.filter(
      (s) => s.exitReasonType === 'BE_EXIT' && s.outcome.startsWith('WIN')
    ).length;
    const lossList = src.filter((s) => s.outcome === 'LOSS');
    const totalSl = lossList.length;
    const beLoss = lossList.filter((s) => s.exitReasonType === 'BE_EXIT').length;
    const emaExitLoss = lossList.filter((s) => s.exitReasonType === 'EMA_EXIT').length;
    const manualLoss = lossList.filter((s) => s.exitReasonType === 'MANUAL_CLOSE').length;
    const realSl = Math.max(0, totalSl - beLoss - emaExitLoss - manualLoss);
    const running = src.filter((s) => s.outcome === 'ACTIVE').length;
    const closed = totalTp + totalSl;
    const winRate = closed > 0 ? (totalTp / closed) * 100 : 0;
    const netPts = src.reduce((acc, s) => acc + s.pnlPoints, 0);
    return {
      total: src.length,
      totalTp,
      tp1,
      fullTp,
      beWins,
      totalSl,
      realSl,
      beLoss,
      emaExitLoss,
      manualLoss,
      running,
      winRate,
      netPts,
    };
  }, [activeDaySignals]);

  const rangeTitle =
    selectedDay === 'today'
      ? `Daily Trade Record · Today (${todayDateLabel})`
      : `Previous Day Record · ${yesterdayDateLabel}`;

  return (
    <section className="border-t border-[var(--skin-border)] bg-[var(--skin-canvas)]">
      {/* Header + Per-Day Filter & Weekly/Monthly Report Button */}
      <div className="px-6 py-4 border-b border-[var(--skin-border)] bg-[var(--skin-panel)] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-display font-extrabold tracking-tight text-[var(--skin-text)]">
            {rangeTitle}
          </h2>
          <p className="text-xs text-[var(--skin-muted)] mt-0.5">
            {selectedDay === 'today'
              ? 'Auto-resets daily at 12:00 AM IST · Showing today’s BUY/SELL signals with TP/SL results and USD profit.'
              : 'Previous day’s archived BUY/SELL signals with TP/SL results and USD profit.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap items-center bg-[var(--skin-inset)] border border-[var(--skin-border)] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setSelectedDay('today')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                selectedDay === 'today'
                  ? 'bg-[var(--skin-elevated)] text-[var(--skin-accent)] font-bold'
                  : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
              }`}
            >
              Today · {todayDateLabel} ({todaySignals.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedDay('yesterday')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                selectedDay === 'yesterday'
                  ? 'bg-[var(--skin-elevated)] text-[var(--skin-accent)] font-bold'
                  : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
              }`}
            >
              Prev Day · {yesterdayDateLabel} ({yesterdaySignals.length})
            </button>
          </div>

          {/* Outcome Filter */}
          <div className="flex items-center bg-[var(--skin-inset)] border border-[var(--skin-border)] rounded-lg p-0.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'tp', label: 'TP Hit' },
                { id: 'sl', label: 'SL Hit' },
                { id: 'active', label: 'Running' },
              ] as { id: OutcomeFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOutcomeFilter(opt.id)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  outcomeFilter === opt.id
                    ? 'bg-[var(--skin-accent)] text-[var(--skin-accent-ink)] font-extrabold'
                    : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Compact Manual Lot Size Stepper (Default 0.01 Lot) + $1 Move Rate */}
          <LotSizeStepper
            value={lotSize}
            onChange={(nextLot) => onChangeLotSize?.(nextLot)}
            ariaLabel="Custom lot size"
            referenceLabel={formatLotMoveReference(lotSize, spec, livePrice)}
            className="bg-[var(--skin-inset)]"
          />

          {onOpenWeeklyMonthly && (
            <button
              type="button"
              onClick={onOpenWeeklyMonthly}
              title="View full Weekly and Monthly return and trade count report"
              className="funky-btn-primary flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Weekly / Monthly</span>
            </button>
          )}
        </div>
      </div>

      {/* Scoreboard KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-[var(--skin-border)] border-b border-[var(--skin-border)] bg-[var(--skin-panel)]/85 font-mono tabular-nums">
        <div className="px-5 py-3.5">
          <div className="text-[11px] font-sans text-[var(--skin-dim)]">Total Signals</div>
          <div className="text-xl font-extrabold text-[var(--skin-text)] mt-0.5">{summary.total}</div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[11px] font-sans text-[var(--skin-dim)]">TP Hit (Wins)</div>
          <div className="text-xl font-extrabold text-[var(--skin-bull)] mt-0.5">
            {summary.totalTp}
            <span className="text-[11px] font-normal text-[var(--skin-dim)] ml-2">
              {Math.max(0, summary.tp1 - summary.beWins)} TP1 · {summary.fullTp} Full
              {summary.beWins > 0 ? ` · ${summary.beWins} BE` : ''}
            </span>
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[11px] font-sans text-[var(--skin-dim)]">SL Hit (Losses)</div>
          <div className="text-xl font-extrabold text-[var(--skin-bear)] mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span>{summary.totalSl}</span>
            {summary.totalSl > 0 && (
              <span className="text-[10.5px] font-normal text-[var(--skin-dim)]">
                {summary.realSl} SL
                {summary.beLoss > 0 ? ` · ${summary.beLoss} BE` : ''}
                {summary.emaExitLoss > 0 ? ` · ${summary.emaExitLoss} EMA` : ''}
                {summary.manualLoss > 0 ? ` · ${summary.manualLoss} Man` : ''}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            setOutcomeFilter((curr) => (curr === 'active' ? 'all' : 'active'))
          }
          title="Filter Running Live trades"
          className="px-5 py-3.5 text-left hover:bg-[var(--skin-row-hover)] transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-sans text-[var(--skin-dim)]">Running Live</div>
          <div className="text-xl font-extrabold text-[var(--skin-accent)] mt-0.5 flex items-center gap-1.5">
            <span>{summary.running}</span>
            {activeRunningSignal && (
              <span className="w-2 h-2 rounded-full bg-[var(--skin-bull)] animate-ping" />
            )}
          </div>
        </button>
        <div className="px-5 py-3.5">
          <div className="text-[11px] font-sans text-[var(--skin-dim)]">Win Rate</div>
          <div
            className="text-xl font-extrabold mt-0.5"
            style={{ color: summary.winRate >= 70 ? 'var(--skin-bull)' : 'var(--skin-accent)' }}
          >
            {summary.totalTp + summary.totalSl > 0 ? `${summary.winRate.toFixed(1)}%` : '—'}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[11px] font-sans text-[var(--skin-dim)]">
            Net Profit ({formatLotSizeLabel(lotSize)} Lot)
          </div>
          <div
            className="text-xl font-extrabold mt-0.5"
            style={{ color: summary.netPts >= 0 ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
          >
            {formatPairDollarMove(summary.netPts, lotSize, spec, livePrice)}
          </div>
          <div className="text-[10.5px] text-[var(--skin-dim)] mt-0.5">
            {formatPairMove(summary.netPts, spec)} · {formatLotMoveReference(lotSize, spec, livePrice)}
          </div>
        </div>
      </div>

      {/* Always-Visible Live Running Trade Strip */}
      {activeRunningSignal && (
        <div className="px-6 py-2.5 border-b border-[var(--skin-border)] bg-[var(--skin-inset)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] bg-[var(--skin-bull)] text-white font-display text-[10.5px] font-extrabold uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              <span>Running Live Now</span>
            </span>

            <button
              type="button"
              onClick={() => onSelectSignal(activeRunningSignal)}
              className="inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-xs font-mono hover:border-[var(--skin-pop)] cursor-pointer"
            >
              <span
                className="font-extrabold"
                style={{
                  color:
                    activeRunningSignal.side === 'BUY'
                      ? 'var(--skin-bull)'
                      : 'var(--skin-bear)',
                }}
              >
                {getSignalEngineMeta(activeRunningSignal).shortLabel} {activeRunningSignal.side}
              </span>
              <span className="text-[var(--skin-text)] font-bold">
                @ {formatPairPrice(activeRunningSignal.entry, spec)}
              </span>
              <span className="text-[var(--skin-muted)]">
                SL {formatPairPrice(activeRunningSignal.trailingSl ?? activeRunningSignal.stopLoss, spec)}
                {(activeRunningSignal.trailStage ?? 0) > 0 && activeRunningSignal.trailLabel
                  ? ` (${activeRunningSignal.trailLabel})`
                  : ''}{' '}
                · TP1 {formatPairPrice(activeRunningSignal.tp1, spec)}
              </span>
              {(() => {
                const rawPnl =
                  livePrice !== null
                    ? activeRunningSignal.side === 'BUY'
                      ? livePrice - activeRunningSignal.entry
                      : activeRunningSignal.entry - livePrice
                    : activeRunningSignal.pnlPoints;
                const tp1LockFloor = activeRunningSignal.outcomeReason.startsWith('TP1')
                  ? Math.abs(activeRunningSignal.tp1 - activeRunningSignal.entry) * 0.55
                  : -Infinity;
                const pnl = Math.max(tp1LockFloor, rawPnl);
                return (
                  <span
                    className="font-extrabold"
                    style={{ color: pnl >= 0 ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
                  >
                    {formatPairDollarMove(pnl, lotSize, spec, livePrice)}
                    <span className="text-[10px] font-normal opacity-80 ml-1">
                      ({formatPairMove(pnl, spec)})
                    </span>
                  </span>
                );
              })()}
              <span className="text-[10.5px] font-bold text-[var(--skin-pop)]">
                ({formatSignalRelativeAge(activeRunningSignal.detectedAt ?? activeRunningSignal.time, nowMs)})
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Detailed Signal + Entry Reason + TP/SL Reason Ledger */}
      <div className="overflow-x-auto">
        {filteredSignals.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-2">
            <p className="text-sm font-semibold text-[var(--skin-text)]">
              {selectedDay === 'today'
                ? `No signals generated yet today (${todayDateLabel}) for this timeframe.`
                : `No signals recorded on Previous Day (${yesterdayDateLabel}) for this timeframe.`}
            </p>
            <p className="text-xs text-[var(--skin-muted)]">
              {selectedDay === 'today'
                ? 'Daily record automatically resets at 12:00 AM IST. New BUY / SELL signals will appear here automatically.'
                : 'Showing previous IST day signals. Use Weekly / Monthly above to inspect full week and month returns.'}
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--skin-border)] bg-[var(--skin-inset)] text-[11px] font-semibold text-[var(--skin-dim)]">
                <th className="py-3 px-5 whitespace-nowrap">Time (IST) · Session</th>
                <th className="py-3 px-3 whitespace-nowrap">Signal</th>
                <th className="py-3 px-3 whitespace-nowrap">Entry / SL / TP</th>
                <th className="py-3 px-3 whitespace-nowrap">
                  Status · Profit ({formatLotSizeLabel(lotSize)} Lot)
                </th>
                <th className="py-3 px-4 min-w-[260px]">Signal Reason (Entry Confirmation)</th>
                <th className="py-3 px-5 min-w-[280px]">TP / SL Reason (Outcome Analysis)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--skin-border)]/70 text-xs">
              {filteredSignals.map((sig) => {
                const isBuy = sig.side === 'BUY';
                const isActive = sig.outcome === 'ACTIVE';
                const isWin = sig.outcome.startsWith('WIN');
                const isLoss = sig.outcome === 'LOSS';
                const isSelected = selectedSignalId === sig.id;
                const engineMeta = getSignalEngineMeta(sig);
                const rawLivePnl =
                  isActive && livePrice !== null
                    ? isBuy
                      ? livePrice - sig.entry
                      : sig.entry - livePrice
                    : sig.pnlPoints;
                const displayPnl =
                  isActive && sig.outcomeReason.startsWith('TP1')
                    ? Math.max(Math.abs(sig.tp1 - sig.entry) * 0.65, rawLivePnl)
                    : rawLivePnl;

                return (
                  <tr
                    key={sig.id}
                    onClick={() => onSelectSignal(sig)}
                    className="cursor-pointer transition-colors align-top"
                    style={{
                      backgroundColor: isSelected
                        ? 'var(--skin-row-selected)'
                        : isActive
                        ? 'color-mix(in srgb, var(--skin-pop) 8%, var(--skin-canvas))'
                        : undefined,
                    }}
                  >
                    <td className="py-3.5 px-5 whitespace-nowrap font-mono tabular-nums">
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--skin-text)] font-semibold">
                          {formatIstTime(normalizeTimestampMs(sig.detectedAt ?? sig.time))}
                        </span>
                        <span className="px-1.5 py-0.2 rounded-[2px] bg-[var(--skin-inset)] border border-[var(--skin-border)] text-[10px] font-extrabold text-[var(--skin-pop)]">
                          {formatSignalRelativeAge(sig.detectedAt ?? sig.time, nowMs)}
                        </span>
                      </div>
                      <div className="text-[11px] font-sans text-[var(--skin-dim)] mt-0.5">
                        {formatSignalIstShortDate(sig.time)} · {sig.session}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="mb-1">
                        <span
                          title={engineMeta.fullLabel}
                          className="inline-block px-1.5 py-[1px] rounded-[2px] border font-mono text-[9px] font-extrabold uppercase tracking-wider leading-tight"
                          style={{
                            color: engineMeta.color,
                            backgroundColor: engineMeta.bg,
                            borderColor: engineMeta.color,
                          }}
                        >
                          {engineMeta.shortLabel}
                        </span>
                      </div>
                      <div
                        className="inline-flex items-center gap-1 font-mono font-extrabold text-sm"
                        style={{ color: isBuy ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
                      >
                        {isBuy ? (
                          <ArrowUpRight className="w-4 h-4 shrink-0" />
                        ) : (
                          <ArrowDownRight className="w-4 h-4 shrink-0" />
                        )}
                        <span>{sig.side}</span>
                      </div>
                      <div className="text-[11px] text-[var(--skin-dim)] mt-0.5 font-mono">
                        {sig.confluenceScore}/8
                      </div>
                      {sig.candlePattern && (
                        <div className="mt-1">
                          <span
                            title={`${sig.candlePattern.name} (${sig.candlePattern.category})`}
                            className="inline-block px-1.5 py-0.2 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-inset)] font-mono text-[10px] font-bold text-[var(--skin-accent)]"
                          >
                            {sig.candlePattern.shortLabel}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap font-mono tabular-nums space-y-0.5">
                      <div className="text-[var(--skin-accent)] font-bold">
                        Entry {formatPairPrice(sig.entry, spec)}
                      </div>
                      <div className="text-[11px] text-[var(--skin-bear)]">
                        SL {formatPairPrice(sig.stopLoss, spec)}
                      </div>
                      {isActive &&
                        sig.trailingSl !== undefined &&
                        (sig.trailStage ?? 0) > 0 &&
                        sig.trailingSl !== sig.stopLoss && (
                          <div className="text-[10.5px] font-bold text-[var(--skin-bull)]">
                            Trail SL {formatPairPrice(sig.trailingSl, spec)} · {sig.trailLabel || 'Locked'}
                          </div>
                        )}
                      <div className="text-[11px] text-[var(--skin-bull)]">
                        TP1 {formatPairPrice(sig.tp1, spec)} · Full TP {formatPairPrice(sig.tp2, spec)}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="mb-1">
                        <span
                          title={engineMeta.fullLabel}
                          className="inline-block px-1.5 py-[1px] rounded-[2px] border font-mono text-[9px] font-extrabold uppercase tracking-wider leading-tight"
                          style={{
                            color: engineMeta.color,
                            backgroundColor: engineMeta.bg,
                            borderColor: engineMeta.color,
                          }}
                        >
                          {engineMeta.shortLabel}
                        </span>
                      </div>
                      <div
                        className="inline-flex items-center gap-1.5 font-bold"
                        style={{
                          color: isWin
                            ? 'var(--skin-bull)'
                            : isLoss
                            ? 'var(--skin-bear)'
                            : 'var(--skin-pop)',
                        }}
                      >
                        {isWin ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : isLoss ? (
                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-[var(--skin-bull)] animate-ping shrink-0" />
                        )}
                        <span>
                          {sig.exitReasonType === 'MANUAL_CLOSE'
                            ? 'CLOSED'
                            : sig.exitReasonType === 'BE_EXIT'
                            ? 'BE EXIT'
                            : sig.exitReasonType === 'EMA_EXIT'
                            ? 'EMA EXIT'
                            : sig.exitReasonType === 'RSI_EXIT'
                            ? 'RSI EXIT'
                            : sig.outcome === 'WIN_TP2' || sig.outcome === 'WIN_TP3'
                            ? 'FULL TP HIT'
                            : sig.outcome === 'WIN_TP1'
                            ? 'TP1 HIT'
                            : sig.outcome === 'LOSS'
                            ? 'SL HIT'
                            : 'RUNNING LIVE'}
                        </span>
                      </div>
                      <div
                        className="font-mono tabular-nums font-extrabold text-sm mt-1"
                        style={{
                          color: displayPnl >= 0 ? 'var(--skin-bull)' : 'var(--skin-bear)',
                        }}
                      >
                        {formatPairDollarMove(displayPnl, lotSize, spec, livePrice)}
                      </div>
                      <div className="text-[10.5px] text-[var(--skin-dim)] font-mono tabular-nums">
                        {formatPairMove(displayPnl, spec)}
                      </div>
                      {sig.exitTime && (
                        <div className="text-[11px] text-[var(--skin-dim)] font-mono mt-0.5">
                          Exit {formatIstTime(sig.exitTime)}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-[var(--skin-text-soft)] leading-relaxed">
                      {sig.entryReason}
                    </td>

                    <td
                      className="py-3.5 px-5 leading-relaxed font-medium"
                      style={{
                        color: isWin
                          ? 'var(--skin-bull)'
                          : isLoss
                          ? 'var(--skin-bear)'
                          : 'var(--skin-accent)',
                      }}
                    >
                      {sig.outcomeReason}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};

export const DailySignalRecord = React.memo(DailySignalRecordInner);
