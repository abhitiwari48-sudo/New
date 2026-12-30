import React, { useEffect, useMemo, useState } from 'react';
import { NumericInput } from './NumericInput';
import { Calculator, CalendarRange, Download, Search } from 'lucide-react';
import type { PairSymbol, TradeSignal } from '../types/trading';
import {
  calculateUsdPnl,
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
  formatSignalIstShortDate,
  formatSignalRelativeAge,
  getIstDayKey,
  getYesterdayIstDayKey,
  useLiveNow,
} from '../utils/timeAgo';
import { getSignalEngineMeta } from './DailySignalRecord';

interface SignalsLedgerViewProps {
  pair?: PairSymbol;
  livePrice?: number | null;
  lotSize?: number;
  onChangeLotSize?: (nextLot: number) => void;
  signals: TradeSignal[];
  onInspectSignal: (signal: TradeSignal) => void;
  onOpenWeeklyMonthly?: () => void;
}

type SignalFilter = 'all' | 'BUY' | 'SELL' | 'WIN' | 'LOSS' | 'ACTIVE';
type LedgerDayTab = 'today' | 'yesterday';

export const SignalsLedgerView: React.FC<SignalsLedgerViewProps> = ({
  pair = 'XAUUSD',
  livePrice = null,
  lotSize: selectedLotSize = DEFAULT_LOT_SIZE,
  onChangeLotSize,
  signals,
  onInspectSignal,
  onOpenWeeklyMonthly,
}) => {
  const spec = getPairSpec(pair);
  const nowMs = useLiveNow(10000);
  const todayIstKey = getIstDayKey(nowMs);
  const yesterdayIstKey = getYesterdayIstDayKey(nowMs);
  const todayLabel = formatSignalIstShortDate(nowMs);
  const yesterdayLabel = formatSignalIstShortDate(nowMs - 86_400_000);

  const [selectedDay, setSelectedDay] = useState<LedgerDayTab>('today');
  const [filter, setFilter] = useState<SignalFilter>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    setSelectedDay('today');
  }, [todayIstKey]);

  const scopedSignals = useMemo(() => {
    const targetKey = selectedDay === 'today' ? todayIstKey : yesterdayIstKey;
    return signals.filter((s) => getIstDayKey(s.time) === targetKey);
  }, [signals, selectedDay, todayIstKey, yesterdayIstKey]);

  const todayCount = useMemo(
    () => signals.filter((s) => getIstDayKey(s.time) === todayIstKey).length,
    [signals, todayIstKey]
  );
  const yesterdayCount = useMemo(
    () => signals.filter((s) => getIstDayKey(s.time) === yesterdayIstKey).length,
    [signals, yesterdayIstKey]
  );

  const latestSignal = scopedSignals.length > 0 ? scopedSignals[scopedSignals.length - 1] : null;
  const [accountBalance, setAccountBalance] = useState(10000);
  const [riskPercent, setRiskPercent] = useState(1.0);
  const defaultSlDisplay =
    spec.unitLabel === 'pips'
      ? 15
      : Number((spec.minRiskFloor * 8).toFixed(spec.decimals));
  const slMinInput =
    spec.unitLabel === 'pips' ? 1 : Number(spec.minRiskFloor.toFixed(spec.decimals));
  const slMaxInput =
    spec.unitLabel === 'pips'
      ? 500
      : Number(Math.max(50, spec.defaultAnchorPrice * 0.25).toFixed(spec.decimals));
  const slStepInput =
    spec.unitLabel === 'pips' ? 1 : Number(Math.max(spec.minMove, spec.minRiskFloor * 0.25).toFixed(spec.decimals));

  const [slDistanceDisplay, setSlDistanceDisplay] = useState(
    latestSignal
      ? Number((latestSignal.riskPoints * spec.unitMultiplier).toFixed(spec.unitLabel === 'pips' ? 1 : spec.decimals))
      : defaultSlDisplay
  );

  useEffect(() => {
    setSlDistanceDisplay(
      latestSignal
        ? Number((latestSignal.riskPoints * spec.unitMultiplier).toFixed(spec.unitLabel === 'pips' ? 1 : spec.decimals))
        : defaultSlDisplay
    );
    // Sync sensible default SL distance whenever user switches pair
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pair]);

  const filtered = useMemo(() => {
    const rev = [...scopedSignals].reverse();
    rev.sort((a, b) => {
      if (a.outcome === 'ACTIVE' && b.outcome !== 'ACTIVE') return -1;
      if (a.outcome !== 'ACTIVE' && b.outcome === 'ACTIVE') return 1;
      return 0;
    });
    return rev.filter((s) => {
      if (filter === 'BUY' && s.side !== 'BUY') return false;
      if (filter === 'SELL' && s.side !== 'SELL') return false;
      if (filter === 'WIN' && !s.outcome.startsWith('WIN')) return false;
      if (filter === 'LOSS' && s.outcome !== 'LOSS') return false;
      if (filter === 'ACTIVE' && s.outcome !== 'ACTIVE') return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const engineLabel = getSignalEngineMeta(s).shortLabel;
        const hay = `${engineLabel} ${s.side} ${s.session} ${s.outcome} ${formatPairPrice(s.entry, spec)} ${s.candlePattern?.name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedSignals, filter, query, spec]);

  const riskUsd = Math.max(0, (accountBalance * riskPercent) / 100);
  const safeSlDisplay = Math.max(slMinInput, slDistanceDisplay);
  const usdPerUnitMovePerLot = spec.usdBaseCurrency
    ? (spec.standardLotUnits / spec.unitMultiplier) /
      Math.max(0.2, livePrice ?? spec.defaultAnchorPrice)
    : spec.standardLotUnits / spec.unitMultiplier;
  const lotSize = riskUsd / (safeSlDisplay * usdPerUnitMovePerLot);
  const tp1Usd = lotSize * safeSlDisplay * (4 / 3) * usdPerUnitMovePerLot;
  const tp2Usd = lotSize * safeSlDisplay * (7 / 3) * usdPerUnitMovePerLot;

  const exportCsv = () => {
    const headers = [
      'Pair',
      'Time (UTC)',
      'Side',
      'Strength',
      'Session',
      'Entry',
      'StopLoss',
      'TP1',
      'FullTP',
      'Engine',
      'Confluence',
      'CandlePattern',
      'ArkConfirmed',
      'Outcome',
      `PnL_USD_${formatLotSizeLabel(selectedLotSize)}Lot`,
      `PnL_${spec.unitLabel}`,
      'EntryReason',
      'OutcomeReason',
    ];
    const rows = filtered.map((s) => [
      spec.label,
      new Date(s.time).toISOString(),
      s.side,
      s.strength,
      s.session,
      formatPairPrice(s.entry, spec),
      formatPairPrice(s.stopLoss, spec),
      formatPairPrice(s.tp1, spec),
      formatPairPrice(s.tp2, spec),
      getSignalEngineMeta(s).shortLabel,
      `${s.confluenceScore}/8`,
      s.candlePattern ? s.candlePattern.name : '-',
      getSignalEngineMeta(s).mode === 'ark' && s.luxConfirmed ? 'Yes' : 'No',
      s.outcome === 'WIN_TP2' || s.outcome === 'WIN_TP3' ? 'FULL_TP' : s.outcome,
      calculateUsdPnl(s.pnlPoints, selectedLotSize, spec, livePrice).toFixed(2),
      formatPairMove(s.pnlPoints, spec, true),
      `"${s.entryReason.replace(/"/g, '""')}"`,
      `"${s.outcomeReason.replace(/"/g, '""')}"`,
    ]);
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ark-algo-${spec.id.toLowerCase()}-signals-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1440px] mx-auto w-full px-6 py-6 space-y-6">
      {/* Top Split: Multi-Asset Risk & Lot Size Calculator */}
      <section className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--skin-border)]">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-[var(--skin-accent)]" />
            <div>
              <h2 className="text-lg font-display font-extrabold text-[var(--skin-text)]">
                {spec.label} Position Size &amp; Risk Calculator
              </h2>
              <p className="text-xs text-[var(--skin-muted)]">
                1.00 Standard Lot {spec.shortName} = {spec.lotUnitName}. Calibrate risk before entering any signal.
              </p>
            </div>
          </div>
          {latestSignal && (
            <button
              type="button"
              onClick={() =>
                setSlDistanceDisplay(
                  Number(
                    (latestSignal.riskPoints * spec.unitMultiplier).toFixed(
                      spec.unitLabel === 'pips' ? 1 : 2
                    )
                  )
                )
              }
              className="funky-btn-secondary px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Sync Latest SL ({formatPairMove(latestSignal.riskPoints, spec, false)})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-4 pt-4 items-end">
          <div>
            <label className="block text-xs text-[var(--skin-muted)] mb-1.5">Account Balance ($)</label>
            <NumericInput
              min={100}
              step={100}
              integer
              value={accountBalance}
              onValueChange={(v) => setAccountBalance(Math.max(100, v))}
              className="w-full px-3 py-2 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-sm font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--skin-muted)] mb-1.5">Risk per Trade (%)</label>
            <NumericInput
              min={0.1}
              max={100}
              step={0.25}
              value={riskPercent}
              onValueChange={(v) => setRiskPercent(Math.max(0.1, Math.min(100, v)))}
              className="w-full px-3 py-2 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-sm font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--skin-muted)] mb-1.5">
              Stop Loss Distance ({spec.unitLabel})
            </label>
            <NumericInput
              min={slMinInput}
              max={slMaxInput}
              step={slStepInput}
              value={slDistanceDisplay}
              onValueChange={(v) =>
                setSlDistanceDisplay(Math.max(slMinInput, v))
              }
              className="w-full px-3 py-2 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-sm font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
            />
          </div>

          <div className="md:border-l md:border-[var(--skin-border)] md:pl-4 font-mono tabular-nums">
            <div className="text-xs font-sans text-[var(--skin-dim)]">Recommended Lots</div>
            <div className="text-xl font-extrabold text-[var(--skin-accent)] mt-1">
              {lotSize.toFixed(2)}{' '}
              <span className="text-xs font-normal text-[var(--skin-muted)]">lots</span>
            </div>
          </div>
          <div className="font-mono tabular-nums">
            <div className="text-xs font-sans text-[var(--skin-dim)]">Max Risk ($)</div>
            <div className="text-xl font-extrabold text-[var(--skin-bear)] mt-1">
              -${riskUsd.toFixed(0)}
            </div>
          </div>
          <div className="font-mono tabular-nums">
            <div className="text-xs font-sans text-[var(--skin-dim)]">TP1 / Full TP Target</div>
            <div className="text-base font-extrabold text-[var(--skin-bull)] mt-1">
              +${tp1Usd.toFixed(0)} / +${tp2Usd.toFixed(0)}
            </div>
          </div>
        </div>
      </section>

      {/* Signal History Table */}
      <section className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[var(--skin-border)]">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center bg-[var(--skin-inset)] border border-[var(--skin-border)] rounded-lg p-0.5 mr-1">
              <button
                type="button"
                onClick={() => setSelectedDay('today')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  selectedDay === 'today'
                    ? 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)]'
                    : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                }`}
              >
                Today · {todayLabel} ({todayCount})
              </button>
              <button
                type="button"
                onClick={() => setSelectedDay('yesterday')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  selectedDay === 'yesterday'
                    ? 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)]'
                    : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                }`}
              >
                Prev Day · {yesterdayLabel} ({yesterdayCount})
              </button>
            </div>

            {(['all', 'BUY', 'SELL', 'WIN', 'LOSS', 'ACTIVE'] as SignalFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab
                    ? 'bg-[var(--skin-accent)] text-[var(--skin-accent-ink)] font-extrabold shadow-[var(--skin-pop-shadow-sm)]'
                    : 'bg-[var(--skin-inset)] text-[var(--skin-muted)] hover:text-[var(--skin-text)] border border-[var(--skin-border)]'
                }`}
              >
                {tab === 'all' ? 'All Signals' : tab}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 bg-[var(--skin-inset)] border border-[var(--skin-border)] rounded-lg px-2 py-1">
              <span className="text-[10.5px] font-display font-extrabold uppercase text-[var(--skin-muted)]">
                Lot:
              </span>
              {([0.01, 0.05, 0.1, 1.0] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeLotSize?.(preset)}
                  className={`px-1.5 py-0.5 text-[11px] font-mono font-bold rounded cursor-pointer ${
                    Math.abs(selectedLotSize - preset) < 0.0005
                      ? 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)] font-extrabold'
                      : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                  }`}
                >
                  {preset.toFixed(2)}
                </button>
              ))}
              <NumericInput
                aria-label="Ledger lot size"
                min={0.01}
                max={100}
                step={0.01}
                value={selectedLotSize}
                onValueChange={(v) => {
                  if (v > 0) onChangeLotSize?.(v);
                }}
                className="w-14 px-1.5 py-0.5 rounded bg-[var(--skin-panel)] border border-[var(--skin-border)] text-[11px] font-mono font-bold text-[var(--skin-text)]"
              />
              <span className="hidden md:inline text-[10.5px] font-mono font-bold text-[var(--skin-accent)] pl-1 border-l border-[var(--skin-border)]">
                {formatLotMoveReference(selectedLotSize, spec, livePrice)}
              </span>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--skin-dim)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter session or price..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs text-[var(--skin-text)] placeholder:text-[var(--skin-dim)] focus:outline-none focus:border-[var(--skin-accent)] w-48"
              />
            </div>
            {onOpenWeeklyMonthly && (
              <button
                type="button"
                onClick={onOpenWeeklyMonthly}
                className="funky-btn-primary flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <CalendarRange className="w-3.5 h-3.5" />
                <span>Weekly / Monthly</span>
              </button>
            )}
            <button
              type="button"
              onClick={exportCsv}
              className="funky-btn-secondary flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--skin-border)] text-[11px] font-semibold text-[var(--skin-dim)] bg-[var(--skin-inset)]">
                <th className="py-3 px-4">Time (IST) · Age</th>
                <th className="py-3 px-3">Signal</th>
                <th className="py-3 px-3">Session</th>
                <th className="py-3 px-3 text-right">Entry</th>
                <th className="py-3 px-3 text-right">Stop Loss</th>
                <th className="py-3 px-3 text-right">TP1</th>
                <th className="py-3 px-3 text-right">Full TP</th>
                <th className="py-3 px-3 text-center">Confluence</th>
                <th className="py-3 px-3">Outcome</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Net Profit ({formatLotSizeLabel(selectedLotSize)} Lot)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--skin-border)]/70 text-xs font-mono tabular-nums">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center font-sans text-[var(--skin-dim)]">
                    No signals match the selected filter.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const signalTs = s.detectedAt ?? s.time;
                  const dateLabel = formatSignalIstDateTime(signalTs, nowMs);
                  const ageLabel = formatSignalRelativeAge(signalTs, nowMs);
                  const isWin = s.outcome.startsWith('WIN');
                  const isLoss = s.outcome === 'LOSS';
                  const engineMeta = getSignalEngineMeta(s);
                  return (
                    <tr
                      key={s.id}
                      onClick={() => onInspectSignal(s)}
                      className="hover:bg-[var(--skin-row-hover)] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-[var(--skin-text)] font-bold">{dateLabel}</div>
                        <div className="text-[10.5px] font-extrabold text-[var(--skin-pop)] mt-0.5">
                          {ageLabel}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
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
                        <div>
                          <span
                            className="font-extrabold"
                            style={{ color: s.side === 'BUY' ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
                          >
                            {s.side}
                          </span>
                          <span className="text-[var(--skin-dim)] font-sans ml-1.5">{s.strength}</span>
                        </div>
                        {s.candlePattern && (
                          <div className="text-[10px] font-bold text-[var(--skin-accent)] mt-0.5">
                            {s.candlePattern.shortLabel}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-sans text-[var(--skin-text-soft)] whitespace-nowrap">
                        {s.session}
                      </td>
                      <td className="py-3 px-3 text-right text-[var(--skin-accent)] font-semibold">
                        {formatPairPrice(s.entry, spec)}
                      </td>
                      <td className="py-3 px-3 text-right text-[var(--skin-bear)]">
                        {formatPairPrice(s.stopLoss, spec)}
                      </td>
                      <td className="py-3 px-3 text-right text-[var(--skin-cyan)]">
                        {formatPairPrice(s.tp1, spec)}
                      </td>
                      <td className="py-3 px-3 text-right text-[var(--skin-bull)]">
                        {formatPairPrice(s.tp2, spec)}
                      </td>
                      <td className="py-3 px-3 text-center text-[var(--skin-text-soft)]">
                        {s.confluenceScore}/8
                      </td>
                      <td
                        className="py-3 px-3 font-sans font-bold whitespace-nowrap"
                        style={{
                          color: isWin
                            ? 'var(--skin-bull)'
                            : isLoss
                            ? 'var(--skin-bear)'
                            : 'var(--skin-accent)',
                        }}
                      >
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
                        <div>
                          {s.exitReasonType === 'MANUAL_CLOSE'
                            ? 'CLOSED'
                            : s.exitReasonType === 'BE_EXIT'
                            ? 'BE EXIT'
                            : s.exitReasonType === 'EMA_EXIT'
                            ? 'EMA EXIT'
                            : s.exitReasonType === 'RSI_EXIT'
                            ? 'RSI EXIT'
                            : s.outcome === 'WIN_TP2' || s.outcome === 'WIN_TP3'
                            ? 'FULL TP'
                            : s.outcome === 'WIN_TP1'
                            ? 'TP1 HIT'
                            : s.outcome === 'LOSS'
                            ? 'SL HIT'
                            : 'ACTIVE'}
                        </div>
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        style={{
                          color: s.pnlPoints >= 0 ? 'var(--skin-bull)' : 'var(--skin-bear)',
                        }}
                      >
                        <div className="font-extrabold">
                          {formatPairDollarMove(s.pnlPoints, selectedLotSize, spec, livePrice)}
                        </div>
                        <div className="text-[10px] font-normal text-[var(--skin-dim)]">
                          {formatPairMove(s.pnlPoints, spec)}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
