import type {
  Candle,
  CoreIndicatorConfig,
  CoreIndicatorSeries,
  M1AmbZonaConfig,
  ManualRiskConfig,
  PairSymbol,
  SignalEngineMode,
  SignalStressAnalysis,
  SignalStressWarning,
  SlSettingDiagnostic,
  Timeframe,
  TradeSignal,
} from '../types/trading';
import { inferPairSpecFromPrice } from '../config/pairs';

// Fast deterministic 32-bit PRNG (Xorshift32) — zero allocations, sub-millisecond for 5,000 runs
function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h === 0 ? 0x9e3779b9 : h;
}

const MAX_ANALYSIS_CACHE = 3000;
const analysisCache = new Map<string, SignalStressAnalysis>();

/**
 * Runs 5,000 empirical bootstrap / wick-noise / spread-drag Monte Carlo path simulations
 * for a given TradeSignal in ~1-3 milliseconds.
 * Flags exact SL traps (tight SL vs ATR noise, chop/ADX, counter-trend, FOMO extension,
 * rejection wicks, low volume, spread drag, and EMA 9/21 whipsaw risk).
 */
export function analyzeSignal5000(params: {
  signal: TradeSignal;
  candles: Candle[];
  core: CoreIndicatorSeries;
  pair?: PairSymbol;
  spread?: number | null;
  emaExitMinBars?: number;
  manualRisk?: ManualRiskConfig;
  iterations?: number;
}): SignalStressAnalysis {
  const {
    signal,
    candles,
    core,
    pair,
    spread,
    emaExitMinBars = 3,
    manualRisk,
    iterations = 5000,
  } = params;

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const n = candles.length;
  const spec = inferPairSpecFromPrice(signal.entry, pair);
  const isGold = spec.id === 'XAUUSD';
  const effectiveIterations = isGold ? Math.max(iterations, 10000) : iterations;
  const idx = Math.max(0, Math.min(n - 1, signal.index));
  const bar = candles[idx] ?? candles[n - 1];
  const isTrailingLiveBar = idx >= n - 2;
  const cacheKey = isTrailingLiveBar
    ? ''
    : `${signal.id}|${signal.entry}|${signal.stopLoss}|${signal.tp1}|${signal.tp2}|${spec.id}|${effectiveIterations}|${emaExitMinBars}|${manualRisk?.enabled ? manualRisk.slUsd : 'auto'}|${spread ?? ''}|${bar?.close ?? ''}`;
  if (cacheKey) {
    const hit = analysisCache.get(cacheKey);
    if (hit) return hit;
  }
  const isBuy = signal.side === 'BUY';
  const dirSign = isBuy ? 1 : -1;

  const atrRaw = core.atr[idx] ?? 0;
  const atr = Math.max(spec.minAtrFloor, Number.isFinite(atrRaw) && atrRaw > 0 ? atrRaw : spec.minAtrFloor);
  const risk = Math.max(spec.minMove, Math.abs(signal.entry - signal.stopLoss));
  const tp1Dist = Math.max(spec.minMove, Math.abs(signal.tp1 - signal.entry));
  const tp2Dist = Math.max(spec.minMove, Math.abs(signal.tp2 - signal.entry));
  const effSpread =
    typeof spread === 'number' && Number.isFinite(spread) && spread >= 0
      ? spread
      : spec.defaultSpread;

  const atrRatio = risk / atr;
  const spreadDragPct = risk > 0 ? (effSpread / risk) * 100 : 0;

  // Empirical market distribution from the last 48 causal closed bars up to signal bar
  const lookStart = Math.max(1, idx - 48);
  const lookEnd = Math.max(lookStart, idx);
  const rets: number[] = [];
  const upWicks: number[] = [];
  const dnWicks: number[] = [];
  let volList: number[] = [];
  let chopCrossCount = 0;

  for (let k = lookStart; k <= lookEnd; k++) {
    const c = candles[k];
    const p = candles[k - 1];
    if (!c || !p) continue;
    const localAtr = Math.max(spec.minAtrFloor, core.atr[k] ?? atr);
    rets.push((c.close - p.close) / localAtr);
    upWicks.push((c.high - Math.max(c.open, c.close)) / localAtr);
    dnWicks.push((Math.min(c.open, c.close) - c.low) / localAtr);
    if (c.volume > 0) volList.push(c.volume);

    if (k > lookStart && Number.isFinite(core.emaFast[k]) && Number.isFinite(core.emaMid[k])) {
      const prevDiff = core.emaFast[k - 1] - core.emaMid[k - 1];
      const currDiff = core.emaFast[k] - core.emaMid[k];
      if ((prevDiff >= 0 && currDiff < 0) || (prevDiff <= 0 && currDiff > 0)) {
        chopCrossCount++;
      }
    }
  }

  // Safe fallback sample if history is very short
  if (rets.length < 5) {
    rets.push(-0.6, -0.25, 0.05, 0.3, 0.65);
    upWicks.push(0.25, 0.35, 0.15, 0.4, 0.2);
    dnWicks.push(0.25, 0.35, 0.15, 0.4, 0.2);
  }

  const adxAtBar = Number.isFinite(core.adx[idx]) ? core.adx[idx] : 20;
  const plusDI = Number.isFinite(core.plusDI[idx]) ? core.plusDI[idx] : 20;
  const minusDI = Number.isFinite(core.minusDI[idx]) ? core.minusDI[idx] : 20;
  const emaFast = Number.isFinite(core.emaFast[idx]) ? core.emaFast[idx] : signal.entry;
  const emaMid = Number.isFinite(core.emaMid[idx]) ? core.emaMid[idx] : signal.entry;
  const emaSlow = Number.isFinite(core.emaSlow[idx]) ? core.emaSlow[idx] : signal.entry;
  const macdHist = Number.isFinite(core.macdHist[idx]) ? core.macdHist[idx] : 0;
  const prevMacdHist = idx > 0 && Number.isFinite(core.macdHist[idx - 1]) ? core.macdHist[idx - 1] : macdHist;
  const rsi = Number.isFinite(core.rsi[idx]) ? core.rsi[idx] : 50;

  // Bar candle geometry
  const barRange = bar ? Math.max(spec.minRangeFloor, bar.high - bar.low) : atr;
  const upperWickRatio = bar ? (bar.high - Math.max(bar.open, bar.close)) / barRange : 0;
  const lowerWickRatio = bar ? (Math.min(bar.open, bar.close) - bar.low) / barRange : 0;
  const oppWickRatio = isBuy ? upperWickRatio : lowerWickRatio;
  const rangeToAtr = barRange / atr;
  const distFromMidAtr = isBuy ? (signal.entry - emaMid) / atr : (emaMid - signal.entry) / atr;

  // Volume ratio vs median
  let volRatio = 1;
  if (bar && volList.length > 0) {
    volList.sort((a, b) => a - b);
    const medVol = Math.max(1e-9, volList[Math.floor(volList.length / 2)]);
    volRatio = bar.volume / medVol;
  }

  // Structural drift bias (conservative, calibrated around real intraday edge)
  const scoreRatio = signal.confluenceScore / Math.max(1, signal.maxScore);
  const trendAligned = isBuy ? signal.entry >= emaSlow || emaMid >= emaSlow : signal.entry <= emaSlow || emaMid <= emaSlow;
  const diAligned = isBuy ? plusDI >= minusDI : minusDI >= plusDI;
  const macdRising = isBuy ? macdHist >= prevMacdHist : macdHist <= prevMacdHist;

  let driftAtr = (scoreRatio - 0.62) * 0.16;
  if (trendAligned) driftAtr += 0.035;
  else driftAtr -= 0.06;
  if (diAligned) driftAtr += 0.025;
  else driftAtr -= 0.04;
  if (macdRising) driftAtr += 0.02;
  if (adxAtBar < 17) driftAtr *= 0.35; // chop kills directional follow-through
  if (distFromMidAtr > 1.35) driftAtr -= 0.045; // mean-reversion pull after chase
  if (oppWickRatio > 0.34) driftAtr -= 0.035; // rejection pressure

  // Convert barriers to ATR units + account for spread penalty at entry
  const spreadAtr = effSpread / atr;
  const tp1Atr = tp1Dist / atr + spreadAtr * 0.6;
  const tp2Atr = tp2Dist / atr + spreadAtr * 0.6;
  const slAtr = Math.max(0.15, risk / atr - spreadAtr * 0.75);

  // Fast 5,000-iteration Monte Carlo bootstrap simulation
  const sampleLen = rets.length;
  const maxSteps = 28;
  const sampleArr = new Float64Array(sampleLen);
  const upWickArr = new Float64Array(sampleLen);
  const dnWickArr = new Float64Array(sampleLen);
  for (let i = 0; i < sampleLen; i++) {
    sampleArr[i] = rets[i];
    upWickArr[i] = upWicks[i];
    dnWickArr[i] = dnWicks[i];
  }

  // Deterministic seed tied only to immutable signal properties so past signals never vanish/flip as new bars arrive
  let rng = hashSeed(`${signal.id}:${signal.time}:${signal.side}:${emaExitMinBars}`);

  let tp1Wins = 0;
  let tp2Wins = 0;
  let slLosses = 0;
  let emaWhipsaws = 0;
  let fakeSnapbacks = 0;

  // Estimate per-bar EMA-cross chop probability from recent actual EMA 9/21 cross rate
  const barsLooked = Math.max(10, lookEnd - lookStart + 1);
  const baseCrossRate = Math.min(0.18, chopCrossCount / barsLooked);
  const chopFactor = adxAtBar < 18 ? 0.55 : 0.9;
  const lowAdxChop = adxAtBar < 18;
  const crossProb = baseCrossRate * 0.6;
  const checkEmaExit = emaExitMinBars > 0;
  const advArr = isBuy ? dnWickArr : upWickArr;
  const favArr = isBuy ? upWickArr : dnWickArr;
  const inv28 = 1 / 0x10000000;

  for (let iter = 0; iter < effectiveIterations; iter++) {
    let pos = 0; // ATR-normalized favorable move from entry
    let hitTp1 = false;
    let resolved = false;
    let activeSl = -slAtr;
    let trailEmaDiff = 0.35; // synthetic favorable EMA9-EMA21 cushion
    let earlyBurst = false;
    let snappedBack = false;

    for (let step = 1; step <= maxSteps; step++) {
      rng ^= rng << 13;
      rng ^= rng >>> 17;
      rng ^= rng << 5;
      const r1 = ((rng >>> 0) & 0x0fffffff) * inv28;
      const pick = (r1 * sampleLen) | 0;
      const rawStep = sampleArr[pick] * dirSign;

      rng ^= rng << 13;
      rng ^= rng >>> 17;
      rng ^= rng << 5;
      const r2 = ((rng >>> 0) & 0x0fffffff) * inv28;
      // Add slight mean-reversion noise in low ADX chop
      const stepMove = rawStep * chopFactor + driftAtr + (r2 - 0.5) * 0.22;

      const advWick = advArr[pick];
      const favWick = favArr[pick];

      const barLowPos = pos + (stepMove < 0 ? stepMove : 0) - advWick * 0.55;
      const barHighPos = pos + (stepMove > 0 ? stepMove : 0) + favWick * 0.55;
      pos += stepMove;

      if (isGold) {
        if (step <= 2 && barHighPos >= 0.25) {
          earlyBurst = true;
        }
        if (
          earlyBurst &&
          !hitTp1 &&
          !snappedBack &&
          step >= 2 &&
          step <= 6 &&
          (barLowPos <= -0.55 || barLowPos <= activeSl)
        ) {
          fakeSnapbacks++;
          snappedBack = true;
        }
      }

      // Update synthetic EMA cushion
      trailEmaDiff = trailEmaDiff * 0.68 + stepMove * 0.55;

      // SL check first (conservative worst-case intrabar ordering)
      if (barLowPos <= activeSl) {
        if (hitTp1) {
          tp1Wins++;
        } else {
          slLosses++;
        }
        resolved = true;
        break;
      }

      if (barHighPos >= tp2Atr) {
        tp2Wins++;
        tp1Wins++;
        resolved = true;
        break;
      }

      if (!hitTp1 && barHighPos >= tp1Atr) {
        hitTp1 = true;
        activeSl = tp1Atr * 0.65;
      }

      // EMA 9/21 opposite cross early exit simulation (when enabled)
      if (checkEmaExit && step >= emaExitMinBars && !hitTp1) {
        let shouldEmaExit = trailEmaDiff < -0.18;
        if (!shouldEmaExit && lowAdxChop) {
          rng ^= rng << 13;
          rng ^= rng >>> 17;
          rng ^= rng << 5;
          const r3 = ((rng >>> 0) & 0x0fffffff) * inv28;
          shouldEmaExit = r3 < crossProb;
        }
        if (shouldEmaExit) {
          emaWhipsaws++;
          if (pos >= 0.08) tp1Wins++;
          else slLosses++;
          resolved = true;
          break;
        }
      }
    }

    if (!resolved) {
      if (hitTp1 || pos >= tp1Atr * 0.5) tp1Wins++;
      else if (pos <= -slAtr * 0.55) slLosses++;
    }
  }

  const winProbPct = Number(((tp1Wins / effectiveIterations) * 100).toFixed(1));
  const tp2ProbPct = Number(((tp2Wins / effectiveIterations) * 100).toFixed(1));
  const slRiskPct = Number(((slLosses / effectiveIterations) * 100).toFixed(1));
  const whipsawPct = Number(((emaWhipsaws / effectiveIterations) * 100).toFixed(1));
  const emaExitRiskPct = whipsawPct;
  const fakeMomentumPct = isGold
    ? Number(((fakeSnapbacks / effectiveIterations) * 100).toFixed(1))
    : undefined;

  // Rule-based forensic issue warnings (clear Hinglish explanations)
  const warnings: SignalStressWarning[] = [];

  if (atrRatio < 1.3) {
    warnings.push({
      severity: 'critical',
      code: 'TIGHT_SL_ATR',
      title: `SL bahut tight hai (${atrRatio.toFixed(2)}x ATR)`,
      detail: manualRisk?.enabled
        ? `Manual $${manualRisk.slUsd} SL market volatility noise se chhota hai — wick sweep se jaldi SL lag sakta hai.`
        : `Stop-loss normal candle noise se chhota hai — SL >= 1.8x ATR hona chahiye.`,
    });
  } else if (atrRatio < 1.65) {
    warnings.push({
      severity: 'warn',
      code: 'SNUG_SL_ATR',
      title: `SL thoda narrow hai (${atrRatio.toFixed(2)}x ATR)`,
      detail: 'Normal pullback wick par SL touch hone ka risk moderate hai.',
    });
  }

  if (spreadDragPct >= 14) {
    warnings.push({
      severity: 'critical',
      code: 'SPREAD_DRAG',
      title: `Spread SL ka ${spreadDragPct.toFixed(0)}% kha raha hai`,
      detail: 'Itne chhote SL par broker spread + slippage se SL jaldi trigger hoga.',
    });
  } else if (spreadDragPct >= 9) {
    warnings.push({
      severity: 'warn',
      code: 'SPREAD_ELEVATED',
      title: `Spread cost ${spreadDragPct.toFixed(0)}% of SL`,
      detail: 'Scalp entry par tight spread cushion hai.',
    });
  }

  if (adxAtBar < 16) {
    warnings.push({
      severity: 'critical',
      code: 'DEAD_CHOP_ADX',
      title: `Sideways/Chop market (ADX ${adxAtBar.toFixed(0)})`,
      detail: 'Trend weak hai — aise market mein breakout fake hokar SL hit hota hai.',
    });
  } else if (adxAtBar < 19) {
    warnings.push({
      severity: 'warn',
      code: 'LOW_ADX',
      title: `Trend momentum weak (ADX ${adxAtBar.toFixed(0)})`,
      detail: 'Choppy sideways move ka risk hai; confirmation wait karein.',
    });
  }

  if (!trendAligned) {
    warnings.push({
      severity: 'critical',
      code: 'COUNTER_TREND',
      title: 'Counter-trend trade (EMA 55 ke against)',
      detail: isBuy
        ? 'Price major trend ke neeche hai — BUY pullback trap ho sakta hai.'
        : 'Price major trend ke upar hai — SELL squeeze trap ho sakta hai.',
    });
  }

  if (!diAligned) {
    warnings.push({
      severity: 'warn',
      code: 'DI_OPPOSE',
      title: 'DI+/DI- opposite direction mein hai',
      detail: isBuy ? 'Bearish pressure abhi active hai.' : 'Bullish pressure abhi active hai.',
    });
  }

  if (distFromMidAtr > 1.35) {
    warnings.push({
      severity: 'warn',
      code: 'FOMO_EXTENDED',
      title: `Overextended entry (${distFromMidAtr.toFixed(1)}x ATR from EMA21)`,
      detail: 'Price bahut door nikal chuka hai — pullback aate hi SL hit ho sakta hai.',
    });
  }

  if (oppWickRatio > 0.34) {
    warnings.push({
      severity: 'warn',
      code: 'REJECTION_WICK',
      title: `Opposite rejection wick (${Math.round(oppWickRatio * 100)}%)`,
      detail: 'Candle par opposite sellers/buyers ka pressure dikh raha hai.',
    });
  }

  if (rangeToAtr > 1.95) {
    warnings.push({
      severity: 'warn',
      code: 'SPIKE_CANDLE',
      title: `Spike candle (${rangeToAtr.toFixed(1)}x ATR)`,
      detail: 'Badi candle ke baad retrace aksar tight SL kaat deta hai.',
    });
  }

  if (volRatio < 0.72) {
    warnings.push({
      severity: 'warn',
      code: 'LOW_VOLUME',
      title: `Low volume (${volRatio.toFixed(2)}x median)`,
      detail: 'Volume weak hai — fake move/stop-hunt ka chance zyada hai.',
    });
  }

  if (emaExitMinBars === 3 && chopCrossCount >= 5) {
    warnings.push({
      severity: 'warn',
      code: 'EMA_WHIPSAW',
      title: `EMA 9/21 whipsaw (${chopCrossCount} crosses recently)`,
      detail: '3-bar EMA Exit chop mein chhote loss baar-baar book kar sakta hai (5B ya OFF try karein).',
    });
  }

  if ((isBuy && rsi >= 68) || (!isBuy && rsi <= 32)) {
    warnings.push({
      severity: 'warn',
      code: 'RSI_EXHAUSTION',
      title: `RSI exhaustion zone (${rsi.toFixed(0)})`,
      detail: 'Momentum extreme zone mein hai — reversal pullback risk.',
    });
  }

  // Also ensure emaFast alignment note
  if (isBuy && emaFast < emaMid && !warnings.some((w) => w.code === 'COUNTER_TREND')) {
    warnings.push({
      severity: 'warn',
      code: 'EMA_FAST_LAG',
      title: 'EMA 9 abhi EMA 21 ke neeche hai',
      detail: 'Bullish crossover poora confirm nahi hua hai.',
    });
  } else if (!isBuy && emaFast > emaMid && !warnings.some((w) => w.code === 'COUNTER_TREND')) {
    warnings.push({
      severity: 'warn',
      code: 'EMA_FAST_LAG',
      title: 'EMA 9 abhi EMA 21 ke upar hai',
      detail: 'Bearish crossover poora confirm nahi hua hai.',
    });
  }

  const criticalCount = warnings.filter((w) => w.severity === 'critical').length;
  let verdict: SignalStressAnalysis['verdict'] = 'SAFE';
  let verdictLabel = 'SAFE · LOW SL RISK';

  if (criticalCount >= 2 || slRiskPct >= 52 || (criticalCount >= 1 && slRiskPct >= 44)) {
    verdict = 'DANGER';
    verdictLabel = 'HIGH SL RISK · AVOID / WAIT';
  } else if (criticalCount >= 1 || warnings.length >= 2 || slRiskPct >= 38) {
    verdict = 'CAUTION';
    verdictLabel = 'CAUTION · MODERATE SL RISK';
  }

  let momentumVerdict: SignalStressAnalysis['momentumVerdict'];
  if (isGold) {
    const goldFakePct = fakeMomentumPct ?? 0;
    let goldSweepTrap = false;
    if (bar && idx >= 1) {
      const sweepStart = Math.max(0, idx - 12);
      let priorHigh = -Infinity;
      let priorLow = Infinity;
      for (let k = sweepStart; k < idx; k++) {
        const pc = candles[k];
        if (!pc) continue;
        if (pc.high > priorHigh) priorHigh = pc.high;
        if (pc.low < priorLow) priorLow = pc.low;
      }
      if (Number.isFinite(priorHigh) && Number.isFinite(priorLow)) {
        goldSweepTrap = isBuy
          ? bar.high > priorHigh && bar.close <= priorHigh && oppWickRatio >= 0.3
          : bar.low < priorLow && bar.close >= priorLow && oppWickRatio >= 0.3;
      }
    }
    const goldMacdFade = !macdRising;
    const goldExhaustionBurst = rangeToAtr >= 2.15 && volRatio < 0.9;
    const goldVolumeHollow = volRatio < 0.72;
    const goldFastSnapback = goldFakePct >= 34;

    if (goldSweepTrap) {
      warnings.unshift({
        severity: 'critical',
        code: 'GOLD_SWEEP_TRAP',
        title: 'Gold liquidity sweep trap',
        detail: 'Pichhle 12-bar high/low ka wick sweep karke candle wapas andar close hui — fake breakout trap.',
      });
    }
    if (goldExhaustionBurst) {
      warnings.unshift({
        severity: 'critical',
        code: 'GOLD_EXHAUSTION_BURST',
        title: `Gold exhaustion burst (${rangeToAtr.toFixed(1)}x ATR · low vol)`,
        detail: 'Badi candle kam volume par bani hai — fake momentum snapback ka high risk.',
      });
    }
    if (goldFastSnapback) {
      warnings.unshift({
        severity: 'critical',
        code: 'GOLD_FAST_SNAPBACK',
        title: `Gold fast snapback risk (${goldFakePct}%)`,
        detail: '10,000 runs mein early push ke baad tez reversal aur SL trap dikha.',
      });
    }
    if (goldMacdFade) {
      warnings.push({
        severity: 'warn',
        code: 'GOLD_MACD_FADE',
        title: 'Gold MACD momentum fade',
        detail: 'Signal ke direction mein MACD histogram kamzor ya reverse ho raha hai.',
      });
    }
    if (goldVolumeHollow) {
      const lowVolIdx = warnings.findIndex((w) => w.code === 'LOW_VOLUME');
      if (lowVolIdx >= 0) {
        warnings[lowVolIdx] = {
          severity: 'warn',
          code: 'GOLD_VOLUME_HOLLOW',
          title: `Gold hollow volume (${volRatio.toFixed(2)}x median)`,
          detail: 'Kam volume par move fake spike/stop-hunt ho sakta hai.',
        };
      }
    }

    const goldTrapFlags =
      (goldSweepTrap ? 1 : 0) +
      (goldMacdFade ? 1 : 0) +
      (goldExhaustionBurst ? 1 : 0) +
      (goldVolumeHollow ? 1 : 0) +
      (goldFastSnapback ? 1 : 0);

    if (
      goldFakePct >= 38 ||
      goldTrapFlags >= 2 ||
      (goldTrapFlags >= 1 && slRiskPct >= 44) ||
      verdict === 'DANGER'
    ) {
      momentumVerdict = 'FAKE_MOMENTUM';
      verdict = 'DANGER';
      verdictLabel = 'FAKE MOMENTUM · BLOCKED';
    } else if (goldFakePct >= 28 || goldTrapFlags === 1 || verdict === 'CAUTION') {
      momentumVerdict = 'MIXED_CAUTION';
      verdictLabel = 'CAUTION · MIXED MOMENTUM';
    } else {
      momentumVerdict = 'REAL_TRADE';
      verdictLabel = 'REAL TRADE · 10K VERIFIED';
    }
  }

  const rawMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
  const elapsedUs = Math.max(1, Math.round(rawMs * 1000));
  const elapsedMs = Number(Math.max(isGold ? 0.01 : 0.1, rawMs).toFixed(2));

  const result: SignalStressAnalysis = {
    iterations: effectiveIterations,
    elapsedMs,
    ...(isGold ? { elapsedUs, isGoldAudit: true, fakeMomentumPct, momentumVerdict } : {}),
    winProbPct,
    tp2ProbPct,
    slRiskPct,
    whipsawPct,
    atrRatio: Number(atrRatio.toFixed(2)),
    spreadDragPct: Number(spreadDragPct.toFixed(1)),
    adxAtBar: Number(adxAtBar.toFixed(1)),
    emaExitRiskPct,
    verdict,
    verdictLabel,
    warnings: warnings.slice(0, 5),
  };
  if (cacheKey) {
    if (analysisCache.size >= MAX_ANALYSIS_CACHE) {
      const oldest = analysisCache.keys().next().value;
      if (oldest) analysisCache.delete(oldest);
    }
    analysisCache.set(cacheKey, result);
  }
  return result;
}

/**
 * Audits the user's current Ark Algo / M1 AMB settings on the active pair & timeframe
 * to pinpoint exact configuration traps causing frequent SLs.
 */
export function diagnoseSlSettingsTrap(params: {
  pair: PairSymbol;
  timeframe: Timeframe;
  signalEngineMode: SignalEngineMode;
  coreConfig: CoreIndicatorConfig;
  ambZonaConfig: M1AmbZonaConfig;
  manualRisk: ManualRiskConfig;
  emaExitMinBars: number;
  candles: Candle[];
  core: CoreIndicatorSeries;
  recentSignals: TradeSignal[];
}): SlSettingDiagnostic[] {
  const {
    pair,
    timeframe,
    signalEngineMode,
    coreConfig,
    ambZonaConfig,
    manualRisk,
    emaExitMinBars,
    candles,
    core,
    recentSignals,
  } = params;

  const out: SlSettingDiagnostic[] = [];
  const lastIdx = candles.length - 1;
  const spec = inferPairSpecFromPrice(candles[lastIdx]?.close, pair);
  const atr = Math.max(spec.minAtrFloor, core.atr[lastIdx] ?? spec.minAtrFloor);

  // 1. Check tiny manual $ SL on Gold/Crypto/1m/5m
  if (manualRisk.enabled) {
    const movePerDollar =
      spec.id === 'XAUUSD'
        ? 1.0 // at 0.01 lot
        : spec.standardLotUnits > 0
        ? 1 / (0.01 * spec.standardLotUnits)
        : 1;
    const manualRiskDist = manualRisk.slUsd * movePerDollar;
    const manualAtrRatio = atr > 0 ? manualRiskDist / atr : 2;
    if (spec.id === 'XAUUSD' && manualRisk.slUsd <= 4 && (timeframe === '5m' || timeframe === '15m' || manualAtrRatio < 1.5)) {
      out.push({
        severity: 'critical',
        code: 'MANUAL_SL_TOO_TIGHT',
        title: `Manual $${manualRisk.slUsd} SL tight trap (${manualAtrRatio.toFixed(1)}x ATR)`,
        detail: `XAU/USD par $${manualRisk.slUsd} SL normal wick noise mein cut raha hai. Smart ATR SL ON karein ya SL badhayein.`,
        fixAction: 'use_atr_sl',
        fixLabel: 'Use Smart ATR SL',
      });
    } else if (manualAtrRatio < 1.3) {
      out.push({
        severity: 'critical',
        code: 'MANUAL_SL_BELOW_ATR',
        title: `Manual $${manualRisk.slUsd} SL < 1.3x ATR`,
        detail: `Current volatility ke hisab se manual SL chhota hai (${manualAtrRatio.toFixed(2)}x ATR).`,
        fixAction: 'use_atr_sl',
        fixLabel: 'Use Smart ATR SL',
      });
    }
  }

  // 2. Low ADX threshold allowing chop entries
  if (signalEngineMode === 'ark' && coreConfig.adxMinThreshold < 18) {
    out.push({
      severity: 'warn',
      code: 'LOW_ADX_SETTING',
      title: `ADX filter kamzor hai (${coreConfig.adxMinThreshold})`,
      detail: '1m/5m sideways chop mein ADX 14–17 par fake signals aate hain — ADX 18 safer hai.',
      fixAction: 'raise_adx',
      fixLabel: 'Set ADX 18',
    });
  }

  // 3. EMA Exit 3B whipsaw losses in recent trades
  const closedRecent = recentSignals.filter((s) => s.outcome !== 'ACTIVE').slice(-12);
  const emaLosses = closedRecent.filter(
    (s) => s.exitReasonType === 'EMA_EXIT' && s.outcome === 'LOSS'
  ).length;
  if (emaExitMinBars === 3 && emaLosses >= 2) {
    out.push({
      severity: 'warn',
      code: 'EMA_EXIT_WHIPSAW_LOSSES',
      title: `EMA 3B Exit ne ${emaLosses} chhote loss kaate`,
      detail: '1m/5m pullback par EMA9/21 turant cross ho raha hai — 5B par switch karein.',
      fixAction: 'ema_exit_5b',
      fixLabel: 'Switch 5B',
    });
  }

  // 4. MACD SCALP PRO V6.4 uses built-in Range Climax + Rejection filters (no M1 AMB retest warning)

  // 5. Recent consecutive SL streak alert
  let streak = 0;
  for (let i = closedRecent.length - 1; i >= 0; i--) {
    if (closedRecent[i].outcome === 'LOSS') streak++;
    else break;
  }
  const auditRunLabel = pair === 'XAUUSD' ? '10,000-run Gold audit' : '5,000-run guard';
  if (streak >= 2) {
    out.push({
      severity: 'critical',
      code: 'SL_STREAK',
      title: `Lagatar ${streak} SL hit (${timeframe})`,
      detail: `Market choppy ya high-volatility trap mein hai — naye trades se pehle ${auditRunLabel} check dekhein.`,
    });
  }

  if (out.length === 0) {
    out.push({
      severity: 'ok',
      code: 'ALL_CLEAR',
      title: 'Settings healthy · No SL trap found',
      detail: `${pair === 'XAUUSD' ? '10,000-run Gold fake-momentum audit' : '5,000-run guard'} + 3-bar post-SL cooldown active on ${timeframe}.`,
    });
  }

  return out;
}
