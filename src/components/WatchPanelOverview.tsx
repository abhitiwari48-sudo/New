import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  Layers,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  AmbiConfig,
  Candle,
  CoreIndicatorConfig,
  LuxAlgoConfig,
  M1AmbZonaConfig,
  ManualRiskConfig,
  MarketResponse,
  PairSymbol,
  SignalEngineMode,
  TradeSignal,
} from '../types/trading';
import {
  calculateUsdPnl,
  formatUsdPnl,
  getPairSpec,
} from '../config/pairs';
import { computeCoreIndicators } from '../engine/coreIndicators';
import { computeLuxAlgoSuite } from '../engine/luxAlgoEngine';
import { computeM1AmbZonaPivot } from '../engine/m1AmbZonaPivot';
import { computeAmbiEngine } from '../engine/ambiEngine';
import { generateSignalsAndBacktest } from '../engine/signalEngine';
import { fetchDirectBrowserMarket } from '../engine/directMarketFallback';
import { getIstMonthInfo, getIstWeekInfo } from '../utils/periodPerformance';
import { normalizeTimestampMs } from '../utils/timeAgo';
import {
  DEFAULT_TRADING_WINDOW,
  evaluateTradingWindowStatus,
  isTimestampInTradingWindow,
  loadTradingWindow,
  normalizeTradingWindow,
  saveTradingWindow,
  type TradingWindowConfig,
  type TradingWindowStatus,
} from '../utils/tradingWindow';
import {
  THIRTY_DAYS_5M_BARS,
  computeEngineConfigSignature,
  isLockedOutcomeValidForConfig,
} from '../utils/outcomeLockSignature';

export interface WatchEaSummary {
  ok: boolean;
  totalEa: number;
  onlineEa: number;
  enabledEa: number;
  runningEa: number;
  autoTradeEnabled: boolean;
  tradingWindow?: TradingWindowConfig;
  tradingWindowStatus?: TradingWindowStatus;
  updatedAt: number;
}

export interface WatchLockedOutcome {
  outcome: Exclude<TradeSignal['outcome'], 'ACTIVE'>;
  exitReasonType?: TradeSignal['exitReasonType'];
  exitPrice: number;
  exitTime: number;
  pnlPoints: number;
  outcomeReason: string;
  trailingSl?: number;
  trailStage?: number;
  trailLabel?: string;
  rulesVer?: string;
  cfgSig?: string;
}

interface WatchPanelOverviewProps {
  authToken: string;
  pair: PairSymbol;
  lotSize: number;
  engineEnabled: { ark: boolean; amb_zona: boolean; ambi: boolean };
  ambZonaConfig: M1AmbZonaConfig;
  ambiConfig: AmbiConfig;
  coreConfig: CoreIndicatorConfig;
  luxConfig: LuxAlgoConfig;
  manualRisk: ManualRiskConfig;
  emaExitMinBars: 0 | 3 | 5;
  lockedOutcomesMap: Record<string, WatchLockedOutcome>;
  eaSummary: WatchEaSummary | null;
  eaLoading?: boolean;
  onRefreshEa?: () => void;
  onSelectEngine?: (mode: SignalEngineMode) => void;
  activeEngineMode: SignalEngineMode;
  ambiMtfCandles?: Partial<Record<string, Candle[]>>;
}

type PeriodKey = 'day' | 'weekly' | 'monthly';

interface PeriodStats {
  total: number;
  closed: number;
  wins: number;
  losses: number;
  be: number;
  active: number;
  winRate: number;
  netUsd: number;
}

interface EngineRow {
  mode: SignalEngineMode;
  label: string;
  sublabel: string;
  enabled: boolean;
  day: PeriodStats;
  weekly: PeriodStats;
  monthly: PeriodStats;
}

const IST_OFFSET_MS = 330 * 60_000;

function getIstDayKey(ts: number): string {
  const ist = new Date(normalizeTimestampMs(ts) + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function summarizeSignals(
  signals: TradeSignal[],
  lotSize: number,
  spec: ReturnType<typeof getPairSpec>
): PeriodStats {
  let wins = 0;
  let losses = 0;
  let be = 0;
  let active = 0;
  let netUsd = 0;

  for (const s of signals) {
    if (s.outcome === 'ACTIVE') {
      active += 1;
      netUsd += calculateUsdPnl(s.pnlPoints, lotSize, spec);
      continue;
    }
    const isBe = s.exitReasonType === 'BE_EXIT';
    if (isBe) {
      be += 1;
    } else if (s.outcome === 'WIN_TP1' || s.outcome === 'WIN_TP2' || s.outcome === 'WIN_TP3') {
      wins += 1;
    } else {
      losses += 1;
    }
    netUsd += calculateUsdPnl(s.pnlPoints, lotSize, spec);
  }

  const closed = wins + losses + be;
  const winRate = closed > 0 ? Math.round(((wins + be) / closed) * 100) : 0;

  return {
    total: signals.length,
    closed,
    wins,
    losses,
    be,
    active,
    winRate,
    netUsd,
  };
}

function applyLocks(
  sigs: TradeSignal[],
  mode: SignalEngineMode,
  pair: PairSymbol,
  tf: '5m',
  lockedMap: Record<string, WatchLockedOutcome>,
  activeCfgSig: string
): TradeSignal[] {
  const prefix = `${mode}:${pair}:${tf}:`;
  const isArkGold = mode === 'ark' && pair === 'XAUUSD';
  return sigs.map((s) => {
    const locked = lockedMap[`${prefix}${s.id}`];
    if (
      !isLockedOutcomeValidForConfig(locked, activeCfgSig, {
        isArkGold,
        requiredRulesVer: 'ark_manual_v1',
      })
    ) {
      return s;
    }
    if (s.outcome === 'WIN_TP2' && locked.outcome !== 'WIN_TP2') return s;
    if (locked.outcome === 'LOSS' && s.exitReasonType === 'BE_EXIT') return s;
    return {
      ...s,
      outcome: locked.outcome,
      exitReasonType: locked.exitReasonType ?? s.exitReasonType,
      exitPrice: locked.exitPrice,
      exitTime: locked.exitTime,
      pnlPoints: locked.pnlPoints,
      outcomeReason: locked.outcomeReason,
      trailingSl: locked.trailingSl ?? s.trailingSl,
      trailStage: locked.trailStage ?? s.trailStage,
      trailLabel: locked.trailLabel ?? s.trailLabel,
      outcomeLocked: true,
    };
  });
}

function formatCompactUsd(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1000) {
    return `${val >= 0 ? '+' : '-'}$${(abs / 1000).toFixed(2)}k`;
  }
  return formatUsdPnl(val);
}

const WatchPanelOverviewInner: React.FC<WatchPanelOverviewProps> = ({
  authToken,
  pair,
  lotSize,
  engineEnabled,
  ambZonaConfig,
  ambiConfig,
  coreConfig,
  luxConfig,
  manualRisk,
  emaExitMinBars,
  lockedOutcomesMap,
  eaSummary,
  eaLoading = false,
  onRefreshEa,
  onSelectEngine,
  activeEngineMode,
  ambiMtfCandles,
}) => {
  const spec = getPairSpec(pair);
  const [period, setPeriod] = useState<PeriodKey>('day');
  const [candles5m, setCandles5m] = useState<Candle[]>([]);
  const [providerLabel, setProviderLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [tradingWindow, setTradingWindow] = useState<TradingWindowConfig>(() =>
    eaSummary?.tradingWindow
      ? normalizeTradingWindow(eaSummary.tradingWindow)
      : loadTradingWindow()
  );
  const [userEditedWindow, setUserEditedWindow] = useState(false);

  // Sync Admin's MT5 trading window until the viewer overrides locally
  useEffect(() => {
    if (!userEditedWindow && eaSummary?.tradingWindow) {
      setTradingWindow(normalizeTradingWindow(eaSummary.tradingWindow));
    }
  }, [eaSummary?.tradingWindow, userEditedWindow]);

  const updateTradingWindow = (updater: (prev: TradingWindowConfig) => TradingWindowConfig) => {
    setUserEditedWindow(true);
    setTradingWindow((prev) => {
      const next = normalizeTradingWindow(updater(prev));
      saveTradingWindow(next);
      return next;
    });
  };

  const applyIfChanged = useCallback((next: Candle[], nextProvider: string | null) => {
    setCandles5m((prev) => {
      if (
        prev.length === next.length &&
        prev.length > 0 &&
        prev[0].time === next[0].time &&
        prev[prev.length - 1].time === next[next.length - 1].time &&
        prev[prev.length - 1].close === next[next.length - 1].close &&
        prev[prev.length - 1].high === next[next.length - 1].high &&
        prev[prev.length - 1].low === next[next.length - 1].low
      ) {
        return prev;
      }
      return next;
    });
    if (nextProvider) setProviderLabel(nextProvider);
    setLastUpdated(Date.now());
  }, []);

  const loadHistory = useCallback(
    async (_forceRefresh = false) => {
      setLoading(true);
      setFeedError(null);
      try {
        const qs = `symbol=${encodeURIComponent(pair)}&interval=5m&limit=${THIRTY_DAYS_5M_BARS}&realOnly=1`;
        const res = await fetch(`/api/market/candles?${qs}`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as MarketResponse;
          if (Array.isArray(data.candles) && data.candles.length >= 40) {
            applyIfChanged(data.candles, data.source || null);
            return;
          }
        }
        const fallback = await fetchDirectBrowserMarket(
          '5m',
          THIRTY_DAYS_5M_BARS,
          undefined,
          authToken,
          pair
        );
        if (fallback && Array.isArray(fallback.candles) && fallback.candles.length >= 40) {
          applyIfChanged(fallback.candles, fallback.source || null);
          return;
        }
        setFeedError('Real 5m candles temporarily unavailable from trusted feeds.');
      } catch {
        // keep previous candles on transient failure
      } finally {
        setLoading(false);
      }
    },
    [authToken, pair, applyIfChanged]
  );

  useEffect(() => {
    void loadHistory(false);
    const timer = window.setInterval(() => {
      void loadHistory(false);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [loadHistory]);

  const ambiRaw = useMemo<TradeSignal[]>(() => {
    if (candles5m.length < 40) return [];
    return computeAmbiEngine(
      candles5m,
      { ...ambiConfig, useHistLimit: false },
      null,
      pair,
      undefined,
      ambiMtfCandles,
      true
    ).signals;
  }, [candles5m, ambiConfig, pair, ambiMtfCandles]);

  const macdRaw = useMemo<TradeSignal[]>(() => {
    if (candles5m.length < 40) return [];
    return computeM1AmbZonaPivot(
      candles5m,
      ambZonaConfig,
      null,
      pair,
      manualRisk,
      emaExitMinBars,
      undefined,
      '5m'
    ).signals;
  }, [candles5m, ambZonaConfig, pair, manualRisk, emaExitMinBars]);

  const arkRaw = useMemo<TradeSignal[]>(() => {
    if (candles5m.length < 40) return [];
    const arkCore = computeCoreIndicators(candles5m, coreConfig, '5m');
    const arkLux = computeLuxAlgoSuite(candles5m, luxConfig, pair);
    return generateSignalsAndBacktest(
      candles5m,
      arkCore,
      arkLux,
      coreConfig,
      null,
      pair,
      manualRisk,
      emaExitMinBars,
      undefined,
      '5m',
      true
    ).signals;
  }, [candles5m, coreConfig, luxConfig, pair, manualRisk, emaExitMinBars]);

  const rows: EngineRow[] = useMemo(() => {
    const empty: PeriodStats = {
      total: 0,
      closed: 0,
      wins: 0,
      losses: 0,
      be: 0,
      active: 0,
      winRate: 0,
      netUsd: 0,
    };

    if (candles5m.length < 40) {
      return [
        { mode: 'ambi', label: 'AMB', sublabel: '5m', enabled: engineEnabled.ambi, day: empty, weekly: empty, monthly: empty },
        { mode: 'amb_zona', label: 'AMB-2.0', sublabel: '5m', enabled: engineEnabled.amb_zona, day: empty, weekly: empty, monthly: empty },
        { mode: 'ark', label: 'ARK ALGO', sublabel: '5m', enabled: engineEnabled.ark, day: empty, weekly: empty, monthly: empty },
      ];
    }

    const nowMs = Date.now();
    const dayKey = getIstDayKey(nowMs);
    const weekKey = getIstWeekInfo(nowMs).key;
    const monthKey = getIstMonthInfo(nowMs).key;

    const cfgSigs: Record<SignalEngineMode, string> = {
      ambi: computeEngineConfigSignature('ambi', { ambiConfig }),
      amb_zona: computeEngineConfigSignature('amb_zona', {
        ambZonaConfig,
        manualRisk,
        emaExitMinBars,
      }),
      ark: computeEngineConfigSignature('ark', {
        coreConfig,
        luxConfig,
        manualRisk,
        emaExitMinBars,
      }),
    };

    const splitAndSummarize = (rawSigs: TradeSignal[], mode: SignalEngineMode) => {
      const merged = applyLocks(rawSigs, mode, pair, '5m', lockedOutcomesMap, cfgSigs[mode]).filter((s) =>
        isTimestampInTradingWindow(s.time, tradingWindow)
      );
      const daySigs: TradeSignal[] = [];
      const weekSigs: TradeSignal[] = [];
      const monthSigs: TradeSignal[] = [];
      for (const s of merged) {
        if (getIstDayKey(s.time) === dayKey) daySigs.push(s);
        if (getIstWeekInfo(s.time).key === weekKey) weekSigs.push(s);
        if (getIstMonthInfo(s.time).key === monthKey) monthSigs.push(s);
      }
      return {
        day: summarizeSignals(daySigs, lotSize, spec),
        weekly: summarizeSignals(weekSigs, lotSize, spec),
        monthly: summarizeSignals(monthSigs, lotSize, spec),
      };
    };

    return [
      {
        mode: 'ambi',
        label: 'AMB',
        sublabel: '5m',
        enabled: engineEnabled.ambi,
        ...splitAndSummarize(ambiRaw, 'ambi'),
      },
      {
        mode: 'amb_zona',
        label: 'AMB-2.0',
        sublabel: '5m',
        enabled: engineEnabled.amb_zona,
        ...splitAndSummarize(macdRaw, 'amb_zona'),
      },
      {
        mode: 'ark',
        label: 'ARK ALGO',
        sublabel: '5m',
        enabled: engineEnabled.ark,
        ...splitAndSummarize(arkRaw, 'ark'),
      },
    ];
  }, [
    candles5m.length,
    ambiRaw,
    macdRaw,
    arkRaw,
    pair,
    lotSize,
    spec,
    engineEnabled.ambi,
    engineEnabled.amb_zona,
    engineEnabled.ark,
    lockedOutcomesMap,
    tradingWindow,
    ambiConfig,
    ambZonaConfig,
    coreConfig,
    luxConfig,
    manualRisk,
    emaExitMinBars,
  ]);

  const spanDays = useMemo(() => {
    if (candles5m.length < 2) return 0;
    const first = normalizeTimestampMs(candles5m[0].time);
    const last = normalizeTimestampMs(candles5m[candles5m.length - 1].time);
    return Math.max(1, Math.round((last - first) / 86_400_000));
  }, [candles5m]);

  const liveWindowStatus = useMemo(
    () => evaluateTradingWindowStatus(Date.now(), tradingWindow),
    [tradingWindow, lastUpdated]
  );

  const onlineEa = eaSummary?.onlineEa ?? 0;
  const runningEa = eaSummary?.runningEa ?? 0;
  const totalEa = eaSummary?.totalEa ?? 0;
  const eaIsOnline = onlineEa > 0;

  return (
    <section
      aria-label="Watch Panel Performance and EA Status"
      className="px-2.5 sm:px-4 py-2.5 border-b-2 border-[var(--skin-border)] bg-[var(--skin-panel)] space-y-2.5"
    >
      {/* Top Row: Live EA Status Icon Bar + Day / Weekly / Monthly Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Live EA Count & Online Icon Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-inset)]"
            title="Live MT5 EA status (Running = Enabled & Online)"
          >
            <span className="relative inline-flex items-center justify-center">
              <Bot
                className="w-4 h-4 shrink-0"
                style={{ color: eaIsOnline ? 'var(--skin-bull)' : 'var(--skin-muted)' }}
              />
              <span
                className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full border border-[var(--skin-panel)] ${
                  eaIsOnline ? 'bg-[var(--skin-bull)] animate-pulse' : 'bg-[var(--skin-bear)]'
                }`}
              />
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-extrabold tabular-nums text-[var(--skin-text)]">
              {eaIsOnline ? (
                <Wifi className="w-3.5 h-3.5 text-[var(--skin-bull)]" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-[var(--skin-bear)]" />
              )}
              <span style={{ color: eaIsOnline ? 'var(--skin-bull)' : 'var(--skin-bear)' }}>
                {onlineEa}
              </span>
              <span className="text-[var(--skin-muted)]">Online</span>
            </span>
            <span className="text-[var(--skin-border)] font-mono">|</span>
            <span className="font-mono text-[11px] font-extrabold tabular-nums text-[var(--skin-text)]">
              <span style={{ color: runningEa > 0 ? 'var(--skin-pop)' : 'var(--skin-muted)' }}>
                {runningEa}
              </span>
              <span className="text-[var(--skin-muted)]">/{totalEa} Running</span>
            </span>
            {eaSummary && (
              <span
                className="px-1.5 py-0.5 rounded-[2px] font-mono text-[9.5px] font-extrabold uppercase border border-[var(--skin-border)]"
                style={{
                  backgroundColor: eaSummary.autoTradeEnabled ? 'var(--skin-bull)' : 'var(--skin-panel)',
                  color: eaSummary.autoTradeEnabled ? '#FFFFFF' : 'var(--skin-muted)',
                }}
              >
                {eaSummary.autoTradeEnabled ? 'AUTO ON' : 'PAUSED'}
              </span>
            )}
          </div>
        </div>

        {/* Right: Day / Weekly / Monthly Switch + Refresh */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center bg-[var(--skin-inset)] border-2 border-[var(--skin-border)] rounded-[3px] p-0.5">
            {([
              { id: 'day', label: 'Day' },
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' },
            ] as const).map((tab) => {
              const active = period === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPeriod(tab.id)}
                  className={`px-2.5 py-1 rounded-[2px] text-[10.5px] font-display font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))]'
                      : 'text-[var(--skin-text-soft)] hover:text-[var(--skin-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              void loadHistory(true);
              onRefreshEa?.();
            }}
            title="Refresh 3-indicator performance & EA status"
            className="funky-btn-secondary p-1.5 rounded-[3px] cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                loading || eaLoading ? 'animate-spin text-[var(--skin-pop)]' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {feedError && (
        <div className="px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-pop)]/50 bg-[var(--skin-inset)] font-mono text-[10.5px] text-[var(--skin-pop)]">
          {feedError}
        </div>
      )}

      {/* 3 Indicators Side-by-Side Performance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {rows.map((row) => {
          const cur = row[period];
          const isSelected = activeEngineMode === row.mode;
          const netPositive = cur.netUsd >= 0;
          const IconComp = row.mode === 'ark' ? Layers : Activity;

          return (
            <button
              key={row.mode}
              type="button"
              onClick={() => onSelectEngine?.(row.mode)}
              className={`text-left p-2.5 rounded-[4px] border-2 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[var(--skin-pop)] bg-[var(--skin-elevated)]'
                  : 'border-[var(--skin-border)] bg-[var(--skin-inset)] hover:bg-[var(--skin-elevated)]'
              }`}
            >
              {/* Card Header: Indicator Name + Live ON/OFF Badge */}
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <IconComp className="w-3.5 h-3.5 shrink-0 text-[var(--skin-pop)]" />
                  <span className="font-display text-xs font-extrabold uppercase tracking-wide text-[var(--skin-text)] truncate">
                    {row.label}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[var(--skin-muted)]">
                    {row.sublabel}
                  </span>
                </div>
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border border-[var(--skin-border)] font-mono text-[9.5px] font-extrabold uppercase shrink-0"
                  style={{
                    backgroundColor: row.enabled ? 'var(--skin-bull)' : 'var(--skin-panel)',
                    color: row.enabled ? '#FFFFFF' : 'var(--skin-muted)',
                  }}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      row.enabled ? 'bg-white' : 'bg-[var(--skin-muted)]'
                    }`}
                  />
                  {row.enabled ? 'ON' : 'OFF'}
                </span>
              </div>

              {/* Active Period Primary Stats */}
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <div>
                  <div
                    className="font-mono text-base sm:text-lg font-black tabular-nums leading-tight"
                    style={{
                      color:
                        cur.closed === 0 && cur.active === 0
                          ? 'var(--skin-muted)'
                          : netPositive
                          ? 'var(--skin-bull)'
                          : 'var(--skin-bear)',
                    }}
                  >
                    {loading && candles5m.length === 0 ? '...' : formatUsdPnl(cur.netUsd)}
                  </div>
                  <div className="font-mono text-[10px] font-bold text-[var(--skin-muted)] tabular-nums">
                    {cur.total} Trades ·{' '}
                    <span className="text-[var(--skin-bull)]">{cur.wins}W</span> /{' '}
                    <span className="text-[var(--skin-bear)]">{cur.losses}L</span>
                    {cur.be > 0 && (
                      <>
                        {' '}/ <span className="text-[#38BDF8]">{cur.be}BE</span>
                      </>
                    )}
                    {cur.active > 0 && (
                      <>
                        {' '}· <span className="text-[var(--skin-pop)]">{cur.active} Live</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-black tabular-nums text-[var(--skin-text)]">
                    {cur.winRate}%
                  </div>
                  <div className="font-mono text-[9.5px] font-bold uppercase text-[var(--skin-muted)]">
                    Win Rate
                  </div>
                </div>
              </div>

              {/* All Periods Compact Summary Strip (Day · Week · Month) */}
              <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-[var(--skin-border)]/40 font-mono text-[9.5px] tabular-nums">
                {([
                  { key: 'day', tag: 'Day', stats: row.day },
                  { key: 'weekly', tag: 'Wk', stats: row.weekly },
                  { key: 'monthly', tag: 'Mo', stats: row.monthly },
                ] as const).map((item) => {
                  const isAct = period === item.key;
                  return (
                    <div
                      key={item.key}
                      className={`px-1 py-0.5 rounded-[2px] flex items-center justify-between gap-0.5 ${
                        isAct ? 'bg-[var(--skin-panel)] border border-[var(--skin-border)]/60' : ''
                      }`}
                    >
                      <span className="font-bold text-[var(--skin-muted)]">{item.tag}</span>
                      <span
                        className="font-extrabold truncate"
                        style={{
                          color:
                            item.stats.closed === 0 && item.stats.active === 0
                              ? 'var(--skin-muted)'
                              : item.stats.netUsd >= 0
                              ? 'var(--skin-bull)'
                              : 'var(--skin-bear)',
                        }}
                      >
                        {item.stats.closed === 0 && item.stats.active === 0
                          ? '—'
                          : formatCompactUsd(item.stats.netUsd)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </button>
          );
        })}
      </div>

      {/* Manual Time Window (IST) & Session Controls — Below Cards */}
      <div className="rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-inset)] px-2.5 sm:px-3 py-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() =>
                updateTradingWindow((prev) => ({ ...prev, enabled: !prev.enabled }))
              }
              className={`px-2 py-0.5 rounded-[3px] border text-[10px] font-mono font-extrabold uppercase cursor-pointer transition-colors ${
                tradingWindow.enabled
                  ? 'border-[var(--skin-bull)]/60 bg-[var(--skin-bull)]/15 text-[var(--skin-bull)]'
                  : 'border-[var(--skin-border)] bg-[var(--skin-panel)] text-[var(--skin-muted)]'
              }`}
            >
              Time {tradingWindow.enabled ? 'ON' : '24H'}
            </button>
            <label className="inline-flex items-center gap-1 text-[10.5px] font-mono text-[var(--skin-muted)]">
              <span>From</span>
              <input
                type="time"
                value={tradingWindow.startIst}
                disabled={!tradingWindow.enabled}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) updateTradingWindow((prev) => ({ ...prev, startIst: val }));
                }}
                className="px-1.5 py-0.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[var(--skin-text)] text-[10.5px] font-mono font-bold tabular-nums disabled:opacity-45"
              />
            </label>
            <label className="inline-flex items-center gap-1 text-[10.5px] font-mono text-[var(--skin-muted)]">
              <span>To</span>
              <input
                type="time"
                value={tradingWindow.endIst}
                disabled={!tradingWindow.enabled}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) updateTradingWindow((prev) => ({ ...prev, endIst: val }));
                }}
                className="px-1.5 py-0.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[var(--skin-text)] text-[10.5px] font-mono font-bold tabular-nums disabled:opacity-45"
              />
            </label>
            <span className="text-[10px] font-mono text-[var(--skin-muted)]">IST</span>
            <button
              type="button"
              onClick={() =>
                updateTradingWindow((prev) => ({
                  ...prev,
                  enabled: true,
                  startIst: DEFAULT_TRADING_WINDOW.startIst,
                  endIst: DEFAULT_TRADING_WINDOW.endIst,
                }))
              }
              className="px-1.5 py-0.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[10px] font-mono font-bold text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
            >
              06:00–18:30
            </button>
            <button
              type="button"
              onClick={() =>
                updateTradingWindow((prev) => ({
                  ...prev,
                  enabled: false,
                  sessions: { asian: true, london: true, ny: true },
                }))
              }
              className="px-1.5 py-0.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[10px] font-mono font-bold text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
            >
              24H All
            </button>
          </div>

          <div className="flex items-center gap-2 font-mono text-[10px] font-bold">
            {userEditedWindow && eaSummary?.tradingWindow && (
              <button
                type="button"
                onClick={() => {
                  setUserEditedWindow(false);
                  setTradingWindow(normalizeTradingWindow(eaSummary.tradingWindow!));
                }}
                className="text-[var(--skin-pop)] underline cursor-pointer"
              >
                Sync MT5 Time
              </button>
            )}
            <span
              style={{
                color: liveWindowStatus.open ? 'var(--skin-bull)' : 'var(--skin-bear)',
              }}
            >
              {liveWindowStatus.open ? 'WINDOW OPEN' : 'WINDOW CLOSED'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-dashed border-[var(--skin-border)]/60">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-mono font-bold uppercase text-[var(--skin-muted)] mr-0.5">
              Session
            </span>
            {(
              [
                { id: 'asian', label: 'Asian', hint: '05:30–14:30 IST' },
                { id: 'london', label: 'London', hint: '12:30–22:30 IST' },
                { id: 'ny', label: 'New York', hint: '18:30–03:30 IST' },
              ] as const
            ).map((sess) => {
              const on = tradingWindow.sessions[sess.id];
              return (
                <button
                  key={sess.id}
                  type="button"
                  title={sess.hint}
                  onClick={() =>
                    updateTradingWindow((prev) => ({
                      ...prev,
                      sessions: { ...prev.sessions, [sess.id]: !prev.sessions[sess.id] },
                    }))
                  }
                  className={`px-2 py-0.5 rounded-[3px] border text-[10px] font-mono font-bold cursor-pointer transition-colors ${
                    on
                      ? 'border-[var(--skin-pop)]/60 bg-[var(--skin-pop)]/15 text-[var(--skin-pop)]'
                      : 'border-[var(--skin-border)] bg-[var(--skin-panel)] text-[var(--skin-muted)] line-through opacity-70'
                  }`}
                >
                  {sess.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() =>
                updateTradingWindow((prev) => ({
                  ...prev,
                  sessions: { asian: true, london: true, ny: true },
                }))
              }
              className="px-1.5 py-0.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[10px] font-mono text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
            >
              All
            </button>
          </div>

          {eaSummary?.tradingWindow && (
            <span className="font-mono text-[10px] text-[var(--skin-muted)] tabular-nums">
              MT5:{' '}
              {eaSummary.tradingWindow.enabled
                ? `${eaSummary.tradingWindow.startIst}–${eaSummary.tradingWindow.endIst} IST`
                : '24H'}
            </span>
          )}
        </div>
      </div>

      {/* Subtle footer metadata line */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[var(--skin-muted)]">
        <span>
          {spec.label} · 5m · Lot {lotSize.toFixed(2)}
          {providerLabel ? ` · ${providerLabel}` : ''}
          {spanDays > 0 ? ` · History ~${spanDays}d` : ''}
        </span>
        {lastUpdated && (
          <span>
            Updated{' '}
            {new Date(lastUpdated).toLocaleTimeString('en-IN', {
              timeZone: 'Asia/Kolkata',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}{' '}
            IST
          </span>
        )}
      </div>
    </section>
  );
};

export const WatchPanelOverview = React.memo(WatchPanelOverviewInner);
