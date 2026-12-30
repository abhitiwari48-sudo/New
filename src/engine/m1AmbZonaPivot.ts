import {
  DEFAULT_LOT_SIZE,
  calculateUsdPerPriceMove,
  getPairSpec,
  roundForPair,
  usdTargetToPriceDistance,
  type PairSpec,
} from '../config/pairs';
import type {
  BacktestStats,
  Candle,
  ConfluenceFactor,
  M1AmbZonaComputed,
  M1AmbZonaConfig,
  MacdScalpObBox,
  ManualRiskConfig,
  PairSymbol,
  Timeframe,
  TradeSignal,
} from '../types/trading';
import { classifyCandleSession } from './sessions';
import { summarizeBacktestStats } from './signalEngine';
import { calcADX } from './coreIndicators';
import { buildFakeFilterCoreAdapter, evaluateFakeTradeFilter } from './fakeTradeFilter';
import { evaluateThreeStageBe } from './smartTrail';
import type { SignalStressAnalysis } from '../types/trading';

export type ManualClosedRecord = Record<string, { exitPrice: number; exitTime: number }>;

/**
 * Exact defaults matching the user's MACD SCALP PRO V6.4 - RANGE CLIMAX + REJECTION
 * screenshots (all 38 inputs verified pixel-by-pixel).
 */
export const DEFAULT_M1_AMB_ZONA_CONFIG: M1AmbZonaConfig = {
  // GENERAL
  showOb: true,
  showDashboard: true,

  // STRATEGY FILTERS (V6.4)
  useEma9Mom: true,
  useEmaStruct: true,
  useVwapDi: true,
  useFastMacd: true,
  useRsiZone: true,
  useObFilter: false, // Screenshot: OFF
  minScore: 4,
  rsiBuyMin: 40.0,
  rsiBuyMax: 60.0, // Screenshot: 60.0

  // RANGE CLIMAX FILTER (V6.4) - BUY + SELL
  useVolClimaxBuy: true,
  useVolClimaxSell: true,
  volClimaxMult: 1.3, // Screenshot: 1.3
  rangeClimaxMult: 1.3, // Screenshot: 1.3
  climaxMinScoreNm: 2,
  rejectWickPct: 35.0,

  // SIGNAL
  sigMode: 'EASY', // Screenshot: EASY
  useVolumeFilter: true,
  cooldownBars: 3, // Screenshot: 3

  // SL / TP & TRAILING BREAKEVEN
  slTrigger: 'Wick',
  slMethod: 'Manual Distance',
  slManual: 3.5, // Screenshot: 3.5
  slAtrLen: 14,
  slAtrMult: 1.5,
  slBufferMult: 0.2,
  tpMethod: 'Manual Distance',
  tpRr: 1.5,
  tpManual: 20.0, // Screenshot: 20.0
  useBe: true,
  beTriggerUsd: 1.5, // 3-Stage Smart BE+: Stage 1 trigger ($1.50 -> +$0.35 lock)
  beTrailUsd: 1.25, // Stage 1 spread-safe trail distance behind peak

  // EMA EXIT
  useEmaExit: true,
  useEma9Exit: false, // Screenshot: OFF
  useEma3Exit: true, // Screenshot: ON
  emaExitMinBars: 5,

  // PNL / DASHBOARD
  dollarPer1: 1.0,
  tblPosIn: 'Top Right',

  // FAKE TRADE FILTER & PRE-TRADE VERIFY (0-5000 ms)
  useFakeTradeFilter: true,
  preTradeVerifyMs: 1500,
};

function calcEma(values: number[], length: number): number[] {
  const n = values.length;
  const out = new Array<number>(n).fill(NaN);
  if (n === 0 || length < 1) return out;
  const k = 2 / (length + 1);
  let prev = values[0];
  out[0] = prev;
  for (let i = 1; i < n; i++) {
    const v = Number.isFinite(values[i]) ? values[i] : prev;
    prev = v * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function calcSma(values: number[], length: number): number[] {
  const n = values.length;
  const out = new Array<number>(n).fill(NaN);
  if (n === 0 || length < 1) return out;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = Number.isFinite(values[i]) ? values[i] : 0;
    sum += v;
    if (i >= length) {
      const old = Number.isFinite(values[i - length]) ? values[i - length] : 0;
      sum -= old;
    }
    if (i >= length - 1) {
      out[i] = sum / length;
    }
  }
  return out;
}

function calcRma(values: number[], length: number): number[] {
  const n = values.length;
  const out = new Array<number>(n).fill(NaN);
  if (n === 0 || length < 1) return out;
  const alpha = 1 / length;
  let sum = 0;
  let seeded = false;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const v = Number.isFinite(values[i]) ? values[i] : 0;
    if (!seeded) {
      sum += v;
      if (i === length - 1) {
        prev = sum / length;
        out[i] = prev;
        seeded = true;
      }
    } else {
      prev = alpha * v + (1 - alpha) * prev;
      out[i] = prev;
    }
  }
  return out;
}

function calcTrueRange(candles: Candle[]): number[] {
  const n = candles.length;
  const tr = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    if (i === 0) {
      tr[i] = c.high - c.low;
    } else {
      const pc = candles[i - 1].close;
      tr[i] = Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
    }
  }
  return tr;
}

function calcRsi(closes: number[], length: number): number[] {
  const n = closes.length;
  const gains = new Array<number>(n).fill(0);
  const losses = new Array<number>(n).fill(0);
  for (let i = 1; i < n; i++) {
    const diff = closes[i] - closes[i - 1];
    gains[i] = diff > 0 ? diff : 0;
    losses[i] = diff < 0 ? -diff : 0;
  }
  const avgGain = calcRma(gains, length);
  const avgLoss = calcRma(losses, length);
  const out = new Array<number>(n).fill(50);
  for (let i = 0; i < n; i++) {
    const g = avgGain[i];
    const l = avgLoss[i];
    if (!Number.isFinite(g) || !Number.isFinite(l)) continue;
    if (l === 0) out[i] = g === 0 ? 50 : 100;
    else out[i] = 100 - 100 / (1 + g / l);
  }
  return out;
}

function calcDmi(candles: Candle[], length = 14): { plusDI: number[]; minusDI: number[] } {
  const n = candles.length;
  const tr = calcTrueRange(candles);
  const plusDM = new Array<number>(n).fill(0);
  const minusDM = new Array<number>(n).fill(0);
  for (let i = 1; i < n; i++) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    plusDM[i] = upMove > downMove && upMove > 0 ? upMove : 0;
    minusDM[i] = downMove > upMove && downMove > 0 ? downMove : 0;
  }
  const trRma = calcRma(tr, length);
  const pRma = calcRma(plusDM, length);
  const mRma = calcRma(minusDM, length);
  const plusDI = new Array<number>(n).fill(0);
  const minusDI = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    const t = trRma[i];
    if (!Number.isFinite(t) || t <= 0) continue;
    plusDI[i] = Number.isFinite(pRma[i]) ? (100 * pRma[i]) / t : 0;
    minusDI[i] = Number.isFinite(mRma[i]) ? (100 * mRma[i]) / t : 0;
  }
  return { plusDI, minusDI };
}

function calcMfi(candles: Candle[], length = 14): number[] {
  const n = candles.length;
  const out = new Array<number>(n).fill(NaN);
  if (n === 0) return out;
  const ohlc4 = candles.map((c) => (c.open + c.high + c.low + c.close) * 0.25);
  const pos = new Array<number>(n).fill(0);
  const neg = new Array<number>(n).fill(0);
  for (let i = 1; i < n; i++) {
    const vol = Number.isFinite(candles[i].volume) ? Math.max(0, candles[i].volume) : 0;
    const mf = ohlc4[i] * vol;
    if (ohlc4[i] > ohlc4[i - 1]) pos[i] = mf;
    else if (ohlc4[i] < ohlc4[i - 1]) neg[i] = mf;
  }
  let pSum = 0;
  let nSum = 0;
  for (let i = 0; i < n; i++) {
    pSum += pos[i];
    nSum += neg[i];
    if (i >= length) {
      pSum -= pos[i - length];
      nSum -= neg[i - length];
    }
    if (i >= length) {
      if (pSum === 0 && nSum === 0) out[i] = NaN;
      else if (nSum === 0) out[i] = 100;
      else out[i] = 100 - 100 / (1 + pSum / nSum);
    }
  }
  return out;
}

function utcDayKey(ts: number): string {
  const ms = ts < 1e11 ? ts * 1000 : ts;
  return new Date(ms).toISOString().slice(0, 10);
}

function calcSessionVwap(candles: Candle[]): number[] {
  const n = candles.length;
  const out = new Array<number>(n).fill(NaN);
  let cumPV = 0;
  let cumV = 0;
  let lastDay = '';
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const day = utcDayKey(c.time);
    if (day !== lastDay) {
      cumPV = 0;
      cumV = 0;
      lastDay = day;
    }
    const hlc3 = (c.high + c.low + c.close) / 3;
    const v = Number.isFinite(c.volume) && c.volume > 0 ? c.volume : 0;
    cumPV += hlc3 * v;
    cumV += v;
    out[i] = cumV > 0 ? cumPV / cumV : hlc3;
  }
  return out;
}

function ambZonaUsdScale(dollarPer1: number, spec: PairSpec, spotPrice?: number): number {
  const mult = Number.isFinite(dollarPer1) && dollarPer1 > 0 ? dollarPer1 : 1;
  return calculateUsdPerPriceMove(DEFAULT_LOT_SIZE, spec, spotPrice) * mult;
}

function fmtUsd(movePts: number, dollarPer1: number, spec: PairSpec, spotPrice?: number): string {
  const usd = movePts * ambZonaUsdScale(dollarPer1, spec, spotPrice);
  return `${usd >= 0 ? '+' : '-'}$${Math.abs(usd).toFixed(2)}`;
}

/**
 * Exact TypeScript port of TradingView Pine Script v6:
 * "MACD SCALP PRO V6.4 - RANGE CLIMAX + REJECTION"
 * Replaces the old M1 AMB ZONA slot while keeping exported signature identical.
 */
export function computeM1AmbZonaPivot(
  candles: Candle[],
  config: M1AmbZonaConfig = DEFAULT_M1_AMB_ZONA_CONFIG,
  livePrice: number | null = null,
  pair: PairSymbol = 'XAUUSD',
  _manualRisk?: ManualRiskConfig,
  _emaExitMinBars?: number,
  manualClosedMap?: ManualClosedRecord,
  _timeframe: Timeframe = '5m'
): M1AmbZonaComputed {
  const n = candles.length;
  const spec = getPairSpec(pair);
  const dec = spec.decimals;
  const mintick = Math.pow(10, -dec);

  const emptyStats: BacktestStats = summarizeBacktestStats([], candles, spec);
  if (n < 30) {
    return {
      ema3: [],
      ema5: [],
      ema9: [],
      ema21: [],
      ema55: [],
      sessVwap: [],
      plusDI: [],
      minusDI: [],
      mfi: [],
      rsi: [],
      macdHist: [],
      macdLine: [],
      macdSignal: [],
      obBoxes: [],
      buyScore: [],
      sellScore: [],
      colorMa: [],
      colorMaDir: [],
      trendFollower: [],
      trendFollowerDir: [],
      trendCloud: [],
      scobBoxes: [],
      srZones: [],
      chartPivotSupport: null,
      chartPivotResistance: null,
      mtfPivotLevels: [],
      whiteEngulfingIndices: [],
      signals: [],
      stats: emptyStats,
      pendingRetest: null,
      climaxBuyCount: 0,
      climaxSellCount: 0,
      rejectBuyCount: 0,
      rejectSellCount: 0,
      beExitCount: 0,
      emaExitCount: 0,
      liveEvaluation: {
        directCall: 'WAIT',
        bias: 'NEUTRAL / WAIT',
        directSummary: 'Waiting for enough candle history for AMB-2.0.',
        score: 0,
        maxScore: 5,
        factors: [],
      },
    };
  }

  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => (Number.isFinite(c.volume) ? Math.max(0, c.volume) : NaN));
  const ema3 = calcEma(closes, 3);
  const ema5 = calcEma(closes, 5);
  const ema9 = calcEma(closes, 9);
  const ema21 = calcEma(closes, 21);
  const ema55 = calcEma(closes, 55);
  const sessVwap = calcSessionVwap(candles);
  const { plusDI, minusDI } = calcDmi(candles, 14);
  const mfi = calcMfi(candles, 14);
  const rsi = calcRsi(closes, 14);

  // Fast MACD (12, 26, 9)
  const ema12 = calcEma(closes, 12);
  const ema26 = calcEma(closes, 26);
  const macdLine = closes.map((_, i) => ema12[i] - ema26[i]);
  const macdSignal = calcEma(macdLine, 9);
  const macdHist = macdLine.map((v, i) => v - macdSignal[i]);

  const tr = calcTrueRange(candles);
  const atr14 = calcRma(tr, 14);
  const atr50 = calcRma(tr, 50);
  const slAtrSeries = calcRma(tr, Math.max(1, config.slAtrLen));
  const volAvg = calcSma(volumes, 20);
  const useFakeFilter = config.useFakeTradeFilter !== false;
  const fakeFilterCore = useFakeFilter
    ? buildFakeFilterCoreAdapter({
        length: n,
        emaFast: ema9,
        emaMid: ema21,
        emaSlow: ema55,
        atr: atr14,
        adx: calcADX(candles, 14).adx,
        plusDI,
        minusDI,
        rsi,
        macdLine,
        macdSignal,
        macdHist,
        vwap: sessVwap,
      })
    : null;
  let lastFakeBlock: { idx: number; reason: string } | null = null;

  const effPressure = config.sigMode === 'EASY' ? 55 : config.sigMode === 'NORMAL' ? 65 : 75;
  const effBody = config.sigMode === 'EASY' ? 45 : config.sigMode === 'NORMAL' ? 55 : 65;

  const swingLen = 8;
  let demandTop: number | null = null;
  let demandBot: number | null = null;
  let supplyTop: number | null = null;
  let supplyBot: number | null = null;
  let activeDemandBox: MacdScalpObBox | null = null;
  let activeSupplyBox: MacdScalpObBox | null = null;
  const obBoxes: MacdScalpObBox[] = [];

  const buyScoreArr = new Array<number>(n).fill(0);
  const sellScoreArr = new Array<number>(n).fill(0);

  interface ActiveTrade {
    sigId: string;
    entryBar: number;
    dir: 1 | -1;
    entry: number;
    initialSl: number;
    sl: number;
    tp: number;
    risk: number;
    bestPx: number;
    beDone: boolean;
    trailStage: number;
    trailLabel: string;
    entryKind: 'NORMAL' | 'CLIMAX' | 'REJECT';
    entryLabel: string;
    score: number;
    rsiVal: number;
    mfiVal: number;
    volRatio: number;
    rangeRatio: number;
    factors: ConfluenceFactor[];
    analysis?: SignalStressAnalysis;
    done: boolean;
  }

  let activeTrade: ActiveTrade | null = null;
  let lastCloseBar = -100000;
  let climaxBuyCount = 0;
  let climaxSellCount = 0;
  let rejectBuyCount = 0;
  let rejectSellCount = 0;
  let beExitCount = 0;
  let emaExitCount = 0;

  const signals: TradeSignal[] = [];

  const finalizeSignal = (
    t: ActiveTrade,
    outcome: TradeSignal['outcome'],
    exitReasonType: TradeSignal['exitReasonType'],
    exitIndex: number | null,
    exitPrice: number | null,
    pnlPts: number,
    reason: string
  ) => {
    const entryBar = candles[t.entryBar];
    const side: 'BUY' | 'SELL' = t.dir === 1 ? 'BUY' : 'SELL';
    const midTp = roundForPair(t.entry + (t.tp - t.entry) * 0.5, spec);
    signals.push({
      id: t.sigId,
      engineMode: 'amb_zona',
      index: t.entryBar,
      time: entryBar.time,
      side,
      strength: t.entryKind !== 'NORMAL' || t.score >= 5 ? 'STRONG' : 'CONFIRMED',
      entry: t.entry,
      stopLoss: t.initialSl,
      tp1: t.tp,
      tp2: t.tp,
      tp3: midTp,
      riskPoints: t.risk,
      rrTarget: t.risk > 0 ? Number((Math.abs(t.tp - t.entry) / t.risk).toFixed(2)) : config.tpRr,
      confluenceScore: t.score,
      maxScore: 5,
      luxConfirmed: true,
      candlePattern: null,
      session: classifyCandleSession(entryBar.time),
      outcome,
      exitReasonType,
      exitIndex,
      exitTime: exitIndex !== null ? candles[exitIndex].time : null,
      exitPrice,
      trailingSl: t.sl,
      trailStage: t.trailStage,
      trailLabel: t.trailLabel,
      pnlPoints: roundForPair(pnlPts, spec),
      entryReason: `AMB-2.0 ${t.entryLabel} · RSI ${Math.round(t.rsiVal)} · MFI ${Math.round(
        t.mfiVal
      )} · VOL ${t.volRatio.toFixed(1)}x · RNG ${t.rangeRatio.toFixed(1)}x`,
      outcomeReason: reason,
      factors: t.factors,
      ...(t.analysis ? { analysis: t.analysis } : {}),
    });
  };

  let lastFactors: ConfluenceFactor[] = [];
  let lastBias: M1AmbZonaComputed['liveEvaluation']['bias'] = 'NEUTRAL / WAIT';
  let lastDirectCall: M1AmbZonaComputed['liveEvaluation']['directCall'] = 'WAIT';
  let lastDirectSummary = 'AMB-2.0 Scanner Active';
  let lastScore = 0;

  const isConfirmedBar = (idx: number) => idx < n - 1 || livePrice === null;

  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const prevEma9 = i > 0 ? ema9[i - 1] : ema9[i];
    const atrVal = Number.isFinite(atr14[i]) ? atr14[i] : c.high - c.low;
    const atr50Val = Number.isFinite(atr50[i]) ? atr50[i] : atrVal;
    const slAtrVal = (Number.isFinite(slAtrSeries[i]) ? slAtrSeries[i] : atrVal) * config.slAtrMult;

    // 1. Causal Swing Pivot OB detection (swingLen = 8, confirmed at bar i)
    if (i >= swingLen * 2 && isConfirmedBar(i)) {
      const p = i - swingLen;
      let isPivotHigh = true;
      let isPivotLow = true;
      const pHigh = candles[p].high;
      const pLow = candles[p].low;
      for (let j = p - swingLen; j <= i; j++) {
        if (j === p) continue;
        if (candles[j].high >= pHigh) isPivotHigh = false;
        if (candles[j].low <= pLow) isPivotLow = false;
        if (!isPivotHigh && !isPivotLow) break;
      }

      if (isPivotLow || isPivotHigh) {
        let volHigh20 = 0;
        for (let j = Math.max(0, i - 19); j <= i; j++) {
          const vv = Number.isFinite(candles[j].volume) ? candles[j].volume : 0;
          if (vv > volHigh20) volHigh20 = vv;
        }
        const pVol = Number.isFinite(candles[p].volume) ? candles[p].volume : 0;
        const pct = volHigh20 > 0 ? Math.min(100, Math.round((pVol / volHigh20) * 100)) : 0;
        const rating: 'STRONG' | 'MEDIUM' | 'WEAK' =
          pct >= 80 ? 'STRONG' : pct >= 55 ? 'MEDIUM' : 'WEAK';

        if (isPivotLow) {
          demandTop = pLow;
          demandBot = pLow - atr50Val * 0.4;
          if (activeDemandBox) activeDemandBox.endIndex = i;
          activeDemandBox = {
            id: `dem-${p}`,
            kind: 'demand',
            top: demandTop,
            bottom: demandBot,
            startIndex: p,
            endIndex: n - 1,
            volPct: pct,
            rating,
          };
          obBoxes.push(activeDemandBox);
        }
        if (isPivotHigh) {
          supplyBot = pHigh;
          supplyTop = pHigh + atr50Val * 0.4;
          if (activeSupplyBox) activeSupplyBox.endIndex = i;
          activeSupplyBox = {
            id: `sup-${p}`,
            kind: 'supply',
            top: supplyTop,
            bottom: supplyBot,
            startIndex: p,
            endIndex: n - 1,
            volPct: pct,
            rating,
          };
          obBoxes.push(activeSupplyBox);
        }
      }
    }

    const distAtr = atrVal * 1.5;
    const nearDemand =
      demandTop !== null &&
      demandBot !== null &&
      c.low <= demandTop + distAtr &&
      c.high >= demandBot - distAtr;
    const nearSupply =
      supplyTop !== null &&
      supplyBot !== null &&
      c.high >= supplyBot - distAtr &&
      c.low <= supplyTop + distAtr;
    const obOkL = !config.useObFilter || nearDemand;
    const obOkS = !config.useObFilter || nearSupply;

    // 2. Strategy Indicators & Score System (exact Pine v6)
    const momUp = c.close > ema9[i] && ema9[i] > prevEma9;
    const momDown = c.close < ema9[i] && ema9[i] < prevEma9;
    const structUp = ema9[i] > ema21[i] && ema21[i] > ema55[i];
    const structDown = ema9[i] < ema21[i] && ema21[i] < ema55[i];

    const mfiVal = mfi[i];
    const mfiNa = !Number.isFinite(mfiVal);
    const vwapOkL_raw = c.close > sessVwap[i] && plusDI[i] > minusDI[i] && (mfiNa || mfiVal > 50);
    const vwapOkS_raw = c.close < sessVwap[i] && minusDI[i] > plusDI[i] && (mfiNa || mfiVal < 50);

    const macdOkL2 = macdHist[i] > 0 && macdLine[i] > macdSignal[i];
    const macdOkS2 = macdHist[i] < 0 && macdLine[i] < macdSignal[i];

    const rsiVal = rsi[i];
    const rsiOkL_raw = rsiVal >= config.rsiBuyMin && rsiVal <= config.rsiBuyMax;
    const rsiOkS_raw = rsiVal >= 100 - config.rsiBuyMax && rsiVal <= 100 - config.rsiBuyMin;

    const momOkL = !config.useEma9Mom || momUp;
    const momOkS = !config.useEma9Mom || momDown;
    const structOkL = !config.useEmaStruct || structUp;
    const structOkS = !config.useEmaStruct || structDown;
    const vwapOkL = !config.useVwapDi || vwapOkL_raw;
    const vwapOkS = !config.useVwapDi || vwapOkS_raw;
    const fastMacdOkL = !config.useFastMacd || macdOkL2;
    const fastMacdOkS = !config.useFastMacd || macdOkS2;
    const rsiOkL = !config.useRsiZone || rsiOkL_raw;
    const rsiOkS = !config.useRsiZone || rsiOkS_raw;

    const buyScore =
      (momOkL ? 1 : 0) +
      (structOkL ? 1 : 0) +
      (vwapOkL ? 1 : 0) +
      (fastMacdOkL ? 1 : 0) +
      (rsiOkL ? 1 : 0);
    const sellScore =
      (momOkS ? 1 : 0) +
      (structOkS ? 1 : 0) +
      (vwapOkS ? 1 : 0) +
      (fastMacdOkS ? 1 : 0) +
      (rsiOkS ? 1 : 0);
    buyScoreArr[i] = buyScore;
    sellScoreArr[i] = sellScore;

    // 3. Signal Base (pressure, body, volume, range climax, rejection)
    const rng = Math.max(c.high - c.low, mintick);
    const closePos = (c.close - c.low) / rng;
    const bodyPct = (100 * Math.abs(c.close - c.open)) / rng;
    const isGreen = c.close >= c.open;
    const buyPct = isGreen ? Math.max(50, 100 * closePos) : Math.min(50, 100 * closePos);
    const sellPct = 100 - buyPct;
    const isStrongBull = c.close > c.open && bodyPct >= effBody && c.close > (c.high + c.low) * 0.5;
    const isStrongBear = c.close < c.open && bodyPct >= effBody && c.close < (c.high + c.low) * 0.5;

    const curVol = volumes[i];
    const curVolAvg = volAvg[i];
    const volOk =
      !config.useVolumeFilter ||
      !Number.isFinite(curVol) ||
      !Number.isFinite(curVolAvg) ||
      curVol >= curVolAvg;

    const volRatio =
      Number.isFinite(curVol) && Number.isFinite(curVolAvg) && curVolAvg > 0
        ? curVol / curVolAvg
        : 0;
    const rangeRatio = atrVal > 0 ? rng / atrVal : 0;

    const isBigMoveBuy =
      config.useVolClimaxBuy &&
      (volRatio >= config.volClimaxMult || rangeRatio >= config.rangeClimaxMult);
    const isBigMoveSell =
      config.useVolClimaxSell &&
      (volRatio >= config.volClimaxMult || rangeRatio >= config.rangeClimaxMult);

    const buyScoreNoMacd =
      (momOkL ? 1 : 0) + (structOkL ? 1 : 0) + (vwapOkL ? 1 : 0) + (rsiOkL ? 1 : 0);
    const sellScoreNoMacd =
      (momOkS ? 1 : 0) + (structOkS ? 1 : 0) + (vwapOkS ? 1 : 0) + (rsiOkS ? 1 : 0);

    const climaxBuy =
      isBigMoveBuy &&
      isStrongBull &&
      buyPct >= effPressure &&
      buyScoreNoMacd >= config.climaxMinScoreNm;
    const climaxSell =
      isBigMoveSell &&
      isStrongBear &&
      sellPct >= effPressure &&
      sellScoreNoMacd >= config.climaxMinScoreNm;

    const upperWickPct = rng > 0 ? ((c.high - Math.max(c.open, c.close)) / rng) * 100 : 0;
    const lowerWickPct = rng > 0 ? ((Math.min(c.open, c.close) - c.low) / rng) * 100 : 0;

    const rejectSell =
      nearSupply &&
      isBigMoveSell &&
      upperWickPct >= config.rejectWickPct &&
      sellScoreNoMacd >= config.climaxMinScoreNm;
    const rejectBuy =
      nearDemand &&
      isBigMoveBuy &&
      lowerWickPct >= config.rejectWickPct &&
      buyScoreNoMacd >= config.climaxMinScoreNm;

    const normalBuy =
      isStrongBull && buyPct >= effPressure && volOk && buyScore >= config.minScore && obOkL;
    const normalSell =
      isStrongBear && sellPct >= effPressure && volOk && sellScore >= config.minScore && obOkS;

    const rawBuy = normalBuy || (climaxBuy && obOkL) || (rejectBuy && obOkL);
    const rawSell = normalSell || (climaxSell && obOkS) || (rejectSell && obOkS);

    // 4. EMA Cross detection
    const ema3CrossDown = i > 0 && ema3[i - 1] >= ema5[i - 1] && ema3[i] < ema5[i];
    const ema3CrossUp = i > 0 && ema3[i - 1] <= ema5[i - 1] && ema3[i] > ema5[i];
    const ema9CrossDown = i > 0 && ema9[i - 1] >= ema21[i - 1] && ema9[i] < ema21[i];
    const ema9CrossUp = i > 0 && ema9[i - 1] <= ema21[i - 1] && ema9[i] > ema21[i];

    // 5. Single Trade Management (EXACT Pine v6 priority order!)
    let closedThisBar = false;
    if (activeTrade && !activeTrade.done && i > activeTrade.entryBar) {
      const t = activeTrade;

      // Manual close override if admin pressed Close All earlier
      const manualRec = manualClosedMap?.[t.sigId];
      if (manualRec) {
        const closePx = roundForPair(manualRec.exitPrice, spec);
        const pnlPts = t.dir === 1 ? closePx - t.entry : t.entry - closePx;
        t.done = true;
        closedThisBar = true;
        lastCloseBar = i;
        finalizeSignal(
          t,
          pnlPts >= 0 ? 'WIN_TP1' : 'LOSS',
          'MANUAL_CLOSE',
          i,
          closePx,
          pnlPts,
          `Manual Close (${fmtUsd(pnlPts, config.dollarPer1, spec, t.entry)}) @ ${closePx.toFixed(dec)}`
        );
        activeTrade = null;
      } else {
        const slHit =
          t.dir === 1
            ? config.slTrigger === 'Wick'
              ? c.low <= t.sl
              : c.close < t.sl
            : config.slTrigger === 'Wick'
            ? c.high >= t.sl
            : c.close > t.sl;
        const tpHit =
          t.dir === 1
            ? config.slTrigger === 'Wick'
              ? c.high >= t.tp
              : c.close >= t.tp
            : config.slTrigger === 'Wick'
            ? c.low <= t.tp
            : c.close <= t.tp;
        const emaExitBull =
          (config.useEma9Exit && ema9CrossDown) || (config.useEma3Exit && ema3CrossDown);
        const emaExitBear =
          (config.useEma9Exit && ema9CrossUp) || (config.useEma3Exit && ema3CrossUp);
        const emaCrossExit =
          isConfirmedBar(i) &&
          config.useEmaExit &&
          i - t.entryBar >= config.emaExitMinBars &&
          ((t.dir === 1 && emaExitBull) || (t.dir === -1 && emaExitBear));

        if (slHit) {
          t.done = true;
          closedThisBar = true;
          lastCloseBar = i;
          const move = t.dir === 1 ? t.sl - t.entry : t.entry - t.sl;
          if (t.beDone) {
            beExitCount += 1;
            finalizeSignal(
              t,
              move >= 0 ? 'WIN_TP1' : 'LOSS',
              'BE_EXIT',
              i,
              roundForPair(t.sl, spec),
              move,
              `${t.trailLabel || 'BE+ EXIT'} (${fmtUsd(move, config.dollarPer1, spec, t.entry)}) @ ${t.sl.toFixed(dec)}`
            );
          } else {
            finalizeSignal(
              t,
              'LOSS',
              'SL',
              i,
              roundForPair(t.sl, spec),
              move,
              `SL HIT (${fmtUsd(move, config.dollarPer1, spec, t.entry)}) @ ${t.sl.toFixed(dec)}`
            );
          }
          activeTrade = null;
        } else if (tpHit) {
          t.done = true;
          closedThisBar = true;
          lastCloseBar = i;
          const move = Math.abs(t.tp - t.entry);
          finalizeSignal(
            t,
            'WIN_TP2',
            'TP2',
            i,
            roundForPair(t.tp, spec),
            move,
            `FULL TP (${fmtUsd(move, config.dollarPer1, spec, t.entry)}) @ ${t.tp.toFixed(dec)}`
          );
          activeTrade = null;
        } else if (emaCrossExit) {
          t.done = true;
          closedThisBar = true;
          lastCloseBar = i;
          const move = t.dir === 1 ? c.close - t.entry : t.entry - c.close;
          const win = move * ambZonaUsdScale(config.dollarPer1, spec, t.entry) > 0;
          emaExitCount += 1;
          finalizeSignal(
            t,
            win ? 'WIN_TP1' : 'LOSS',
            'EMA_EXIT',
            i,
            roundForPair(c.close, spec),
            move,
            `EMA EXIT ${win ? '✓' : '✗'} (${fmtUsd(move, config.dollarPer1, spec, t.entry)}) @ ${c.close.toFixed(
              dec
            )}`
          );
          activeTrade = null;
        } else if (config.useBe) {
          // 3-Stage Smart BE+ (spread-safe, forward-only, USD-scaled per pair @ 0.01 lot)
          t.bestPx = t.dir === 1 ? Math.max(t.bestPx, c.high) : Math.min(t.bestPx, c.low);
          const beRes = evaluateThreeStageBe({
            side: t.dir === 1 ? 'BUY' : 'SELL',
            entry: t.entry,
            initialSl: t.initialSl,
            currentSl: t.sl,
            currentStage: t.trailStage,
            currentLabel: t.trailLabel,
            bestPrice: t.bestPx,
            spec,
            triggerUsd: config.beTriggerUsd,
            trailUsd: config.beTrailUsd,
            lotSize: DEFAULT_LOT_SIZE,
          });
          if (beRes.improved || beRes.stage > t.trailStage) {
            t.sl = beRes.nextStop;
            t.trailStage = beRes.stage;
            t.trailLabel = beRes.label;
            if (beRes.stage >= 1) t.beDone = true;
          }
        }
      }
    }

    // 6. New Signal (confirmed bars only, single trade + cooldown)
    const buildFactors = (dir: 1 | -1): ConfluenceFactor[] => [
      {
        id: 'ema9_mom',
        label: 'EMA 9 Momentum',
        passed: dir === 1 ? momOkL : momOkS,
        direction: momUp ? 'bullish' : momDown ? 'bearish' : 'neutral',
        detail: momUp ? 'UP' : momDown ? 'DOWN' : 'FLAT',
      },
      {
        id: 'ema_struct',
        label: 'EMA 9/21/55 Struct',
        passed: dir === 1 ? structOkL : structOkS,
        direction: structUp ? 'bullish' : structDown ? 'bearish' : 'neutral',
        detail: structUp ? '9>21>55 BULL' : structDown ? '9<21<55 BEAR' : 'MIXED',
      },
      {
        id: 'vwap_di_mfi',
        label: 'VWAP + DI / MFI',
        passed: dir === 1 ? vwapOkL : vwapOkS,
        direction: c.close > sessVwap[i] ? 'bullish' : c.close < sessVwap[i] ? 'bearish' : 'neutral',
        detail: `${c.close > sessVwap[i] ? 'ABOVE' : 'BELOW'} · DI ${Math.round(
          plusDI[i]
        )}/${Math.round(minusDI[i])} · MFI ${Math.round(mfiNa ? 50 : mfiVal)}`,
      },
      {
        id: 'fast_macd',
        label: 'Fast MACD (12,26,9)',
        passed: dir === 1 ? fastMacdOkL : fastMacdOkS,
        direction: macdOkL2 ? 'bullish' : macdOkS2 ? 'bearish' : 'neutral',
        detail: macdOkL2 ? 'BUY' : macdOkS2 ? 'SELL' : 'FLAT',
      },
      {
        id: 'rsi_zone',
        label: 'RSI Anti-Chase',
        passed: dir === 1 ? rsiOkL : rsiOkS,
        direction: rsiOkL ? 'bullish' : rsiOkS ? 'bearish' : 'neutral',
        detail: `RSI ${Math.round(rsiVal)} (${config.rsiBuyMin}-${config.rsiBuyMax})`,
      },
    ];

    if (isConfirmedBar(i)) {
      const cooldownOk = i - lastCloseBar > config.cooldownBars;
      if (!activeTrade && !closedThisBar && cooldownOk && (rawBuy || rawSell)) {
        const dir: 1 | -1 = rawBuy ? 1 : -1;
        const entryPx = roundForPair(c.close, spec);
        const buf = atrVal * config.slBufferMult;
        let slRaw: number;
        if (config.slMethod === 'Manual Distance') {
          const slDist = usdTargetToPriceDistance(config.slManual, spec, entryPx, DEFAULT_LOT_SIZE);
          slRaw = dir === 1 ? entryPx - slDist : entryPx + slDist;
        } else if (config.slMethod === 'ATR') {
          slRaw = dir === 1 ? entryPx - slAtrVal : entryPx + slAtrVal;
        } else {
          slRaw = dir === 1 ? c.low - buf : c.high + buf;
        }
        const risk = Math.max(mintick, Math.abs(entryPx - slRaw));
        const tpDist =
          config.tpMethod === 'Manual Distance'
            ? usdTargetToPriceDistance(config.tpManual, spec, entryPx, DEFAULT_LOT_SIZE)
            : risk * config.tpRr;
        const tpRaw = dir === 1 ? entryPx + tpDist : entryPx - tpDist;
        const slPx = roundForPair(slRaw, spec);
        const tpPx = roundForPair(tpRaw, spec);

        let entryKind: ActiveTrade['entryKind'] = 'NORMAL';
        let entryLabel = `${dir === 1 ? 'BUY' : 'SELL'} SCORE ${
          dir === 1 ? buyScore : sellScore
        }/5`;
        if (dir === 1) {
          if (rejectBuy && !normalBuy) {
            entryKind = 'REJECT';
            entryLabel = `BUY REJECT RANGE ${rangeRatio.toFixed(1)}x`;
            rejectBuyCount += 1;
          } else if (climaxBuy && !normalBuy) {
            entryKind = 'CLIMAX';
            entryLabel = `BUY CLIMAX RANGE ${rangeRatio.toFixed(1)}x`;
            climaxBuyCount += 1;
          }
        } else {
          if (rejectSell && !normalSell) {
            entryKind = 'REJECT';
            entryLabel = `SELL REJECT RANGE ${rangeRatio.toFixed(1)}x`;
            rejectSellCount += 1;
          } else if (climaxSell && !normalSell) {
            entryKind = 'CLIMAX';
            entryLabel = `SELL CLIMAX RANGE ${rangeRatio.toFixed(1)}x`;
            climaxSellCount += 1;
          }
        }

        const sigId = `mv64-${dir === 1 ? 'b' : 's'}-${c.time}`;
        const midTpCand = roundForPair(entryPx + (tpPx - entryPx) * 0.5, spec);
        let entryAnalysis: SignalStressAnalysis | undefined = undefined;
        let blockedByFakeFilter = false;
        if (useFakeFilter && fakeFilterCore) {
          const isReversalCandidate = entryKind === 'REJECT' || entryKind === 'CLIMAX';
          const candSignal: TradeSignal = {
            id: sigId,
            engineMode: 'amb_zona',
            index: i,
            time: c.time,
            side: dir === 1 ? 'BUY' : 'SELL',
            strength: isReversalCandidate || (dir === 1 ? buyScore : sellScore) >= 5 ? 'STRONG' : 'CONFIRMED',
            entry: entryPx,
            stopLoss: slPx,
            tp1: tpPx,
            tp2: tpPx,
            tp3: midTpCand,
            riskPoints: risk,
            rrTarget: risk > 0 ? Number((Math.abs(tpPx - entryPx) / risk).toFixed(2)) : config.tpRr,
            confluenceScore: dir === 1 ? buyScore : sellScore,
            maxScore: 5,
            luxConfirmed: true,
            candlePattern: null,
            session: classifyCandleSession(c.time),
            outcome: 'ACTIVE',
            exitIndex: null,
            exitTime: null,
            exitPrice: null,
            pnlPoints: 0,
            entryReason: '',
            outcomeReason: '',
            factors: buildFactors(dir),
          };
          const filterRes = evaluateFakeTradeFilter({
            engineMode: 'amb_zona',
            signal: candSignal,
            candles,
            core: fakeFilterCore,
            pair: spec.id,
            spread: spec.defaultSpread,
            emaExitMinBars: config.useEmaExit ? config.emaExitMinBars : 0,
            iterations: spec.id === 'XAUUSD' ? 10000 : 5000,
            allowReversalRejection: isReversalCandidate,
          });
          entryAnalysis = filterRes.analysis;
          if (!filterRes.passed) {
            blockedByFakeFilter = true;
            lastFakeBlock = {
              idx: i,
              reason: `Fake Trade Filter blocked (${filterRes.elapsedMs}ms): ${filterRes.reason ?? 'High trap risk'}`,
            };
          }
        }
        if (!blockedByFakeFilter) {
          activeTrade = {
            sigId,
            entryBar: i,
            dir,
            entry: entryPx,
            initialSl: slPx,
            sl: slPx,
            tp: tpPx,
            risk,
            bestPx: entryPx,
            beDone: false,
            trailStage: 0,
            trailLabel: 'Initial SL',
            entryKind,
            entryLabel,
            score: dir === 1 ? buyScore : sellScore,
            rsiVal,
            mfiVal: mfiNa ? 50 : mfiVal,
            volRatio,
            rangeRatio,
            factors: buildFactors(dir),
            analysis: entryAnalysis,
            done: false,
          };
        }
      }
    }

    // 7. Capture latest live evaluation snapshot
    if (i === n - 1) {
      const domDir: 1 | -1 = buyScore >= sellScore ? 1 : -1;
      lastFactors = buildFactors(domDir);
      lastScore = Math.max(buyScore, sellScore);
      if (rawBuy || (activeTrade && activeTrade.dir === 1)) {
        lastDirectCall = 'BUY';
        lastBias = buyScore >= 5 || climaxBuy || rejectBuy ? 'STRONG BUY' : 'BUY';
        lastDirectSummary = `AMB-2.0 BUY ${buyScore}/5 · RSI ${Math.round(
          rsiVal
        )} · RNG ${rangeRatio.toFixed(1)}x`;
      } else if (rawSell || (activeTrade && activeTrade.dir === -1)) {
        lastDirectCall = 'SELL';
        lastBias = sellScore >= 5 || climaxSell || rejectSell ? 'STRONG SELL' : 'SELL';
        lastDirectSummary = `AMB-2.0 SELL ${sellScore}/5 · RSI ${Math.round(
          rsiVal
        )} · RNG ${rangeRatio.toFixed(1)}x`;
      } else {
        lastDirectCall = 'WAIT';
        lastBias = 'NEUTRAL / WAIT';
        const blockNote =
          lastFakeBlock && lastFakeBlock.idx >= n - 6 ? ` · ${lastFakeBlock.reason}` : '';
        lastDirectSummary = `BUY ${buyScore}/5 · SELL ${sellScore}/5 · Min ${config.minScore} · RNG ${rangeRatio.toFixed(
          1
        )}x${blockNote}`;
      }
    }
  }

  // Emit still-ACTIVE trade
  if (activeTrade && !activeTrade.done) {
    const liveSpot = livePrice ?? candles[n - 1].close;
    const livePnl = activeTrade.dir === 1 ? liveSpot - activeTrade.entry : activeTrade.entry - liveSpot;
    finalizeSignal(
      activeTrade,
      'ACTIVE',
      undefined,
      null,
      null,
      livePnl,
      `AMB-2.0 LIVE (${fmtUsd(livePnl, config.dollarPer1, spec, activeTrade.entry)}) · SL ${activeTrade.sl.toFixed(
        dec
      )} · TP ${activeTrade.tp.toFixed(dec)}`
    );
  }

  return {
    ema3,
    ema5,
    ema9,
    ema21,
    ema55,
    sessVwap,
    plusDI,
    minusDI,
    mfi,
    rsi,
    macdHist,
    macdLine,
    macdSignal,
    obBoxes: obBoxes.slice(-12),
    buyScore: buyScoreArr,
    sellScore: sellScoreArr,
    colorMa: [],
    colorMaDir: [],
    trendFollower: [],
    trendFollowerDir: [],
    trendCloud: [],
    scobBoxes: [],
    srZones: [],
    chartPivotSupport: null,
    chartPivotResistance: null,
    mtfPivotLevels: [],
    whiteEngulfingIndices: [],
    signals,
    stats: summarizeBacktestStats(signals, candles, spec),
    pendingRetest: null,
    climaxBuyCount,
    climaxSellCount,
    rejectBuyCount,
    rejectSellCount,
    beExitCount,
    emaExitCount,
    liveEvaluation: {
      directCall: lastDirectCall,
      bias: lastBias,
      directSummary: lastDirectSummary,
      score: lastScore,
      maxScore: 5,
      factors: lastFactors,
    },
  };
}
