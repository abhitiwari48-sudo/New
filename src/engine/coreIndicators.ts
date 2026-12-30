import type { Candle, CoreIndicatorConfig, CoreIndicatorSeries, Timeframe } from '../types/trading';
import { getBestTimeframeProfile } from './presets';

export function calcEMA(values: number[], period: number): number[] {
  const n = values.length;
  const out = new Array<number>(n).fill(NaN);
  if (n === 0) return out;
  const p = Math.max(1, Math.round(period));
  const k = 2 / (p + 1);
  let ema = values[0];
  out[0] = ema;
  for (let i = 1; i < n; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

export function calcSMA(values: number[], period: number): number[] {
  const n = values.length;
  const out = new Array<number>(n).fill(NaN);
  const p = Math.max(1, Math.round(period));
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += values[i];
    if (i >= p) sum -= values[i - p];
    out[i] = i >= p - 1 ? sum / p : sum / (i + 1);
  }
  return out;
}

export function calcWMA(values: number[], period: number): number[] {
  const n = values.length;
  const out = new Array<number>(n).fill(NaN);
  const p = Math.max(1, Math.round(period));
  for (let i = 0; i < n; i++) {
    const len = Math.min(i + 1, p);
    let weightedSum = 0;
    let weightTotal = 0;
    for (let j = 0; j < len; j++) {
      const w = len - j;
      weightedSum += values[i - j] * w;
      weightTotal += w;
    }
    out[i] = weightedSum / weightTotal;
  }
  return out;
}

export function calcHMA(values: number[], period: number): number[] {
  const p = Math.max(2, Math.round(period));
  const half = Math.max(1, Math.floor(p / 2));
  const sqrtP = Math.max(1, Math.round(Math.sqrt(p)));
  const wmaHalf = calcWMA(values, half);
  const wmaFull = calcWMA(values, p);
  const diff = values.map((_, i) => 2 * wmaHalf[i] - wmaFull[i]);
  return calcWMA(diff, sqrtP);
}

export function calcATR(candles: Candle[], period: number): number[] {
  const n = candles.length;
  const tr = new Array<number>(n).fill(0);
  const atr = new Array<number>(n).fill(0);
  if (n === 0) return atr;
  const p = Math.max(1, Math.round(period));

  for (let i = 0; i < n; i++) {
    if (i === 0) {
      tr[i] = candles[i].high - candles[i].low;
    } else {
      const prevClose = candles[i - 1].close;
      tr[i] = Math.max(
        candles[i].high - candles[i].low,
        Math.abs(candles[i].high - prevClose),
        Math.abs(candles[i].low - prevClose)
      );
    }
  }

  let running = tr[0];
  atr[0] = running;
  for (let i = 1; i < n; i++) {
    if (i < p) {
      running = (running * i + tr[i]) / (i + 1);
    } else {
      running = (running * (p - 1) + tr[i]) / p;
    }
    atr[i] = running;
  }
  return atr;
}

export function calcSupertrend(
  candles: Candle[],
  period: number,
  multiplier: number
): { values: number[]; dir: (1 | -1)[] } {
  const n = candles.length;
  const atr = calcATR(candles, period);
  const upperBand = new Array<number>(n).fill(0);
  const lowerBand = new Array<number>(n).fill(0);
  const supertrend = new Array<number>(n).fill(0);
  const dir = new Array<1 | -1>(n).fill(1);

  for (let i = 0; i < n; i++) {
    const hl2 = (candles[i].high + candles[i].low) / 2;
    const basicUpper = hl2 + multiplier * atr[i];
    const basicLower = hl2 - multiplier * atr[i];

    if (i === 0) {
      upperBand[i] = basicUpper;
      lowerBand[i] = basicLower;
      dir[i] = 1;
      supertrend[i] = lowerBand[i];
      continue;
    }

    upperBand[i] =
      basicUpper < upperBand[i - 1] || candles[i - 1].close > upperBand[i - 1]
        ? basicUpper
        : upperBand[i - 1];

    lowerBand[i] =
      basicLower > lowerBand[i - 1] || candles[i - 1].close < lowerBand[i - 1]
        ? basicLower
        : lowerBand[i - 1];

    if (dir[i - 1] === 1) {
      if (candles[i].close < lowerBand[i]) {
        dir[i] = -1;
        supertrend[i] = upperBand[i];
      } else {
        dir[i] = 1;
        supertrend[i] = lowerBand[i];
      }
    } else {
      if (candles[i].close > upperBand[i]) {
        dir[i] = 1;
        supertrend[i] = lowerBand[i];
      } else {
        dir[i] = -1;
        supertrend[i] = upperBand[i];
      }
    }
  }

  return { values: supertrend, dir };
}

export function calcSessionVWAP(candles: Candle[]): number[] {
  const n = candles.length;
  const vwap = new Array<number>(n).fill(0);
  let cumPV = 0;
  let cumVol = 0;
  let currentDay = -1;

  for (let i = 0; i < n; i++) {
    const dayDivisor = candles[i].time > 1e11 ? 86_400_000 : 86_400;
    const day = Math.floor(candles[i].time / dayDivisor);
    if (day !== currentDay) {
      cumPV = 0;
      cumVol = 0;
      currentDay = day;
    }
    const tp = (candles[i].high + candles[i].low + candles[i].close) / 3;
    const vol = candles[i].volume > 0 ? candles[i].volume : 1e-6;
    cumPV += tp * vol;
    cumVol += vol;
    vwap[i] = cumVol > 0 ? cumPV / cumVol : tp;
  }

  return vwap;
}

export function calcUTBot(
  candles: Candle[],
  keyValue: number,
  atrPeriod: number
): { stop: number[]; dir: (1 | -1)[] } {
  const n = candles.length;
  const atr = calcATR(candles, atrPeriod);
  const stop = new Array<number>(n).fill(0);
  const dir = new Array<1 | -1>(n).fill(1);

  for (let i = 0; i < n; i++) {
    const nLoss = keyValue * atr[i];
    const src = candles[i].close;
    if (i === 0) {
      stop[i] = src - nLoss;
      dir[i] = 1;
      continue;
    }
    const prevStop = stop[i - 1];
    const prevSrc = candles[i - 1].close;

    if (src > prevStop && prevSrc > prevStop) {
      stop[i] = Math.max(prevStop, src - nLoss);
    } else if (src < prevStop && prevSrc < prevStop) {
      stop[i] = Math.min(prevStop, src + nLoss);
    } else if (src > prevStop) {
      stop[i] = src - nLoss;
    } else {
      stop[i] = src + nLoss;
    }

    dir[i] = src > stop[i] ? 1 : -1;
  }

  return { stop, dir };
}

export function calcRSI(closes: number[], period: number): number[] {
  const n = closes.length;
  const rsi = new Array<number>(n).fill(50);
  if (n < 2) return rsi;
  const p = Math.max(2, Math.round(period));

  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i < n; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;

    if (i <= p) {
      avgGain += gain;
      avgLoss += loss;
      if (i === p) {
        avgGain /= p;
        avgLoss /= p;
        const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
        rsi[i] = 100 - 100 / (1 + rs);
      } else {
        const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
        rsi[i] = 100 - 100 / (1 + rs);
      }
    } else {
      avgGain = (avgGain * (p - 1) + gain) / p;
      avgLoss = (avgLoss * (p - 1) + loss) / p;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      rsi[i] = 100 - 100 / (1 + rs);
    }
  }
  return rsi;
}

export function calcMACD(closes: number[], fast = 12, slow = 26, signal = 9) {
  const emaFast = calcEMA(closes, fast);
  const emaSlow = calcEMA(closes, slow);
  const macdLine = closes.map((_, i) => emaFast[i] - emaSlow[i]);
  const macdSignal = calcEMA(macdLine, signal);
  const macdHist = macdLine.map((v, i) => v - macdSignal[i]);
  return { macdLine, macdSignal, macdHist };
}

export function calcADX(candles: Candle[], period: number) {
  const n = candles.length;
  const adx = new Array<number>(n).fill(20);
  const plusDI = new Array<number>(n).fill(20);
  const minusDI = new Array<number>(n).fill(20);
  if (n < 2) return { adx, plusDI, minusDI };
  const p = Math.max(2, Math.round(period));

  let smoothTR = 0;
  let smoothPlusDM = 0;
  let smoothMinusDM = 0;
  let smoothDX = 20;

  for (let i = 1; i < n; i++) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    const plusDM = upMove > downMove && upMove > 0 ? upMove : 0;
    const minusDM = downMove > upMove && downMove > 0 ? downMove : 0;

    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close)
    );

    if (i <= p) {
      smoothTR += tr;
      smoothPlusDM += plusDM;
      smoothMinusDM += minusDM;
    } else {
      smoothTR = smoothTR - smoothTR / p + tr;
      smoothPlusDM = smoothPlusDM - smoothPlusDM / p + plusDM;
      smoothMinusDM = smoothMinusDM - smoothMinusDM / p + minusDM;
    }

    const pdi = smoothTR > 0 ? (100 * smoothPlusDM) / smoothTR : 0;
    const mdi = smoothTR > 0 ? (100 * smoothMinusDM) / smoothTR : 0;
    plusDI[i] = pdi;
    minusDI[i] = mdi;

    const dx = pdi + mdi > 0 ? (100 * Math.abs(pdi - mdi)) / (pdi + mdi) : 0;
    smoothDX = i <= p ? dx : (smoothDX * (p - 1) + dx) / p;
    adx[i] = smoothDX;
  }

  return { adx, plusDI, minusDI };
}

export function calcStochRSI(
  rsi: number[],
  stochLen = 14,
  smoothK = 3,
  smoothD = 3
): { k: number[]; d: number[] } {
  const n = rsi.length;
  const raw = new Array<number>(n).fill(50);
  const len = Math.max(2, Math.round(stochLen));

  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - len + 1);
    let minR = Infinity;
    let maxR = -Infinity;
    for (let j = start; j <= i; j++) {
      if (rsi[j] < minR) minR = rsi[j];
      if (rsi[j] > maxR) maxR = rsi[j];
    }
    const span = maxR - minR;
    raw[i] = span > 0.0001 ? ((rsi[i] - minR) / span) * 100 : 50;
  }

  const k = calcSMA(raw, smoothK);
  const d = calcSMA(k, smoothD);
  return { k, d };
}

export function computeCoreIndicators(
  candles: Candle[],
  config: CoreIndicatorConfig,
  timeframe?: Timeframe
): CoreIndicatorSeries {
  const tfProfile = getBestTimeframeProfile(timeframe);
  const closes = candles.map((c) => c.close);
  const emaFast = calcEMA(closes, config.emaFast);
  const emaMid = calcEMA(closes, config.emaMid);
  const emaSlow = calcEMA(closes, config.emaSlow);
  const st = calcSupertrend(candles, config.supertrendPeriod, config.supertrendMultiplier);
  const vwap = calcSessionVWAP(candles);
  const ut = calcUTBot(candles, config.utBotKeyValue, config.utBotAtrPeriod);
  const atr = calcATR(candles, 14);
  const rsi = calcRSI(closes, config.rsiPeriod);
  const stochRsi = calcStochRSI(rsi, 14, 3, 3);
  // Timeframe-adaptive MACD: Fast (8,17,6) for 1m scalps; Classic (12,26,9) for 5m+ clean trends
  const macd = calcMACD(closes, tfProfile.macdFast, tfProfile.macdSlow, tfProfile.macdSig);
  const adxData = calcADX(candles, config.adxPeriod);

  return {
    emaFast,
    emaMid,
    emaSlow,
    supertrend: st.values,
    supertrendDir: st.dir,
    vwap,
    utBotStop: ut.stop,
    utBotDir: ut.dir,
    atr,
    rsi,
    stochRsiK: stochRsi.k,
    stochRsiD: stochRsi.d,
    macdLine: macd.macdLine,
    macdSignal: macd.macdSignal,
    macdHist: macd.macdHist,
    adx: adxData.adx,
    plusDI: adxData.plusDI,
    minusDI: adxData.minusDI,
  };
}
