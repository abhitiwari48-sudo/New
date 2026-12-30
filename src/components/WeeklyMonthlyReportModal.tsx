import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CalendarRange, ChevronRight, RefreshCw, X } from 'lucide-react';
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
  Timeframe,
  TradeSignal,
} from '../types/trading';
import {
  DEFAULT_LOT_SIZE,
  DEFAULT_MANUAL_RISK_CONFIG,
  calculateUsdPnl,
  formatLotMoveReference,
  formatLotSizeLabel,
  formatPairMove,
  formatPairPrice,
  formatUsdPnl,
  getPairSpec,
} from '../config/pairs';
import { computeCoreIndicators } from '../engine/coreIndicators';
import { computeLuxAlgoSuite } from '../engine/luxAlgoEngine';
import { computeM1AmbZonaPivot } from '../engine/m1AmbZonaPivot';
import { computeAmbiEngine, DEFAULT_AMBI_CONFIG } from '../engine/ambiEngine';
import { generateSignalsAndBacktest } from '../engine/signalEngine';
import { fetchDirectBrowserMarket } from '../engine/directMarketFallback';
import { summarizeWeeklyAndMonthlyPerformance } from '../utils/periodPerformance';
import { normalizeTimestampMs } from '../utils/timeAgo';
import {
  DEFAULT_TRADING_WINDOW,
  evaluateTradingWindowStatus,
  isTimestampInTradingWindow,
  loadTradingWindow,
  normalizeTradingWindow,
  saveTradingWindow,
  type TradingWindowConfig,
} from '../utils/tradingWindow';
import {
  THIRTY_DAYS_5M_BARS,
  computeBarCoverageStats,
} from '../utils/outcomeLockSignature';
import type { Mt5StatusPayload } from './Mt5AutoTradeModal';
import { LotSizeStepper } from './LotSizeStepper';

interface WeeklyMonthlyReportModalProps {
  open: boolean;
  onClose: () => void;
  authToken: string | null;
  isViewer?: boolean;
  pair: PairSymbol;
  currentTimeframe: Timeframe;
  currentCandles: Candle[];
  livePrice: number | null;
  lotSize: number;
  onChangeLotSize: (nextLot: number) => void;
  signalEngineMode: SignalEngineMode;
  ambZonaConfig: M1AmbZonaConfig;
  ambiConfig?: AmbiConfig;
  coreConfig: CoreIndicatorConfig;
  luxConfig: LuxAlgoConfig;
  manualRisk?: ManualRiskConfig;
  emaExitMinBars?: number;
  mt5Status?: Mt5StatusPayload | null;
  onMt5StatusChange?: (status: Mt5StatusPayload) => void;
}

type ReportViewMode = 'monthly' | 'weekly';
type ReportRangeId = '1w' | '1m' | '3m' | '6m' | '1y';
type ReportTfOption = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';

const REPORT_TIMEFRAMES: { id: ReportTfOption; label: string; limit: number }[] = [
  { id: '1m', label: '1m', limit: 6000 },
  { id: '5m', label: '5m', limit: THIRTY_DAYS_5M_BARS },
  { id: '15m', label: '15m', limit: 2880 },
  { id: '1h', label: '1h', limit: 2200 },
  { id: '4h', label: '4h', limit: 1200 },
  { id: '1d', label: '1d', limit: 365 },
];

const REPORT_RANGES: { id: ReportRangeId; label: string; days: number }[] = [
  { id: '1w', label: '1W', days: 7 },
  { id: '1m', label: '1M', days: 30 },
  { id: '3m', label: '3M', days: 90 },
  { id: '6m', label: '6M', days: 180 },
  { id: '1y', label: '1Y', days: 366 },
];

type TradeFilterMode = 'all' | 'wins' | 'losses';

function formatIstDateKey(ts: number): { key: string; label: string } {
  const ms = normalizeTimestampMs(ts);
  const d = new Date(ms);
  const key = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const label = d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return { key, label };
}

function formatIstTime(ts: number): string {
  const ms = normalizeTimestampMs(ts);
  return new Date(ms).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDuration(startTs: number, endTs: number | null): string | null {
  if (endTs == null) return null;
  const diffMin = Math.max(0, Math.round((normalizeTimestampMs(endTs) - normalizeTimestampMs(startTs)) / 60_000));
  if (diffMin < 60) return `${diffMin}m`;
  const days = Math.floor(diffMin / 1440);
  const hrs = Math.floor((diffMin % 1440) / 60);
  const mins = diffMin % 60;
  if (days > 0) return hrs > 0 ? `${days}d ${hrs}h` : `${days}d`;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function getOutcomeBadge(sig: TradeSignal): { label: string; tone: 'win' | 'loss' | 'live' } {
  if (sig.outcome === 'ACTIVE') return { label: 'LIVE', tone: 'live' };
  if (sig.exitReasonType === 'EMA_EXIT') return { label: 'EMA EXIT', tone: sig.pnlPoints >= 0 ? 'win' : 'loss' };
  if (sig.exitReasonType === 'RSI_EXIT') return { label: 'RSI EXIT', tone: sig.pnlPoints >= 0 ? 'win' : 'loss' };
  if (sig.exitReasonType === 'BE_EXIT') return { label: 'BE EXIT', tone: 'win' };
  if (sig.exitReasonType === 'MANUAL_CLOSE') return { label: 'CLOSED', tone: sig.pnlPoints >= 0 ? 'win' : 'loss' };
  if (sig.outcome === 'WIN_TP3') return { label: 'TP3', tone: 'win' };
  if (sig.outcome === 'WIN_TP2') return { label: 'TP2', tone: 'win' };
  if (sig.outcome === 'WIN_TP1') return { label: 'TP1', tone: 'win' };
  return { label: 'SL', tone: 'loss' };
}

function isWinOutcome(sig: TradeSignal): boolean {
  return sig.outcome === 'WIN_TP1' || sig.outcome === 'WIN_TP2' || sig.outcome === 'WIN_TP3';
}

export const WeeklyMonthlyReportModal: React.FC<WeeklyMonthlyReportModalProps> = ({
  open,
  onClose,
  authToken,
  isViewer = false,
  pair,
  currentTimeframe,
  currentCandles,
  livePrice,
  lotSize = DEFAULT_LOT_SIZE,
  onChangeLotSize,
  signalEngineMode,
  ambZonaConfig,
  ambiConfig,
  coreConfig,
  luxConfig,
  manualRisk = DEFAULT_MANUAL_RISK_CONFIG,
  emaExitMinBars = 3,
  mt5Status = null,
  onMt5StatusChange,
}) => {
  const spec = getPairSpec(pair);
  const [reportMode, setReportMode] = useState<SignalEngineMode>(signalEngineMode);
  const [viewMode, setViewMode] = useState<ReportViewMode>('monthly');
  const [selectedTf, setSelectedTf] = useState<ReportTfOption>(() => {
    try {
      const saved = localStorage.getItem('ark_report_tf_v1') as ReportTfOption | null;
      if (saved && REPORT_TIMEFRAMES.some((t) => t.id === saved)) return saved;
    } catch {
      // ignore
    }
    return '5m';
  });
  const [selectedRange, setSelectedRange] = useState<ReportRangeId>('1m');
  const [fetchedCandles, setFetchedCandles] = useState<Candle[] | null>(null);
  const [dataProviderLabel, setDataProviderLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [selectedBucketKey, setSelectedBucketKey] = useState<string | null>(null);
  const [tradeFilter, setTradeFilter] = useState<TradeFilterMode>('all');
  const [tradingWindow, setTradingWindow] = useState<TradingWindowConfig>(() => loadTradingWindow());
  const [mt5SaveState, setMt5SaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [mt5SaveMsg, setMt5SaveMsg] = useState<string | null>(null);
  const signalCacheRef = useRef<Map<string, TradeSignal[]>>(new Map());
  const wasOpenRef = useRef(false);
  const prevReloadNonceRef = useRef(0);

  const handleSelectTf = (tf: ReportTfOption) => {
    setSelectedTf(tf);
    try {
      localStorage.setItem('ark_report_tf_v1', tf);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setReportMode(signalEngineMode);
      if (mt5Status?.config?.tradingWindow) {
        const synced = normalizeTradingWindow(mt5Status.config.tradingWindow);
        setTradingWindow(synced);
        saveTradingWindow(synced);
      }
      setMt5SaveState('idle');
      setMt5SaveMsg(null);
    }
    wasOpenRef.current = open;
  }, [open, signalEngineMode, mt5Status?.config?.tradingWindow]);

  useEffect(() => {
    signalCacheRef.current.clear();
  }, [reloadNonce, pair]);

  useEffect(() => {
    setSelectedBucketKey(null);
    setTradeFilter('all');
  }, [reportMode, viewMode, selectedTf, selectedRange, pair, open]);

  const updateTradingWindow = (updater: (prev: TradingWindowConfig) => TradingWindowConfig) => {
    setTradingWindow((prev) => {
      const next = normalizeTradingWindow(updater(prev));
      saveTradingWindow(next);
      return next;
    });
    if (mt5SaveState === 'saved' || mt5SaveState === 'error') {
      setMt5SaveState('idle');
      setMt5SaveMsg(null);
    }
  };

  const handleSaveWindowToMt5 = async () => {
    if (isViewer || !authToken) return;
    setMt5SaveState('saving');
    setMt5SaveMsg(null);
    try {
      const res = await fetch('/api/mt5/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ tradingWindow }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setMt5SaveState('error');
        setMt5SaveMsg(data?.error || 'Could not save to MT5.');
        return;
      }
      if (onMt5StatusChange) onMt5StatusChange(data as Mt5StatusPayload);
      setMt5SaveState('saved');
      setMt5SaveMsg(
        tradingWindow.enabled
          ? `MT5 synced: ${tradingWindow.startIst}–${tradingWindow.endIst} IST`
          : 'MT5 synced: 24H window'
      );
    } catch {
      setMt5SaveState('error');
      setMt5SaveMsg('Network error saving to MT5.');
    }
  };

  const currentCandlesRef = React.useRef<Candle[]>(currentCandles);
  currentCandlesRef.current = currentCandles;

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;

    const tfDef = REPORT_TIMEFRAMES.find((t) => t.id === selectedTf) ?? REPORT_TIMEFRAMES[1];
    const targetInterval: Timeframe = tfDef.id;
    const targetLimit = tfDef.limit;
    prevReloadNonceRef.current = reloadNonce;

    let cancelled = false;
    setLoading(true);
    setFetchError(null);

    const loadHistory = async () => {
      try {
        if (authToken) {
          const res = await fetch(
            `/api/market/candles?symbol=${encodeURIComponent(pair)}&interval=${encodeURIComponent(
              targetInterval
            )}&limit=${targetLimit}&realOnly=1`,
            { headers: { Authorization: `Bearer ${authToken}` } }
          );
          if (res.ok) {
            const data = (await res.json()) as MarketResponse;
            if (!cancelled && Array.isArray(data.candles) && data.candles.length >= 30) {
              setFetchedCandles(data.candles);
              setDataProviderLabel(data.source || null);
              setLoading(false);
              return;
            }
          }
        }

        const fallback = await fetchDirectBrowserMarket(
          targetInterval,
          targetLimit,
          undefined,
          authToken,
          pair
        );
        if (!cancelled && fallback && fallback.candles.length >= 30) {
          setFetchedCandles(fallback.candles);
          setDataProviderLabel(fallback.source || null);
          setLoading(false);
          return;
        }
        if (!cancelled) {
          setFetchedCandles(currentCandlesRef.current);
          setDataProviderLabel(null);
          setFetchError('Could not load extended real candles; showing loaded chart candles.');
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setFetchedCandles(currentCandlesRef.current);
          setDataProviderLabel(null);
          setFetchError('Network error while loading extended real history.');
          setLoading(false);
        }
      }
    };

    void loadHistory();
    return () => {
      cancelled = true;
    };
  }, [open, selectedTf, pair, authToken, reloadNonce]);

  const effectiveTf: Timeframe = selectedTf;

  const activeCandles = useMemo(() => {
    const base = fetchedCandles && fetchedCandles.length > 0 ? fetchedCandles : currentCandles;
    if (effectiveTf !== currentTimeframe || currentCandles.length === 0) return base;
    if (base === currentCandles || base.length <= currentCandles.length) return currentCandles;
    const byTime = new Map<number, Candle>();
    for (const c of base) byTime.set(c.time, c);
    for (const c of currentCandles) byTime.set(c.time, c);
    return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
  }, [effectiveTf, currentTimeframe, fetchedCandles, currentCandles]);

  const activeCandleSignature = useMemo(() => {
    const len = activeCandles.length;
    if (len === 0) return '0';
    const first = activeCandles[0];
    const last = activeCandles[len - 1];
    return `${len}:${first.time}:${last.time}:${last.close}`;
  }, [activeCandles]);

  const configSignature = useMemo(() => {
    if (reportMode === 'ambi') {
      return JSON.stringify(ambiConfig ?? DEFAULT_AMBI_CONFIG);
    }
    if (reportMode === 'amb_zona') {
      return `${JSON.stringify(ambZonaConfig)}|${JSON.stringify(manualRisk)}|${emaExitMinBars}`;
    }
    return `${JSON.stringify(coreConfig)}|${JSON.stringify(luxConfig)}|${JSON.stringify(manualRisk)}|${emaExitMinBars}`;
  }, [reportMode, ambiConfig, ambZonaConfig, coreConfig, luxConfig, manualRisk, emaExitMinBars]);

  const computedSignals = useMemo<TradeSignal[]>(() => {
    if (!open || activeCandles.length < 30) return [];
    const cacheKey = `${reportMode}|${effectiveTf}|${pair}|${activeCandleSignature}|${configSignature}`;
    const cached = signalCacheRef.current.get(cacheKey);
    if (cached) return cached;

    let computed: TradeSignal[];
    if (reportMode === 'ambi') {
      const fullRangeAmbiConfig: AmbiConfig = {
        ...(ambiConfig ?? DEFAULT_AMBI_CONFIG),
        useHistLimit: false,
      };
      computed = computeAmbiEngine(
        activeCandles,
        fullRangeAmbiConfig,
        null,
        pair,
        undefined,
        undefined,
        true
      ).signals;
    } else if (reportMode === 'amb_zona') {
      computed = computeM1AmbZonaPivot(
        activeCandles,
        ambZonaConfig,
        null,
        pair,
        manualRisk,
        emaExitMinBars,
        undefined,
        effectiveTf
      ).signals;
    } else {
      const core = computeCoreIndicators(activeCandles, coreConfig, effectiveTf);
      const lux = computeLuxAlgoSuite(activeCandles, luxConfig, pair);
      computed = generateSignalsAndBacktest(
        activeCandles,
        core,
        lux,
        coreConfig,
        null,
        pair,
        manualRisk,
        emaExitMinBars,
        undefined,
        effectiveTf,
        true
      ).signals;
    }

    if (signalCacheRef.current.size > 18) {
      const oldestKey = signalCacheRef.current.keys().next().value;
      if (oldestKey) signalCacheRef.current.delete(oldestKey);
    }
    signalCacheRef.current.set(cacheKey, computed);
    return computed;
  }, [
    open,
    activeCandles,
    activeCandleSignature,
    configSignature,
    reportMode,
    ambZonaConfig,
    ambiConfig,
    coreConfig,
    luxConfig,
    pair,
    manualRisk,
    emaExitMinBars,
    effectiveTf,
  ]);

  const rangeDays = useMemo(
    () => REPORT_RANGES.find((r) => r.id === selectedRange)?.days ?? 366,
    [selectedRange]
  );

  const windowFilteredSignals = useMemo(() => {
    const cutoffMs =
      activeCandles.length > 0
        ? normalizeTimestampMs(activeCandles[activeCandles.length - 1].time) -
          rangeDays * 86_400_000
        : 0;
    return computedSignals.filter((sig) => {
      if (cutoffMs > 0 && normalizeTimestampMs(sig.time) < cutoffMs) return false;
      return isTimestampInTradingWindow(sig.time, tradingWindow);
    });
  }, [computedSignals, activeCandles, rangeDays, tradingWindow]);

  const report = useMemo(
    () => summarizeWeeklyAndMonthlyPerformance(windowFilteredSignals, lotSize, spec, livePrice),
    [windowFilteredSignals, lotSize, spec, livePrice]
  );

  const liveWindowStatus = useMemo(
    () => evaluateTradingWindowStatus(Date.now(), tradingWindow),
    [tradingWindow, open]
  );

  if (!open) return null;

  const rows = viewMode === 'monthly' ? report.monthly : report.weekly;
  const selectedBucket = selectedBucketKey
    ? rows.find((r) => r.key === selectedBucketKey) ?? null
    : null;
  const maxAbsUsd = Math.max(
    1,
    ...rows.map((r) => Math.abs(r.netUsd))
  );
  const engineLabel =
    reportMode === 'ambi'
      ? 'AMB'
      : reportMode === 'amb_zona'
      ? 'AMB-2.0'
      : 'ARK ALGO';

  const dateSpanLabel = (() => {
    if (activeCandles.length < 2) return '—';
    const first = new Date(activeCandles[0].time < 1e11 ? activeCandles[0].time * 1000 : activeCandles[0].time);
    const last = new Date(
      activeCandles[activeCandles.length - 1].time < 1e11
        ? activeCandles[activeCandles.length - 1].time * 1000
        : activeCandles[activeCandles.length - 1].time
    );
    const fmt = (d: Date) =>
      d.toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    return `${fmt(first)} – ${fmt(last)}`;
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/75">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${spec.label} Weekly and Monthly Performance Report`}
        className="relative z-10 w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[92vh] bg-[var(--skin-panel)] border-0 sm:border border-[var(--skin-border-strong)] rounded-none sm:rounded-xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="h-[3px] w-full funky-accent-bar shrink-0" />

        {/* Single-Line Compact Modal Header */}
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-[var(--skin-border)] flex items-center justify-between gap-2 bg-[var(--skin-panel)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <CalendarRange className="w-4 h-4 sm:w-5 sm:h-5 text-[var(--skin-pop)] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-display font-extrabold text-[var(--skin-text)] truncate">
                {spec.label} Weekly &amp; Monthly Report
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[var(--skin-muted)] truncate">
                <span className="shrink-0">{engineLabel}</span>
                {dataProviderLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0 font-semibold text-[var(--skin-pop)]">
                      {dataProviderLabel}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums truncate">{dateSpanLabel}</span>
                {activeCandles.length >= 2 && (() => {
                  const cov = computeBarCoverageStats(activeCandles);
                  return (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0 font-mono tabular-nums text-[var(--skin-text)]">
                        {cov.spanDays}d ({cov.barCount.toLocaleString()} bars)
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              disabled={loading}
              aria-label="Refresh weekly and monthly report"
              className="p-1.5 sm:p-2 rounded-lg border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[var(--skin-pop)]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Weekly and Monthly report"
              className="p-1.5 sm:p-2 rounded-lg text-[var(--skin-muted)] hover:text-[var(--skin-text)] hover:bg-[var(--skin-elevated)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unified Scrollable Body — gives maximum reading space on mobile */}
        <div className="flex-1 overflow-y-auto overscroll-contain min-h-0 flex flex-col">
        {!selectedBucket && (
          <>
        {/* Compact Toolbar: 3-Indicator Switcher + Monthly/Weekly Switch + History Range + Lot Size */}
        <div className="px-3.5 sm:px-5 py-2.5 border-b border-[var(--skin-border)] bg-[var(--skin-inset)] space-y-2 shrink-0">
          {/* 3-Indicator Segmented Toggle (both Admin & Watch Only) */}
          <div
            role="tablist"
            aria-label="Select indicator report"
            className="grid grid-cols-3 gap-1 bg-[var(--skin-panel)] border border-[var(--skin-border)] rounded-lg p-0.5"
          >
            {([
              { id: 'ambi', label: 'AMB' },
              { id: 'amb_zona', label: 'AMB-2.0' },
              { id: 'ark', label: 'ARK ALGO' },
            ] as const).map((item) => {
              const active = reportMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setReportMode(item.id)}
                  className={`py-1.5 px-2 rounded-md text-[11.5px] sm:text-xs font-display font-extrabold tracking-wide whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--skin-accent)] text-[var(--skin-accent-ink)] shadow-xs'
                      : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)] hover:bg-[var(--skin-elevated)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Monthly vs Weekly Segmented Switch */}
            <div className="inline-flex items-center bg-[var(--skin-panel)] border border-[var(--skin-border)] rounded-lg p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('monthly')}
                className={`px-2.5 sm:px-3 py-1 rounded-md text-[11.5px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  viewMode === 'monthly'
                    ? 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)]'
                    : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                }`}
              >
                Monthly ({report.monthly.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('weekly')}
                className={`px-2.5 sm:px-3 py-1 rounded-md text-[11.5px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  viewMode === 'weekly'
                    ? 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)]'
                    : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                }`}
              >
                Weekly ({report.weekly.length})
              </button>
            </div>

            {/* Compact Manual Lot Size Stepper */}
            <LotSizeStepper
              value={lotSize}
              onChange={onChangeLotSize}
              ariaLabel="Report lot size"
              referenceLabel={formatLotMoveReference(lotSize, spec, livePrice)}
            />
          </div>

          {/* Independent Timeframe + Range Selector (selected TF applies to ALL ranges: 1W/1M/3M/6M/1Y) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-0.5 bg-[var(--skin-panel)] border border-[var(--skin-border)] rounded-lg p-0.5 overflow-x-auto">
              {REPORT_TIMEFRAMES.map((tf) => {
                const active = selectedTf === tf.id;
                return (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => handleSelectTf(tf.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-mono font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--skin-accent)] text-[var(--skin-accent-ink)]'
                        : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                    }`}
                  >
                    {tf.label}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-0.5 bg-[var(--skin-panel)] border border-[var(--skin-border)] rounded-lg p-0.5 overflow-x-auto">
              {REPORT_RANGES.map((rng) => {
                const active = selectedRange === rng.id;
                return (
                  <button
                    key={rng.id}
                    type="button"
                    onClick={() => setSelectedRange(rng.id)}
                    className={`px-2 py-1 rounded-md text-[11px] sm:text-xs font-mono font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)]'
                        : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                    }`}
                  >
                    {rng.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Manual Trading Time Window (IST) & Session Filter — Below Toolbar */}
          <div className="rounded-lg border border-[var(--skin-border)] bg-[var(--skin-panel)] px-2.5 sm:px-3 py-2 space-y-2">
            {/* Row 1: Manual Time Range (IST) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateTradingWindow((prev) => ({ ...prev, enabled: !prev.enabled }))
                  }
                  className={`px-2 py-1 rounded text-[10.5px] font-mono font-extrabold uppercase tracking-wide border cursor-pointer transition-colors ${
                    tradingWindow.enabled
                      ? 'border-[var(--skin-bull)]/50 bg-[var(--skin-bull)]/15 text-[var(--skin-bull)]'
                      : 'border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)]'
                  }`}
                >
                  Time {tradingWindow.enabled ? 'ON' : '24H'}
                </button>
                <label className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--skin-muted)]">
                  <span>From</span>
                  <input
                    type="time"
                    value={tradingWindow.startIst}
                    disabled={!tradingWindow.enabled}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val) updateTradingWindow((prev) => ({ ...prev, startIst: val }));
                    }}
                    className="px-1.5 py-0.5 rounded border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] text-[11px] font-mono font-bold tabular-nums disabled:opacity-45"
                  />
                </label>
                <label className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--skin-muted)]">
                  <span>To</span>
                  <input
                    type="time"
                    value={tradingWindow.endIst}
                    disabled={!tradingWindow.enabled}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val) updateTradingWindow((prev) => ({ ...prev, endIst: val }));
                    }}
                    className="px-1.5 py-0.5 rounded border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] text-[11px] font-mono font-bold tabular-nums disabled:opacity-45"
                  />
                </label>
                <span className="text-[10.5px] font-mono text-[var(--skin-dim)]">IST</span>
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
                  className="px-1.5 py-0.5 rounded border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[10px] font-mono font-bold text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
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
                  className="px-1.5 py-0.5 rounded border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[10px] font-mono font-bold text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
                >
                  24H All
                </button>
              </div>

              <div className="flex items-center gap-2 text-[10.5px] font-mono tabular-nums">
                <span className="text-[var(--skin-muted)]">
                  Trades: <strong className="text-[var(--skin-text)]">{windowFilteredSignals.length}</strong>/{computedSignals.length}
                </span>
                <span
                  className="font-bold"
                  style={{
                    color: liveWindowStatus.open ? 'var(--skin-bull)' : 'var(--skin-bear)',
                  }}
                >
                  {liveWindowStatus.open ? 'WINDOW OPEN' : 'WINDOW CLOSED'}
                </span>
              </div>
            </div>

            {/* Row 2: Manual Sessions Toggle + Save to MT5 */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-dashed border-[var(--skin-border)]/70">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10.5px] font-sans font-bold text-[var(--skin-dim)] uppercase tracking-wider mr-0.5">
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
                      className={`px-2 py-0.5 rounded border text-[10.5px] font-mono font-bold cursor-pointer transition-colors ${
                        on
                          ? 'border-[var(--skin-pop)]/60 bg-[var(--skin-pop)]/15 text-[var(--skin-pop)]'
                          : 'border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-dim)] line-through'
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
                  className="px-1.5 py-0.5 rounded border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[10px] font-mono text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
                >
                  All
                </button>
              </div>

              {!isViewer && authToken && (
                <div className="flex items-center gap-2">
                  {mt5SaveMsg && (
                    <span
                      className="text-[10.5px] font-mono font-bold"
                      style={{
                        color: mt5SaveState === 'error' ? 'var(--skin-bear)' : 'var(--skin-bull)',
                      }}
                    >
                      {mt5SaveMsg}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSaveWindowToMt5()}
                    disabled={mt5SaveState === 'saving'}
                    className="px-2.5 py-1 rounded-md bg-[var(--skin-accent)] text-[var(--skin-accent-ink)] text-[10.5px] font-display font-extrabold tracking-wide cursor-pointer disabled:opacity-50"
                  >
                    {mt5SaveState === 'saving' ? 'Saving...' : 'Save to MT5'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Compact Overall Period Summary KPI Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-5 divide-x divide-y sm:divide-y-0 divide-[var(--skin-border)] border-b border-[var(--skin-border)] bg-[var(--skin-panel)] font-mono tabular-nums shrink-0">
          <div className="px-3 py-2 sm:px-4 sm:py-3">
            <div className="text-[10px] sm:text-[11px] font-sans text-[var(--skin-dim)]">Trades</div>
            <div className="text-sm sm:text-lg font-extrabold text-[var(--skin-text)]">
              {report.overall.totalTrades}
            </div>
            <div className="text-[10px] sm:text-[11px] font-sans text-[var(--skin-muted)]">
              {report.overall.monthsCovered}m · {report.overall.weeksCovered}w
            </div>
          </div>

          <div className="px-3 py-2 sm:px-4 sm:py-3">
            <div className="text-[10px] sm:text-[11px] font-sans text-[var(--skin-dim)]">TP / SL</div>
            <div className="text-sm sm:text-lg font-extrabold">
              <span className="text-[var(--skin-bull)]">{report.overall.wins}</span>
              <span className="text-[var(--skin-dim)]">/</span>
              <span className="text-[var(--skin-bear)]">{report.overall.losses}</span>
            </div>
            <div className="text-[10px] sm:text-[11px] text-[var(--skin-muted)]">
              Full {report.overall.tp2 + report.overall.tp3}
            </div>
          </div>

          <div className="px-3 py-2 sm:px-4 sm:py-3">
            <div className="text-[10px] sm:text-[11px] font-sans text-[var(--skin-dim)]">Win Rate</div>
            <div
              className="text-sm sm:text-lg font-extrabold"
              style={{
                color: report.overall.winRate >= 65 ? 'var(--skin-bull)' : 'var(--skin-accent)',
              }}
            >
              {report.overall.closedTrades > 0 ? `${report.overall.winRate.toFixed(1)}%` : '—'}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[var(--skin-muted)]">
              PF {report.overall.profitFactor.toFixed(2)}
            </div>
          </div>

          <div className="px-3 py-2 sm:px-4 sm:py-3">
            <div className="text-[10px] sm:text-[11px] font-sans text-[var(--skin-dim)]">
              {viewMode === 'monthly' ? 'Profit Mo' : 'Profit Wk'}
            </div>
            <div className="text-sm sm:text-lg font-extrabold text-[var(--skin-accent)]">
              {viewMode === 'monthly'
                ? `${report.overall.profitableMonths}/${report.overall.monthsCovered}`
                : `${report.overall.profitableWeeks}/${report.overall.weeksCovered}`}
            </div>
            <div className="text-[10px] sm:text-[11px] font-sans text-[var(--skin-muted)]">Positive</div>
          </div>

          <div className="px-3 py-2 sm:px-4 sm:py-3 col-span-2 sm:col-span-1">
            <div className="text-[10px] sm:text-[11px] font-sans text-[var(--skin-dim)]">
              Return ({formatLotSizeLabel(lotSize)} Lot)
            </div>
            <div
              className="text-sm sm:text-lg font-extrabold"
              style={{
                color: report.overall.netUsd >= 0 ? 'var(--skin-bull)' : 'var(--skin-bear)',
              }}
            >
              {formatUsdPnl(report.overall.netUsd, true)}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[var(--skin-muted)]">
              {formatPairMove(report.overall.netPoints, spec)}
            </div>
          </div>
        </div>
          </>
        )}

        {fetchError && (
          <div className="px-3.5 sm:px-5 py-2 border-b border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs text-[var(--skin-pop)] font-medium shrink-0">
            {fetchError}
          </div>
        )}

        {/* Monthly / Weekly Breakdown or Selected Period Trade Ledger */}
        <div className="flex-1 min-h-0">
          {loading ? (
            <div className="p-4 sm:p-5 space-y-2.5 animate-pulse">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-12 rounded bg-[var(--skin-inset)] border border-[var(--skin-border)]"
                />
              ))}
            </div>
          ) : selectedBucket ? (
            (() => {
              const filteredSignals = selectedBucket.signals.filter((s) => {
                if (tradeFilter === 'wins') return isWinOutcome(s);
                if (tradeFilter === 'losses') return s.outcome === 'LOSS';
                return true;
              });

              const groupedByDate: {
                dateKey: string;
                dateLabel: string;
                signals: TradeSignal[];
                dayNetUsd: number;
                dayWins: number;
                dayLosses: number;
              }[] = [];

              const groupMap = new Map<string, (typeof groupedByDate)[number]>();
              for (const sig of filteredSignals) {
                const { key: dateKey, label: dateLabel } = formatIstDateKey(sig.time);
                const pnlUsd = calculateUsdPnl(sig.pnlPoints, lotSize, spec, livePrice);
                let grp = groupMap.get(dateKey);
                if (!grp) {
                  grp = {
                    dateKey,
                    dateLabel,
                    signals: [],
                    dayNetUsd: 0,
                    dayWins: 0,
                    dayLosses: 0,
                  };
                  groupMap.set(dateKey, grp);
                  groupedByDate.push(grp);
                }
                grp.signals.push(sig);
                grp.dayNetUsd += pnlUsd;
                if (isWinOutcome(sig)) grp.dayWins += 1;
                else if (sig.outcome === 'LOSS') grp.dayLosses += 1;
              }

              const bucketPos = selectedBucket.netUsd >= 0;

              return (
                <div className="flex flex-col">
                  {/* Sticky Compact Drill-Down Header */}
                  <div className="sticky top-0 z-10 px-3.5 sm:px-5 py-2.5 bg-[var(--skin-inset)] border-b border-[var(--skin-border)] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBucketKey(null);
                            setTradeFilter('all');
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--skin-border)] bg-[var(--skin-panel)] text-xs font-bold text-[var(--skin-text)] hover:bg-[var(--skin-elevated)] cursor-pointer shrink-0"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>{viewMode === 'monthly' ? 'Months' : 'Weeks'}</span>
                        </button>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-display font-extrabold text-[var(--skin-text)] truncate">
                            {selectedBucket.label}
                          </div>
                          <div className="text-[10.5px] font-mono tabular-nums text-[var(--skin-muted)]">
                            {selectedBucket.totalTrades} trades ·{' '}
                            <span className="text-[var(--skin-bull)] font-bold">{selectedBucket.wins}W</span>/
                            <span className="text-[var(--skin-bear)] font-bold">{selectedBucket.losses}L</span>
                          </div>
                        </div>
                      </div>
                      <div
                        className="text-sm sm:text-base font-mono font-extrabold tabular-nums shrink-0"
                        style={{ color: bucketPos ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
                      >
                        {formatUsdPnl(selectedBucket.netUsd, true)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center bg-[var(--skin-panel)] border border-[var(--skin-border)] rounded-md p-0.5 text-[10.5px] font-bold">
                        {(
                          [
                            { id: 'all', label: `All (${selectedBucket.totalTrades})` },
                            { id: 'wins', label: `TP (${selectedBucket.wins})` },
                            { id: 'losses', label: `SL (${selectedBucket.losses})` },
                          ] as const
                        ).map((chip) => (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => setTradeFilter(chip.id)}
                            className={`px-2 py-0.5 rounded whitespace-nowrap cursor-pointer transition-colors ${
                              tradeFilter === chip.id
                                ? 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)]'
                                : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                            }`}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>

                      <LotSizeStepper
                        value={lotSize}
                        onChange={onChangeLotSize}
                        ariaLabel="Drill-down lot size"
                      />
                    </div>
                  </div>

                  {/* Date-Grouped Trade Cards */}
                  {groupedByDate.length === 0 ? (
                    <div className="px-6 py-10 text-center text-xs text-[var(--skin-muted)]">
                      No matching trades in this filter.
                    </div>
                  ) : (
                    <div className="p-3 sm:p-5 space-y-4">
                      {groupedByDate.map((grp) => {
                        const dayPos = grp.dayNetUsd >= 0;
                        return (
                          <div
                            key={grp.dateKey}
                            className="rounded-lg border border-[var(--skin-border)] bg-[var(--skin-panel)] overflow-hidden"
                          >
                            <div className="px-3.5 py-2 bg-[var(--skin-inset)] border-b border-[var(--skin-border)] flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xs font-display font-extrabold text-[var(--skin-text)]">
                                  {grp.dateLabel}
                                </span>
                                <span className="text-[11px] font-mono text-[var(--skin-muted)]">
                                  {grp.signals.length} trade{grp.signals.length > 1 ? 's' : ''}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-xs font-mono tabular-nums font-bold shrink-0">
                                <span className="text-[10.5px] text-[var(--skin-muted)]">
                                  <span className="text-[var(--skin-bull)]">{grp.dayWins}W</span>/
                                  <span className="text-[var(--skin-bear)]">{grp.dayLosses}L</span>
                                </span>
                                <span style={{ color: dayPos ? 'var(--skin-bull)' : 'var(--skin-bear)' }}>
                                  {formatUsdPnl(grp.dayNetUsd, true)}
                                </span>
                              </div>
                            </div>

                            <div className="divide-y divide-[var(--skin-border)]/70">
                              {grp.signals.map((sig) => {
                                const badge = getOutcomeBadge(sig);
                                const pnlUsd = calculateUsdPnl(sig.pnlPoints, lotSize, spec, livePrice);
                                const pnlPos = pnlUsd >= 0;
                                const isBuy = sig.side === 'BUY';
                                const duration = formatDuration(sig.time, sig.exitTime);
                                const startTimeIst = formatIstTime(sig.time);
                                const exitTimeIst = sig.exitTime != null ? formatIstTime(sig.exitTime) : null;

                                return (
                                  <div key={sig.id} className="px-3.5 py-3 space-y-2 hover:bg-[var(--skin-row-hover)] transition-colors">
                                    {/* Row 1: Side + Outcome + Time + P&L */}
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div className="space-y-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span
                                            className={`px-2 py-0.5 rounded text-[10.5px] font-mono font-extrabold tracking-wide ${
                                              isBuy
                                                ? 'bg-[var(--skin-bull)]/15 text-[var(--skin-bull)] border border-[var(--skin-bull)]/40'
                                                : 'bg-[var(--skin-bear)]/15 text-[var(--skin-bear)] border border-[var(--skin-bear)]/40'
                                            }`}
                                          >
                                            {sig.side}
                                          </span>
                                          <span
                                            className={`px-2 py-0.5 rounded text-[10.5px] font-mono font-extrabold tracking-wide ${
                                              badge.tone === 'win'
                                                ? 'bg-[var(--skin-bull)] text-white'
                                                : badge.tone === 'loss'
                                                ? 'bg-[var(--skin-bear)] text-white'
                                                : 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)]'
                                            }`}
                                          >
                                            {badge.label}
                                          </span>
                                          <span className="text-[10.5px] font-sans font-semibold text-[var(--skin-muted)]">
                                            {sig.session}
                                          </span>
                                        </div>
                                        <div className="text-[11px] font-mono tabular-nums text-[var(--skin-text)]">
                                          <span>{startTimeIst}</span>
                                          {exitTimeIst ? (
                                            <>
                                              <span className="text-[var(--skin-dim)]"> → </span>
                                              <span>{exitTimeIst}</span>
                                            </>
                                          ) : (
                                            <span className="text-[var(--skin-pop)]"> → Running</span>
                                          )}
                                          <span className="text-[var(--skin-dim)]"> IST</span>
                                          {duration && (
                                            <span className="text-[var(--skin-muted)]"> · {duration}</span>
                                          )}
                                        </div>
                                      </div>

                                      <div className="text-right font-mono tabular-nums shrink-0">
                                        <div
                                          className="text-sm font-extrabold"
                                          style={{ color: pnlPos ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
                                        >
                                          {formatUsdPnl(pnlUsd, true)}
                                        </div>
                                        <div
                                          className="text-[10.5px] font-bold"
                                          style={{ color: pnlPos ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
                                        >
                                          {formatPairMove(sig.pnlPoints, spec)}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Row 2: Entry / Exit / SL / TP1 / TP2 Grid */}
                                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1.5 border-t border-dashed border-[var(--skin-border)]/70 font-mono tabular-nums text-[11px]">
                                      <div>
                                        <div className="text-[9.5px] font-sans uppercase text-[var(--skin-dim)]">
                                          Entry
                                        </div>
                                        <div className="font-bold text-[var(--skin-text)]">
                                          {formatPairPrice(sig.entry, spec)}
                                        </div>
                                      </div>
                                      <div>
                                        <div className="text-[9.5px] font-sans uppercase text-[var(--skin-dim)]">
                                          Exit
                                        </div>
                                        <div className="font-bold text-[var(--skin-text)]">
                                          {sig.exitPrice != null
                                            ? formatPairPrice(sig.exitPrice, spec)
                                            : livePrice != null
                                            ? formatPairPrice(livePrice, spec)
                                            : '—'}
                                        </div>
                                      </div>
                                      <div>
                                        <div className="text-[9.5px] font-sans uppercase text-[var(--skin-bear)]">
                                          SL
                                        </div>
                                        <div className="font-bold text-[var(--skin-bear)]">
                                          {formatPairPrice(sig.stopLoss, spec)}
                                        </div>
                                      </div>
                                      <div>
                                        <div className="text-[9.5px] font-sans uppercase text-[var(--skin-bull)]">
                                          TP1
                                        </div>
                                        <div className="font-bold text-[var(--skin-bull)]">
                                          {formatPairPrice(sig.tp1, spec)}
                                        </div>
                                      </div>
                                      <div>
                                        <div className="text-[9.5px] font-sans uppercase text-[var(--skin-bull)]">
                                          TP2
                                        </div>
                                        <div className="font-bold text-[var(--skin-bull)]">
                                          {formatPairPrice(sig.tp2, spec)}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()
          ) : rows.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[var(--skin-text)]">
                No {viewMode === 'monthly' ? 'monthly' : 'weekly'} trades match this timeframe and window filter.
              </p>
              <p className="text-xs text-[var(--skin-muted)]">
                {computedSignals.length > 0
                  ? `${computedSignals.length} trades exist outside your selected Time Window / Session filter. Adjust above or tap 24H All.`
                  : 'Try switching timeframe resolution above (such as 1h · 1Y or 4h · 1Y).'}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile-First Unclipped Tappable Month / Week Cards */}
              <div className="sm:hidden p-3 space-y-2.5">
                {rows.map((row) => {
                  const isPos = row.netUsd >= 0;
                  const barPct = Math.max(
                    4,
                    Math.min(100, Math.round((Math.abs(row.netUsd) / maxAbsUsd) * 100))
                  );
                  return (
                    <button
                      key={row.key}
                      type="button"
                      onClick={() => {
                        setSelectedBucketKey(row.key);
                        setTradeFilter('all');
                      }}
                      className="w-full text-left rounded-lg border border-[var(--skin-border)] bg-[var(--skin-panel)] p-3 hover:bg-[var(--skin-row-hover)] active:scale-[0.99] transition-all cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-sm font-display font-extrabold text-[var(--skin-text)]">
                            <span className="truncate">{row.label}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-[var(--skin-muted)] shrink-0" />
                          </div>
                          <div className="text-[10.5px] font-sans text-[var(--skin-muted)]">
                            {row.sublabel}
                            {row.active > 0 ? ` · ${row.active} Running` : ''}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div
                            className="text-sm font-extrabold"
                            style={{ color: isPos ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
                          >
                            {formatUsdPnl(row.netUsd, true)}
                          </div>
                          <div
                            className="text-[10px] font-bold"
                            style={{ color: isPos ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
                          >
                            {formatPairMove(row.netPoints, spec)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--skin-muted)] pt-1 border-t border-dashed border-[var(--skin-border)]/70">
                        <span>
                          <span className="font-bold text-[var(--skin-text)]">{row.totalTrades}</span> trades
                        </span>
                        <span>
                          <span className="font-bold text-[var(--skin-bull)]">{row.wins}W</span> /{' '}
                          <span className="font-bold text-[var(--skin-bear)]">{row.losses}L</span>
                        </span>
                        <span
                          className="font-bold"
                          style={{
                            color: row.winRate >= 65 ? 'var(--skin-bull)' : 'var(--skin-accent)',
                          }}
                        >
                          {row.closedTrades > 0 ? `${row.winRate.toFixed(1)}% WR` : '—'}
                        </span>
                      </div>

                      <div className="h-1 w-full bg-[var(--skin-inset)] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${barPct}%`,
                            backgroundColor: isPos ? 'var(--skin-bull)' : 'var(--skin-bear)',
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Desktop Multi-Column Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-[var(--skin-inset)] border-b border-[var(--skin-border)] text-[11px] font-semibold text-[var(--skin-dim)]">
                    <tr>
                      <th className="py-3 px-4 sm:px-5 whitespace-nowrap">
                        {viewMode === 'monthly' ? 'Month (IST)' : 'Week Range (IST)'}
                      </th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Trades</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">TP Hits (TP1 / Full)</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">SL Hits</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Win Rate</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Move</th>
                      <th className="py-3 px-4 sm:px-5 text-right whitespace-nowrap min-w-[160px]">
                        Return ({formatLotSizeLabel(lotSize)} Lot)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--skin-border)]/70 text-xs font-mono tabular-nums">
                    {rows.map((row) => {
                      const isPos = row.netUsd >= 0;
                      const barPct = Math.max(4, Math.min(100, Math.round((Math.abs(row.netUsd) / maxAbsUsd) * 100)));
                      return (
                        <tr
                          key={row.key}
                          onClick={() => {
                            setSelectedBucketKey(row.key);
                            setTradeFilter('all');
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedBucketKey(row.key);
                              setTradeFilter('all');
                            }
                          }}
                          className="hover:bg-[var(--skin-row-hover)] transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4 sm:px-5 whitespace-nowrap font-sans">
                            <div className="flex items-center gap-1.5 font-bold text-[var(--skin-text)] group-hover:text-[var(--skin-pop)] transition-colors">
                              <span>{row.label}</span>
                              <ChevronRight className="w-3.5 h-3.5 text-[var(--skin-muted)] group-hover:text-[var(--skin-pop)] shrink-0" />
                            </div>
                            <div className="text-[11px] text-[var(--skin-muted)]">
                              {row.sublabel}
                              {row.active > 0 ? ` · ${row.active} Running` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-[var(--skin-text)] whitespace-nowrap">
                            {row.totalTrades}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <span className="font-bold text-[var(--skin-bull)]">{row.wins}</span>
                            <span className="text-[10.5px] text-[var(--skin-dim)] ml-1.5">
                              ({row.tp1} / {row.tp2 + row.tp3})
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-[var(--skin-bear)] whitespace-nowrap">
                            {row.losses}
                          </td>
                          <td
                            className="py-3 px-3 text-right font-bold whitespace-nowrap"
                            style={{
                              color: row.winRate >= 65 ? 'var(--skin-bull)' : 'var(--skin-accent)',
                            }}
                          >
                            {row.closedTrades > 0 ? `${row.winRate.toFixed(1)}%` : '—'}
                          </td>
                          <td
                            className="py-3 px-3 text-right whitespace-nowrap"
                            style={{ color: isPos ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
                          >
                            {formatPairMove(row.netPoints, spec)}
                          </td>
                          <td className="py-3 px-4 sm:px-5 text-right whitespace-nowrap">
                            <div
                              className="font-extrabold text-sm"
                              style={{ color: isPos ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
                            >
                              {formatUsdPnl(row.netUsd, true)}
                            </div>
                            <div className="mt-1 h-1.5 w-full bg-[var(--skin-inset)] rounded-full overflow-hidden flex justify-end">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${barPct}%`,
                                  backgroundColor: isPos ? 'var(--skin-bull)' : 'var(--skin-bear)',
                                }}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};
