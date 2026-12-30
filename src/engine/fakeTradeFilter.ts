import type {
  Candle,
  CoreIndicatorSeries,
  ManualRiskConfig,
  PairSymbol,
  SignalStressAnalysis,
  TradeSignal,
} from '../types/trading';
import { inferPairSpecFromPrice } from '../config/pairs';
import { analyzeSignal5000 } from './signalAnalyzer';

export const FAKE_TRADE_FILTER_DEFAULTS = {
  enabled: true,
  verifyWindowMs: 1500,
  minVerifyMs: 0,
  maxVerifyMs: 5000,
  maxSlRiskPct: 52,
  maxFakeMomentumPct: 38,
  minAdx: 16,
  minVolRatio: 0.72,
  maxOppWickRatio: 0.38,
  maxSpreadDragPct: 14,
  maxAdverseSlippageRatio: 0.35,
  maxFavorableChaseRatio: 0.65,
  maxSpreadExpandMult: 1.8,
  maxLiveSpreadRiskPct: 18,
} as const;

export function clampPreTradeVerifyMs(value: unknown, fallback = FAKE_TRADE_FILTER_DEFAULTS.verifyWindowMs): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(
    FAKE_TRADE_FILTER_DEFAULTS.minVerifyMs,
    Math.min(FAKE_TRADE_FILTER_DEFAULTS.maxVerifyMs, Math.round(num))
  );
}

export interface FakeTradeFilterInput {
  engineMode: 'ark' | 'amb_zona';
  signal: TradeSignal;
  candles: Candle[];
  core: CoreIndicatorSeries;
  pair?: PairSymbol;
  spread?: number | null;
  emaExitMinBars?: number;
  manualRisk?: ManualRiskConfig;
  iterations?: number;
  strictMode?: boolean;
  /** Skip wick-sweep rejection for explicit AMB-2.0 climax/rejection reversal entries */
  allowReversalRejection?: boolean;
}

export interface FakeTradeFilterResult {
  passed: boolean;
  engineMode: 'ark' | 'amb_zona';
  reason: string | null;
  blockCodes: string[];
  elapsedMs: number;
  elapsedUs: number;
  trapCount: number;
  analysis: SignalStressAnalysis;
}

const MAX_FAKE_FILTER_CACHE = 3000;
const fakeFilterCache = new Map<string, FakeTradeFilterResult>();

/**
 * Pure, deterministic fake-trade filter & 5,000-run (10,000-run on Gold) pre-trade logic audit.
 * Blocks fake breakouts, stop-hunt wick sweeps, hollow-volume spikes, dead-chop ADX,
 * excessive opposite rejection wicks, spread drag traps, and high Monte Carlo SL risk
 * in sub-second / millisecond time for both Ark Algo and AMB-2.0.
 */
export function evaluateFakeTradeFilter(input: FakeTradeFilterInput): FakeTradeFilterResult {
  const {
    engineMode,
    signal,
    candles,
    core,
    pair,
    spread,
    emaExitMinBars = 3,
    manualRisk,
    iterations = 5000,
    strictMode = false,
    allowReversalRejection = false,
  } = input;

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const n = candles.length;
  const idx = Math.max(0, Math.min(n - 1, signal.index));
  const bar = candles[idx] ?? candles[n - 1];
  const spec = inferPairSpecFromPrice(signal.entry, pair);
  const isGold = spec.id === 'XAUUSD';
  const effectiveRuns = isGold ? Math.max(iterations, 10000) : Math.max(5000, iterations);

  const isClosedHistoricalBar = idx < n - 2 && bar != null;
  const filterCacheKey = isClosedHistoricalBar
    ? `${engineMode}|${signal.id}|${signal.side}|${signal.entry}|${signal.stopLoss}|${signal.tp1}|${signal.tp2}|${spec.id}|${effectiveRuns}|${strictMode ? 1 : 0}|${allowReversalRejection ? 1 : 0}|${emaExitMinBars}|${manualRisk?.enabled ? manualRisk.slUsd : 'a'}|${spread ?? ''}|${bar.close}|${bar.high}|${bar.low}|${bar.volume}|${(core.adx[idx] ?? 0).toFixed(2)}|${(core.atr[idx] ?? 0).toFixed(5)}`
    : '';
  if (filterCacheKey) {
    const cached = fakeFilterCache.get(filterCacheKey);
    if (cached) return cached;
  }

  // Run fast deterministic Monte Carlo bootstrap & structural SL audit
  const analysis = analyzeSignal5000({
    signal,
    candles,
    core,
    pair: spec.id,
    spread,
    emaExitMinBars,
    manualRisk,
    iterations: effectiveRuns,
  });

  const blockCodes: string[] = [];
  const reasons: string[] = [];
  const isBuy = signal.side === 'BUY';

  const atrRaw = core.atr[idx] ?? 0;
  const atr = Math.max(spec.minAtrFloor, Number.isFinite(atrRaw) && atrRaw > 0 ? atrRaw : spec.minAtrFloor);
  const barRange = bar ? Math.max(spec.minRangeFloor, bar.high - bar.low) : atr;
  const body = bar ? Math.abs(bar.close - bar.open) : 0;
  const bodyRatio = body / barRange;
  const upperWickRatio = bar ? (bar.high - Math.max(bar.open, bar.close)) / barRange : 0;
  const lowerWickRatio = bar ? (Math.min(bar.open, bar.close) - bar.low) / barRange : 0;
  const oppWickRatio = isBuy ? upperWickRatio : lowerWickRatio;
  const rangeToAtr = barRange / atr;

  // Compute causal median volume ratio over prior 20 bars
  let volRatio = 1;
  let hasRealVolume = false;
  if (bar && bar.volume > 0) {
    const priorVols: number[] = [];
    for (let v = Math.max(0, idx - 20); v < idx; v++) {
      if (candles[v] && candles[v].volume > 0) {
        priorVols.push(candles[v].volume);
      }
    }
    if (priorVols.length >= 5) {
      hasRealVolume = true;
      priorVols.sort((a, b) => a - b);
      const medVol = Math.max(1e-9, priorVols[Math.floor(priorVols.length / 2)]);
      volRatio = bar.volume / medVol;
    }
  }

  // 1. Liquidity Sweep / Stop-Hunt Fake Breakout Trap (12-bar lookback)
  if (!allowReversalRejection && bar && idx >= 3) {
    let priorHigh = -Infinity;
    let priorLow = Infinity;
    for (let k = Math.max(0, idx - 12); k < idx; k++) {
      const pc = candles[k];
      if (!pc) continue;
      if (pc.high > priorHigh) priorHigh = pc.high;
      if (pc.low < priorLow) priorLow = pc.low;
    }
    const sweptHighAndRejected =
      isBuy && bar.high > priorHigh && bar.close <= priorHigh && upperWickRatio >= 0.30;
    const sweptLowAndRejected =
      !isBuy && bar.low < priorLow && bar.close >= priorLow && lowerWickRatio >= 0.30;
    if (sweptHighAndRejected || sweptLowAndRejected) {
      blockCodes.push('FAKE_WICK_SWEEP');
      reasons.push('Fake breakout wick sweep trap');
    }
  }

  // 2. Hollow / Fake Low-Volume Move
  const minVol = strictMode ? 0.85 : FAKE_TRADE_FILTER_DEFAULTS.minVolRatio;
  if (hasRealVolume && volRatio < minVol && !allowReversalRejection) {
    blockCodes.push('FAKE_LOW_VOL');
    reasons.push(`Low/fake volume (${volRatio.toFixed(2)}x med)`);
  }

  // 3. Exhaustion / Stop-Hunt Spike Candle
  const climaxTrap =
    (hasRealVolume && volRatio > 4.2 && rangeToAtr > 1.75 && (upperWickRatio > 0.28 || lowerWickRatio > 0.28)) ||
    (hasRealVolume && rangeToAtr >= 2.25 && volRatio < 0.90) ||
    rangeToAtr > 2.85;
  if (climaxTrap && !allowReversalRejection) {
    blockCodes.push('FAKE_EXHAUSTION_SPIKE');
    reasons.push(`Exhaustion spike trap (${rangeToAtr.toFixed(1)}x ATR)`);
  }

  // 4. Indecision Doji / Heavy Opposite Rejection Wick
  const maxOppWick = strictMode ? 0.32 : FAKE_TRADE_FILTER_DEFAULTS.maxOppWickRatio;
  if (!allowReversalRejection && (oppWickRatio > maxOppWick || (bodyRatio < 0.22 && rangeToAtr > 0.6))) {
    blockCodes.push('FAKE_REJECTION_WICK');
    reasons.push(`Opposite wick rejection (${Math.round(oppWickRatio * 100)}%)`);
  }

  // 5. Dead Chop / Sideways ADX Trap
  const adx = Number.isFinite(core.adx[idx]) ? core.adx[idx] : 20;
  const minAdx = strictMode ? 18 : FAKE_TRADE_FILTER_DEFAULTS.minAdx;
  if (adx < minAdx) {
    blockCodes.push('FAKE_CHOP_ADX');
    reasons.push(`Sideways chop market (ADX ${adx.toFixed(0)})`);
  }

  // 6. Spread Drag Eating Too Much of SL
  if (analysis.spreadDragPct >= FAKE_TRADE_FILTER_DEFAULTS.maxSpreadDragPct) {
    blockCodes.push('SPREAD_DRAG_TRAP');
    reasons.push(`Spread drag too high (${analysis.spreadDragPct.toFixed(0)}% of SL)`);
  }

  // 7. 5,000-Run / 10,000-Run Monte Carlo Risk & Fake Momentum Verdict
  const maxSlRisk = strictMode ? 45 : FAKE_TRADE_FILTER_DEFAULTS.maxSlRiskPct;
  const maxFakeMom = strictMode ? 32 : FAKE_TRADE_FILTER_DEFAULTS.maxFakeMomentumPct;
  if (analysis.momentumVerdict === 'FAKE_MOMENTUM') {
    blockCodes.push('FAKE_MOMENTUM_AUDIT');
    reasons.push(`Fake momentum detected (${analysis.fakeMomentumPct ?? 0}%)`);
  } else if (typeof analysis.fakeMomentumPct === 'number' && analysis.fakeMomentumPct >= maxFakeMom) {
    blockCodes.push('HIGH_SNAPBACK_RISK');
    reasons.push(`High snapback risk (${analysis.fakeMomentumPct}%)`);
  }

  if (analysis.verdict === 'DANGER') {
    blockCodes.push('AUDIT_DANGER');
    reasons.push(`High SL risk audit (${analysis.slRiskPct}% SL risk)`);
  } else if (analysis.slRiskPct >= maxSlRisk) {
    blockCodes.push('HIGH_SL_RISK');
    reasons.push(`SL risk too high (${analysis.slRiskPct}%)`);
  }

  // Determine final pass/block decision:
  // Block immediately on hard audit/fake-momentum flags, any sweep/spike trap,
  // or 2+ combined structural traps (or 1 trap paired with elevated SL risk).
  const hasHardBlock =
    blockCodes.includes('FAKE_MOMENTUM_AUDIT') ||
    blockCodes.includes('HIGH_SNAPBACK_RISK') ||
    blockCodes.includes('AUDIT_DANGER') ||
    blockCodes.includes('HIGH_SL_RISK') ||
    blockCodes.includes('FAKE_WICK_SWEEP') ||
    blockCodes.includes('FAKE_EXHAUSTION_SPIKE') ||
    blockCodes.includes('SPREAD_DRAG_TRAP');

  const trapCount = blockCodes.length;
  const shouldBlock =
    hasHardBlock ||
    trapCount >= 2 ||
    (trapCount >= 1 && analysis.slRiskPct >= 42) ||
    (strictMode && trapCount >= 1);

  const rawMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
  const elapsedUs = Math.max(analysis.elapsedUs ?? 1, Math.round(rawMs * 1000));
  const elapsedMs = Number(Math.max(0.01, analysis.elapsedMs, rawMs).toFixed(2));

  const result: FakeTradeFilterResult = {
    passed: !shouldBlock,
    engineMode,
    reason: shouldBlock ? reasons.slice(0, 2).join(' · ') : null,
    blockCodes,
    elapsedMs,
    elapsedUs,
    trapCount,
    analysis: {
      ...analysis,
      elapsedMs,
      elapsedUs,
    },
  };
  if (filterCacheKey) {
    if (fakeFilterCache.size >= MAX_FAKE_FILTER_CACHE) {
      const oldest = fakeFilterCache.keys().next().value;
      if (oldest) fakeFilterCache.delete(oldest);
    }
    fakeFilterCache.set(filterCacheKey, result);
  }
  return result;
}

export interface LiveVerifyTickInput {
  side: 'BUY' | 'SELL';
  signalEntry: number;
  stopLoss: number;
  tp1: number;
  initialPrice: number;
  currentPrice: number;
  initialSpread?: number | null;
  currentSpread?: number | null;
  elapsedMs: number;
  targetVerifyMs: number;
  initialAnalysis?: SignalStressAnalysis | null;
}

export interface LiveVerifyTickResult {
  status: 'VERIFYING' | 'APPROVED' | 'BLOCKED';
  reason: string | null;
  elapsedMs: number;
  targetVerifyMs: number;
  adverseSlippagePct: number;
  favorableChasePct: number;
}

/**
 * Pure millisecond-level pre-trade verification gate evaluated during the
 * 0–5000 ms window before placing any Ark Algo or AMB-2.0 live trade.
 */
export function evaluateLiveVerificationTick(input: LiveVerifyTickInput): LiveVerifyTickResult {
  const {
    side,
    signalEntry,
    stopLoss,
    tp1,
    initialPrice,
    currentPrice,
    initialSpread,
    currentSpread,
    elapsedMs,
    targetVerifyMs,
    initialAnalysis,
  } = input;

  const clampedTarget = clampPreTradeVerifyMs(targetVerifyMs);
  const safeElapsed = Math.max(0, Math.round(elapsedMs));

  // Hard reject if 5,000-run audit already flagged FAKE_MOMENTUM or DANGER
  if (
    initialAnalysis &&
    (initialAnalysis.verdict === 'DANGER' || initialAnalysis.momentumVerdict === 'FAKE_MOMENTUM')
  ) {
    return {
      status: 'BLOCKED',
      reason: `Audit blocked (${initialAnalysis.verdictLabel})`,
      elapsedMs: safeElapsed,
      targetVerifyMs: clampedTarget,
      adverseSlippagePct: 0,
      favorableChasePct: 0,
    };
  }

  const riskDist = Math.max(1e-9, Math.abs(signalEntry - stopLoss));
  const tp1Dist = Math.max(1e-9, Math.abs(tp1 - signalEntry));
  const refEntry = Number.isFinite(initialPrice) && initialPrice > 0 ? initialPrice : signalEntry;
  const livePx = Number.isFinite(currentPrice) && currentPrice > 0 ? currentPrice : refEntry;
  const dir = side === 'BUY' ? 1 : -1;

  // Positive = price moved favorably; negative = instant adverse reversal
  const moveFromSignal = (livePx - signalEntry) * dir;
  const moveFromStart = (livePx - refEntry) * dir;
  const worstAdverse = Math.max(0, -moveFromSignal, -moveFromStart);
  const adverseSlippagePct = Number(((worstAdverse / riskDist) * 100).toFixed(1));
  const favorableChasePct = Number(((Math.max(0, moveFromSignal) / tp1Dist) * 100).toFixed(1));

  // 1. Instant reversal / fake breakout trap during the ms window
  if (worstAdverse >= riskDist * FAKE_TRADE_FILTER_DEFAULTS.maxAdverseSlippageRatio) {
    return {
      status: 'BLOCKED',
      reason: `Fake reversal during verify (${adverseSlippagePct}% of SL against entry)`,
      elapsedMs: safeElapsed,
      targetVerifyMs: clampedTarget,
      adverseSlippagePct,
      favorableChasePct,
    };
  }

  // 2. Late spike chase guard during the ms window
  if (moveFromSignal >= tp1Dist * FAKE_TRADE_FILTER_DEFAULTS.maxFavorableChaseRatio) {
    return {
      status: 'BLOCKED',
      reason: `Spike over-chased during verify (${favorableChasePct}% to TP1)`,
      elapsedMs: safeElapsed,
      targetVerifyMs: clampedTarget,
      adverseSlippagePct,
      favorableChasePct,
    };
  }

  // 3. Sudden spread spike / liquidity vacuum trap
  if (
    typeof currentSpread === 'number' &&
    Number.isFinite(currentSpread) &&
    currentSpread > 0
  ) {
    const liveSpreadRiskPct = (currentSpread / riskDist) * 100;
    if (liveSpreadRiskPct >= FAKE_TRADE_FILTER_DEFAULTS.maxLiveSpreadRiskPct) {
      return {
        status: 'BLOCKED',
        reason: `Spread spike trap (${liveSpreadRiskPct.toFixed(0)}% of SL)`,
        elapsedMs: safeElapsed,
        targetVerifyMs: clampedTarget,
        adverseSlippagePct,
        favorableChasePct,
      };
    }
    if (
      typeof initialSpread === 'number' &&
      Number.isFinite(initialSpread) &&
      initialSpread > 0 &&
      currentSpread >= initialSpread * FAKE_TRADE_FILTER_DEFAULTS.maxSpreadExpandMult
    ) {
      return {
        status: 'BLOCKED',
        reason: `Spread expanded ${(currentSpread / initialSpread).toFixed(1)}x during verify`,
        elapsedMs: safeElapsed,
        targetVerifyMs: clampedTarget,
        adverseSlippagePct,
        favorableChasePct,
      };
    }
  }

  if (safeElapsed < clampedTarget) {
    return {
      status: 'VERIFYING',
      reason: null,
      elapsedMs: safeElapsed,
      targetVerifyMs: clampedTarget,
      adverseSlippagePct,
      favorableChasePct,
    };
  }

  return {
    status: 'APPROVED',
    reason: null,
    elapsedMs: safeElapsed,
    targetVerifyMs: clampedTarget,
    adverseSlippagePct,
    favorableChasePct,
  };
}

/**
 * Lightweight CoreIndicatorSeries adapter for engines like AMB-2.0 that compute
 * their own EMA/DI/RSI/MACD/ATR arrays.
 */
export function buildFakeFilterCoreAdapter(params: {
  length: number;
  emaFast: number[];
  emaMid: number[];
  emaSlow: number[];
  atr: number[];
  adx: number[];
  plusDI: number[];
  minusDI: number[];
  rsi: number[];
  macdLine: number[];
  macdSignal: number[];
  macdHist: number[];
  vwap: number[];
}): CoreIndicatorSeries {
  const n = params.length;
  const zeros = new Array<number>(n).fill(0);
  const ones = new Array<1 | -1>(n).fill(1);
  return {
    emaFast: params.emaFast,
    emaMid: params.emaMid,
    emaSlow: params.emaSlow,
    supertrend: zeros,
    supertrendDir: ones,
    vwap: params.vwap,
    utBotStop: zeros,
    utBotDir: ones,
    atr: params.atr,
    rsi: params.rsi,
    stochRsiK: new Array<number>(n).fill(50),
    stochRsiD: new Array<number>(n).fill(50),
    macdLine: params.macdLine,
    macdSignal: params.macdSignal,
    macdHist: params.macdHist,
    adx: params.adx,
    plusDI: params.plusDI,
    minusDI: params.minusDI,
  };
}

export interface PreTradeVerifyRecord {
  key: string;
  engineMode: 'ark' | 'amb_zona';
  pair: PairSymbol;
  timeframe: string;
  side: 'BUY' | 'SELL';
  status: 'VERIFYING' | 'APPROVED' | 'BLOCKED';
  elapsedMs: number;
  targetVerifyMs: number;
  reason: string | null;
  updatedAt: number;
}
