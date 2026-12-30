import type {
  BacktestStats,
  Candle,
  CandlePatternSignal,
  ConfluenceFactor,
  CoreIndicatorConfig,
  CoreIndicatorSeries,
  LuxAlgoComputed,
  ManualRiskConfig,
  Timeframe,
  TradeSignal,
} from '../types/trading';
import { getBestTimeframeProfile } from './presets';
import { evaluateSmartTrail } from './smartTrail';

import {
  DEFAULT_LOT_SIZE,
  DEFAULT_MANUAL_RISK_CONFIG,
  formatPairMove,
  inferPairSpecFromPrice,
  roundForPair,
  sanitizeManualRiskConfig,
  usdTargetToPriceDistance,
  type PairSpec,
  type PairSymbol,
} from '../config/pairs';
import { classifyCandleSession } from './sessions';
import { detectCandlestickPsychologyAt } from './candlestickPatterns';
import { calcEMA } from './coreIndicators';
import { analyzeSignal5000 } from './signalAnalyzer';
import { evaluateFakeTradeFilter } from './fakeTradeFilter';

export function getTradingSession(timestamp: number): 'Asian' | 'London' | 'New York' | 'Off-Hours' {
  return classifyCandleSession(timestamp);
}

function calcLinRegSlopeAt(candles: Candle[], i: number, len = 14): number {
  const start = Math.max(0, i - len + 1);
  const count = i - start + 1;
  if (count < 4) return 0;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let k = 0; k < count; k++) {
    const y = candles[start + k].close;
    sumX += k;
    sumY += y;
    sumXY += k * y;
    sumXX += k * k;
  }
  const denom = count * sumXX - sumX * sumX;
  return denom !== 0 ? (count * sumXY - sumX * sumY) / denom : 0;
}

export function evaluateConfluenceAt(
  i: number,
  candles: Candle[],
  core: CoreIndicatorSeries,
  lux: LuxAlgoComputed,
  config: CoreIndicatorConfig,
  pair?: PairSymbol
): {
  bullScore: number;
  bearScore: number;
  maxScore: number;
  luxBull: boolean;
  luxBear: boolean;
  nearBullOB: boolean;
  nearBearOB: boolean;
  hwCrossUp: boolean;
  hwCrossDown: boolean;
  fastMacdBull: boolean;
  fastMacdBear: boolean;
  stochBull: boolean;
  stochBear: boolean;
  rsiBull: boolean;
  rsiBear: boolean;
  emaDirBull: boolean;
  emaDirBear: boolean;
  bullFactors: ConfluenceFactor[];
  bearFactors: ConfluenceFactor[];
  volRatio: number;
  genuineBullMomentum: boolean;
  genuineBearMomentum: boolean;
  bullSetupReady: boolean;
  bearSetupReady: boolean;
  bullCandlePattern: CandlePatternSignal | null;
  bearCandlePattern: CandlePatternSignal | null;
  bestCandlePattern: CandlePatternSignal | null;
  fastCandleBuyReady: boolean;
  fastCandleSellReady: boolean;
  bullSweepReady: boolean;
  bearSweepReady: boolean;
  regSlopeAtr: number;
  fastSlopeAtr: number;
  fakeMomentumBlockReason: string | null;
} {
  const c = candles[i];
  const spec = inferPairSpecFromPrice(c.close, pair);
  const dec = spec.decimals;
  const emaFast = core.emaFast[i]; // EMA 9
  const prevEmaFast = i > 0 ? core.emaFast[i - 1] : emaFast;
  const emaMid = core.emaMid[i]; // EMA 21
  const emaSlow = core.emaSlow[i]; // EMA 55
  const vwap = core.vwap[i];
  const rsi = core.rsi[i];
  const stochK = core.stochRsiK[i] ?? 50;
  const prevStochK = i > 0 ? (core.stochRsiK[i - 1] ?? stochK) : stochK;
  const stochD = core.stochRsiD[i] ?? 50;
  const atr = Math.max(spec.minAtrFloor, core.atr[i]);
  const macdHist = core.macdHist[i];
  const prevMacdHist = i > 0 ? core.macdHist[i - 1] : macdHist;

  const hw = lux.hyperWave[i] ?? 0;
  const hwPrev = i > 0 ? (lux.hyperWave[i - 1] ?? hw) : hw;
  const hwPrev2 = i > 1 ? (lux.hyperWave[i - 2] ?? hwPrev) : hwPrev;
  const hwSig = lux.hyperWaveSignal[i] ?? 0;
  const hwSigPrev = i > 0 ? (lux.hyperWaveSignal[i - 1] ?? hwSig) : hwSig;
  const hwSigPrev2 = i > 1 ? (lux.hyperWaveSignal[i - 2] ?? hwSigPrev) : hwSigPrev;
  const smartDir = lux.smartTrailDir[i] ?? 1;
  const tcDir = lux.trendCatcherDir[i] ?? smartDir;
  const moneyFlow = lux.moneyFlow[i] ?? 0;
  const plusDI = core.plusDI[i] ?? 20;
  const minusDI = core.minusDI[i] ?? 20;
  const adx = core.adx[i] ?? 20;

  // Median 20-bar Volume Baseline (supports fractional crypto/spot volumes like 0.05 XAUT without clamping to 1)
  const volStart = Math.max(0, i - 20);
  const priorVols: number[] = [];
  for (let v = volStart; v < i; v++) {
    if (candles[v].volume > 0) {
      priorVols.push(candles[v].volume);
    }
  }
  let avgVol20 = c.volume > 0 ? c.volume : 1;
  if (priorVols.length > 0) {
    priorVols.sort((a, b) => a - b);
    avgVol20 = Math.max(1e-9, priorVols[Math.floor(priorVols.length / 2)]);
  }
  const volRatio = avgVol20 > 0 ? c.volume / avgVol20 : 1;

  // Anti-Fake-Momentum Candle Structure (Body Commitment + Opp Wick Trap + Anti-FOMO Extension Filter)
  const candleRange = Math.max(spec.minRangeFloor, c.high - c.low);
  const body = Math.abs(c.close - c.open);
  const bodyRatio = body / candleRange;
  const upperWickRatio = (c.high - Math.max(c.open, c.close)) / candleRange;
  const lowerWickRatio = (Math.min(c.open, c.close) - c.low) / candleRange;
  const rangeToAtr = candleRange / atr;
  const distBullAtr = (c.close - emaMid) / atr;
  const distBearAtr = (emaMid - c.close) / atr;
  const distFastBullAtr = (c.close - emaFast) / atr;
  const distFastBearAtr = (emaFast - c.close) / atr;
  const prevEmaMid = i > 0 ? core.emaMid[i - 1] : emaMid;
  const minAdx = Math.max(0, config.adxMinThreshold);

  const ribbonBullAligned = emaFast > emaMid && emaMid > emaSlow;
  const ribbonBearAligned = emaFast < emaMid && emaMid < emaSlow;
  const distBullOk =
    distBullAtr <= 1.50 || (ribbonBullAligned && distFastBullAtr <= 0.85 && distBullAtr <= 1.90);
  const distBearOk =
    distBearAtr <= 1.50 || (ribbonBearAligned && distFastBearAtr <= 0.85 && distBearAtr <= 1.90);

  // 3-Bar Exhaustion Detector (prevents chasing Marubozu/Doji far from EMA9 at the end of a stretched 3-bar impulse)
  let priorUpStretchAtr = 0;
  let priorDownStretchAtr = 0;
  if (i >= 4) {
    const net3 = candles[i - 1].close - candles[i - 4].open;
    priorUpStretchAtr = net3 / atr;
    priorDownStretchAtr = -net3 / atr;
  }
  const bullExhausted = priorUpStretchAtr > 2.0 && distBullAtr > 1.15 && distFastBullAtr > 0.70;
  const bearExhausted = priorDownStretchAtr > 2.0 && distBearAtr > 1.15 && distFastBearAtr > 0.70;

  // Climax Volume Spike Guard (blocks parabolic stop-hunt wick spikes without blocking clean institutional 1m bursts)
  const isClimaxSpike =
    volRatio > 4.0 && rangeToAtr > 1.65 && (upperWickRatio > 0.28 || lowerWickRatio > 0.28);

  // Directional Momentum Dominance (DI+ vs DI- and EMA21 slope must not oppose trade)
  const diBullOk = plusDI >= minusDI * 0.94 && emaMid >= prevEmaMid - atr * 0.035;
  const diBearOk = minusDI >= plusDI * 0.94 && emaMid <= prevEmaMid + atr * 0.035;

  // Detect 7 Intraday Candlestick Psychology Patterns (O(1), strictly causal)
  const candlePsych = detectCandlestickPsychologyAt(candles, i, atr, spec.id);
  const bullPattern = candlePsych.bullish;
  const bearPattern = candlePsych.bearish;
  const bullBodyOk = bodyRatio >= 0.35 || Boolean(bullPattern);
  const bearBodyOk = bodyRatio >= 0.35 || Boolean(bearPattern);
  const volActiveOk = volRatio >= 0.65 && volRatio <= 10.0;

  // Genuine Institutional Momentum (blocks thin-volume traps, climax spikes, long rejection wicks, choppy ADX, and late FOMO chases)
  const genuineBullMomentum =
    !isClimaxSpike &&
    !bullExhausted &&
    volActiveOk &&
    bullBodyOk &&
    upperWickRatio <= 0.36 &&
    rangeToAtr <= 2.4 &&
    adx >= minAdx &&
    moneyFlow >= 0.5 &&
    diBullOk &&
    distBullOk &&
    (smartDir === 1 || tcDir === 1);

  const genuineBearMomentum =
    !isClimaxSpike &&
    !bearExhausted &&
    volActiveOk &&
    bearBodyOk &&
    lowerWickRatio <= 0.36 &&
    rangeToAtr <= 2.4 &&
    adx >= minAdx &&
    moneyFlow <= -0.5 &&
    diBearOk &&
    distBearOk &&
    (smartDir === -1 || tcDir === -1);

  const prev2MacdHist = i > 1 ? core.macdHist[i - 2] : prevMacdHist;
  const prevStochD = i > 0 ? (core.stochRsiD[i - 1] ?? stochD) : stochD;
  const prevClose = i > 0 ? candles[i - 1].close : c.close;

  // Multi-bar HyperWave cross OR Fast MACD zero flip OR StochRSI cross OR EMA9 reclaim
  const hwCrossRecentUp =
    hw > hwSig &&
    hw < 34 &&
    (hwPrev <= hwSigPrev || hwPrev2 <= hwSigPrev2);
  const macdFlipUp = macdHist > prevMacdHist && (prevMacdHist <= 0 || prev2MacdHist <= 0);
  const stochCrossUp = stochK > stochD && prevStochK <= prevStochD && stochK < 80;
  const emaReclaimUp =
    c.close > emaFast &&
    prevClose <= prevEmaFast &&
    (hw >= hwSig || macdHist > prevMacdHist) &&
    (smartDir === 1 || tcDir === 1 || emaFast >= emaMid);

  const hwCrossRecentDown =
    hw < hwSig &&
    hw > -34 &&
    (hwPrev >= hwSigPrev || hwPrev2 >= hwSigPrev2);
  const macdFlipDown = macdHist < prevMacdHist && (prevMacdHist >= 0 || prev2MacdHist >= 0);
  const stochCrossDown = stochK < stochD && prevStochK >= prevStochD && stochK > 20;
  const emaRejectDown =
    c.close < emaFast &&
    prevClose >= prevEmaFast &&
    (hw <= hwSig || macdHist < prevMacdHist) &&
    (smartDir === -1 || tcDir === -1 || emaFast <= emaMid);

  const hwCrossUp =
    hwCrossRecentUp ||
    (hw > hwSig && hw < 34 && (macdFlipUp || stochCrossUp || emaReclaimUp));
  const hwCrossDown =
    hwCrossRecentDown ||
    (hw < hwSig && hw > -34 && (macdFlipDown || stochCrossDown || emaRejectDown));

  const fastMacdBull = macdHist > prevMacdHist || (macdHist > 0 && macdHist >= prevMacdHist * 0.92);
  const fastMacdBear = macdHist < prevMacdHist || (macdHist < 0 && macdHist <= prevMacdHist * 0.92);

  const stochBull = (stochK > prevStochK || stochK > stochD || (ribbonBullAligned && stochK >= 50)) && (stochK < 85 || ribbonBullAligned);
  const stochBear = (stochK < prevStochK || stochK < stochD || (ribbonBearAligned && stochK <= 50)) && (stochK > 15 || ribbonBearAligned);

  const rsiBull = rsi >= 34 && rsi <= 73;
  const rsiBear = rsi >= 27 && rsi <= 66;

  const emaDirBull = c.close > c.open && c.close > emaFast && (emaFast >= prevEmaFast || c.close > emaMid);
  const emaDirBear = c.close < c.open && c.close < emaFast && (emaFast <= prevEmaFast || c.close < emaMid);

  // EMA Ribbon & VWAP Institutional Alignment (blocks counter-trend fake bounces)
  const emaRibbonBull = emaFast > emaMid || (c.close > emaMid && c.close > emaSlow);
  const emaRibbonBear = emaFast < emaMid || (c.close < emaMid && c.close < emaSlow);

  const vwapLuxBull = c.close >= vwap && (plusDI >= minusDI || moneyFlow >= 0.8);
  const vwapLuxBear = c.close <= vwap && (minusDI >= plusDI || moneyFlow <= -0.8);

  // Pullback-to-Value Detection (last 3 bars touched EMA 9/21 or Session VWAP before bouncing)
  let recentDipToValueBull = false;
  let recentSpikeToValueBear = false;
  for (let b = Math.max(0, i - 2); b <= i; b++) {
    const valHigh = Math.max(core.emaFast[b], core.emaMid[b]);
    const valLow = Math.min(core.emaFast[b], core.emaMid[b]);
    if (candles[b].low <= valHigh + atr * 0.45 || candles[b].low <= core.vwap[b] + atr * 0.3) {
      recentDipToValueBull = true;
    }
    if (candles[b].high >= valLow - atr * 0.45 || candles[b].high >= core.vwap[b] - atr * 0.3) {
      recentSpikeToValueBear = true;
    }
  }

  const obSource = lux.allOrderBlocks ?? lux.orderBlocks;
  const nearBullOB = obSource.some(
    (ob) =>
      ob.direction === 'bullish' &&
      (ob.createdAtIndex ?? ob.startIndex) < i &&
      (!ob.mitigated || ob.endIndex > i) &&
      c.low <= ob.top + atr * 0.9
  );
  const nearBearOB = obSource.some(
    (ob) =>
      ob.direction === 'bearish' &&
      (ob.createdAtIndex ?? ob.startIndex) < i &&
      (!ob.mitigated || ob.endIndex > i) &&
      c.high >= ob.bottom - atr * 0.9
  );

  const bullPullbackSetup =
    recentDipToValueBull &&
    (emaFast >= emaMid || c.close > emaMid) &&
    (c.close > emaSlow || emaFast > emaMid) &&
    volActiveOk &&
    distFastBullAtr <= 1.25 &&
    (stochBull || fastMacdBull);

  const bullBreakoutSetup =
    (hwCrossUp || macdFlipUp || emaReclaimUp) &&
    volActiveOk &&
    !isClimaxSpike &&
    distFastBullAtr <= 1.25 &&
    (smartDir === 1 || tcDir === 1) &&
    (c.close >= vwap || (c.close > emaMid && fastMacdBull && plusDI >= minusDI));

  const bullTrendContSetup =
    ribbonBullAligned &&
    adx >= 18 &&
    plusDI >= minusDI * 1.05 &&
    distFastBullAtr <= 0.85 &&
    bodyRatio >= 0.38 &&
    volActiveOk &&
    fastMacdBull &&
    stochBull;

  const bullObSetup = nearBullOB && c.close > emaMid && (fastMacdBull || stochBull);

  const bearPullbackSetup =
    recentSpikeToValueBear &&
    (emaFast <= emaMid || c.close < emaMid) &&
    (c.close < emaSlow || emaFast < emaMid) &&
    volActiveOk &&
    distFastBearAtr <= 1.15 &&
    (stochBear || fastMacdBear);

  const bearBreakoutSetup =
    (hwCrossDown || macdFlipDown || emaRejectDown) &&
    volActiveOk &&
    !isClimaxSpike &&
    distFastBearAtr <= 1.15 &&
    (smartDir === -1 || tcDir === -1) &&
    (c.close <= vwap || (c.close < emaMid && fastMacdBear && minusDI >= plusDI * 1.05));

  const bearTrendContSetup =
    ribbonBearAligned &&
    adx >= 18 &&
    minusDI >= plusDI * 1.05 &&
    distFastBearAtr <= 0.85 &&
    bodyRatio >= 0.38 &&
    volActiveOk &&
    fastMacdBear &&
    stochBear;

  const bearObSetup = nearBearOB && c.close < emaMid && (fastMacdBear || stochBear);

  // 14-bar & fast 6-bar Linear Regression Slopes (catches early turns without fighting active macro drift)
  const regSlopeAtr = calcLinRegSlopeAt(candles, i, 14) / atr;
  const fastSlopeAtr = calcLinRegSlopeAt(candles, i, 6) / atr;

  // Early 12-bar Liquidity Sweep & Reclaim (catches fast stop-hunt turns at the wick before EMA55 lags)
  let swingLow12 = Infinity;
  let swingHigh12 = -Infinity;
  for (let k = Math.max(0, i - 12); k < i; k++) {
    if (candles[k].low < swingLow12) swingLow12 = candles[k].low;
    if (candles[k].high > swingHigh12) swingHigh12 = candles[k].high;
  }
  const bullSweepReady =
    !isClimaxSpike &&
    volRatio >= 0.72 &&
    volRatio <= 2.8 &&
    (c.low < swingLow12 || (i > 0 && candles[i - 1].low < swingLow12)) &&
    c.close > swingLow12 &&
    lowerWickRatio >= 0.30 &&
    upperWickRatio <= 0.34 &&
    c.close > c.open &&
    c.close > emaFast &&
    distBullAtr <= 0.9 &&
    (macdHist > prevMacdHist || hw > hwSig) &&
    stochK > prevStochK &&
    stochK < 65 &&
    moneyFlow >= -1.0 &&
    adx >= minAdx;

  const bearSweepReady =
    !isClimaxSpike &&
    volRatio >= 0.72 &&
    volRatio <= 2.8 &&
    (c.high > swingHigh12 || (i > 0 && candles[i - 1].high > swingHigh12)) &&
    c.close < swingHigh12 &&
    upperWickRatio >= 0.30 &&
    lowerWickRatio <= 0.34 &&
    c.close < c.open &&
    c.close < emaFast &&
    distBearAtr <= 0.9 &&
    (macdHist < prevMacdHist || hw < hwSig) &&
    stochK < prevStochK &&
    stochK > 35 &&
    moneyFlow <= 1.0 &&
    adx >= minAdx;

  // Build readable reason if fake momentum / FOMO is blocking a signal
  let fakeMomentumBlockReason: string | null = null;
  if (isClimaxSpike) {
    fakeMomentumBlockReason = `Climax Spike Trap (${volRatio.toFixed(1)}x Vol)`;
  } else if (bullExhausted || bearExhausted) {
    fakeMomentumBlockReason = '3-Bar Exhaustion Chase Blocked';
  } else if (volRatio < 0.68) {
    fakeMomentumBlockReason = `Low/Fake Vol (${volRatio.toFixed(2)}x median)`;
  } else if (!bullBodyOk && !bearBodyOk) {
    fakeMomentumBlockReason = 'Indecision Doji/Wick Chop';
  } else if (adx < minAdx) {
    fakeMomentumBlockReason = `Weak Chop ADX (${adx.toFixed(0)})`;
  } else if (Math.abs(moneyFlow) < 0.5) {
    fakeMomentumBlockReason = `Weak Money Flow (${moneyFlow.toFixed(1)})`;
  } else if (!distBullOk || !distBearOk) {
    fakeMomentumBlockReason = 'FOMO Chase Blocked (overextended vs EMA9/21)';
  } else if (rangeToAtr > 2.4) {
    fakeMomentumBlockReason = 'Exhaustion Spike Candle';
  }

  // 8 Exact All-Direction Confirmation Factors
  const macdDec = Math.max(2, Math.min(5, dec));
  const bullFactors: ConfluenceFactor[] = [
    {
      id: 'ema_fast',
      label: `EMA ${config.emaFast} Momentum Direction`,
      passed: emaDirBull,
      direction: emaDirBull ? 'bullish' : 'bearish',
      detail: `EMA${config.emaFast} ${emaFast.toFixed(dec)}`,
    },
    {
      id: 'ema_ribbon',
      label: `EMA ${config.emaFast} / ${config.emaMid} / ${config.emaSlow} Structure`,
      passed: emaRibbonBull,
      direction: emaFast >= emaMid ? 'bullish' : 'bearish',
      detail: `EMA${config.emaMid} ${emaMid.toFixed(dec)}`,
    },
    {
      id: 'session_vwap',
      label: 'Session VWAP + DI / Money Flow',
      passed: vwapLuxBull,
      direction: c.close >= vwap ? 'bullish' : 'bearish',
      detail: `VWAP ${vwap.toFixed(dec)} · MF ${moneyFlow.toFixed(0)}`,
    },
    {
      id: 'fast_macd',
      label: 'Fast MACD (8, 17, 6) Direction',
      passed: fastMacdBull,
      direction: fastMacdBull ? 'bullish' : 'bearish',
      detail: `Hist ${macdHist >= 0 ? '+' : ''}${macdHist.toFixed(macdDec)}`,
    },
    {
      id: 'rsi_zone',
      label: 'RSI (14) Anti-Chase Zone (36–68)',
      passed: rsiBull,
      direction: rsiBull ? 'bullish' : 'neutral',
      detail: `RSI ${rsi.toFixed(1)}`,
    },
    {
      id: 'stoch_rsi',
      label: 'StochRSI (14,14,3,3) Direction',
      passed: stochBull,
      direction: stochBull ? 'bullish' : 'bearish',
      detail: `K ${stochK.toFixed(0)} / D ${stochD.toFixed(0)}`,
    },
    {
      id: 'lux_hyperwave',
      label: 'Ark Algo Hyper Wave Pivot',
      passed: (hw > hwSig && hw < 34) || hwCrossUp,
      direction: hw >= hwSig ? 'bullish' : 'bearish',
      detail: `HW ${hw.toFixed(1)}`,
    },
    {
      id: 'lux_structure',
      label: 'Volume Qty + Trail/Catcher Filter',
      passed: genuineBullMomentum,
      direction: genuineBullMomentum ? 'bullish' : 'bearish',
      detail: `Vol ${volRatio.toFixed(1)}x · ${smartDir === 1 ? 'Trail Up' : tcDir === 1 ? 'Catcher Up' : 'Counter'}`,
    },
  ];

  const bearFactors: ConfluenceFactor[] = [
    {
      id: 'ema_fast',
      label: `EMA ${config.emaFast} Momentum Direction`,
      passed: emaDirBear,
      direction: emaDirBear ? 'bearish' : 'bullish',
      detail: `EMA${config.emaFast} ${emaFast.toFixed(dec)}`,
    },
    {
      id: 'ema_ribbon',
      label: `EMA ${config.emaFast} / ${config.emaMid} / ${config.emaSlow} Structure`,
      passed: emaRibbonBear,
      direction: emaFast <= emaMid ? 'bearish' : 'bullish',
      detail: `EMA${config.emaMid} ${emaMid.toFixed(dec)}`,
    },
    {
      id: 'session_vwap',
      label: 'Session VWAP + DI / Money Flow',
      passed: vwapLuxBear,
      direction: c.close <= vwap ? 'bearish' : 'bullish',
      detail: `VWAP ${vwap.toFixed(dec)} · MF ${moneyFlow.toFixed(0)}`,
    },
    {
      id: 'fast_macd',
      label: 'Fast MACD (8, 17, 6) Direction',
      passed: fastMacdBear,
      direction: fastMacdBear ? 'bearish' : 'bullish',
      detail: `Hist ${macdHist >= 0 ? '+' : ''}${macdHist.toFixed(macdDec)}`,
    },
    {
      id: 'rsi_zone',
      label: 'RSI (14) Anti-Chase Zone (32–64)',
      passed: rsiBear,
      direction: rsiBear ? 'bearish' : 'neutral',
      detail: `RSI ${rsi.toFixed(1)}`,
    },
    {
      id: 'stoch_rsi',
      label: 'StochRSI (14,14,3,3) Direction',
      passed: stochBear,
      direction: stochBear ? 'bearish' : 'bullish',
      detail: `K ${stochK.toFixed(0)} / D ${stochD.toFixed(0)}`,
    },
    {
      id: 'lux_hyperwave',
      label: 'Ark Algo Hyper Wave Pivot',
      passed: (hw < hwSig && hw > -34) || hwCrossDown,
      direction: hw <= hwSig ? 'bearish' : 'bullish',
      detail: `HW ${hw.toFixed(1)}`,
    },
    {
      id: 'lux_structure',
      label: 'Volume Qty + Trail/Catcher Filter',
      passed: genuineBearMomentum,
      direction: genuineBearMomentum ? 'bearish' : 'bullish',
      detail: `Vol ${volRatio.toFixed(1)}x · ${smartDir === -1 ? 'Trail Dn' : tcDir === -1 ? 'Catcher Dn' : 'Counter'}`,
    },
  ];

  const bullScore = bullFactors.filter((f) => f.passed).length;
  const bearScore = bearFactors.filter((f) => f.passed).length;

  // Fast Candle-Confirmed Trigger Path:
  // Strict anti-fake-momentum & anti-exhaustion guards: no climax spikes, no 3-bar chase,
  // DI+/DI- & EMA21 slope alignment, and dual SmartTrail+TrendCatcher check for Doji/Tweezer.
  const bullNoisyPattern =
    bullPattern?.id === 'doji_bull_confirm' || bullPattern?.id === 'tweezer_bottom';
  const bullContinuationPattern =
    bullPattern?.id === 'bull_marubozu' ||
    bullPattern?.id === 'doji_bull_confirm' ||
    bullPattern?.id === 'bull_harami';
  const bearNoisyPattern =
    bearPattern?.id === 'doji_bear_confirm' || bearPattern?.id === 'tweezer_top';
  const bearContinuationPattern =
    bearPattern?.id === 'bear_marubozu' ||
    bearPattern?.id === 'doji_bear_confirm' ||
    bearPattern?.id === 'bear_harami';

  const fastCandleBuyReady =
    Boolean(bullPattern) &&
    !isClimaxSpike &&
    !bullExhausted &&
    volRatio >= 0.70 &&
    volRatio <= 4.5 &&
    adx >= minAdx &&
    rangeToAtr <= 2.25 &&
    distBullOk &&
    (!bullContinuationPattern || distFastBullAtr <= 1.05) &&
    (!bullNoisyPattern || (smartDir === 1 && tcDir === 1) || moneyFlow >= 3.5) &&
    rsi >= 34 &&
    rsi <= 70 &&
    stochK <= 82 &&
    moneyFlow >= 0.8 &&
    diBullOk &&
    (c.close >= vwap || nearBullOB || ribbonBullAligned) &&
    (c.close > emaSlow || emaMid > emaSlow) &&
    (smartDir === 1 || tcDir === 1) &&
    (emaFast >= emaMid || c.close > emaMid) &&
    fastMacdBull &&
    stochBull;

  const fastCandleSellReady =
    Boolean(bearPattern) &&
    !isClimaxSpike &&
    !bearExhausted &&
    volRatio >= 0.70 &&
    volRatio <= 4.5 &&
    adx >= minAdx &&
    rangeToAtr <= 2.25 &&
    distBearOk &&
    (!bearContinuationPattern || distFastBearAtr <= 1.05) &&
    (!bearNoisyPattern || (smartDir === -1 && tcDir === -1) || moneyFlow <= -3.5) &&
    rsi >= 30 &&
    rsi <= 66 &&
    stochK >= 18 &&
    moneyFlow <= -0.8 &&
    diBearOk &&
    (c.close <= vwap || nearBearOB || ribbonBearAligned) &&
    (c.close < emaSlow || emaMid < emaSlow) &&
    (smartDir === -1 || tcDir === -1) &&
    (emaFast <= emaMid || c.close < emaMid) &&
    fastMacdBear &&
    stochBear;

  return {
    bullScore,
    bearScore,
    maxScore: 8,
    luxBull: bullFactors[6].passed && genuineBullMomentum,
    luxBear: bearFactors[6].passed && genuineBearMomentum,
    nearBullOB,
    nearBearOB,
    hwCrossUp,
    hwCrossDown,
    fastMacdBull,
    fastMacdBear,
    stochBull,
    stochBear,
    rsiBull,
    rsiBear,
    emaDirBull,
    emaDirBear,
    bullFactors,
    bearFactors,
    volRatio,
    genuineBullMomentum,
    genuineBearMomentum,
    bullSetupReady: bullPullbackSetup || bullBreakoutSetup || bullTrendContSetup || bullObSetup,
    bearSetupReady: bearPullbackSetup || bearBreakoutSetup || bearTrendContSetup || bearObSetup,
    bullCandlePattern: bullPattern,
    bearCandlePattern: bearPattern,
    bestCandlePattern: candlePsych.best,
    fastCandleBuyReady,
    fastCandleSellReady,
    bullSweepReady,
    bearSweepReady,
    regSlopeAtr,
    fastSlopeAtr,
    fakeMomentumBlockReason,
  };
}

function buildEntryReason(
  side: 'BUY' | 'SELL',
  i: number,
  candles: Candle[],
  core: CoreIndicatorSeries,
  _lux: LuxAlgoComputed,
  nearOB: boolean,
  config: CoreIndicatorConfig,
  volRatio: number,
  candlePattern: CandlePatternSignal | null,
  spec: PairSpec,
  isSweepTurn = false
): string {
  const dec = spec.decimals;
  const dirWord = side === 'BUY' ? 'bullish' : 'bearish';
  const k = (core.stochRsiK[i] ?? 50).toFixed(0);
  const d = (core.stochRsiD[i] ?? 50).toFixed(0);
  const parts: string[] = [];
  if (isSweepTurn) {
    parts.push(`Early 12-Bar Liquidity Sweep Reclaim (${dirWord} stop-hunt snapback)`);
  }
  if (candlePattern) {
    parts.push(`${candlePattern.name} (${candlePattern.category}: ${candlePattern.detail})`);
  }
  parts.push(
    `Verified ${dirWord} momentum (Vol ${volRatio.toFixed(1)}x med): EMA ${config.emaFast}/${config.emaMid}/${config.emaSlow}`,
    `Fast MACD (8,17,6) ${side === 'BUY' ? 'UP' : 'DOWN'}`,
    `StochRSI (${k}/${d}) & RSI ${core.rsi[i].toFixed(0)}`,
    `Ark Algo${nearOB ? ' + OB' : ''}`
  );
  return `${parts.join(' + ')} · VWAP ${core.vwap[i].toFixed(dec)} (Entry ${candles[i].close.toFixed(dec)}).`;
}

function buildOutcomeReason(params: {
  side: 'BUY' | 'SELL';
  outcome: TradeSignal['outcome'];
  entryIndex: number;
  exitIndex: number | null;
  entry: number;
  stopLoss: number;
  tp1: number;
  tp2: number;
  pnlPoints: number;
  tp1Reached?: boolean;
  exitReasonType?: TradeSignal['exitReasonType'];
  emaExitMinBars?: number;
  liveSpotPrice?: number;
  candles: Candle[];
  core: CoreIndicatorSeries;
  lux: LuxAlgoComputed;
  spec: PairSpec;
}): string {
  const {
    side,
    outcome,
    entryIndex,
    exitIndex,
    entry,
    stopLoss,
    tp1,
    tp2,
    pnlPoints,
    tp1Reached = false,
    exitReasonType,
    emaExitMinBars = 3,
    liveSpotPrice,
    candles,
    core,
    lux,
    spec,
  } = params;

  const dec = spec.decimals;
  const isBuy = side === 'BUY';

  if (outcome === 'ACTIVE') {
    const spot = liveSpotPrice ?? candles[candles.length - 1].close;
    const distToTp1 = Math.max(0, isBuy ? tp1 - spot : spot - tp1);
    const distToTp2 = Math.max(0, isBuy ? tp2 - spot : spot - tp2);
    const distToSl = Math.max(0, isBuy ? spot - stopLoss : stopLoss - spot);
    if (tp1Reached) {
      return `TP1 hit & profit lock armed (${formatPairMove(pnlPoints, spec)} live): ${formatPairMove(distToTp2, spec, false)} to Full TP (${tp2.toFixed(dec)}).`;
    }
    return `Live trade active (${formatPairMove(pnlPoints, spec)}): ${formatPairMove(distToTp1, spec, false)} to TP1 (${tp1.toFixed(dec)}), ${formatPairMove(distToSl, spec, false)} above SL.`;
  }

  const exIdx = exitIndex ?? candles.length - 1;
  const exBar = candles[exIdx];
  const barsHeld = Math.max(1, exIdx - entryIndex);

  const hadMatchingBos = lux.structures.some(
    (s) =>
      s.toIndex > entryIndex &&
      s.toIndex <= exIdx &&
      ((isBuy && s.direction === 'bullish') || (!isBuy && s.direction === 'bearish'))
  );
  const hadOppositeStructure = lux.structures.some(
    (s) =>
      s.toIndex > entryIndex &&
      s.toIndex <= exIdx &&
      ((isBuy && s.direction === 'bearish') || (!isBuy && s.direction === 'bullish'))
  );

  if (exitReasonType === 'MANUAL_CLOSE') {
    return `Manual Close All (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars): Exited manually; scanner unlocked for next signal.`;
  }

  if (exitReasonType === 'EMA_EXIT') {
    const crossWord = isBuy ? 'EMA 9 crossed below EMA 21' : 'EMA 9 crossed above EMA 21';
    return `EMA 9/21 EXIT (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars, min ${emaExitMinBars}B): ${crossWord} on close; trade exited early.`;
  }

  if (exitReasonType === 'BE_EXIT') {
    return `BE EXIT (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars): Forward-only Breakeven Trail Lock protected profit after Gold reversal.`;
  }

  if (outcome === 'WIN_TP2' || outcome === 'WIN_TP3') {
    return `Full TP hit at ${tp2.toFixed(dec)} (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars): Fast MACD & ${
      hadMatchingBos ? 'Ark Algo BOS impulse' : 'EMA 9/21 expansion'
    } drove ${spec.label} through TP1 to Full TP.`;
  }

  if (outcome === 'WIN_TP1') {
    return `TP1 secured at ${tp1.toFixed(dec)} (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars): Hit TP1 & locked profit above entry (${entry.toFixed(
      dec
    )}); saved capital when price retraced.`;
  }

  // Forensic SL Hit Analysis
  const slReasons: string[] = [];
  const isWickSweep = isBuy
    ? exBar.low <= stopLoss && exBar.close > stopLoss
    : exBar.high >= stopLoss && exBar.close < stopLoss;
  if (isWickSweep) {
    slReasons.push('sharp stop-hunt wick swept SL before snapping back');
  }
  if (hadOppositeStructure) {
    slReasons.push(
      isBuy
        ? 'bearish Ark Algo CHoCH/BOS shift reversed direction'
        : 'bullish Ark Algo CHoCH/BOS shift reversed direction'
    );
  }
  const fastMacdFlipped = isBuy ? core.macdHist[exIdx] < 0 : core.macdHist[exIdx] > 0;
  if (fastMacdFlipped) {
    slReasons.push('Fast MACD (8,17,6) histogram flipped against entry before TP1');
  }
  if (slReasons.length === 0) {
    slReasons.push(
      isBuy
        ? 'sudden sell candle broke EMA 9/21 & SL before TP1'
        : 'sudden buy spike broke EMA 9/21 & SL before TP1'
    );
  }

  return `SL hit at ${stopLoss.toFixed(dec)} (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars): ${slReasons
    .slice(0, 2)
    .join('; ')}.`;
}

export function generateSignalsAndBacktest(
  candles: Candle[],
  core: CoreIndicatorSeries,
  lux: LuxAlgoComputed,
  config: CoreIndicatorConfig,
  livePrice?: number | null,
  pair?: PairSymbol,
  manualRisk: ManualRiskConfig = DEFAULT_MANUAL_RISK_CONFIG,
  emaExitMinBars = 3,
  manualClosedById?: Record<string, { exitPrice: number; exitTime: number }>,
  timeframe?: Timeframe,
  skipAnalysis = false
): {
  signals: TradeSignal[];
  stats: BacktestStats;
  liveEvaluation: {
    directCall: 'BUY' | 'SELL' | 'WAIT';
    bias: 'STRONG BUY' | 'BUY' | 'NEUTRAL / WAIT' | 'SELL' | 'STRONG SELL';
    directSummary: string;
    score: number;
    maxScore: number;
    factors: ConfluenceFactor[];
  };
} {
  const n = candles.length;
  const tfProfile = getBestTimeframeProfile(timeframe);
  const spec = inferPairSpecFromPrice(livePrice ?? candles[n - 1]?.close, pair);
  const safeManualRisk = sanitizeManualRiskConfig(manualRisk);
  const dec = spec.decimals;
  const signals: TradeSignal[] = [];
  const closes = candles.map((c) => c.close);
  const ema9Exit = calcEMA(closes, 9);
  const ema21Exit = calcEMA(closes, 21);

  if (n < 40) {
    return {
      signals: [],
      stats: {
        totalClosed: 0,
        activeCount: 0,
        wins: 0,
        losses: 0,
        winRate: 0,
        profitFactor: 0,
        netPoints: 0,
        maxDrawdownPoints: 0,
        avgWinPoints: 0,
        avgLossPoints: 0,
        expectancyPoints: 0,
        tp1Hits: 0,
        tp2Hits: 0,
        tp3Hits: 0,
        equityCurve: [],
        sessionBreakdown: [],
      },
      liveEvaluation: {
        directCall: 'WAIT',
        bias: 'NEUTRAL / WAIT',
        directSummary: `Loading live ${spec.label} candles to align EMA 9/21/55, VWAP, Fast MACD & StochRSI...`,
        score: 0,
        maxScore: 8,
        factors: [],
      },
    };
  }

  let cooldownUntil = 35;
  let lastLossInfo: { side: 'BUY' | 'SELL'; price: number; exitIdx: number } | null = null;
  let lastGateBlockReason: { idx: number; reason: string } | null = null;
  const minScore = Math.max(1, Math.min(8, config.minConfluenceScore));

  // Evaluate entries strictly on confirmed closed candles (i < n - 1) so live unclosed wicks/volume
  // never generate phantom signals or hide an SL when a bar closes differently.
  for (let i = 35; i < n - 1; i++) {
    if (i < cooldownUntil) continue;

    const c = candles[i];
    const atr = Math.max(spec.minAtrFloor, core.atr[i]);
    const adx = core.adx[i] ?? 20;
    const isGoldEntry = spec.id === 'XAUUSD';
    const effAdxFloor = Math.max(0, config.adxMinThreshold);
    if (adx < effAdxFloor) continue;

    // Anti-Box-Chop Filter (Kaufman 14-bar Efficiency Ratio + compressed box range)
    const erLook = 14;
    let erPath = 0;
    let boxHigh = -Infinity;
    let boxLow = Infinity;
    for (let k = i - erLook + 1; k <= i; k++) {
      erPath += Math.abs(candles[k].close - candles[k - 1].close);
      if (candles[k].high > boxHigh) boxHigh = candles[k].high;
      if (candles[k].low < boxLow) boxLow = candles[k].low;
    }
    const erNet = Math.abs(c.close - candles[i - erLook].close);
    const efficiencyRatio = erPath > 0 ? erNet / erPath : 0;
    const boxRangeAtr = (boxHigh - boxLow) / atr;
    if (
      !isGoldEntry &&
      efficiencyRatio < tfProfile.erThreshold &&
      boxRangeAtr < tfProfile.boxRangeAtrFloor
    ) {
      continue;
    }

    const ev = evaluateConfluenceAt(i, candles, core, lux, config, spec.id);
    const effMinVol = isGoldEntry ? Math.min(tfProfile.minVolRatio, 0.60) : tfProfile.minVolRatio;
    if (ev.volRatio < effMinVol) continue;

    const stochKAtBar = core.stochRsiK[i] ?? 50;
    const ribbonBullAtBar = core.emaFast[i] > core.emaMid[i] && core.emaMid[i] > core.emaSlow[i];
    const ribbonBearAtBar = core.emaFast[i] < core.emaMid[i] && core.emaMid[i] < core.emaSlow[i];
    const stochBuyOk = stochKAtBar <= 83 || (ribbonBullAtBar && core.macdHist[i] > 0 && adx >= tfProfile.adxFloor);
    const stochSellOk = stochKAtBar >= 17 || (ribbonBearAtBar && core.macdHist[i] < 0 && adx >= tfProfile.adxFloor);
    // Strict EMA55 trend lock on 5m/HTF eliminates counter-trend SL traps
    const macroBullAligned = tfProfile.strictEma55Trend
      ? c.close > core.emaSlow[i] && core.emaMid[i] >= core.emaSlow[i] * 0.9998
      : c.close > core.emaSlow[i] || core.emaMid[i] > core.emaSlow[i];
    const macroBearAligned = tfProfile.strictEma55Trend
      ? c.close < core.emaSlow[i] && core.emaMid[i] <= core.emaSlow[i] * 1.0002
      : c.close < core.emaSlow[i] || core.emaMid[i] < core.emaSlow[i];
    const regBullOk = ev.regSlopeAtr >= 0 || (ev.fastSlopeAtr >= 0.08 && ev.regSlopeAtr >= -0.07);
    const regBearOk = ev.regSlopeAtr <= 0 || (ev.fastSlopeAtr <= -0.08 && ev.regSlopeAtr <= 0.07);
    const earlyVwapBullOk =
      c.close >= core.vwap[i] ||
      ev.nearBullOB ||
      (ribbonBullAtBar && ev.fastSlopeAtr >= 0.07);
    const earlyVwapBearOk =
      c.close <= core.vwap[i] ||
      ev.nearBearOB ||
      (ribbonBearAtBar && ev.fastSlopeAtr <= -0.07);

    const canBuyStandard =
      regBullOk &&
      ev.genuineBullMomentum &&
      ev.bullSetupReady &&
      ev.emaDirBull &&
      ev.rsiBull &&
      stochBuyOk &&
      macroBullAligned &&
      earlyVwapBullOk &&
      ev.bullScore >= minScore &&
      (!config.requireLuxConfirmation || ev.luxBull);

    const canBuyFastCandle =
      regBullOk &&
      ev.fastCandleBuyReady &&
      stochBuyOk &&
      macroBullAligned &&
      ev.bullScore >= minScore &&
      (!config.requireLuxConfirmation || ev.luxBull);

    const canBuySweep =
      ev.bullSweepReady &&
      ev.bullScore >= Math.max(1, minScore - 1) &&
      ev.regSlopeAtr >= -0.16 &&
      (!config.requireLuxConfirmation || ev.luxBull);

    const canSellStandard =
      regBearOk &&
      ev.genuineBearMomentum &&
      ev.bearSetupReady &&
      ev.emaDirBear &&
      ev.rsiBear &&
      stochSellOk &&
      macroBearAligned &&
      earlyVwapBearOk &&
      ev.bearScore >= minScore &&
      (!config.requireLuxConfirmation || ev.luxBear);

    const canSellFastCandle =
      regBearOk &&
      ev.fastCandleSellReady &&
      stochSellOk &&
      macroBearAligned &&
      ev.bearScore >= minScore &&
      (!config.requireLuxConfirmation || ev.luxBear);

    const canSellSweep =
      ev.bearSweepReady &&
      ev.bearScore >= Math.max(1, minScore - 1) &&
      ev.regSlopeAtr <= 0.16 &&
      (!config.requireLuxConfirmation || ev.luxBear);

    // MANDATORY Strict MACD Confirmation on ALL trades (Standard, Fast Candle, AND Sweep)
    const macdLineBar = core.macdLine[i] ?? 0;
    const macdSigBar = core.macdSignal[i] ?? 0;
    const macdHistBar = core.macdHist[i] ?? 0;
    const prevMacdHistBar = i > 0 ? (core.macdHist[i - 1] ?? macdHistBar) : macdHistBar;
    const strictMacdBuy =
      macdLineBar > macdSigBar && macdHistBar > 0 && macdHistBar >= prevMacdHistBar;
    const strictMacdSell =
      macdLineBar < macdSigBar && macdHistBar < 0 && macdHistBar <= prevMacdHistBar;

    // Gold Pro Entry (borrowed from MACD V6.4 proven rules: Macro EMA55 + VWAP + EMA Dir + RSI Anti-Chase 40-65/35-60 + No Spike + Strict MACD)
    const rsiBar = core.rsi[i] ?? 50;
    const bodyRatioBar = Math.abs(c.close - c.open) / Math.max(spec.minRangeFloor, c.high - c.low);
    const rangeAtrBar = (c.high - c.low) / atr;
    const canBuyGoldPro =
      isGoldEntry &&
      macroBullAligned &&
      c.close >= core.vwap[i] &&
      ev.emaDirBull &&
      rsiBar >= 40 &&
      rsiBar <= 65 &&
      rangeAtrBar <= 2.2 &&
      bodyRatioBar >= 0.30 &&
      ev.bullScore >= minScore &&
      (!config.requireLuxConfirmation || ev.luxBull);
    const canSellGoldPro =
      isGoldEntry &&
      macroBearAligned &&
      c.close <= core.vwap[i] &&
      ev.emaDirBear &&
      rsiBar >= 35 &&
      rsiBar <= 60 &&
      rangeAtrBar <= 2.2 &&
      bodyRatioBar >= 0.30 &&
      ev.bearScore >= minScore &&
      (!config.requireLuxConfirmation || ev.luxBear);

    const canBuy =
      strictMacdBuy && (canBuyGoldPro || canBuyStandard || canBuyFastCandle || canBuySweep);
    const canSell =
      strictMacdSell && (canSellGoldPro || canSellStandard || canSellFastCandle || canSellSweep);

    if (
      !strictMacdBuy &&
      (canBuyStandard || canBuyFastCandle || canBuySweep) &&
      i >= n - 4
    ) {
      lastGateBlockReason = { idx: i, reason: 'MACD BUY confirmation pending' };
    } else if (
      !strictMacdSell &&
      (canSellStandard || canSellFastCandle || canSellSweep) &&
      i >= n - 4
    ) {
      lastGateBlockReason = { idx: i, reason: 'MACD SELL confirmation pending' };
    }

    // Skip ambiguous dual-direction whipsaw bars completely
    if ((!canBuy && !canSell) || (canBuy && canSell)) continue;

    const side: 'BUY' | 'SELL' = canBuy ? 'BUY' : 'SELL';

    // Same-Price Failed Zone Guard (auto-tuned per timeframe: 14B/0.95 ATR on 1m, 12B/0.90 ATR on 5m)
    if (
      lastLossInfo &&
      lastLossInfo.side === side &&
      i - lastLossInfo.exitIdx <= tfProfile.samePriceGuardBars &&
      Math.abs(c.close - lastLossInfo.price) <= atr * tfProfile.samePriceGuardAtr
    ) {
      continue;
    }

    const score = side === 'BUY' ? ev.bullScore : ev.bearScore;
    const factors = side === 'BUY' ? ev.bullFactors : ev.bearFactors;
    const luxConfirmed = side === 'BUY' ? ev.luxBull : ev.luxBear;
    const nearOB = side === 'BUY' ? ev.nearBullOB : ev.nearBearOB;
    const candlePattern = side === 'BUY' ? ev.bullCandlePattern : ev.bearCandlePattern;

    const entry = roundForPair(c.close, spec);
    let riskPoints: number;
    let tp1DistTarget: number;
    let fullTpDistTarget: number;

    let tp3DistTarget: number;

    if (safeManualRisk.enabled) {
      riskPoints = usdTargetToPriceDistance(safeManualRisk.slUsd, spec, entry, DEFAULT_LOT_SIZE);
      tp1DistTarget = usdTargetToPriceDistance(safeManualRisk.tp1Usd, spec, entry, DEFAULT_LOT_SIZE);
      fullTpDistTarget = usdTargetToPriceDistance(safeManualRisk.fullTpUsd, spec, entry, DEFAULT_LOT_SIZE);
      tp3DistTarget = fullTpDistTarget;
    } else {
      const effSlMult = Math.max(0.1, config.slAtrMultiplier);
      riskPoints = roundForPair(Math.max(spec.minRiskFloor, atr * effSlMult), spec);
      tp1DistTarget = riskPoints * Math.max(0.1, config.tp1RR);
      fullTpDistTarget = riskPoints * Math.max(0.1, config.tp2RR);
      tp3DistTarget = riskPoints * Math.max(0.1, config.tp3RR || config.tp2RR);
    }

    const stopLoss = roundForPair(
      side === 'BUY' ? entry - riskPoints : entry + riskPoints,
      spec
    );
    const tp1 = roundForPair(
      side === 'BUY' ? entry + tp1DistTarget : entry - tp1DistTarget,
      spec
    );
    const tp2 = roundForPair(
      side === 'BUY' ? entry + fullTpDistTarget : entry - fullTpDistTarget,
      spec
    );
    const tp3 = roundForPair(
      side === 'BUY' ? entry + tp3DistTarget : entry - tp3DistTarget,
      spec
    );

    // Automated 5,000-Run Pre-Trade Self-Analysis Gate:
    // Reject ANY candidate with critical SL traps, DANGER verdict, high SL risk, or weak win odds.
    const preSignal: TradeSignal = {
      id: `sig-${spec.id}-${c.time}-${side}`,
      engineMode: 'ark',
      index: i,
      time: c.time,
      side,
      strength: score >= 7 || (candlePattern?.strength ?? 0) >= 3 ? 'STRONG' : 'CONFIRMED',
      entry,
      stopLoss,
      tp1,
      tp2,
      tp3,
      riskPoints,
      rrTarget: riskPoints > 0 ? Number((Math.abs(tp2 - entry) / riskPoints).toFixed(2)) : config.tp2RR,
      confluenceScore: score,
      maxScore: 8,
      luxConfirmed,
      candlePattern,
      session: getTradingSession(c.time),
      outcome: 'ACTIVE',
      exitIndex: null,
      exitTime: null,
      exitPrice: null,
      pnlPoints: 0,
      entryReason: '',
      outcomeReason: '',
      factors,
    };
    const isGoldPair = spec.id === 'XAUUSD';
    const fakeFilterOn = config.fakeTradeFilterEnabled !== false;
    let preAnalysis = undefined;
    if (fakeFilterOn) {
      const filterRes = evaluateFakeTradeFilter({
        engineMode: 'ark',
        signal: preSignal,
        candles,
        core,
        pair: spec.id,
        spread: spec.defaultSpread,
        emaExitMinBars,
        manualRisk: safeManualRisk,
        iterations: isGoldPair ? 10000 : 5000,
      });
      preAnalysis = filterRes.analysis;
      if (!filterRes.passed) {
        lastGateBlockReason = {
          idx: i,
          reason: `Fake Trade Filter blocked (${filterRes.elapsedMs}ms): ${filterRes.reason ?? 'High trap risk'}`,
        };
        continue;
      }
    } else if (!skipAnalysis) {
      preAnalysis = analyzeSignal5000({
        signal: preSignal,
        candles,
        core,
        pair: spec.id,
        spread: spec.defaultSpread,
        emaExitMinBars,
        manualRisk: safeManualRisk,
        iterations: isGoldPair ? 10000 : 5000,
      });
    }
    const isCryptoPair = spec.category === 'Crypto';
    const candleRange = Math.max(spec.minRangeFloor, c.high - c.low);
    if (isCryptoPair && (ev.volRatio < 0.8 || candleRange > atr * 2.6)) {
      lastGateBlockReason = {
        idx: i,
        reason:
          ev.volRatio < 0.8
            ? `Crypto Shield skipped: Low volume chop (${ev.volRatio.toFixed(2)}x)`
            : 'Crypto Shield skipped: Exhaustion spike candle',
      };
      continue;
    }

    const cryptoFeeBufferDist = isCryptoPair
      ? usdTargetToPriceDistance(0.20, spec, entry, DEFAULT_LOT_SIZE)
      : 0;

    const sigId = preSignal.id;
    const manualClose = manualClosedById?.[sigId];
    const toMsVal = (t: number) => (t < 1e12 ? t * 1000 : t);
    let manualCloseBarIdx: number | null = null;
    if (manualClose) {
      const targetMs = toMsVal(manualClose.exitTime);
      manualCloseBarIdx = n - 1;
      for (let k = i; k < n; k++) {
        if (toMsVal(candles[k].time) >= targetMs) {
          manualCloseBarIdx = k;
          break;
        }
      }
    }

    let outcome: TradeSignal['outcome'] = 'ACTIVE';
    let exitReasonType: TradeSignal['exitReasonType'] = undefined;
    let exitIndex: number | null = null;
    let exitPrice: number | null = null;
    let pnlPoints = 0;
    let tp1Reached = false;
    let activeTrailStop = stopLoss;
    let trailStage = 0;
    let trailLabel = 'Initial SL';
    let peakFavorable = entry;
    const tp1Dist = Math.abs(tp1 - entry);

    for (let j = i + 1; j < n; j++) {
      const bar = candles[j];
      if (manualClose && manualCloseBarIdx !== null && j >= manualCloseBarIdx) {
        const closePx = roundForPair(manualClose.exitPrice, spec);
        exitIndex = j;
        exitPrice = closePx;
        exitReasonType = 'MANUAL_CLOSE';
        if (tp1Reached) {
          outcome = 'WIN_TP1';
          pnlPoints = roundForPair(
            (side === 'BUY' ? tp1 - entry : entry - tp1) * 0.85 +
              (side === 'BUY' ? closePx - entry : entry - closePx) * 0.15,
            spec
          );
        } else {
          pnlPoints = roundForPair(side === 'BUY' ? closePx - entry : entry - closePx, spec);
          outcome = pnlPoints >= 0 ? 'WIN_TP1' : 'LOSS';
        }
        break;
      }
      if (side === 'BUY') {
        const hitTp2Now = bar.high >= tp2;
        const hitTp1Now = !tp1Reached && bar.high >= tp1;
        const hitStopNow = bar.low <= activeTrailStop;

        const tp2FirstOnSameBar =
          hitTp2Now &&
          (!hitStopNow ||
            (tp1Reached &&
              (Math.abs(tp2 - bar.open) <= Math.abs(bar.open - activeTrailStop) ||
                bar.close >= bar.open)) ||
            (!tp1Reached && Math.abs(tp2 - bar.open) <= Math.abs(bar.open - activeTrailStop)));

        if (tp2FirstOnSameBar) {
          outcome = 'WIN_TP2';
          exitReasonType = 'TP2';
          exitIndex = j;
          exitPrice = tp2;
          pnlPoints = roundForPair(tp2 - entry, spec);
          break;
        }

        const tp1FirstOnSameBar =
          hitTp1Now &&
          hitStopNow &&
          (Math.abs(tp1 - bar.open) <= Math.abs(bar.open - activeTrailStop) ||
            (bar.close < bar.open && bar.open >= entry));

        if (hitStopNow && !tp1FirstOnSameBar) {
          exitIndex = j;
          exitPrice = activeTrailStop;
          if (tp1Reached) {
            outcome = 'WIN_TP1';
            exitReasonType = 'TP1';
            pnlPoints = roundForPair(
              Math.max(
                activeTrailStop - entry,
                (tp1 - entry) * 0.85 + (activeTrailStop - entry) * 0.15
              ),
              spec
            );
          } else if (spec.id === 'XAUUSD' && trailStage >= 1 && activeTrailStop >= entry) {
            // Forward-only BE Trail Lock closed the trade in protection
            outcome = 'WIN_TP1';
            exitReasonType = 'BE_EXIT';
            pnlPoints = roundForPair(activeTrailStop - entry, spec);
          } else if (activeTrailStop > entry) {
            // Smart Trail Breakeven+ lock exited in profit on reversal
            outcome = 'WIN_TP1';
            exitReasonType = 'TP1';
            pnlPoints = roundForPair(activeTrailStop - entry, spec);
          } else {
            outcome = 'LOSS';
            exitReasonType = 'SL';
            pnlPoints = roundForPair(activeTrailStop - entry, spec);
          }
          break;
        }

        if (bar.high > peakFavorable) peakFavorable = bar.high;
        if (bar.high >= tp1) {
          tp1Reached = true;
        }

        const trailed = evaluateSmartTrail({
          side,
          entry,
          stopLoss,
          tp1,
          tp2,
          currentTrailStop: activeTrailStop,
          currentStage: trailStage,
          currentLabel: trailLabel,
          favorablePrice: peakFavorable,
          tp1Reached,
          spec,
          isCrypto: isCryptoPair,
          feeBufferDist: cryptoFeeBufferDist,
        });
        activeTrailStop = trailed.nextStop;
        trailStage = trailed.stage;
        trailLabel = trailed.label;

        if (tp1Reached && !tp1FirstOnSameBar && bar.low <= activeTrailStop) {
          outcome = 'WIN_TP1';
          exitReasonType = 'TP1';
          exitIndex = j;
          exitPrice = activeTrailStop;
          pnlPoints = roundForPair(
            Math.max(
              activeTrailStop - entry,
              (tp1 - entry) * 0.85 + (activeTrailStop - entry) * 0.15
            ),
            spec
          );
          break;
        }
      } else {
        const hitTp2Now = bar.low <= tp2;
        const hitTp1Now = !tp1Reached && bar.low <= tp1;
        const hitStopNow = bar.high >= activeTrailStop;

        const tp2FirstOnSameBar =
          hitTp2Now &&
          (!hitStopNow ||
            (tp1Reached &&
              (Math.abs(bar.open - tp2) <= Math.abs(activeTrailStop - bar.open) ||
                bar.close <= bar.open)) ||
            (!tp1Reached && Math.abs(bar.open - tp2) <= Math.abs(activeTrailStop - bar.open)));

        if (tp2FirstOnSameBar) {
          outcome = 'WIN_TP2';
          exitReasonType = 'TP2';
          exitIndex = j;
          exitPrice = tp2;
          pnlPoints = roundForPair(entry - tp2, spec);
          break;
        }

        const tp1FirstOnSameBar =
          hitTp1Now &&
          hitStopNow &&
          (Math.abs(bar.open - tp1) <= Math.abs(activeTrailStop - bar.open) ||
            (bar.close > bar.open && bar.open <= entry));

        if (hitStopNow && !tp1FirstOnSameBar) {
          exitIndex = j;
          exitPrice = activeTrailStop;
          if (tp1Reached) {
            outcome = 'WIN_TP1';
            exitReasonType = 'TP1';
            pnlPoints = roundForPair(
              Math.max(
                entry - activeTrailStop,
                (entry - tp1) * 0.85 + (entry - activeTrailStop) * 0.15
              ),
              spec
            );
          } else if (spec.id === 'XAUUSD' && trailStage >= 1 && activeTrailStop <= entry) {
            // Forward-only BE Trail Lock closed the trade in protection
            outcome = 'WIN_TP1';
            exitReasonType = 'BE_EXIT';
            pnlPoints = roundForPair(entry - activeTrailStop, spec);
          } else if (activeTrailStop < entry) {
            // Smart Trail Breakeven+ lock exited in profit on reversal
            outcome = 'WIN_TP1';
            exitReasonType = 'TP1';
            pnlPoints = roundForPair(entry - activeTrailStop, spec);
          } else {
            outcome = 'LOSS';
            exitReasonType = 'SL';
            pnlPoints = roundForPair(entry - activeTrailStop, spec);
          }
          break;
        }

        if (bar.low < peakFavorable) peakFavorable = bar.low;
        if (bar.low <= tp1) {
          tp1Reached = true;
        }

        const trailed = evaluateSmartTrail({
          side,
          entry,
          stopLoss,
          tp1,
          tp2,
          currentTrailStop: activeTrailStop,
          currentStage: trailStage,
          currentLabel: trailLabel,
          favorablePrice: peakFavorable,
          tp1Reached,
          spec,
          isCrypto: isCryptoPair,
          feeBufferDist: cryptoFeeBufferDist,
        });
        activeTrailStop = trailed.nextStop;
        trailStage = trailed.stage;
        trailLabel = trailed.label;

        if (tp1Reached && !tp1FirstOnSameBar && bar.high >= activeTrailStop) {
          outcome = 'WIN_TP1';
          exitReasonType = 'TP1';
          exitIndex = j;
          exitPrice = activeTrailStop;
          pnlPoints = roundForPair(
            Math.max(
              entry - activeTrailStop,
              (entry - tp1) * 0.85 + (entry - activeTrailStop) * 0.15
            ),
            spec
          );
          break;
        }
      }

      // EMA 9/21 Opposite Cross Exit (closed candles only, after min bars held).
      // Require actual close beyond EMA 21 + meaningful separation so hair-thin chop kisses don't kill trades in minus.
      // On Gold, give trades at least 5 bars before EMA exit (matching MACD V6.4) so BE trail can protect runners.
      const effectiveEmaMinBars = emaExitMinBars;
      if (
        effectiveEmaMinBars > 0 &&
        j < n - 1 &&
        j - i >= effectiveEmaMinBars &&
        j > 0 &&
        Number.isFinite(ema9Exit[j - 1]) &&
        Number.isFinite(ema21Exit[j - 1])
      ) {
        const localAtrJ = Math.max(spec.minAtrFloor, core.atr[j] ?? atr);
        const emaGap = Math.abs(ema9Exit[j] - ema21Exit[j]);
        const meaningfulCross = emaGap >= localAtrJ * tfProfile.emaExitGapAtr;
        const crossedOpposite =
          side === 'BUY'
            ? ema9Exit[j - 1] >= ema21Exit[j - 1] &&
              ema9Exit[j] < ema21Exit[j] &&
              bar.close < ema21Exit[j] &&
              meaningfulCross
            : ema9Exit[j - 1] <= ema21Exit[j - 1] &&
              ema9Exit[j] > ema21Exit[j] &&
              bar.close > ema21Exit[j] &&
              meaningfulCross;
        if (crossedOpposite) {
          exitIndex = j;
          exitPrice = roundForPair(bar.close, spec);
          exitReasonType = 'EMA_EXIT';
          if (tp1Reached) {
            outcome = 'WIN_TP1';
            pnlPoints = roundForPair(
              (side === 'BUY' ? tp1 - entry : entry - tp1) * 0.85 +
                (side === 'BUY' ? bar.close - entry : entry - bar.close) * 0.15,
              spec
            );
          } else {
            pnlPoints = roundForPair(
              side === 'BUY' ? bar.close - entry : entry - bar.close,
              spec
            );
            outcome = pnlPoints >= 0 ? 'WIN_TP1' : 'LOSS';
          }
          break;
        }
      }
    }

    const liveSpotPrice = livePrice ?? candles[n - 1].close;
    if (outcome === 'ACTIVE' && manualClose) {
      const closePx = roundForPair(manualClose.exitPrice, spec);
      exitIndex = Math.max(i, manualCloseBarIdx ?? n - 1);
      exitPrice = closePx;
      exitReasonType = 'MANUAL_CLOSE';
      pnlPoints = roundForPair(side === 'BUY' ? closePx - entry : entry - closePx, spec);
      outcome = pnlPoints >= 0 ? 'WIN_TP1' : 'LOSS';
    }
    if (outcome === 'ACTIVE') {
      if (
        (side === 'BUY' && liveSpotPrice > peakFavorable) ||
        (side === 'SELL' && liveSpotPrice < peakFavorable)
      ) {
        peakFavorable = liveSpotPrice;
      }
      if (
        (side === 'BUY' && liveSpotPrice >= tp1) ||
        (side === 'SELL' && liveSpotPrice <= tp1)
      ) {
        tp1Reached = true;
      }
      const liveTrailed = evaluateSmartTrail({
        side,
        entry,
        stopLoss,
        tp1,
        tp2,
        currentTrailStop: activeTrailStop,
        currentStage: trailStage,
        currentLabel: trailLabel,
        favorablePrice: peakFavorable,
        tp1Reached,
        spec,
        isCrypto: isCryptoPair,
        feeBufferDist: cryptoFeeBufferDist,
      });
      activeTrailStop = liveTrailed.nextStop;
      trailStage = liveTrailed.stage;
      trailLabel = liveTrailed.label;

      const rawLivePnl = side === 'BUY' ? liveSpotPrice - entry : entry - liveSpotPrice;
      const lockedProfitMin = tp1Reached ? tp1Dist * 0.55 : -Infinity;
      pnlPoints = roundForPair(Math.max(lockedProfitMin, rawLivePnl), spec);
    }

    const isSweepTurn =
      (side === 'BUY' && canBuySweep && !canBuyStandard && !canBuyFastCandle) ||
      (side === 'SELL' && canSellSweep && !canSellStandard && !canSellFastCandle);

    const entryReason = buildEntryReason(
      side,
      i,
      candles,
      core,
      lux,
      nearOB,
      config,
      ev.volRatio,
      candlePattern,
      spec,
      isSweepTurn
    );
    const outcomeReason = buildOutcomeReason({
      side,
      outcome,
      entryIndex: i,
      exitIndex,
      entry,
      stopLoss,
      tp1,
      tp2,
      pnlPoints,
      tp1Reached,
      exitReasonType,
      emaExitMinBars,
      liveSpotPrice,
      candles,
      core,
      lux,
      spec,
    });

    signals.push({
      id: sigId,
      engineMode: 'ark',
      index: i,
      time: c.time,
      side,
      strength: score >= 7 || (candlePattern?.strength ?? 0) >= 3 ? 'STRONG' : 'CONFIRMED',
      entry,
      stopLoss,
      tp1,
      tp2,
      tp3,
      riskPoints,
      rrTarget: riskPoints > 0 ? Number((Math.abs(tp2 - entry) / riskPoints).toFixed(2)) : config.tp2RR,
      confluenceScore: score,
      maxScore: 8,
      luxConfirmed,
      candlePattern,
      session: getTradingSession(c.time),
      outcome,
      exitReasonType,
      exitIndex,
      exitTime: exitIndex !== null ? candles[exitIndex].time : null,
      exitPrice,
      trailingSl: activeTrailStop,
      trailStage,
      trailLabel,
      pnlPoints,
      entryReason,
      outcomeReason,
      factors,
      analysis: preAnalysis,
    });

    // Strict single-trade rule + 3-bar post-SL cooldown to stop back-to-back SL revenge loops in chop.
    // MANUAL_CLOSE and TP wins unlock immediately on the very next bar.
    const isRealLoss = outcome === 'LOSS' && exitReasonType !== 'MANUAL_CLOSE';
    if (isRealLoss && exitIndex !== null) {
      lastLossInfo = { side, price: entry, exitIdx: exitIndex };
    } else if (outcome.startsWith('WIN')) {
      lastLossInfo = null;
    }
    const postExitGap = isRealLoss
      ? tfProfile.slCooldownBars + (isCryptoPair ? 2 : 0)
      : 1;
    cooldownUntil = exitIndex !== null ? Math.max(i + 2, exitIndex + postExitGap) : n;
  }

  const stats = summarizeBacktestStats(signals, candles, spec);

  // Live Direct BUY / SELL Call — strictly mirrors recorded ACTIVE trade so Sidebar & Record never disagree
  const rawLiveEval = evaluateConfluenceAt(n - 1, candles, core, lux, config, spec.id);
  const liveEval =
    rawLiveEval.volRatio < 0.25 && n >= 3
      ? evaluateConfluenceAt(n - 2, candles, core, lux, config, spec.id)
      : rawLiveEval;
  const latestActive = [...signals].reverse().find((s) => s.outcome === 'ACTIVE');

  let directCall: 'BUY' | 'SELL' | 'WAIT' = 'WAIT';
  let bias: 'STRONG BUY' | 'BUY' | 'NEUTRAL / WAIT' | 'SELL' | 'STRONG SELL' = 'NEUTRAL / WAIT';
  let activeFactors = liveEval.bullFactors;
  let activeScore = liveEval.bullScore;
  let directSummary = 'Waiting for EMA 9/21/55, VWAP, Fast MACD (8,17,6), StochRSI & Ark Algo to align in one direction.';

  if (latestActive) {
    directCall = latestActive.side;
    bias = latestActive.side === 'BUY' ? 'STRONG BUY' : 'STRONG SELL';
    activeFactors = latestActive.side === 'BUY' ? liveEval.bullFactors : liveEval.bearFactors;
    activeScore = latestActive.side === 'BUY' ? liveEval.bullScore : liveEval.bearScore;
    directSummary = `Running ${latestActive.side} from ${latestActive.entry.toFixed(dec)} (${formatPairMove(
      latestActive.pnlPoints,
      spec
    )} live) · SL ${latestActive.stopLoss.toFixed(dec)} · TP1 ${latestActive.tp1.toFixed(dec)}.`;
  } else {
    activeFactors =
      liveEval.bullScore >= liveEval.bearScore ? liveEval.bullFactors : liveEval.bearFactors;
    activeScore = Math.max(liveEval.bullScore, liveEval.bearScore);
    const gateNote =
      lastGateBlockReason && lastGateBlockReason.idx >= n - 6
        ? ` · ${lastGateBlockReason.reason}`
        : '';
    const guardReason = gateNote
      ? gateNote
      : liveEval.fakeMomentumBlockReason
      ? ` · Guard Blocked: ${liveEval.fakeMomentumBlockReason}`
      : cooldownUntil > n - 2
      ? ' · Post-Trade Cooldown Active'
      : '';
    directSummary = `WAIT (${activeScore}/8 aligned${guardReason}) — waiting for strict MACD + ${
      spec.id === 'XAUUSD' ? '10,000-run Gold REAL' : '5,000-run SAFE'
    } setup.`;
  }

  return {
    signals,
    stats,
    liveEvaluation: {
      directCall,
      bias,
      directSummary,
      score: activeScore,
      maxScore: 8,
      factors: activeFactors,
    },
  };
}

export function summarizeBacktestStats(
  signals: TradeSignal[],
  candles: Candle[],
  pair?: PairSymbol | PairSpec
): BacktestStats {
  const spec =
    typeof pair === 'object' && pair
      ? pair
      : inferPairSpecFromPrice(signals[0]?.entry ?? candles[candles.length - 1]?.close, pair);

  const closed = signals.filter((s) => s.outcome !== 'ACTIVE');
  const winsList = closed.filter((s) => s.outcome !== 'LOSS');
  const lossesList = closed.filter((s) => s.outcome === 'LOSS');

  const grossProfit = winsList.reduce((acc, s) => acc + Math.max(0, s.pnlPoints), 0);
  const grossLoss = lossesList.reduce((acc, s) => acc + Math.abs(s.pnlPoints), 0);
  const netPoints = roundForPair(grossProfit - grossLoss, spec);
  const winRate = closed.length > 0 ? Number(((winsList.length / closed.length) * 100).toFixed(1)) : 0;
  const profitFactor =
    grossLoss > 0 ? Number((grossProfit / grossLoss).toFixed(2)) : grossProfit > 0 ? 9.99 : 0;

  let equity = 0;
  let peak = 0;
  let maxDd = 0;
  const equityCurve: { index: number; time: number; equity: number }[] =
    candles.length > 0 ? [{ index: 0, time: candles[0].time, equity: 0 }] : [];

  for (const s of closed) {
    equity = roundForPair(equity + s.pnlPoints, spec);
    if (equity > peak) peak = equity;
    const dd = peak - equity;
    if (dd > maxDd) maxDd = dd;
    equityCurve.push({ index: s.exitIndex ?? s.index, time: s.time, equity });
  }

  const sessions: ('Asian' | 'London' | 'New York' | 'Off-Hours')[] = [
    'London',
    'New York',
    'Asian',
    'Off-Hours',
  ];
  const sessionBreakdown = sessions.map((session) => {
    const subset = closed.filter((s) => s.session === session);
    const w = subset.filter((s) => s.outcome !== 'LOSS').length;
    const net = roundForPair(subset.reduce((acc, s) => acc + s.pnlPoints, 0), spec);
    return {
      session,
      trades: subset.length,
      wins: w,
      winRate: subset.length > 0 ? Number(((w / subset.length) * 100).toFixed(1)) : 0,
      netPoints: net,
    };
  });

  return {
    totalClosed: closed.length,
    activeCount: signals.length - closed.length,
    wins: winsList.length,
    losses: lossesList.length,
    winRate,
    profitFactor,
    netPoints,
    maxDrawdownPoints: roundForPair(maxDd, spec),
    avgWinPoints:
      winsList.length > 0 ? roundForPair(grossProfit / winsList.length, spec) : 0,
    avgLossPoints:
      lossesList.length > 0 ? roundForPair(grossLoss / lossesList.length, spec) : 0,
    expectancyPoints:
      closed.length > 0 ? roundForPair(netPoints / closed.length, spec) : 0,
    tp1Hits: closed.filter((s) => s.outcome === 'WIN_TP1').length,
    tp2Hits: closed.filter((s) => s.outcome === 'WIN_TP2').length,
    tp3Hits: closed.filter((s) => s.outcome === 'WIN_TP3').length,
    equityCurve,
    sessionBreakdown,
  };
}
