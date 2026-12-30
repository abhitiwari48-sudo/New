import { inferPairSpecFromPrice, type PairSymbol } from '../config/pairs';
import type { Candle, CandlePatternSignal } from '../types/trading';

export interface CandlePsychologyResult {
  bullish: CandlePatternSignal | null;
  bearish: CandlePatternSignal | null;
  best: CandlePatternSignal | null;
  isRejectionPinOrDoji: boolean;
}

/**
 * Pure causal 7-Pattern Intraday Candlestick Psychology Engine (1m–15m & Daily):
 * Evaluates ONLY candles[0..i] with O(1) latency per bar:
 * 1. Bullish & Bearish Marubozu (Momentum Continuation)
 * 2. Bullish & Bearish Engulfing (Reversal)
 * 3. Hammer & Shooting Star (Rejection / Pin Bar)
 * 4. Doji — Dragonfly, Gravestone & Confirmed Standard Doji (Indecision / Breakout)
 * 5. Morning Star & Evening Star (Multi-Candle Reversal)
 * 6. Bullish & Bearish Harami / Inside Bar Breakout (Breakout / Continuation)
 * 7. Tweezer Tops & Tweezer Bottoms (Double Rejection)
 */
export function detectCandlestickPsychologyAt(
  candles: Candle[],
  i: number,
  atr: number,
  pair?: PairSymbol
): CandlePsychologyResult {
  const c = candles[i];
  const spec = inferPairSpecFromPrice(c.close, pair);
  const dec = spec.decimals;
  const safeAtr = Math.max(spec.minAtrFloor, atr);
  const range = Math.max(spec.minRangeFloor, c.high - c.low);
  const body = Math.abs(c.close - c.open);
  const bodyRatio = body / range;
  const upperWick = c.high - Math.max(c.open, c.close);
  const lowerWick = Math.min(c.open, c.close) - c.low;
  const upperWickRatio = upperWick / range;
  const lowerWickRatio = lowerWick / range;

  const bullCandidates: CandlePatternSignal[] = [];
  const bearCandidates: CandlePatternSignal[] = [];

  const prev = i >= 1 ? candles[i - 1] : null;
  const prev2 = i >= 2 ? candles[i - 2] : null;

  // 1. Bullish & Bearish Marubozu (Full-bodied one-sided momentum, minimal wicks)
  if (range >= safeAtr * 0.8 && bodyRatio >= 0.8) {
    if (c.close > c.open && lowerWickRatio <= 0.1 && upperWickRatio <= 0.14) {
      bullCandidates.push({
        id: 'bull_marubozu',
        name: 'Bullish Marubozu',
        shortLabel: 'Marubozu',
        category: 'Momentum Continuation',
        direction: 'bullish',
        strength: 3,
        detail: `Full-bodied buyer control (${Math.round(bodyRatio * 100)}% body)`,
      });
    } else if (c.close < c.open && upperWickRatio <= 0.1 && lowerWickRatio <= 0.14) {
      bearCandidates.push({
        id: 'bear_marubozu',
        name: 'Bearish Marubozu',
        shortLabel: 'Marubozu',
        category: 'Momentum Continuation',
        direction: 'bearish',
        strength: 3,
        detail: `Full-bodied seller control (${Math.round(bodyRatio * 100)}% body)`,
      });
    }
  }

  if (prev) {
    const prevRange = Math.max(spec.minRangeFloor, prev.high - prev.low);
    const prevBody = Math.abs(prev.close - prev.open);
    const prevBodyRatio = prevBody / prevRange;
    const prevUpperWickRatio = (prev.high - Math.max(prev.open, prev.close)) / prevRange;
    const prevLowerWickRatio = (Math.min(prev.open, prev.close) - prev.low) / prevRange;
    const tol = safeAtr * 0.06;

    // 2. Bullish & Bearish Engulfing
    if (prevBody >= prevRange * 0.18 && body > prevBody * 1.05 && bodyRatio >= 0.45) {
      if (
        prev.close < prev.open &&
        c.close > c.open &&
        c.open <= prev.close + tol &&
        c.close >= prev.open &&
        upperWickRatio <= 0.34
      ) {
        bullCandidates.push({
          id: 'bull_engulfing',
          name: 'Bullish Engulfing',
          shortLabel: 'Engulfing',
          category: 'Reversal',
          direction: 'bullish',
          strength: 3,
          detail: `Engulfed prior red bar (${c.close.toFixed(dec)} > ${prev.open.toFixed(dec)})`,
        });
      } else if (
        prev.close > prev.open &&
        c.close < c.open &&
        c.open >= prev.close - tol &&
        c.close <= prev.open &&
        lowerWickRatio <= 0.34
      ) {
        bearCandidates.push({
          id: 'bear_engulfing',
          name: 'Bearish Engulfing',
          shortLabel: 'Engulfing',
          category: 'Reversal',
          direction: 'bearish',
          strength: 3,
          detail: `Engulfed prior green bar (${c.close.toFixed(dec)} < ${prev.open.toFixed(dec)})`,
        });
      }
    }

    // 3. Hammer & Shooting Star (Rejection / Pin Bar)
    if (range >= safeAtr * 0.58 && bodyRatio >= 0.08 && bodyRatio <= 0.36) {
      const recentLowAnchor = prev2 ? Math.min(prev.low, prev2.low) : prev.low;
      const recentHighAnchor = prev2 ? Math.max(prev.high, prev2.high) : prev.high;

      if (
        lowerWick >= Math.max(body * 2.0, range * 0.55) &&
        upperWickRatio <= 0.2 &&
        c.close >= c.low + range * 0.65 &&
        c.low <= recentLowAnchor + safeAtr * 0.25
      ) {
        bullCandidates.push({
          id: 'hammer',
          name: 'Hammer Pin Bar',
          shortLabel: 'Hammer',
          category: 'Rejection / Pin Bar',
          direction: 'bullish',
          strength: 2,
          detail: `Long lower rejection wick (${Math.round(lowerWickRatio * 100)}%) swept lows`,
        });
      } else if (
        upperWick >= Math.max(body * 2.0, range * 0.55) &&
        lowerWickRatio <= 0.2 &&
        c.close <= c.high - range * 0.65 &&
        c.high >= recentHighAnchor - safeAtr * 0.25
      ) {
        bearCandidates.push({
          id: 'shooting_star',
          name: 'Shooting Star',
          shortLabel: 'Shooting Star',
          category: 'Rejection / Pin Bar',
          direction: 'bearish',
          strength: 2,
          detail: `Long upper rejection wick (${Math.round(upperWickRatio * 100)}%) swept highs`,
        });
      }
    }

    // 4. Doji (Dragonfly, Gravestone & Next-Candle Confirmed Standard Doji)
    if (range >= safeAtr * 0.4 && bodyRatio <= 0.16) {
      if (lowerWickRatio >= 0.56 && upperWickRatio <= 0.16 && c.close >= c.low + range * 0.72) {
        bullCandidates.push({
          id: 'dragonfly_doji',
          name: 'Dragonfly Doji',
          shortLabel: 'Dragonfly',
          category: 'Indecision / Breakout',
          direction: 'bullish',
          strength: 2,
          detail: `Dragonfly rejection off ${c.low.toFixed(dec)} closing near high`,
        });
      } else if (upperWickRatio >= 0.56 && lowerWickRatio <= 0.16 && c.close <= c.high - range * 0.72) {
        bearCandidates.push({
          id: 'gravestone_doji',
          name: 'Gravestone Doji',
          shortLabel: 'Gravestone',
          category: 'Indecision / Breakout',
          direction: 'bearish',
          strength: 2,
          detail: `Gravestone rejection off ${c.high.toFixed(dec)} closing near low`,
        });
      }
    }

    // Confirmed Standard Doji (prior bar was Doji indecision, current bar confirms breakout direction)
    if (prevRange >= safeAtr * 0.25 && prevBodyRatio <= 0.16 && bodyRatio >= 0.42) {
      if (c.close > c.open && c.close > prev.high && upperWickRatio <= 0.34) {
        bullCandidates.push({
          id: 'doji_bull_confirm',
          name: 'Doji Breakout BUY',
          shortLabel: 'Doji Confirm',
          category: 'Indecision / Breakout',
          direction: 'bullish',
          strength: 2,
          detail: `Confirmed breakout above prior Doji high (${prev.high.toFixed(dec)})`,
        });
      } else if (c.close < c.open && c.close < prev.low && lowerWickRatio <= 0.34) {
        bearCandidates.push({
          id: 'doji_bear_confirm',
          name: 'Doji Breakdown SELL',
          shortLabel: 'Doji Confirm',
          category: 'Indecision / Breakout',
          direction: 'bearish',
          strength: 2,
          detail: `Confirmed breakdown below prior Doji low (${prev.low.toFixed(dec)})`,
        });
      }
    }

    // 7. Tweezer Tops & Tweezer Bottoms (Double Rejection at a real local swing high/low)
    const tweezerTol = Math.max(spec.minAtrFloor * 0.9, safeAtr * 0.14);
    let localLow4 = prev.low;
    let localHigh4 = prev.high;
    for (let k = Math.max(0, i - 4); k < i; k++) {
      if (candles[k].low < localLow4) localLow4 = candles[k].low;
      if (candles[k].high > localHigh4) localHigh4 = candles[k].high;
    }
    if (
      range >= safeAtr * 0.65 &&
      Math.abs(c.low - prev.low) <= tweezerTol &&
      Math.min(c.low, prev.low) <= localLow4 + safeAtr * 0.08 &&
      c.close > c.open &&
      (prev.close <= prev.open || prevLowerWickRatio >= 0.42) &&
      c.close >= c.low + range * 0.58 &&
      bodyRatio >= 0.38
    ) {
      bullCandidates.push({
        id: 'tweezer_bottom',
        name: 'Tweezer Bottom',
        shortLabel: 'Tweezer Btm',
        category: 'Double Rejection',
        direction: 'bullish',
        strength: 2,
        detail: `Double rejection swing floor near ${Math.min(c.low, prev.low).toFixed(dec)}`,
      });
    }
    if (
      range >= safeAtr * 0.65 &&
      Math.abs(c.high - prev.high) <= tweezerTol &&
      Math.max(c.high, prev.high) >= localHigh4 - safeAtr * 0.08 &&
      c.close < c.open &&
      (prev.close >= prev.open || prevUpperWickRatio >= 0.42) &&
      c.close <= c.high - range * 0.58 &&
      bodyRatio >= 0.38
    ) {
      bearCandidates.push({
        id: 'tweezer_top',
        name: 'Tweezer Top',
        shortLabel: 'Tweezer Top',
        category: 'Double Rejection',
        direction: 'bearish',
        strength: 2,
        detail: `Double rejection swing ceiling near ${Math.max(c.high, prev.high).toFixed(dec)}`,
      });
    }
  }

  // 3-Candle Sequences (5. Morning/Evening Star & 6. Harami / Inside Bar Breakout)
  if (prev && prev2) {
    const p1Body = Math.abs(prev.close - prev.open);
    const p2Range = Math.max(spec.minRangeFloor, prev2.high - prev2.low);
    const p2Body = Math.abs(prev2.close - prev2.open);
    const p2Mid = (prev2.open + prev2.close) / 2;

    // 5. Morning Star & Evening Star
    if (p2Body >= Math.max(safeAtr * 0.42, p2Range * 0.45) && p1Body <= p2Body * 0.48 && bodyRatio >= 0.44) {
      if (
        prev2.close < prev2.open &&
        c.close > c.open &&
        c.close >= p2Mid &&
        upperWickRatio <= 0.34
      ) {
        bullCandidates.push({
          id: 'morning_star',
          name: 'Morning Star',
          shortLabel: 'Morning Star',
          category: 'Multi-Candle Reversal',
          direction: 'bullish',
          strength: 3,
          detail: `3-bar bullish Morning Star close above midpoint ${p2Mid.toFixed(dec)}`,
        });
      } else if (
        prev2.close > prev2.open &&
        c.close < c.open &&
        c.close <= p2Mid &&
        lowerWickRatio <= 0.34
      ) {
        bearCandidates.push({
          id: 'evening_star',
          name: 'Evening Star',
          shortLabel: 'Evening Star',
          category: 'Multi-Candle Reversal',
          direction: 'bearish',
          strength: 3,
          detail: `3-bar bearish Evening Star close below midpoint ${p2Mid.toFixed(dec)}`,
        });
      }
    }

    // 6. Harami / Inside Bar Breakout (prev inside prev2 mother bar, current breaks mother range)
    const p1Range = Math.max(spec.minRangeFloor, prev.high - prev.low);
    const p2BodyHigh = Math.max(prev2.open, prev2.close);
    const p2BodyLow = Math.min(prev2.open, prev2.close);
    const p1BodyHigh = Math.max(prev.open, prev.close);
    const p1BodyLow = Math.min(prev.open, prev.close);
    const isInsideHarami =
      p2Body >= safeAtr * 0.45 &&
      p1BodyHigh <= p2BodyHigh + safeAtr * 0.04 &&
      p1BodyLow >= p2BodyLow - safeAtr * 0.04 &&
      p1Body <= p2Body * 0.65 &&
      p1Range <= p2Range * 0.85;

    if (isInsideHarami && bodyRatio >= 0.4) {
      if (c.close > c.open && c.close > prev2.high && upperWickRatio <= 0.35) {
        bullCandidates.push({
          id: 'bull_harami',
          name: 'Harami Breakout BUY',
          shortLabel: 'Harami Break',
          category: 'Inside Bar Breakout',
          direction: 'bullish',
          strength: 2,
          detail: `Inside bar volatility squeeze broke mother high (${prev2.high.toFixed(dec)})`,
        });
      } else if (c.close < c.open && c.close < prev2.low && lowerWickRatio <= 0.35) {
        bearCandidates.push({
          id: 'bear_harami',
          name: 'Harami Breakdown SELL',
          shortLabel: 'Harami Break',
          category: 'Inside Bar Breakout',
          direction: 'bearish',
          strength: 2,
          detail: `Inside bar volatility squeeze broke mother low (${prev2.low.toFixed(dec)})`,
        });
      }
    }
  }

  bullCandidates.sort((a, b) => b.strength - a.strength);
  bearCandidates.sort((a, b) => b.strength - a.strength);

  const bullish = bullCandidates[0] ?? null;
  const bearish = bearCandidates[0] ?? null;
  const best =
    bullish && bearish
      ? bullish.strength >= bearish.strength
        ? bullish
        : bearish
      : bullish ?? bearish;

  const rejectionIds = new Set([
    'hammer',
    'shooting_star',
    'dragonfly_doji',
    'gravestone_doji',
    'tweezer_bottom',
    'tweezer_top',
  ]);
  const isRejectionPinOrDoji = Boolean(
    (bullish && rejectionIds.has(bullish.id)) || (bearish && rejectionIds.has(bearish.id))
  );

  return { bullish, bearish, best, isRejectionPinOrDoji };
}
