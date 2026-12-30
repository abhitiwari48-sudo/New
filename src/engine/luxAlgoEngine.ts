import type {
  AutoTrendline,
  Candle,
  DivergenceLine,
  EqualLevel,
  FairValueGap,
  LiquiditySweep,
  LuxAlgoComputed,
  LuxAlgoConfig,
  LuxSignalMarker,
  OrderBlockZone,
  PairSymbol,
  PredictiveRange,
  StructureEvent,
} from '../types/trading';
import { inferPairSpecFromPrice } from '../config/pairs';
import { calcATR, calcEMA, calcHMA, calcRSI } from './coreIndicators';

interface SwingPivot {
  index: number;
  price: number;
  type: 'high' | 'low';
  volume: number;
}

function detectSwings(candles: Candle[], length: number): SwingPivot[] {
  const swings: SwingPivot[] = [];
  const n = candles.length;
  const L = Math.max(2, Math.min(12, Math.round(length)));

  for (let i = L; i < n - L; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - L; j <= i + L; j++) {
      if (j === i) continue;
      if (candles[j].high >= candles[i].high) isHigh = false;
      if (candles[j].low <= candles[i].low) isLow = false;
    }
    if (isHigh) {
      swings.push({ index: i, price: candles[i].high, type: 'high', volume: candles[i].volume });
    }
    if (isLow) {
      swings.push({ index: i, price: candles[i].low, type: 'low', volume: candles[i].volume });
    }
  }
  return swings;
}

export function computeLuxAlgoSuite(
  candles: Candle[],
  config: LuxAlgoConfig,
  pair?: PairSymbol
): LuxAlgoComputed {
  const n = candles.length;
  if (n < 20) {
    return {
      structures: [],
      orderBlocks: [],
      allOrderBlocks: [],
      fvgs: [],
      equalLevels: [],
      premiumDiscount: null,
      luxSignals: [],
      smartTrail: [],
      smartTrailDir: [],
      trendCatcher: [],
      trendCatcherDir: [],
      neoCloudUpper: [],
      neoCloudLower: [],
      reversalUpper: [],
      reversalLower: [],
      hyperWave: [],
      hyperWaveSignal: [],
      moneyFlow: [],
      reversalDots: [],
      divergences: [],
      trendlines: [],
      liquiditySweeps: [],
      liquiditySwings: [],
      predictiveRange: null,
      smcBias: 'neutral',
    };
  }

  const closes = candles.map((c) => c.close);
  const atr = calcATR(candles, 14);
  const swings = detectSwings(candles, config.smcStructureLength);
  const swingHighs = swings.filter((s) => s.type === 'high');
  const swingLows = swings.filter((s) => s.type === 'low');

  // =========================================================================
  // 1. SMART MONEY CONCEPTS (SMC): BOS, CHoCH, Order Blocks, FVG, EQH/EQL
  // =========================================================================
  const structures: StructureEvent[] = [];
  const orderBlocks: OrderBlockZone[] = [];
  let smcTrend: 'bullish' | 'bearish' | 'neutral' = 'neutral';

  let lastHighPivot: SwingPivot | null = null;
  let lastLowPivot: SwingPivot | null = null;
  let highBroken = false;
  let lowBroken = false;

  const highByIdx = new Map<number, SwingPivot>();
  const lowByIdx = new Map<number, SwingPivot>();
  for (const s of swingHighs) highByIdx.set(s.index, s);
  for (const s of swingLows) lowByIdx.set(s.index, s);

  const avgVol =
    candles.reduce((acc, c) => acc + c.volume, 0) / Math.max(1, candles.length);

  for (let i = config.smcStructureLength; i < n; i++) {
    const confirmIdx = i - config.smcStructureLength;
    if (highByIdx.has(confirmIdx)) {
      lastHighPivot = highByIdx.get(confirmIdx)!;
      highBroken = false;
    }
    if (lowByIdx.has(confirmIdx)) {
      lastLowPivot = lowByIdx.get(confirmIdx)!;
      lowBroken = false;
    }

    // Bullish Structure Break (close above last swing high)
    if (lastHighPivot && !highBroken && candles[i].close > lastHighPivot.price) {
      highBroken = true;
      const evType: 'BOS' | 'CHoCH' = smcTrend === 'bearish' ? 'CHoCH' : 'BOS';
      smcTrend = 'bullish';
      structures.push({
        type: evType,
        direction: 'bullish',
        fromIndex: lastHighPivot.index,
        toIndex: i,
        price: lastHighPivot.price,
      });

      // Locate institutional Bullish Order Block (last bearish candle before impulsive move)
      let obIdx = -1;
      for (let k = i - 1; k >= Math.max(0, lastHighPivot.index - 2); k--) {
        if (candles[k].close < candles[k].open) {
          obIdx = k;
          break;
        }
      }
      if (obIdx === -1) obIdx = Math.max(0, i - 3);
      const obCandle = candles[obIdx];
      const volPct = Math.min(99, Math.max(35, Math.round((obCandle.volume / Math.max(1e-9, avgVol)) * 62)));
      orderBlocks.push({
        id: `ob-bull-${obIdx}`,
        direction: 'bullish',
        startIndex: obIdx,
        createdAtIndex: i,
        endIndex: n - 1,
        top: Math.max(obCandle.open, obCandle.close),
        bottom: obCandle.low,
        mitigated: false,
        volumeStrengthPct: volPct,
      });
    }

    // Bearish Structure Break (close below last swing low)
    if (lastLowPivot && !lowBroken && candles[i].close < lastLowPivot.price) {
      lowBroken = true;
      const evType: 'BOS' | 'CHoCH' = smcTrend === 'bullish' ? 'CHoCH' : 'BOS';
      smcTrend = 'bearish';
      structures.push({
        type: evType,
        direction: 'bearish',
        fromIndex: lastLowPivot.index,
        toIndex: i,
        price: lastLowPivot.price,
      });

      // Locate institutional Bearish Order Block (last bullish candle before breakdown)
      let obIdx = -1;
      for (let k = i - 1; k >= Math.max(0, lastLowPivot.index - 2); k--) {
        if (candles[k].close > candles[k].open) {
          obIdx = k;
          break;
        }
      }
      if (obIdx === -1) obIdx = Math.max(0, i - 3);
      const obCandle = candles[obIdx];
      const volPct = Math.min(99, Math.max(35, Math.round((obCandle.volume / Math.max(1e-9, avgVol)) * 62)));
      orderBlocks.push({
        id: `ob-bear-${obIdx}`,
        direction: 'bearish',
        startIndex: obIdx,
        createdAtIndex: i,
        endIndex: n - 1,
        top: obCandle.high,
        bottom: Math.min(obCandle.open, obCandle.close),
        mitigated: false,
        volumeStrengthPct: volPct,
      });
    }
  }

  // Evaluate Order Block Mitigation
  for (const ob of orderBlocks) {
    for (let j = ob.startIndex + 2; j < n; j++) {
      if (ob.direction === 'bullish' && candles[j].close < ob.bottom) {
        ob.mitigated = true;
        ob.endIndex = j;
        break;
      }
      if (ob.direction === 'bearish' && candles[j].close > ob.top) {
        ob.mitigated = true;
        ob.endIndex = j;
        break;
      }
    }
  }
  // Keep latest active + recent order blocks cleanly capped so chart remains legible
  const activeOBs = orderBlocks.filter((o) => !o.mitigated).slice(-6);
  const recentMitigatedOBs = orderBlocks.filter((o) => o.mitigated).slice(-3);
  const trimmedOrderBlocks = [...recentMitigatedOBs, ...activeOBs];

  // Fair Value Gaps (FVG / Imbalances)
  const fvgs: FairValueGap[] = [];
  for (let i = 2; i < n; i++) {
    const cPrev = candles[i - 2];
    const cNext = candles[i];
    const minGap = atr[i] * 0.25;

    // Bullish FVG: candle[i].low > candle[i-2].high
    if (cNext.low - cPrev.high > minGap) {
      let filled = false;
      let endIdx = n - 1;
      for (let j = i + 1; j < n; j++) {
        if (candles[j].low <= cPrev.high) {
          filled = true;
          endIdx = j;
          break;
        }
      }
      fvgs.push({
        id: `fvg-bull-${i}`,
        direction: 'bullish',
        startIndex: i - 1,
        endIndex: endIdx,
        top: cNext.low,
        bottom: cPrev.high,
        filled,
      });
    }

    // Bearish FVG: candle[i-2].low > candle[i].high
    if (cPrev.low - cNext.high > minGap) {
      let filled = false;
      let endIdx = n - 1;
      for (let j = i + 1; j < n; j++) {
        if (candles[j].high >= cPrev.low) {
          filled = true;
          endIdx = j;
          break;
        }
      }
      fvgs.push({
        id: `fvg-bear-${i}`,
        direction: 'bearish',
        startIndex: i - 1,
        endIndex: endIdx,
        top: cPrev.low,
        bottom: cNext.high,
        filled,
      });
    }
  }
  const activeFvgs = fvgs.filter((f) => !f.filled).slice(-8);
  const recentFilledFvgs = fvgs.filter((f) => f.filled).slice(-4);
  const trimmedFvgs = [...recentFilledFvgs, ...activeFvgs];

  // Equal Highs (EQH) & Equal Lows (EQL) Liquidity Pools
  const equalLevels: EqualLevel[] = [];
  for (let i = 1; i < swingHighs.length; i++) {
    const prev = swingHighs[i - 1];
    const curr = swingHighs[i];
    const tol = atr[curr.index] * 0.28;
    if (Math.abs(curr.price - prev.price) <= tol && curr.index - prev.index >= 4) {
      equalLevels.push({
        type: 'EQH',
        fromIndex: prev.index,
        toIndex: curr.index,
        price: (prev.price + curr.price) / 2,
      });
    }
  }
  for (let i = 1; i < swingLows.length; i++) {
    const prev = swingLows[i - 1];
    const curr = swingLows[i];
    const tol = atr[curr.index] * 0.28;
    if (Math.abs(curr.price - prev.price) <= tol && curr.index - prev.index >= 4) {
      equalLevels.push({
        type: 'EQL',
        fromIndex: prev.index,
        toIndex: curr.index,
        price: (prev.price + curr.price) / 2,
      });
    }
  }

  // Premium / Equilibrium / Discount Range (last 80 candles institutional dealing range)
  const rangeStart = Math.max(0, n - 85);
  let rangeHigh = -Infinity;
  let rangeLow = Infinity;
  for (let i = rangeStart; i < n; i++) {
    if (candles[i].high > rangeHigh) rangeHigh = candles[i].high;
    if (candles[i].low < rangeLow) rangeLow = candles[i].low;
  }
  const rangeSpan = rangeHigh - rangeLow;
  const premiumDiscount =
    rangeSpan > 0
      ? {
          high: rangeHigh,
          low: rangeLow,
          equilibrium: rangeLow + rangeSpan * 0.5,
          premiumStart: rangeLow + rangeSpan * 0.705,
          discountEnd: rangeLow + rangeSpan * 0.295,
        }
      : null;

  // =========================================================================
  // 2. SIGNALS & OVERLAYS: Smart Trail, Trend Catcher, Neo Cloud, Reversal Zones
  // =========================================================================
  const sens = Math.max(4, Math.min(26, config.signalSensitivity));
  const smartTrail = new Array<number>(n).fill(closes[0]);
  const smartTrailDir = new Array<1 | -1>(n).fill(1);
  const trailMult = 1.6 + sens * 0.1;

  for (let i = 0; i < n; i++) {
    const mid = (candles[i].high + candles[i].low) / 2;
    const up = mid - trailMult * atr[i];
    const dn = mid + trailMult * atr[i];
    if (i === 0) {
      smartTrail[i] = up;
      smartTrailDir[i] = 1;
      continue;
    }
    if (smartTrailDir[i - 1] === 1) {
      const next = Math.max(up, smartTrail[i - 1]);
      if (candles[i].close < next) {
        smartTrailDir[i] = -1;
        smartTrail[i] = dn;
      } else {
        smartTrailDir[i] = 1;
        smartTrail[i] = next;
      }
    } else {
      const next = Math.min(dn, smartTrail[i - 1]);
      if (candles[i].close > next) {
        smartTrailDir[i] = 1;
        smartTrail[i] = up;
      } else {
        smartTrailDir[i] = -1;
        smartTrail[i] = next;
      }
    }
  }

  // Trend Catcher (adaptive Hull Moving Average)
  const trendCatcher = calcHMA(closes, Math.max(8, Math.round(sens * 1.4)));
  const trendCatcherDir: (1 | -1)[] = trendCatcher.map((v, i) =>
    i === 0 ? 1 : v >= trendCatcher[i - 1] ? 1 : -1
  );

  // Neo Cloud (Dual-speed adaptive momentum cloud)
  const neoFast = calcHMA(closes, Math.max(10, Math.round(sens * 1.6)));
  const neoSlow = calcEMA(closes, Math.max(24, Math.round(sens * 3.4)));
  const neoCloudUpper = neoFast;
  const neoCloudLower = neoSlow;

  // Reversal Zones (Dynamic ATR exhaustion envelopes around EMA 34)
  const revBase = calcEMA(closes, 34);
  const reversalUpper = revBase.map((v, i) => v + atr[i] * 2.65);
  const reversalLower = revBase.map((v, i) => v - atr[i] * 2.65);

  // LuxAlgo Confirmation Signals (Buy / Sell / Strong+)
  const luxSignals: LuxSignalMarker[] = [];
  let lastLuxSide: 'BUY' | 'SELL' | null = null;
  for (let i = 15; i < n; i++) {
    const trailFlipBull = smartTrailDir[i] === 1 && smartTrailDir[i - 1] === -1;
    const trailFlipBear = smartTrailDir[i] === -1 && smartTrailDir[i - 1] === 1;
    const catcherFlipBull =
      trendCatcherDir[i] === 1 &&
      trendCatcherDir[i - 1] === -1 &&
      candles[i].close > neoCloudLower[i];
    const catcherFlipBear =
      trendCatcherDir[i] === -1 &&
      trendCatcherDir[i - 1] === 1 &&
      candles[i].close < neoCloudLower[i];

    if ((trailFlipBull || catcherFlipBull) && lastLuxSide !== 'BUY') {
      const strong =
        smartTrailDir[i] === 1 &&
        neoCloudUpper[i] >= neoCloudLower[i] &&
        candles[i].close > candles[i].open;
      luxSignals.push({ index: i, side: 'BUY', strong, price: candles[i].low });
      lastLuxSide = 'BUY';
    } else if ((trailFlipBear || catcherFlipBear) && lastLuxSide !== 'SELL') {
      const strong =
        smartTrailDir[i] === -1 &&
        neoCloudUpper[i] <= neoCloudLower[i] &&
        candles[i].close < candles[i].open;
      luxSignals.push({ index: i, side: 'SELL', strong, price: candles[i].high });
      lastLuxSide = 'SELL';
    }
  }

  // =========================================================================
  // 3. OSCILLATOR MATRIX: Hyper Wave, Money Flow, Reversal Dots, Divergences
  // =========================================================================
  const rsiRaw = calcRSI(closes, 14);
  const centeredRsi = rsiRaw.map((r) => (r - 50) * 1.8); // scaled roughly -90 to +90
  const hyperWave = calcEMA(centeredRsi, 5);
  const hyperWaveSignal = calcEMA(hyperWave, 9);

  // Money Flow Profile (causal 20-bar volume-weighted buying/selling pressure oscillator)
  const rawMf = candles.map((c, idx) => {
    const minBarRange = Math.max(0.00002, Math.abs(c.close) * 0.00003);
    const range = Math.max(minBarRange, c.high - c.low);
    const bodyRatio = (c.close - c.open) / range;
    const vStart = Math.max(0, idx - 20);
    let vSum = 0;
    let vCnt = 0;
    for (let k = vStart; k < idx; k++) {
      if (candles[k].volume > 0) {
        vSum += candles[k].volume;
        vCnt++;
      }
    }
    const localAvgVol = vCnt > 0 ? Math.max(1e-9, vSum / vCnt) : Math.max(1e-9, c.volume);
    const volScale = c.volume > 0 ? Math.min(4.0, c.volume / localAvgVol) : 1.0;
    return bodyRatio * volScale * 45;
  });
  const moneyFlow = calcEMA(rawMf, 7).map((v) => Math.max(-90, Math.min(90, v)));

  // Smart Money Reversal Dots
  const reversalDots: { index: number; direction: 'bullish' | 'bearish'; value: number }[] = [];
  for (let i = 2; i < n; i++) {
    if (
      hyperWave[i - 1] < -36 &&
      hyperWave[i] > hyperWave[i - 1] &&
      hyperWave[i - 1] <= hyperWave[i - 2]
    ) {
      reversalDots.push({ index: i, direction: 'bullish', value: hyperWave[i] });
    }
    if (
      hyperWave[i - 1] > 36 &&
      hyperWave[i] < hyperWave[i - 1] &&
      hyperWave[i - 1] >= hyperWave[i - 2]
    ) {
      reversalDots.push({ index: i, direction: 'bearish', value: hyperWave[i] });
    }
  }

  // Auto Bullish & Bearish Divergences
  const divergences: DivergenceLine[] = [];
  for (let i = 1; i < swingLows.length; i++) {
    const a = swingLows[i - 1];
    const b = swingLows[i];
    if (b.index - a.index >= 6 && b.index - a.index <= 48) {
      if (b.price < a.price && hyperWave[b.index] > hyperWave[a.index] + 5 && hyperWave[a.index] < -10) {
        divergences.push({
          type: 'bullish',
          fromIndex: a.index,
          toIndex: b.index,
          fromOsc: hyperWave[a.index],
          toOsc: hyperWave[b.index],
        });
      }
    }
  }
  for (let i = 1; i < swingHighs.length; i++) {
    const a = swingHighs[i - 1];
    const b = swingHighs[i];
    if (b.index - a.index >= 6 && b.index - a.index <= 48) {
      if (b.price > a.price && hyperWave[b.index] < hyperWave[a.index] - 5 && hyperWave[a.index] > 10) {
        divergences.push({
          type: 'bearish',
          fromIndex: a.index,
          toIndex: b.index,
          fromOsc: hyperWave[a.index],
          toOsc: hyperWave[b.index],
        });
      }
    }
  }

  // =========================================================================
  // 4. PRICE ACTION CONCEPTS (PAC): Auto Trendlines & Liquidity Sweeps
  // =========================================================================
  const trendlines: AutoTrendline[] = [];
  if (swingHighs.length >= 2) {
    const recentHighs = swingHighs.slice(-6);
    for (let i = recentHighs.length - 1; i >= 1; i--) {
      if (recentHighs[i].price < recentHighs[i - 1].price) {
        const p1 = recentHighs[i - 1];
        const p2 = recentHighs[i];
        const slope = (p2.price - p1.price) / Math.max(1, p2.index - p1.index);
        const endIndex = Math.min(n - 1, p2.index + 24);
        trendlines.push({
          type: 'resistance',
          startIndex: p1.index,
          startPrice: p1.price,
          endIndex,
          endPrice: p2.price + slope * (endIndex - p2.index),
        });
        break;
      }
    }
  }
  if (swingLows.length >= 2) {
    const recentLows = swingLows.slice(-6);
    for (let i = recentLows.length - 1; i >= 1; i--) {
      if (recentLows[i].price > recentLows[i - 1].price) {
        const p1 = recentLows[i - 1];
        const p2 = recentLows[i];
        const slope = (p2.price - p1.price) / Math.max(1, p2.index - p1.index);
        const endIndex = Math.min(n - 1, p2.index + 24);
        trendlines.push({
          type: 'support',
          startIndex: p1.index,
          startPrice: p1.price,
          endIndex,
          endPrice: p2.price + slope * (endIndex - p2.index),
        });
        break;
      }
    }
  }

  // Liquidity Sweeps (wick grabs beyond prior swing high/low that close back inside)
  const liquiditySweeps: LiquiditySweep[] = [];
  for (let i = 15; i < n; i++) {
    let recentHigh = -Infinity;
    let recentLow = Infinity;
    for (let j = i - 14; j < i; j++) {
      if (candles[j].high > recentHigh) recentHigh = candles[j].high;
      if (candles[j].low < recentLow) recentLow = candles[j].low;
    }
    const c = candles[i];
    if (c.low < recentLow && c.close > recentLow && c.close > c.open) {
      liquiditySweeps.push({
        index: i,
        direction: 'bullish',
        price: c.low,
        sweptLevel: recentLow,
      });
    } else if (c.high > recentHigh && c.close < recentHigh && c.close < c.open) {
      liquiditySweeps.push({
        index: i,
        direction: 'bearish',
        price: c.high,
        sweptLevel: recentHigh,
      });
    }
  }

  // =========================================================================
  // 5. LIQUIDITY SWINGS & PREDICTIVE RANGES
  // =========================================================================
  const liquiditySwings = swings
    .filter((s) => s.volume >= avgVol * 1.15)
    .slice(-10);

  const lastClose = closes[n - 1];
  const lastAtr = atr[n - 1];
  const rangeAnchor = (calcEMA(closes, 20)[n - 1] + lastClose) / 2;
  const spec = inferPairSpecFromPrice(lastClose, pair);
  const dec = spec.decimals;
  const predictiveRange: PredictiveRange = {
    upper2: Number((rangeAnchor + lastAtr * 3.0).toFixed(dec)),
    upper1: Number((rangeAnchor + lastAtr * 1.5).toFixed(dec)),
    mid: Number(rangeAnchor.toFixed(dec)),
    lower1: Number((rangeAnchor - lastAtr * 1.5).toFixed(dec)),
    lower2: Number((rangeAnchor - lastAtr * 3.0).toFixed(dec)),
  };

  return {
    structures: structures.slice(-14),
    orderBlocks: trimmedOrderBlocks,
    allOrderBlocks: orderBlocks,
    fvgs: trimmedFvgs,
    equalLevels: equalLevels.slice(-6),
    premiumDiscount,
    luxSignals,
    smartTrail,
    smartTrailDir,
    trendCatcher,
    trendCatcherDir,
    neoCloudUpper,
    neoCloudLower,
    reversalUpper,
    reversalLower,
    hyperWave,
    hyperWaveSignal,
    moneyFlow,
    reversalDots: reversalDots.slice(-18),
    divergences: divergences.slice(-8),
    trendlines,
    liquiditySweeps: liquiditySweeps.slice(-10),
    liquiditySwings,
    predictiveRange,
    smcBias: smcTrend,
  };
}
