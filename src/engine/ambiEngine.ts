import type {
  AmbiComputed,
  AmbiConfig,
  AmbiDashboardSnapshot,
  AmbiPendingState,
  AmbiSrZone,
  AmbiTdMarker,
  Candle,
  ConfluenceFactor,
  CoreIndicatorSeries,
  M1AmbZonaPivotLevel,
  M1AmbZonaPressureBox,
  PairSymbol,
  TradeSignal,
} from '../types/trading';
import {
  DEFAULT_LOT_SIZE,
  calculateUsdPerPriceMove,
  inferPairSpecFromPrice,
  roundForPair,
  usdTargetToPriceDistance,
  DEFAULT_MANUAL_RISK_CONFIG,
  type PairSpec,
} from '../config/pairs';
import { classifyCandleSession } from './sessions';
import { summarizeBacktestStats } from './signalEngine';
import { calcADX, calcRSI } from './coreIndicators';
import { analyzeSignal5000 } from './signalAnalyzer';
import { evaluateThreeStageBe } from './smartTrail';
import type { ManualClosedRecord } from './m1AmbZonaPivot';

/**
 * Exact default settings for AMB (M1 AMB ZONA PIVOT V2.5),
 * matched 1:1 to all 19 uploaded TradingView Inputs screenshots.
 */
export const DEFAULT_AMBI_CONFIG: AmbiConfig = {
  // Single Candle Order Block (Pressure) Settings
  showPressure: true,
  mitigationStyle: 'Wick',
  showLast: 6,
  volatilityFilter: true,
  bullishScobColor: '#00FF00',
  bearishScobColor: '#BD10E0',

  // Performance: History Limit
  useHistLimit: true,
  histDays: 10,

  // Special EMA (Color MA)
  showColorMa: true,
  lengthx: 200,
  angleX: 3,
  srcx: 'close',
  matype: 'EMA',
  lookbackw: 4,
  atrPeriodx: 10,

  // Buy / Sell Signal & Trend Features
  nbuysell: true,
  nsensitivity: 3,
  longTrendAverage: true,
  trendFollower: true,

  // Session Time Filter (v2.1)
  useSession: true,
  sessionStr: '0630-2200',
  sessTz: 'Asia/Kolkata (IST)',

  // Support & Resistance (MAIN OB)
  showsr: true,
  swingLength: 8,
  boxWidth: 4,
  boxExtendOption: 'Right',
  resTf: '',
  demandColor: '#00BCD4',
  supplyColor: '#B22833',

  // Volume Pressure Engine (v12)
  useVPSignal: true,
  sigMode: 'NORMAL',
  useVolumeFilter: true,
  useMaxVol: true,
  useCustomVol: true,
  customMinVol: 257,
  customMaxVol: 10000,
  minPressureIn: 60,
  strongBodyIn: 55,
  volSpikeMult: 1.2,
  volLookback: 20,
  maxVolMult: 2.5,
  useTrendFilter: true,

  // Retest & Rejection & Entry Lock & Stale Filter
  useRetest: true,
  retestMaxBars: 22,
  useZoneRetest: true,
  retestZoneMaxAtr: 5.0,
  useRetestReject: true,
  entryLockMode: 'Signal Candle',
  useStaleFilter: true,
  staleMaxPct: 80.0,

  // MTF S&R Retest & Latest Pivot Blue Lines
  useMtfRetest: true,
  mtfTf1: '1',
  mtfTf2: '15',
  mtfTf3: '30',
  mtfSwingLen: 5,
  mtfTouchTolAtr: 0.3,
  showPivotLines: true,
  pivotLnWidth: 2,

  // Chart TF Pivot S/R Lines
  showSrLines: true,
  showSrLbl: true,
  resColor: '#EF4444',
  supColor: '#3B82F6',
  srWidth: 2,

  // MACD Filter (v2.3)
  useMacdFilter: true,
  macdMode: 'Histogram',
  macdFast: 12,
  macdSlow: 26,
  macdSig: 9,
  useMacdRetest: true,

  // TP / SL Settings (Manual)
  slMethod: 'Manual Distance',
  slManual: 3,
  slAtrLen: 14,
  slAtrMult: 1.0,
  tpMethod: 'Manual Distance',
  tpRr: 2.0,
  tpManual: 7.5,
  slTrigger: 'Wick',
  showHitLines: true,

  // SL Buffer (v2.3)
  useSlBuffer: true,
  slBufferLen: 14,
  slBufferMult: 0.2,

  // EMA 3/5 Exit & RSI Exit
  useEmaExit: true,
  useRsiExit: true,
  rsiLen: 14,
  rsiOB: 81,
  rsiOS: 18,

  // Reversal Exit Tuning (v1.9)
  revExitConfirm: 3,
  revExitMinBars: 5,

  // 3-Stage Smart BE+ (spread-safe: $1.50 -> +$0.35 lock, $3.00 -> 55%, $5.50+ -> 75%)
  useBreakEven: true,
  beTriggerUsd: 1.5,
  beTrailUsd: 1.25,

  // Stats Settings (Daily Reset & Dollar PnL)
  useDailyReset: true,
  resetTimezone: 'Exchange',
  useDollarPnl: true,
  dollarPer1: 1.0,

  // Compact Table Settings
  tblPosIn: 'Top Left',
  tblTxtSz: 'Small',
  showChecklist: true,

  // TD Sequential Overlay
  showTdSequential: true,
};

function toMs(t: number): number {
  return t < 1e12 ? t * 1000 : t;
}

function tfStringToMinutes(tfStr: string, fallback: number): number {
  const clean = tfStr.trim().toUpperCase();
  if (!clean) return fallback;
  if (clean === 'D' || clean === '1D') return 1440;
  if (clean === 'W' || clean === '1W') return 10080;
  if (clean.endsWith('H')) {
    const h = Number(clean.slice(0, -1));
    return Number.isFinite(h) && h > 0 ? h * 60 : fallback;
  }
  if (clean.endsWith('M')) {
    const m = Number(clean.slice(0, -1));
    return Number.isFinite(m) && m > 0 ? m : fallback;
  }
  const n = Number(clean);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function tfShortLabel(tfStr: string): string {
  const clean = tfStr.trim().toUpperCase();
  if (clean === 'D' || clean === '1D') return 'D';
  if (clean === 'W' || clean === '1W') return 'W';
  const mins = tfStringToMinutes(clean, 15);
  if (mins >= 60 && mins % 60 === 0) return `${mins / 60}H`;
  return `${mins}m`;
}

function getTzOffsetMinutes(tzMode: 'Asia/Kolkata (IST)' | 'UTC+5:30 (IST)' | 'UTC' | 'Exchange'): number {
  if (tzMode === 'Asia/Kolkata (IST)' || tzMode === 'UTC+5:30 (IST)') return 330;
  if (tzMode === 'UTC') return 0;
  return -new Date().getTimezoneOffset();
}

function getDateParts(ms: number, tzOffsetMin: number): {
  year: number;
  month: number;
  day: number;
  dow: number;
  hhmm: number;
} {
  const d = new Date(ms + tzOffsetMin * 60_000);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    dow: d.getUTCDay(), // 0 Sun, 1 Mon
    hhmm: d.getUTCHours() * 100 + d.getUTCMinutes(),
  };
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function isInSessionWindow(
  timestamp: number,
  windowStr: string,
  tz: AmbiConfig['sessTz']
): boolean {
  const parts = windowStr.trim().split('-');
  if (parts.length !== 2) return true;
  const startHHMM = Number(parts[0]);
  const endHHMM = Number(parts[1]);
  if (!Number.isFinite(startHHMM) || !Number.isFinite(endHHMM)) return true;
  const { hhmm } = getDateParts(toMs(timestamp), getTzOffsetMinutes(tz));
  if (startHHMM <= endHHMM) return hhmm >= startHHMM && hhmm <= endHHMM;
  return hhmm >= startHHMM || hhmm <= endHHMM;
}

function extractSourceSeries(candles: Candle[], src: AmbiConfig['srcx']): number[] {
  switch (src) {
    case 'open':
      return candles.map((c) => c.open);
    case 'high':
      return candles.map((c) => c.high);
    case 'low':
      return candles.map((c) => c.low);
    case 'hl2':
      return candles.map((c) => (c.high + c.low) / 2);
    case 'hlc3':
      return candles.map((c) => (c.high + c.low + c.close) / 3);
    case 'close':
    default:
      return candles.map((c) => c.close);
  }
}

function calcEma(values: number[], period: number): number[] {
  const n = values.length;
  const out = new Array<number>(n);
  if (n === 0) return out;
  const len = Math.max(1, Math.round(period));
  const k = 2 / (len + 1);
  let ema = values[0];
  out[0] = ema;
  for (let i = 1; i < n; i++) {
    ema = (values[i] - ema) * k + ema;
    out[i] = ema;
  }
  return out;
}

function calcSma(values: number[], period: number): number[] {
  const n = values.length;
  const out = new Array<number>(n);
  const len = Math.max(1, Math.round(period));
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += values[i];
    if (i >= len) sum -= values[i - len];
    out[i] = sum / Math.min(i + 1, len);
  }
  return out;
}

function calcWma(values: number[], period: number): number[] {
  const n = values.length;
  const out = new Array<number>(n);
  const len = Math.max(1, Math.round(period));
  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - len + 1);
    const count = i - start + 1;
    let wSum = 0;
    let wDen = 0;
    for (let k = 0; k < count; k++) {
      const w = k + 1;
      wSum += values[start + k] * w;
      wDen += w;
    }
    out[i] = wDen > 0 ? wSum / wDen : values[i];
  }
  return out;
}

function calcAtr(candles: Candle[], period: number, minAtrFloor: number): number[] {
  const n = candles.length;
  const tr = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      tr[i] = Math.max(minAtrFloor, candles[i].high - candles[i].low);
    } else {
      const prevClose = candles[i - 1].close;
      tr[i] = Math.max(
        minAtrFloor,
        candles[i].high - candles[i].low,
        Math.abs(candles[i].high - prevClose),
        Math.abs(candles[i].low - prevClose)
      );
    }
  }
  const out = new Array<number>(n);
  const len = Math.max(1, Math.round(period));
  let rma = tr[0] ?? minAtrFloor;
  out[0] = rma;
  for (let i = 1; i < n; i++) {
    rma = (rma * (len - 1) + tr[i]) / len;
    out[i] = Math.max(minAtrFloor, rma);
  }
  return out;
}

function calcRollingHighest(values: number[], period: number): number[] {
  const n = values.length;
  const out = new Array<number>(n);
  const len = Math.max(1, Math.round(period));
  for (let i = 0; i < n; i++) {
    let hi = -Infinity;
    const start = Math.max(0, i - len + 1);
    for (let k = start; k <= i; k++) {
      if (values[k] > hi) hi = values[k];
    }
    out[i] = Number.isFinite(hi) ? hi : 0;
  }
  return out;
}

interface MtfPivotEvent {
  confirmTimeMs: number;
  price: number;
  kind: 'support' | 'resistance';
  tfLabel: string;
}

function computeCausalMtfPivots(
  candles: Candle[],
  tfMinutes: number,
  tfLabel: string,
  swingLen: number,
  externalMtfCandles?: Candle[]
): MtfPivotEvent[] {
  const sourceCandles =
    externalMtfCandles && externalMtfCandles.length >= swingLen * 2 + 1
      ? externalMtfCandles
      : candles;
  if (sourceCandles.length === 0) return [];
  const bucketMs = Math.max(1, tfMinutes) * 60_000;
  const htfBars: Array<{ timeMs: number; closeTimeMs: number; high: number; low: number }> = [];

  for (const c of sourceCandles) {
    const tMs = toMs(c.time);
    const bStart = Math.floor(tMs / bucketMs) * bucketMs;
    const prev = htfBars[htfBars.length - 1];
    if (!prev || prev.timeMs !== bStart) {
      htfBars.push({
        timeMs: bStart,
        closeTimeMs: bStart + bucketMs - 1,
        high: c.high,
        low: c.low,
      });
    } else {
      if (c.high > prev.high) prev.high = c.high;
      if (c.low < prev.low) prev.low = c.low;
    }
  }

  const events: MtfPivotEvent[] = [];
  if (htfBars.length < swingLen * 2 + 1) return events;

  for (let p = swingLen; p < htfBars.length - swingLen; p++) {
    const confirmIdx = p + swingLen;
    const confirmTimeMs = htfBars[confirmIdx].closeTimeMs;

    let isPH = true;
    let isPL = true;
    const phVal = htfBars[p].high;
    const plVal = htfBars[p].low;

    for (let k = p - swingLen; k <= p + swingLen; k++) {
      if (k === p) continue;
      if (htfBars[k].high >= phVal) isPH = false;
      if (htfBars[k].low <= plVal) isPL = false;
      if (!isPH && !isPL) break;
    }

    if (isPH) {
      events.push({ confirmTimeMs, price: phVal, kind: 'resistance', tfLabel });
    }
    if (isPL) {
      events.push({ confirmTimeMs, price: plVal, kind: 'support', tfLabel });
    }
  }

  return events;
}

function emptyDashboard(): AmbiDashboardSnapshot {
  return {
    isPending: false,
    buyPct: 50,
    sellPct: 50,
    volNow: 0,
    volMin: 0,
    volMax: 0,
    bodyPct: 0,
    bodyOk: false,
    pressOk: false,
    effPressure: 55,
    volOk: false,
    trendOk: false,
    inSession: true,
    macdOk: false,
    macdTxt: 'OFF',
    macdHist: 0,
    statusTxt: 'LOADING...',
    statusKind: 'ready',
    waitBarsDisp: 0,
    dayLabel: '',
    dayPnl: 0,
    dayTrades: 0,
    dayWins: 0,
    dayLosses: 0,
    dayBe: 0,
    dayWinPct: 0,
    weekPnl: 0,
    weekTrades: 0,
    weekWins: 0,
    weekLosses: 0,
    weekBe: 0,
    monthPnl: 0,
    monthTrades: 0,
    monthWins: 0,
    monthLosses: 0,
    monthBe: 0,
    totAllW: 0,
    totAllL: 0,
    totAllB: 0,
    totAllN: 0,
    totAllPct: 0,
    rsiExitCount: 0,
    emaExitCount: 0,
    barsLoaded: 0,
    daysCovered: 0,
  };
}

function ambiUsdScale(cfg: AmbiConfig, spec: PairSpec, spotPrice?: number): number {
  const mult = Number.isFinite(cfg.dollarPer1) && cfg.dollarPer1 > 0 ? cfg.dollarPer1 : 1;
  return calculateUsdPerPriceMove(DEFAULT_LOT_SIZE, spec, spotPrice) * mult;
}

function fmtUsdOrPts(pnlPts: number, cfg: AmbiConfig, spec: PairSpec, spotPrice?: number): string {
  if (cfg.useDollarPnl) {
    const usd = pnlPts * ambiUsdScale(cfg, spec, spotPrice);
    return `${usd >= 0 ? '+' : '-'}$${Math.abs(usd).toFixed(2)}`;
  }
  return `${pnlPts >= 0 ? '+' : ''}${pnlPts.toFixed(spec.decimals)} pts`;
}

export function computeAmbiEngine(
  candles: Candle[],
  config: AmbiConfig = DEFAULT_AMBI_CONFIG,
  livePrice?: number | null,
  pair?: PairSymbol,
  manualClosedById?: ManualClosedRecord,
  mtfCandles?: Partial<Record<string, Candle[]>>,
  skipAnalysis = false
): AmbiComputed {
  const n = candles.length;
  const spec = inferPairSpecFromPrice(livePrice ?? candles[n - 1]?.close, pair);
  const dec = spec.decimals;

  if (n < 30) {
    return {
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
      tdMarkers: [],
      macdHist: [],
      macdLine: [],
      macdSignal: [],
      ema3: [],
      ema5: [],
      rsi: [],
      signals: [],
      stats: summarizeBacktestStats([], candles, spec),
      pendingRetest: null,
      cancelledEvents: [],
      dashboard: emptyDashboard(),
      liveEvaluation: {
        directCall: 'WAIT',
        bias: 'NEUTRAL / WAIT',
        directSummary: `Loading ${spec.label} candles for AMB...`,
        score: 0,
        maxScore: 6,
        factors: [],
      },
    };
  }

  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);
  const highestVol20 = calcRollingHighest(volumes, 20);
  const atr14 = calcAtr(candles, 14, spec.minAtrFloor);
  const atrFilter = calcSma(atr14, 200);
  const atr567 = calcAtr(candles, 50, spec.minAtrFloor);
  const slAtrSeries = calcAtr(candles, config.slAtrLen, spec.minAtrFloor).map(
    (v) => v * config.slAtrMult
  );
  const slBufferAtrSeries = calcAtr(candles, config.slBufferLen, spec.minAtrFloor).map(
    (v) => v * config.slBufferMult
  );
  const angleAtr = calcAtr(candles, config.atrPeriodx, spec.minAtrFloor);

  // History limit cutoff
  const latestMs = toMs(candles[n - 1].time);
  const histCutoffMs = config.useHistLimit
    ? latestMs - Math.max(1, config.histDays) * 86_400_000
    : -Infinity;

  // 1. Special Color MA (srcx, lengthx, matype, angleX, lookbackw, atrPeriodx)
  const maSrc = extractSourceSeries(candles, config.srcx);
  const colorMa =
    config.matype === 'SMA'
      ? calcSma(maSrc, config.lengthx)
      : calcEma(maSrc, config.lengthx);
  const colorMaDir: ('bull' | 'bear' | 'neutral')[] = new Array(n).fill('neutral');
  const lb = Math.max(1, Math.round(config.lookbackw));
  for (let i = 0; i < n; i++) {
    const prevIdx = Math.max(0, i - lb);
    const den = Math.max(spec.minAtrFloor, angleAtr[i]) * lb;
    const ang = 180 * Math.atan((colorMa[i] - colorMa[prevIdx]) / den);
    if (ang > config.angleX) colorMaDir[i] = 'bull';
    else if (ang < -config.angleX) colorMaDir[i] = 'bear';
    else colorMaDir[i] = 'neutral';
  }

  // 2. MACD (macdFast, macdSlow, macdSig) + EMA3 / EMA5 / EMA200 / RSI(rsiLen)
  const emaFastMacd = calcEma(closes, Math.max(1, config.macdFast));
  const emaSlowMacd = calcEma(closes, Math.max(2, config.macdSlow));
  const macdLine = closes.map((_, i) => emaFastMacd[i] - emaSlowMacd[i]);
  const macdSignal = calcEma(macdLine, Math.max(1, config.macdSig));
  const macdHist = macdLine.map((v, i) => v - macdSignal[i]);
  const ema3 = calcEma(closes, 3);
  const ema5 = calcEma(closes, 5);
  const ema200 = calcEma(closes, 200);
  const ema9Aux = calcEma(closes, 9);
  const ema21Aux = calcEma(closes, 21);
  const ema55Aux = calcEma(closes, 55);
  const rsiExitSeries = calcRSI(closes, Math.max(1, Math.round(config.rsiLen)));
  const adxData = calcADX(candles, 14);

  const ambiCoreSeries: CoreIndicatorSeries = {
    emaFast: ema9Aux,
    emaMid: ema21Aux,
    emaSlow: ema55Aux,
    supertrend: ema21Aux,
    supertrendDir: closes.map((v, idx) => (v >= ema21Aux[idx] ? 1 : -1)),
    vwap: closes,
    utBotStop: ema21Aux,
    utBotDir: closes.map((v, idx) => (v >= ema21Aux[idx] ? 1 : -1)),
    atr: atr14,
    rsi: rsiExitSeries,
    stochRsiK: rsiExitSeries,
    stochRsiD: rsiExitSeries,
    macdLine,
    macdSignal,
    macdHist,
    adx: adxData.adx,
    plusDI: adxData.plusDI,
    minusDI: adxData.minusDI,
  };

  // EMA 3/5 consecutive streaks (ta.barssince(ema3 >= ema5) / ta.barssince(ema3 <= ema5))
  const emaDownStreak = new Array<number>(n).fill(9999);
  const emaUpStreak = new Array<number>(n).fill(9999);
  let lastGe = -1;
  let lastLe = -1;
  for (let i = 0; i < n; i++) {
    if (ema3[i] >= ema5[i]) lastGe = i;
    if (ema3[i] <= ema5[i]) lastLe = i;
    emaDownStreak[i] = lastGe >= 0 ? i - lastGe : 9999;
    emaUpStreak[i] = lastLe >= 0 ? i - lastLe : 9999;
  }

  // 3. Trend Follower Range Filter (period=22, mult=6)
  const absDiff = new Array<number>(n).fill(0);
  for (let i = 1; i < n; i++) absDiff[i] = Math.abs(closes[i] - closes[i - 1]);
  const avrng = calcEma(absDiff, 22);
  const smrng = calcEma(avrng, 43).map((v) => v * 6);
  const trendFollower = new Array<number>(n);
  const trendFollowerDir = new Array<1 | -1 | 0>(n).fill(0);
  let rf = closes[0];
  let upCnt = 0;
  let dnCnt = 0;
  for (let i = 0; i < n; i++) {
    const src = closes[i];
    const r = smrng[i];
    const prevRf = rf;
    if (src > prevRf) rf = src - r < prevRf ? prevRf : src - r;
    else rf = src + r > prevRf ? prevRf : src + r;
    trendFollower[i] = rf;
    if (rf > prevRf) {
      upCnt += 1;
      dnCnt = 0;
    } else if (rf < prevRf) {
      dnCnt += 1;
      upCnt = 0;
    }
    trendFollowerDir[i] = upCnt > 0 ? 1 : dnCnt > 0 ? -1 : 0;
  }

  // 4. Optional Trend Cloud HullMA (length 600, adapted if chart has fewer bars)
  const trendCloud = config.longTrendAverage
    ? (() => {
        const len = Math.min(600, Math.max(20, Math.floor(n * 0.75)));
        const wHalf = calcWma(closes, Math.max(2, Math.floor(len / 2)));
        const wFull = calcWma(closes, len);
        const diff = wHalf.map((v, idx) => 2 * v - wFull[idx]);
        return calcWma(diff, Math.max(2, Math.floor(Math.sqrt(len))));
      })()
    : [];

  // 5. White Engulfing Bars + SCOB + MAIN OB S/R Boxes + Chart TF Pivot S/R Lines + TD Sequential
  const whiteEngulfingIndices: number[] = [];
  const bullScobs: M1AmbZonaPressureBox[] = [];
  const bearScobs: M1AmbZonaPressureBox[] = [];
  const supplyBoxes: AmbiSrZone[] = [];
  const demandBoxes: AmbiSrZone[] = [];
  const srDemandSnap = new Array<AmbiSrZone[]>(n);
  const srSupplySnap = new Array<AmbiSrZone[]>(n);

  const swingLen = Math.max(2, Math.round(config.swingLength));
  let latestChartSupport: M1AmbZonaPivotLevel | null = null;
  let latestChartResistance: M1AmbZonaPivotLevel | null = null;
  const chartResAt = new Array<number | null>(n).fill(null);
  const chartSupAt = new Array<number | null>(n).fill(null);

  const tdMarkers: AmbiTdMarker[] = [];
  let tdUpRaw = 0;
  let tdDnRaw = 0;
  let lastTdUpReset = 0;
  let lastTdDnReset = 0;

  const hasScobOverlap = (arr: M1AmbZonaPressureBox[], top: number, bottom: number) =>
    arr.some(
      (b) =>
        !b.mitigated &&
        ((top < b.top && top > b.bottom) || (bottom > b.bottom && bottom < b.top))
    );

  const hasObOverlap = (newPoi: number, arr: AmbiSrZone[], atrVal: number) => {
    const threshold = atrVal * 2;
    for (const z of arr) {
      if (z.broken) continue;
      const poi = (z.top + z.bottom) / 2;
      if (newPoi >= poi - threshold && newPoi <= poi + threshold) return false;
    }
    return true;
  };

  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const histOk = !config.useHistLimit || toMs(c.time) >= histCutoffMs;

    // White engulfing barcolor
    if (i >= 1) {
      const p = candles[i - 1];
      if (
        p.open > p.close &&
        c.close > c.open &&
        c.close >= p.open &&
        p.close >= c.open &&
        c.close - c.open > p.open - p.close
      ) {
        whiteEngulfingIndices.push(i);
      }
    }

    // TD Sequential (page 23)
    if (i >= 4) {
      const prevTdUp = tdUpRaw;
      tdUpRaw = c.close > candles[i - 4].close ? prevTdUp + 1 : 0;
      if (tdUpRaw < prevTdUp) lastTdUpReset = tdUpRaw;
      const tdUp = tdUpRaw - lastTdUpReset;
      if (tdUp === 7 || tdUp === 8 || tdUp === 9) {
        tdMarkers.push({
          index: i,
          direction: 'down',
          count: tdUp,
          label: tdUp === 9 ? '⛔' : String(tdUp),
        });
      }

      const prevTdDn = tdDnRaw;
      tdDnRaw = c.close < candles[i - 4].close ? prevTdDn + 1 : 0;
      if (tdDnRaw < prevTdDn) lastTdDnReset = tdDnRaw;
      const tdDn = tdDnRaw - lastTdDnReset;
      if (tdDn === 7 || tdDn === 8 || tdDn === 9) {
        tdMarkers.push({
          index: i,
          direction: 'up',
          count: tdDn,
          label: tdDn === 9 ? '✅' : String(tdDn),
        });
      }
    }

    // SCOB detection
    if (i >= 2 && histOk) {
      const c1 = candles[i - 1];
      const c2 = candles[i - 2];
      const detectBull =
        c2.open > c2.close &&
        c1.close > c1.open &&
        c.close > c.open &&
        c1.low < c2.low &&
        c.close > c1.high;
      const detectBear =
        c2.open < c2.close &&
        c1.close < c1.open &&
        c.close < c.open &&
        c1.high > c2.high &&
        c.close < c1.low;

      if (detectBear && !hasScobOverlap(bearScobs, c1.high, c1.low)) {
        if (!config.volatilityFilter || atr14[i] > atrFilter[i]) {
          bearScobs.push({
            id: `ambi_scob_bear_${i - 1}`,
            direction: 'bearish',
            top: c1.high,
            bottom: c1.low,
            startIndex: i - 1,
            endIndex: n - 1,
            mitigated: false,
          });
          const activeCount = bearScobs.filter((b) => !b.mitigated).length;
          if (activeCount > 20) {
            const firstAct = bearScobs.findIndex((b) => !b.mitigated);
            if (firstAct >= 0) bearScobs.splice(firstAct, 1);
          }
        }
      }
      if (detectBull && !hasScobOverlap(bullScobs, c1.high, c1.low)) {
        if (!config.volatilityFilter || atr14[i] > atrFilter[i]) {
          bullScobs.push({
            id: `ambi_scob_bull_${i - 1}`,
            direction: 'bullish',
            top: c1.high,
            bottom: c1.low,
            startIndex: i - 1,
            endIndex: n - 1,
            mitigated: false,
          });
          const activeCount = bullScobs.filter((b) => !b.mitigated).length;
          if (activeCount > 20) {
            const firstAct = bullScobs.findIndex((b) => !b.mitigated);
            if (firstAct >= 0) bullScobs.splice(firstAct, 1);
          }
        }
      }
    }

    // SCOB mitigation
    const bullMitVal = config.mitigationStyle === 'Close' ? c.close : c.low;
    for (let k = bullScobs.length - 1; k >= 0; k--) {
      const b = bullScobs[k];
      if (!b.mitigated && b.startIndex < i && b.bottom > bullMitVal) {
        b.mitigated = true;
        b.endIndex = i;
      }
    }
    const bearMitVal = config.mitigationStyle === 'Close' ? c.close : c.high;
    for (let k = bearScobs.length - 1; k >= 0; k--) {
      const b = bearScobs[k];
      if (!b.mitigated && b.startIndex < i && b.top < bearMitVal) {
        b.mitigated = true;
        b.endIndex = i;
      }
    }

    // Chart TF Pivot S/R + MAIN OB Boxes (f_supply_demand using atr567)
    if (i >= swingLen * 2) {
      const pIdx = i - swingLen;
      let isPH = true;
      let isPL = true;
      const ph = candles[pIdx].high;
      const pl = candles[pIdx].low;
      for (let k = pIdx - swingLen; k <= pIdx + swingLen; k++) {
        if (k === pIdx) continue;
        if (candles[k].high >= ph) isPH = false;
        if (candles[k].low <= pl) isPL = false;
        if (!isPH && !isPL) break;
      }

      const atrBuffer = atr567[i] * (config.boxWidth / 10);
      const swingVol = candles[pIdx].volume;
      const hv20 = highestVol20[i];
      const volPct = hv20 > 0 ? Math.min(Math.round((swingVol / hv20) * 100), 100) : 0;

      if (isPH) {
        latestChartResistance = { tfLabel: 'Chart', kind: 'resistance', price: ph, fromIndex: pIdx };
        if (histOk && config.showsr) {
          const boxTop = ph;
          const boxBottom = roundForPair(ph - atrBuffer, spec);
          const poi = (boxTop + boxBottom) / 2;
          if (hasObOverlap(poi, supplyBoxes, atr567[i])) {
            supplyBoxes.push({
              id: `ambi_sup_${pIdx}`,
              kind: 'supply',
              top: boxTop,
              bottom: boxBottom,
              startIndex: pIdx,
              endIndex: n - 1,
              broken: false,
              volumePct: volPct,
            });
            const act = supplyBoxes.filter((z) => !z.broken);
            if (act.length > 5) {
              const firstAct = supplyBoxes.findIndex((z) => !z.broken);
              if (firstAct >= 0) supplyBoxes.splice(firstAct, 1);
            }
          }
        }
      } else if (isPL) {
        latestChartSupport = { tfLabel: 'Chart', kind: 'support', price: pl, fromIndex: pIdx };
        if (histOk && config.showsr) {
          const boxBottom = pl;
          const boxTop = roundForPair(pl + atrBuffer, spec);
          const poi = (boxTop + boxBottom) / 2;
          if (hasObOverlap(poi, demandBoxes, atr567[i])) {
            demandBoxes.push({
              id: `ambi_dem_${pIdx}`,
              kind: 'demand',
              top: boxTop,
              bottom: boxBottom,
              startIndex: pIdx,
              endIndex: n - 1,
              broken: false,
              volumePct: volPct,
            });
            const act = demandBoxes.filter((z) => !z.broken);
            if (act.length > 5) {
              const firstAct = demandBoxes.findIndex((z) => !z.broken);
              if (firstAct >= 0) demandBoxes.splice(firstAct, 1);
            }
          }
        }
      }
    }

    // f_sd_to_bos
    for (const z of supplyBoxes) {
      if (!z.broken && z.startIndex + swingLen < i && c.close >= z.top) {
        z.broken = true;
        z.endIndex = i;
      }
    }
    for (const z of demandBoxes) {
      if (!z.broken && z.startIndex + swingLen < i && c.close <= z.bottom) {
        z.broken = true;
        z.endIndex = i;
      }
    }

    chartResAt[i] = latestChartResistance?.price ?? null;
    chartSupAt[i] = latestChartSupport?.price ?? null;
    srDemandSnap[i] = demandBoxes.filter((z) => !z.broken);
    srSupplySnap[i] = supplyBoxes.filter((z) => !z.broken);
  }

  // 6. Causal MTF S&R Pivot Levels (mtfTf1, mtfTf2, mtfTf3 — prefers real fetched MTF candles)
  const resolveMtfBars = (tfStr: string): Candle[] | undefined => {
    if (!mtfCandles) return undefined;
    const raw = tfStr.trim();
    if (mtfCandles[raw]) return mtfCandles[raw];
    const mins = tfStringToMinutes(raw, 0);
    const key =
      mins === 1
        ? '1m'
        : mins === 5
        ? '5m'
        : mins === 15
        ? '15m'
        : mins === 30
        ? '30m'
        : mins === 60
        ? '1h'
        : mins === 240
        ? '4h'
        : mins === 1440
        ? '1d'
        : raw;
    return mtfCandles[key];
  };
  const mtfLen = Math.max(2, Math.round(config.mtfSwingLen));
  const tf1Min = tfStringToMinutes(config.mtfTf1, 15);
  const tf2Min = tfStringToMinutes(config.mtfTf2, 60);
  const tf3Min = tfStringToMinutes(config.mtfTf3, 240);
  const mtf1 = computeCausalMtfPivots(
    candles,
    tf1Min,
    tfShortLabel(config.mtfTf1),
    mtfLen,
    resolveMtfBars(config.mtfTf1)
  );
  const mtf2 = computeCausalMtfPivots(
    candles,
    tf2Min,
    tfShortLabel(config.mtfTf2),
    mtfLen,
    resolveMtfBars(config.mtfTf2)
  );
  const mtf3 = computeCausalMtfPivots(
    candles,
    tf3Min,
    tfShortLabel(config.mtfTf3),
    mtfLen,
    resolveMtfBars(config.mtfTf3)
  );

  const getMtfLevelsAtTime = (barTimeMs: number) => {
    const supports: number[] = [];
    const resistances: number[] = [];
    for (const list of [mtf1, mtf2, mtf3]) {
      let lastS: number | null = null;
      let lastR: number | null = null;
      for (const ev of list) {
        if (ev.confirmTimeMs <= barTimeMs) {
          if (ev.kind === 'support') lastS = ev.price;
          else lastR = ev.price;
        } else {
          break;
        }
      }
      if (lastS !== null) supports.push(lastS);
      if (lastR !== null) resistances.push(lastR);
    }
    return { supports, resistances };
  };

  // Mode effective thresholds (exact Pine page 5)
  const effPressure = config.sigMode === 'EASY' ? 55 : config.sigMode === 'NORMAL' ? 65 : 75;
  const effBody = config.sigMode === 'EASY' ? 45 : config.sigMode === 'NORMAL' ? 55 : 65;
  const effSpike = config.sigMode === 'EASY' ? 1.2 : config.sigMode === 'NORMAL' ? 1.5 : 2.0;

  // Helper: evaluate bar-level Volume Pressure + MACD + Trend + Session
  const volSmaSeries = calcSma(volumes, Math.max(1, Math.round(config.volLookback)));
  const posVols = volumes.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  const p95Vol = posVols.length > 0 ? posVols[Math.floor((posVols.length - 1) * 0.95)] : 0;
  const useRelativeVolFallback =
    config.useCustomVol &&
    config.customMinVol > 0 &&
    posVols.length > 0 &&
    p95Vol < config.customMinVol;
  const evalBar = (i: number) => {
    const c = candles[i];
    const rng = Math.max(c.high - c.low, spec.minRangeFloor);
    const closePos = (c.close - c.low) / rng;
    const isGreen = c.close >= c.open;
    const buyPct = isGreen ? Math.max(50, 100 * closePos) : Math.min(50, 100 * closePos);
    const sellPct = 100 - buyPct;
    const bodyPct = (100 * Math.abs(c.close - c.open)) / rng;

    const isStrongBull = c.close > c.open && bodyPct >= effBody && c.close > (c.high + c.low) / 2;
    const isStrongBear = c.close < c.open && bodyPct >= effBody && c.close < (c.high + c.low) / 2;

    const volAvg = volSmaSeries[i];
    const useCustomRange = config.useCustomVol && !useRelativeVolFallback;
    const volMin = useCustomRange
      ? config.customMinVol
      : useRelativeVolFallback
      ? volAvg * 0.5
      : volAvg * effSpike;
    const volMax = useCustomRange
      ? config.customMaxVol
      : useRelativeVolFallback
      ? volAvg * 5.0
      : volAvg * config.maxVolMult;
    const volSpike =
      !config.useVolumeFilter ||
      posVols.length === 0 ||
      (c.volume > volMin && (!config.useMaxVol || c.volume <= volMax));

    const trendOkL = !config.useTrendFilter || c.close > ema200[i];
    const trendOkS = !config.useTrendFilter || c.close < ema200[i];

    const ml = macdLine[i];
    const ms = macdSignal[i];
    const mh = macdHist[i];
    const macdOkL =
      !config.useMacdFilter ||
      (config.macdMode === 'Histogram'
        ? mh > 0
        : config.macdMode === 'Line Cross'
        ? ml > ms
        : ml > 0);
    const macdOkS =
      !config.useMacdFilter ||
      (config.macdMode === 'Histogram'
        ? mh < 0
        : config.macdMode === 'Line Cross'
        ? ml < ms
        : ml < 0);

    const inSession =
      !config.useSession || isInSessionWindow(c.time, config.sessionStr, config.sessTz);
    const histOk = !config.useHistLimit || toMs(c.time) >= histCutoffMs;

    const rawBuy =
      config.useVPSignal &&
      config.nbuysell &&
      isStrongBull &&
      buyPct >= effPressure &&
      volSpike &&
      trendOkL &&
      macdOkL &&
      inSession &&
      histOk;
    const rawSell =
      config.useVPSignal &&
      config.nbuysell &&
      isStrongBear &&
      sellPct >= effPressure &&
      volSpike &&
      trendOkS &&
      macdOkS &&
      inSession &&
      histOk;

    return {
      buyPct,
      sellPct,
      bodyPct,
      volNow: c.volume,
      volAvg,
      volMin,
      volMax,
      volSpike,
      trendOkL,
      trendOkS,
      macdOkL,
      macdOkS,
      inSession,
      histOk,
      isStrongBull,
      isStrongBear,
      rawBuy,
      rawSell,
    };
  };

  // Exact Pine f_calcLevels(dir)
  const calcLevels = (i: number, dir: 1 | -1): [number, number] => {
    const c = candles[i];
    const buf = config.useSlBuffer ? slBufferAtrSeries[i] : 0;
    let sl: number;
    if (config.slMethod === 'Manual Distance') {
      const slDist = usdTargetToPriceDistance(config.slManual, spec, c.close, DEFAULT_LOT_SIZE);
      sl = dir === 1 ? c.close - slDist : c.close + slDist;
    } else if (config.slMethod === 'ATR') {
      sl = dir === 1 ? c.close - slAtrSeries[i] : c.close + slAtrSeries[i];
    } else {
      sl = dir === 1 ? c.low - buf : c.high + buf;
    }
    const risk = Math.max(spec.minRangeFloor, Math.abs(c.close - sl));
    const tpDist =
      config.tpMethod === 'RR Multiple'
        ? risk * config.tpRr
        : usdTargetToPriceDistance(config.tpManual, spec, c.close, DEFAULT_LOT_SIZE);
    const tp = dir === 1 ? c.close + tpDist : c.close - tpDist;
    return [roundForPair(sl, spec), roundForPair(tp, spec)];
  };

  // Zone & MTF retest touch helpers (exact Pine page 13)
  const touchZoneBuy = (i: number, barLo: number, barHi: number, entryLvl: number, maxDist: number) => {
    for (const z of srDemandSnap[i] ?? []) {
      if (z.top <= entryLvl && entryLvl - z.top <= maxDist && barLo <= z.top && barHi >= z.bottom) {
        return true;
      }
    }
    return false;
  };
  const touchZoneSell = (i: number, barLo: number, barHi: number, entryLvl: number, maxDist: number) => {
    for (const z of srSupplySnap[i] ?? []) {
      if (z.bottom >= entryLvl && z.bottom - entryLvl <= maxDist && barHi >= z.bottom && barLo <= z.top) {
        return true;
      }
    }
    return false;
  };
  const touchLevelBuy = (
    barLo: number,
    barHi: number,
    lvl: number | null,
    tol: number,
    entryLvl: number,
    maxDist: number
  ) =>
    lvl !== null &&
    lvl <= entryLvl &&
    entryLvl - lvl <= maxDist &&
    barLo <= lvl + tol &&
    barHi >= lvl - tol;
  const touchLevelSell = (
    barLo: number,
    barHi: number,
    lvl: number | null,
    tol: number,
    entryLvl: number,
    maxDist: number
  ) =>
    lvl !== null &&
    lvl >= entryLvl &&
    lvl - entryLvl <= maxDist &&
    barHi >= lvl - tol &&
    barLo <= lvl + tol;

  const buildFactors = (i: number, side: 'BUY' | 'SELL'): ConfluenceFactor[] => {
    const e = evalBar(i);
    const isBuy = side === 'BUY';
    return [
      {
        id: 'ambi_body',
        label: '1. Body Strong',
        passed: isBuy ? e.isStrongBull : e.isStrongBear,
        direction: isBuy ? 'bullish' : 'bearish',
        detail: `${Math.round(e.bodyPct)}% (need ≥${effBody}%)`,
      },
      {
        id: 'ambi_pressure',
        label: '2. Pressure High',
        passed: isBuy ? e.buyPct >= effPressure : e.sellPct >= effPressure,
        direction: isBuy ? 'bullish' : 'bearish',
        detail: `${Math.round(isBuy ? e.buyPct : e.sellPct)}% (need ≥${effPressure}%)`,
      },
      {
        id: 'ambi_vol',
        label: '3. Volume Range',
        passed: e.volSpike,
        direction: e.volSpike ? (isBuy ? 'bullish' : 'bearish') : 'neutral',
        detail: config.useVolumeFilter
          ? posVols.length === 0
            ? 'N/A'
            : `${e.volNow.toFixed(e.volMax < 20 ? 2 : 0)} (${e.volMin.toFixed(e.volMax < 20 ? 2 : 0)}-${e.volMax.toFixed(e.volMax < 20 ? 2 : 0)}${useRelativeVolFallback ? ' auto' : ''})`
          : 'OFF',
      },
      {
        id: 'ambi_trend',
        label: '4. Trend OK (EMA 200)',
        passed: isBuy ? e.trendOkL : e.trendOkS,
        direction: candles[i].close >= ema200[i] ? 'bullish' : 'bearish',
        detail: ema200[i].toFixed(dec),
      },
      {
        id: 'ambi_session',
        label: '5. Session',
        passed: e.inSession,
        direction: e.inSession ? 'bullish' : 'neutral',
        detail: config.useSession ? (e.inSession ? `OPEN (${config.sessionStr})` : `CLOSED`) : '24H',
      },
      {
        id: 'ambi_macd',
        label: `6. MACD (${config.macdFast},${config.macdSlow},${config.macdSig})`,
        passed: isBuy ? e.macdOkL : e.macdOkS,
        direction: macdHist[i] >= 0 ? 'bullish' : 'bearish',
        detail: !config.useMacdFilter
          ? 'OFF'
          : `${config.macdMode} · Hist ${macdHist[i] >= 0 ? '+' : ''}${macdHist[i].toFixed(Math.max(2, Math.min(5, dec)))}`,
      },
    ];
  };

  // 7. Exact Pine Trade Engine (RETEST + VALUE LOCK + STATS + TRAILING BE + RSI/EMA EXIT)
  interface ActiveTrade {
    dir: 1 | -1;
    entry: number;
    sl: number;
    initialSl: number;
    tp: number;
    risk: number;
    bestPx: number;
    entryBar: number;
    done: boolean;
    beDone: boolean;
    trailStage: number;
    trailLabel: string;
    sigId: string;
    retestTag: string;
    vp: number;
    factors: ConfluenceFactor[];
  }

  const trades: ActiveTrade[] = [];
  const emittedSignals: TradeSignal[] = [];
  const cancelledEvents: Array<{ index: number; side: 'BUY' | 'SELL'; reason: string }> = [];

  let pending: (AmbiPendingState & { dir: 1 | -1 }) | null = null;

  let dayPnl = 0;
  let dayTrades = 0;
  let dayWins = 0;
  let dayLosses = 0;
  let dayBe = 0;
  let weekPnl = 0;
  let weekTrades = 0;
  let weekWins = 0;
  let weekLosses = 0;
  let weekBe = 0;
  let monthPnl = 0;
  let monthTrades = 0;
  let monthWins = 0;
  let monthLosses = 0;
  let monthBe = 0;

  let totWin = 0;
  let totSl = 0;
  let totEmaW = 0;
  let totEmaL = 0;
  let totRsiW = 0;
  let totRsiL = 0;
  let totBe = 0;
  let rsiExitCount = 0;
  let emaExitCount = 0;

  const resetTzOff = getTzOffsetMinutes(config.resetTimezone);
  let prevDayKey = '';
  let prevIsMonday = false;
  let prevMonthKey = '';

  const hasActiveTrade = (barIdx: number) =>
    trades.some((t) => !t.done && barIdx >= t.entryBar);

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
    const score = t.factors.filter((f) => f.passed).length;
    const midTp = roundForPair(t.entry + (t.tp - t.entry) * 0.5, spec);

    const sig: TradeSignal = {
      id: t.sigId,
      engineMode: 'ambi',
      index: t.entryBar,
      time: entryBar.time,
      side,
      strength: score >= 6 ? 'STRONG' : 'CONFIRMED',
      entry: t.entry,
      stopLoss: t.initialSl,
      tp1: t.tp,
      tp2: t.tp,
      tp3: midTp,
      riskPoints: t.risk,
      rrTarget: t.risk > 0 ? Number((Math.abs(t.tp - t.entry) / t.risk).toFixed(2)) : config.tpRr,
      confluenceScore: score,
      maxScore: 6,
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
      entryReason: `AMB ${side}${t.retestTag} · VP ${Math.round(t.vp)}% · SL ${t.initialSl.toFixed(dec)} · TP ${t.tp.toFixed(dec)}`,
      outcomeReason: reason,
      factors: t.factors,
    };

    const isGoldPair = spec.id === 'XAUUSD';
    if (!skipAnalysis) {
      sig.analysis = analyzeSignal5000({
        signal: sig,
        candles,
        core: ambiCoreSeries,
        pair: spec.id,
        spread: spec.defaultSpread,
        emaExitMinBars: config.useEmaExit ? config.revExitMinBars : 0,
        manualRisk: DEFAULT_MANUAL_RISK_CONFIG,
        iterations: isGoldPair ? 10000 : 5000,
      });
    }
    emittedSignals.push(sig);
  };

  // Infer chart bar duration so causal MTF lookups match bar close (like TradingView request.security)
  let chartBarMs = 60_000;
  if (n >= 2) {
    let minDiff = Infinity;
    for (let k = Math.max(1, n - 20); k < n; k++) {
      const diff = toMs(candles[k].time) - toMs(candles[k - 1].time);
      if (diff >= 60_000 && diff < minDiff) minDiff = diff;
    }
    if (Number.isFinite(minDiff)) chartBarMs = minDiff;
  }

  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const barMs = toMs(c.time);
    const barCloseMs = barMs + chartBarMs - 1;
    const barEval = evalBar(i);
    const isConfirmedBar = i < n - 1;

    // Resets: Day / Week / Month
    const dp = getDateParts(barMs, resetTzOff);
    const dayKey = `${dp.year}-${dp.month}-${dp.day}`;
    const isMonday = dp.dow === 1;
    const monthKey = `${dp.year}-${dp.month}`;
    if (isConfirmedBar) {
      if (prevDayKey && dayKey !== prevDayKey && config.useDailyReset) {
        dayPnl = 0;
        dayTrades = 0;
        dayWins = 0;
        dayLosses = 0;
        dayBe = 0;
      }
      if (isMonday && !prevIsMonday) {
        weekPnl = 0;
        weekTrades = 0;
        weekWins = 0;
        weekLosses = 0;
        weekBe = 0;
      }
      if (prevMonthKey && monthKey !== prevMonthKey) {
        monthPnl = 0;
        monthTrades = 0;
        monthWins = 0;
        monthLosses = 0;
        monthBe = 0;
      }
      prevDayKey = dayKey;
      prevIsMonday = isMonday;
      prevMonthKey = monthKey;
    }

    // Only process signals/retests once enough warmup bars exist
    if (i >= 25 && isConfirmedBar) {
      // 1) Pending Signal Resolve (retest confirm / cancel)
      if (pending) {
        const isInvalid =
          pending.dir === 1 ? c.close < pending.pendingSL : c.close > pending.pendingSL;
        const isTimeout = i - pending.sigBarIndex >= config.retestMaxBars;
        const candleTouch =
          pending.dir === 1 ? c.low <= pending.sigLevel : c.high >= pending.sigLevel;
        const maxDist = atr567[i] * config.retestZoneMaxAtr;
        const zoneTouch =
          config.useZoneRetest &&
          (pending.dir === 1
            ? touchZoneBuy(i, c.low, c.high, pending.pendingEntry, maxDist)
            : touchZoneSell(i, c.low, c.high, pending.pendingEntry, maxDist));
        const mtfTol = atr567[i] * config.mtfTouchTolAtr;
        let levelTouch = false;
        if (config.useMtfRetest) {
          const pEntry = pending.pendingEntry;
          const { supports, resistances } = getMtfLevelsAtTime(barCloseMs);
          if (pending.dir === 1) {
            levelTouch =
              touchLevelBuy(c.low, c.high, chartSupAt[i], mtfTol, pEntry, maxDist) ||
              supports.some((lv) => touchLevelBuy(c.low, c.high, lv, mtfTol, pEntry, maxDist));
          } else {
            levelTouch =
              touchLevelSell(c.low, c.high, chartResAt[i], mtfTol, pEntry, maxDist) ||
              resistances.some((lv) => touchLevelSell(c.low, c.high, lv, mtfTol, pEntry, maxDist));
          }
        }
        const rejectOk =
          !config.useRetestReject || (pending.dir === 1 ? c.close > c.open : c.close < c.open);
        const touched = (candleTouch || zoneTouch || levelTouch) && rejectOk;
        const macdFail =
          config.useMacdFilter &&
          config.useMacdRetest &&
          touched &&
          (pending.dir === 1 ? !barEval.macdOkL : !barEval.macdOkS);

        if (isInvalid || isTimeout) {
          cancelledEvents.push({
            index: i,
            side: pending.side,
            reason: isInvalid ? 'Invalidated beyond SL' : 'Retest timeout',
          });
          pending = null;
        } else if (touched && macdFail) {
          cancelledEvents.push({
            index: i,
            side: pending.side,
            reason: 'CANCELLED - MACD FAIL',
          });
          pending = null;
        } else if (touched) {
          const confDir = pending.dir;
          let L_entry = pending.pendingEntry;
          let L_sl = pending.pendingSL;
          let L_tp = pending.pendingTP;
          const L_vp = pending.pendingVP;
          if (config.entryLockMode === 'Retest Candle') {
            const [rSl, rTp] = calcLevels(i, confDir);
            L_entry = roundForPair(c.close, spec);
            L_sl = rSl;
            L_tp = rTp;
          }
          // Stale Signal Filter (compares progress from signal candle toward TP)
          const refBase = pending.pendingEntry;
          const refTpDist = Math.abs(pending.pendingTP - refBase);
          let staleHit = false;
          if (config.useStaleFilter && refTpDist > 0) {
            const stalePct =
              confDir === 1
                ? ((c.close - refBase) / refTpDist) * 100
                : ((refBase - c.close) / refTpDist) * 100;
            if (stalePct >= config.staleMaxPct) staleHit = true;
          }
          if (staleHit) {
            cancelledEvents.push({
              index: i,
              side: pending.side,
              reason: `CANCELLED - STALE (≥${config.staleMaxPct}%)`,
            });
            pending = null;
          } else {
            const side: 'BUY' | 'SELL' = confDir === 1 ? 'BUY' : 'SELL';
            const tag =
              ((zoneTouch || levelTouch) && !candleTouch ? ' (S/R RETEST)' : '') +
              (config.entryLockMode === 'Retest Candle' ? ' (RETEST ENTRY)' : '');
            trades.push({
              dir: confDir,
              entry: L_entry,
              sl: L_sl,
              initialSl: L_sl,
              tp: L_tp,
              risk: roundForPair(Math.abs(L_entry - L_sl), spec),
              bestPx: L_entry,
              entryBar: i,
              done: false,
              beDone: false,
              trailStage: 0,
              trailLabel: 'Initial SL',
              sigId: `ambi-${spec.id}-${c.time}-${side}`,
              retestTag: tag,
              vp: L_vp,
              factors: buildFactors(i, side),
            });
            if (trades.length > 100) trades.shift();
            pending = null;
          }
        }
      }

      // 2) New Signal (only if no pending & no active trade)
      if (!pending && !hasActiveTrade(i)) {
        if (barEval.rawBuy) {
          const [slL, tpL] = calcLevels(i, 1);
          if (config.useRetest) {
            pending = {
              dir: 1,
              side: 'BUY',
              sigBarIndex: i,
              sigTime: c.time,
              sigLevel: c.low,
              sigHigh: c.high,
              sigLow: c.low,
              expiresAtIndex: i + config.retestMaxBars,
              pendingEntry: roundForPair(c.close, spec),
              pendingSL: slL,
              pendingTP: tpL,
              pendingVP: barEval.buyPct,
              pendingBodyPct: barEval.bodyPct,
              pendingVolOk: barEval.volSpike,
              pendingTrendOk: barEval.trendOkL,
              waitBars: 1,
            };
          } else {
            const entry = roundForPair(c.close, spec);
            trades.push({
              dir: 1,
              entry,
              sl: slL,
              initialSl: slL,
              tp: tpL,
              risk: roundForPair(Math.abs(entry - slL), spec),
              bestPx: entry,
              entryBar: i,
              done: false,
              beDone: false,
              trailStage: 0,
              trailLabel: 'Initial SL',
              sigId: `ambi-${spec.id}-${c.time}-BUY`,
              retestTag: ' (DIRECT)',
              vp: barEval.buyPct,
              factors: buildFactors(i, 'BUY'),
            });
            if (trades.length > 100) trades.shift();
          }
        } else if (barEval.rawSell) {
          const [slS, tpS] = calcLevels(i, -1);
          if (config.useRetest) {
            pending = {
              dir: -1,
              side: 'SELL',
              sigBarIndex: i,
              sigTime: c.time,
              sigLevel: c.high,
              sigHigh: c.high,
              sigLow: c.low,
              expiresAtIndex: i + config.retestMaxBars,
              pendingEntry: roundForPair(c.close, spec),
              pendingSL: slS,
              pendingTP: tpS,
              pendingVP: barEval.sellPct,
              pendingBodyPct: barEval.bodyPct,
              pendingVolOk: barEval.volSpike,
              pendingTrendOk: barEval.trendOkS,
              waitBars: 1,
            };
          } else {
            const entry = roundForPair(c.close, spec);
            trades.push({
              dir: -1,
              entry,
              sl: slS,
              initialSl: slS,
              tp: tpS,
              risk: roundForPair(Math.abs(entry - slS), spec),
              bestPx: entry,
              entryBar: i,
              done: false,
              beDone: false,
              trailStage: 0,
              trailLabel: 'Initial SL',
              sigId: `ambi-${spec.id}-${c.time}-SELL`,
              retestTag: ' (DIRECT)',
              vp: barEval.sellPct,
              factors: buildFactors(i, 'SELL'),
            });
            if (trades.length > 100) trades.shift();
          }
        }
      }
    }

    if (pending) {
      pending.waitBars = Math.min(i - pending.sigBarIndex + 1, config.retestMaxBars);
    }

    // 3) Active Trades: SL / TP / RSI / EMA EXIT + Trailing BE
    for (const t of trades) {
      if (t.done || i <= t.entryBar) continue;

      const mc = manualClosedById?.[t.sigId];
      const tradeUsdScale = ambiUsdScale(config, spec, t.entry);
      if (mc && toMs(c.time) >= toMs(mc.exitTime)) {
        const closePx = roundForPair(mc.exitPrice, spec);
        const pnlPts = t.dir === 1 ? closePx - t.entry : t.entry - closePx;
        const pnlUsd = pnlPts * tradeUsdScale;
        t.done = true;
        dayPnl += pnlUsd; weekPnl += pnlUsd; monthPnl += pnlUsd;
        dayTrades += 1; weekTrades += 1; monthTrades += 1;
        if (pnlPts >= 0) { dayWins += 1; weekWins += 1; monthWins += 1; totWin += 1; }
        else { dayLosses += 1; weekLosses += 1; monthLosses += 1; totSl += 1; }
        finalizeSignal(
          t,
          pnlPts >= 0 ? 'WIN_TP1' : 'LOSS',
          'MANUAL_CLOSE',
          i,
          closePx,
          pnlPts,
          `Manual Close (${fmtUsdOrPts(pnlPts, config, spec, t.entry)})`
        );
        continue;
      }

      const slHit =
        t.dir === 1
          ? config.slTrigger === 'Wick'
            ? c.low <= t.sl
            : c.close <= t.sl
          : config.slTrigger === 'Wick'
          ? c.high >= t.sl
          : c.close >= t.sl;
      const tpHit = t.dir === 1 ? c.high >= t.tp : c.low <= t.tp;
      const barsInTrade = i - t.entryBar;
      const canRevExit = isConfirmedBar && barsInTrade >= config.revExitMinBars;
      const rsiExit =
        config.useRsiExit &&
        canRevExit &&
        (rsiExitSeries[i] > config.rsiOB || rsiExitSeries[i] < config.rsiOS);
      const emaExit =
        config.useEmaExit &&
        canRevExit &&
        ((t.dir === 1 &&
          emaDownStreak[i] >= config.revExitConfirm &&
          emaDownStreak[i] <= barsInTrade) ||
          (t.dir === -1 &&
            emaUpStreak[i] >= config.revExitConfirm &&
            emaUpStreak[i] <= barsInTrade));

      if (slHit) {
        t.done = true;
        const pnlPts = t.dir === 1 ? t.sl - t.entry : t.entry - t.sl;
        const pnlUsd = pnlPts * tradeUsdScale;
        dayPnl += pnlUsd; weekPnl += pnlUsd; monthPnl += pnlUsd;
        dayTrades += 1; weekTrades += 1; monthTrades += 1;
        if (t.beDone) {
          dayBe += 1; weekBe += 1; monthBe += 1; totBe += 1;
          finalizeSignal(
            t,
            pnlPts >= 0 ? 'WIN_TP1' : 'LOSS',
            'BE_EXIT',
            i,
            roundForPair(t.sl, spec),
            pnlPts,
            `🔒 BREAKEVEN EXIT (${fmtUsdOrPts(pnlPts, config, spec, t.entry)}) @ ${t.sl.toFixed(dec)}`
          );
        } else {
          dayLosses += 1; weekLosses += 1; monthLosses += 1; totSl += 1;
          finalizeSignal(
            t,
            'LOSS',
            'SL',
            i,
            roundForPair(t.sl, spec),
            pnlPts,
            `SL HIT (${fmtUsdOrPts(pnlPts, config, spec, t.entry)}) @ ${t.sl.toFixed(dec)}`
          );
        }
      } else if (tpHit) {
        t.done = true;
        const pnlPts = Math.abs(t.tp - t.entry);
        const pnlUsd = pnlPts * tradeUsdScale;
        dayPnl += pnlUsd; weekPnl += pnlUsd; monthPnl += pnlUsd;
        dayTrades += 1; weekTrades += 1; monthTrades += 1;
        dayWins += 1; weekWins += 1; monthWins += 1; totWin += 1;
        finalizeSignal(
          t,
          'WIN_TP2',
          'TP2',
          i,
          roundForPair(t.tp, spec),
          pnlPts,
          `FULL TP ✓ (${fmtUsdOrPts(pnlPts, config, spec, t.entry)}) @ ${t.tp.toFixed(dec)}`
        );
      } else if (rsiExit) {
        t.done = true;
        const pnlPts = t.dir === 1 ? c.close - t.entry : t.entry - c.close;
        const pnlUsd = pnlPts * tradeUsdScale;
        const win = pnlUsd > 0;
        dayPnl += pnlUsd; weekPnl += pnlUsd; monthPnl += pnlUsd;
        dayTrades += 1; weekTrades += 1; monthTrades += 1;
        if (win) { dayWins += 1; weekWins += 1; monthWins += 1; totRsiW += 1; }
        else { dayLosses += 1; weekLosses += 1; monthLosses += 1; totRsiL += 1; }
        rsiExitCount += 1;
        finalizeSignal(
          t,
          win ? 'WIN_TP1' : 'LOSS',
          'RSI_EXIT',
          i,
          roundForPair(c.close, spec),
          pnlPts,
          `RSI EXIT ${win ? '✓' : '✗'} (${fmtUsdOrPts(pnlPts, config, spec, t.entry)}) · RSI ${Math.round(rsiExitSeries[i])}`
        );
      } else if (emaExit) {
        t.done = true;
        const pnlPts = t.dir === 1 ? c.close - t.entry : t.entry - c.close;
        const pnlUsd = pnlPts * tradeUsdScale;
        const win = pnlUsd > 0;
        dayPnl += pnlUsd; weekPnl += pnlUsd; monthPnl += pnlUsd;
        dayTrades += 1; weekTrades += 1; monthTrades += 1;
        if (win) { dayWins += 1; weekWins += 1; monthWins += 1; totEmaW += 1; }
        else { dayLosses += 1; weekLosses += 1; monthLosses += 1; totEmaL += 1; }
        emaExitCount += 1;
        finalizeSignal(
          t,
          win ? 'WIN_TP1' : 'LOSS',
          'EMA_EXIT',
          i,
          roundForPair(c.close, spec),
          pnlPts,
          `EMA 3/5 EXIT ${win ? '✓' : '✗'} (${fmtUsdOrPts(pnlPts, config, spec, t.entry)}) @ ${c.close.toFixed(dec)}`
        );
      }

      // 3-Stage Smart BE+ update (spread-safe, forward-only, USD-scaled per pair @ 0.01 lot)
      if (config.useBreakEven && !t.done) {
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

  // Emit any still-ACTIVE trade
  const liveSpotPrice = livePrice ?? candles[n - 1].close;
  for (const t of trades) {
    if (!t.done) {
      const livePnl = t.dir === 1 ? liveSpotPrice - t.entry : t.entry - liveSpotPrice;
      finalizeSignal(
        t,
        'ACTIVE',
        undefined,
        null,
        null,
        livePnl,
        `AMB LIVE (${fmtUsdOrPts(livePnl, config, spec, t.entry)}) · SL ${t.sl.toFixed(dec)} · TP ${t.tp.toFixed(dec)}`
      );
    }
  }

  // Sort emitted signals chronologically
  emittedSignals.sort((a, b) => a.index - b.index);

  // Final MTF latest Pivot Blue Lines (15/60/240)
  const lastBarTimeMs = toMs(candles[n - 1].time) + chartBarMs - 1;
  const mtfPivotLevels: M1AmbZonaPivotLevel[] = [];
  for (const [label, list] of [
    [tfShortLabel(config.mtfTf1), mtf1],
    [tfShortLabel(config.mtfTf2), mtf2],
    [tfShortLabel(config.mtfTf3), mtf3],
  ] as const) {
    let lastS: MtfPivotEvent | null = null;
    let lastR: MtfPivotEvent | null = null;
    for (const ev of list) {
      if (ev.confirmTimeMs <= lastBarTimeMs) {
        if (ev.kind === 'support') lastS = ev;
        else lastR = ev;
      }
    }
    if (lastS) {
      const fromIdx = Math.max(0, candles.findIndex((c) => toMs(c.time) >= lastS!.confirmTimeMs));
      mtfPivotLevels.push({ tfLabel: label, kind: 'support', price: lastS.price, fromIndex: fromIdx });
    }
    if (lastR) {
      const fromIdx = Math.max(0, candles.findIndex((c) => toMs(c.time) >= lastR!.confirmTimeMs));
      mtfPivotLevels.push({ tfLabel: label, kind: 'resistance', price: lastR.price, fromIndex: fromIdx });
    }
  }

  // Compact Dashboard Snapshot (exact Pine pages 21-22)
  const lastEval = evalBar(n - 1);
  const activeNow = hasActiveTrade(n - 1);
  const isPending = pending !== null;
  const dispBuyPct = pending
    ? pending.dir === 1
      ? pending.pendingVP
      : 100 - pending.pendingVP
    : lastEval.buyPct;
  const dispSellPct = 100 - dispBuyPct;
  const dispBodyPct = pending ? pending.pendingBodyPct : lastEval.bodyPct;
  const dispBodyOk = pending ? true : lastEval.isStrongBull || lastEval.isStrongBear;
  const dispPressOk = pending ? true : lastEval.buyPct >= effPressure || lastEval.sellPct >= effPressure;
  const dispVolOk = pending ? pending.pendingVolOk : lastEval.volSpike;
  const dispTrendOk = pending ? pending.pendingTrendOk : lastEval.trendOkL || lastEval.trendOkS;
  const dispSessOk = isPending ? true : lastEval.inSession;
  const dispMacdOk = isPending ? true : lastEval.macdOkL || lastEval.macdOkS;
  const macdTxt = !config.useMacdFilter
    ? 'OFF'
    : lastEval.macdOkL
    ? 'BUY ✓'
    : lastEval.macdOkS
    ? 'SELL ✓'
    : '✗ FAIL';
  const waitBarsDisp = pending ? pending.waitBars : 0;

  let statusTxt = 'READY - NEW SIGNAL';
  let statusKind: AmbiDashboardSnapshot['statusKind'] = 'ready';
  if (!lastEval.inSession) {
    statusTxt = 'SESSION BAND HAI';
    statusKind = 'closed';
  } else if (isPending) {
    statusTxt = `WAIT RETEST ${waitBarsDisp}/${config.retestMaxBars}`;
    statusKind = 'wait';
  } else if (activeNow) {
    statusTxt = 'TRADE CHAL RAHA HAI';
    statusKind = 'active';
  }

  const totAllW = totWin + totEmaW + totRsiW;
  const totAllL = totSl + totEmaL + totRsiL;
  const totAllB = totBe;
  const totAllN = totAllW + totAllL + totAllB;
  const totAllPct = totAllN > 0 ? (100 * totAllW) / totAllN : 0;
  const dayWinPct = dayTrades > 0 ? (100 * dayWins) / dayTrades : 0;
  const dpNow = getDateParts(lastBarTimeMs, resetTzOff);
  const dayLabel = `(${String(dpNow.day).padStart(2, '0')} ${MONTH_ABBR[dpNow.month]})`;
  const firstMs = toMs(candles[0].time);
  const daysCovered = Math.max(0, (lastBarTimeMs - firstMs) / 86_400_000);

  const dashboard: AmbiDashboardSnapshot = {
    isPending,
    buyPct: dispBuyPct,
    sellPct: dispSellPct,
    volNow: lastEval.volNow,
    volMin: lastEval.volMin,
    volMax: lastEval.volMax,
    bodyPct: dispBodyPct,
    bodyOk: dispBodyOk,
    pressOk: dispPressOk,
    effPressure,
    volOk: dispVolOk,
    trendOk: dispTrendOk,
    inSession: dispSessOk,
    macdOk: dispMacdOk,
    macdTxt,
    macdHist: macdHist[n - 1],
    statusTxt,
    statusKind,
    waitBarsDisp,
    dayLabel,
    dayPnl,
    dayTrades,
    dayWins,
    dayLosses,
    dayBe,
    dayWinPct,
    weekPnl,
    weekTrades,
    weekWins,
    weekLosses,
    weekBe,
    monthPnl,
    monthTrades,
    monthWins,
    monthLosses,
    monthBe,
    totAllW,
    totAllL,
    totAllB,
    totAllN,
    totAllPct,
    rsiExitCount,
    emaExitCount,
    barsLoaded: n,
    daysCovered,
  };

  const stats = summarizeBacktestStats(emittedSignals, candles, spec);
  const latestActive = [...emittedSignals].reverse().find((s) => s.outcome === 'ACTIVE');
  const liveSideHint: 'BUY' | 'SELL' =
    latestActive?.side ?? pending?.side ?? (lastEval.buyPct >= lastEval.sellPct ? 'BUY' : 'SELL');
  const liveFactors = buildFactors(n - 1, liveSideHint);
  const liveScore = liveFactors.filter((f) => f.passed).length;

  let directCall: 'BUY' | 'SELL' | 'WAIT' = 'WAIT';
  let bias: AmbiComputed['liveEvaluation']['bias'] = 'NEUTRAL / WAIT';
  let directSummary = '';

  if (latestActive) {
    directCall = latestActive.side;
    bias = latestActive.side === 'BUY' ? 'STRONG BUY' : 'STRONG SELL';
    directSummary = `AMB ${latestActive.side} active @ ${latestActive.entry.toFixed(dec)} (${fmtUsdOrPts(
      latestActive.pnlPoints,
      config,
      spec,
      latestActive.entry
    )}) · SL ${(latestActive.trailingSl ?? latestActive.stopLoss).toFixed(dec)} · TP ${latestActive.tp1.toFixed(dec)}.`;
  } else if (pending) {
    directSummary = `AMB WAIT · ${pending.side} Retest (${pending.waitBars}/${config.retestMaxBars}) near ${pending.sigLevel.toFixed(dec)} · MACD ${macdTxt}.`;
  } else {
    directSummary = `AMB ${statusTxt} (${liveScore}/6) · VP ${Math.round(dispBuyPct)}%/${Math.round(dispSellPct)}% · MACD ${macdTxt}.`;
  }

  return {
    colorMa,
    colorMaDir,
    trendFollower,
    trendFollowerDir,
    trendCloud,
    scobBoxes: [
      ...bullScobs.filter((b) => !b.mitigated).slice(-config.showLast),
      ...bearScobs.filter((b) => !b.mitigated).slice(-config.showLast),
    ],
    srZones: [
      ...demandBoxes.filter((z) => !z.broken),
      ...supplyBoxes.filter((z) => !z.broken),
    ],
    chartPivotSupport: latestChartSupport,
    chartPivotResistance: latestChartResistance,
    mtfPivotLevels,
    whiteEngulfingIndices,
    tdMarkers: config.showTdSequential ? tdMarkers : [],
    macdHist,
    macdLine,
    macdSignal,
    ema3,
    ema5,
    rsi: rsiExitSeries,
    signals: emittedSignals,
    stats,
    pendingRetest: pending
      ? {
          side: pending.side,
          sigBarIndex: pending.sigBarIndex,
          sigTime: pending.sigTime,
          sigLevel: pending.sigLevel,
          sigHigh: pending.sigHigh,
          sigLow: pending.sigLow,
          expiresAtIndex: pending.expiresAtIndex,
          pendingEntry: pending.pendingEntry,
          pendingSL: pending.pendingSL,
          pendingTP: pending.pendingTP,
          pendingVP: pending.pendingVP,
          pendingBodyPct: pending.pendingBodyPct,
          pendingVolOk: pending.pendingVolOk,
          pendingTrendOk: pending.pendingTrendOk,
          waitBars: pending.waitBars,
        }
      : null,
    cancelledEvents,
    dashboard,
    liveEvaluation: {
      directCall,
      bias,
      directSummary,
      score: liveScore,
      maxScore: 6,
      factors: liveFactors,
    },
  };
}
