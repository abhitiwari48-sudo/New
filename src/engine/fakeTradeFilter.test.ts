import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Candle, CoreIndicatorSeries, TradeSignal } from '../types/trading';
import {
  buildFakeFilterCoreAdapter,
  clampPreTradeVerifyMs,
  evaluateFakeTradeFilter,
  evaluateLiveVerificationTick,
} from './fakeTradeFilter';

function makeTrendCandles(count: number, startPrice = 1.1, step = 0.0005, volume = 1000): Candle[] {
  const out: Candle[] = [];
  const baseTime = Date.UTC(2026, 11, 30, 6, 0, 0);
  for (let i = 0; i < count; i++) {
    const open = startPrice + i * step;
    const close = open + step * 0.9;
    out.push({
      time: baseTime + i * 300_000,
      open,
      high: close + Math.abs(step) * 0.15,
      low: open - Math.abs(step) * 0.15,
      close,
      volume,
    });
  }
  return out;
}

function makeHealthyCore(candles: Candle[], overrides?: Partial<CoreIndicatorSeries>): CoreIndicatorSeries {
  const n = candles.length;
  const closes = candles.map((c) => c.close);
  const emaFast = closes.map((p) => p - 0.0004);
  const emaMid = closes.map((p) => p - 0.001);
  const emaSlow = closes.map((p) => p - 0.0022);
  const base = buildFakeFilterCoreAdapter({
    length: n,
    emaFast,
    emaMid,
    emaSlow,
    atr: new Array(n).fill(0.0008),
    adx: new Array(n).fill(28),
    plusDI: new Array(n).fill(32),
    minusDI: new Array(n).fill(14),
    rsi: new Array(n).fill(56),
    macdLine: new Array(n).fill(0.0006),
    macdSignal: new Array(n).fill(0.0004),
    macdHist: closes.map((_, i) => 0.0001 + i * 0.00001),
    vwap: emaMid,
  });
  return { ...base, ...overrides };
}

function makeSignal(entry: number, stopLoss: number, tp1: number, idx: number, engineMode: 'ark' | 'amb_zona' = 'ark'): TradeSignal {
  return {
    id: `test-${engineMode}-${idx}`,
    engineMode,
    index: idx,
    time: Date.UTC(2026, 11, 30, 8, 0, 0),
    side: 'BUY',
    strength: 'STRONG',
    entry,
    stopLoss,
    tp1,
    tp2: tp1 + Math.abs(tp1 - entry) * 0.5,
    tp3: tp1,
    riskPoints: Math.abs(entry - stopLoss),
    rrTarget: 2,
    confluenceScore: 7,
    maxScore: 8,
    luxConfirmed: true,
    session: 'London',
    outcome: 'ACTIVE',
    exitIndex: null,
    exitTime: null,
    exitPrice: null,
    pnlPoints: 0,
    entryReason: 'Test',
    outcomeReason: 'Test',
    factors: [],
  };
}

describe('fakeTradeFilter', () => {
  it('clamps pre-trade verification window strictly within 0..5000ms', () => {
    assert.equal(clampPreTradeVerifyMs(undefined), 1500);
    assert.equal(clampPreTradeVerifyMs(-250), 0);
    assert.equal(clampPreTradeVerifyMs(0), 0);
    assert.equal(clampPreTradeVerifyMs(2345.6), 2346);
    assert.equal(clampPreTradeVerifyMs(99999), 5000);
    assert.equal(clampPreTradeVerifyMs('abc'), 1500);
  });

  it('approves clean trending setups for both Ark Algo and AMB-2.0 with timing metrics', () => {
    const candles = makeTrendCandles(60);
    const core = makeHealthyCore(candles);
    const idx = candles.length - 2;
    const entry = candles[idx].close;

    for (const mode of ['ark', 'amb_zona'] as const) {
      const sig = makeSignal(entry, entry - 0.0022, entry + 0.003, idx, mode);
      const res = evaluateFakeTradeFilter({
        engineMode: mode,
        signal: sig,
        candles,
        core,
        pair: 'EURUSD',
        spread: 0.00012,
      });
      assert.equal(res.passed, true, `${mode} should approve clean trend: ${res.reason}`);
      assert.equal(res.analysis.iterations, 5000);
      assert.ok(res.elapsedMs >= 0);
      assert.ok(res.elapsedUs >= 1);
    }
  });

  it('blocks fake breakout wick-sweep trap candles on both engines', () => {
    const candles = makeTrendCandles(60);
    const idx = candles.length - 2;
    const prevHigh = Math.max(...candles.slice(idx - 12, idx).map((c) => c.high));
    // Fake breakout wick above 12-bar high closing back below with large upper wick
    candles[idx] = {
      ...candles[idx],
      open: prevHigh - 0.0004,
      close: prevHigh - 0.0002,
      low: prevHigh - 0.0005,
      high: prevHigh + 0.0012,
      volume: 1000,
    };
    const core = makeHealthyCore(candles);
    const sig = makeSignal(candles[idx].close, candles[idx].close - 0.0022, candles[idx].close + 0.003, idx, 'amb_zona');

    const res = evaluateFakeTradeFilter({
      engineMode: 'amb_zona',
      signal: sig,
      candles,
      core,
      pair: 'EURUSD',
      spread: 0.00012,
    });
    assert.equal(res.passed, false);
    assert.ok(res.blockCodes.includes('FAKE_WICK_SWEEP'));
  });

  it('blocks hollow volume + dead chop ADX fake moves', () => {
    const candles = makeTrendCandles(60);
    const idx = candles.length - 2;
    candles[idx] = { ...candles[idx], volume: 200 }; // 0.2x median volume
    const core = makeHealthyCore(candles, {
      adx: new Array(candles.length).fill(11),
    });
    const entry = candles[idx].close;
    const sig = makeSignal(entry, entry - 0.0022, entry + 0.003, idx, 'ark');

    const res = evaluateFakeTradeFilter({
      engineMode: 'ark',
      signal: sig,
      candles,
      core,
      pair: 'EURUSD',
      spread: 0.00012,
    });
    assert.equal(res.passed, false);
    assert.ok(res.blockCodes.includes('FAKE_LOW_VOL'));
    assert.ok(res.blockCodes.includes('FAKE_CHOP_ADX'));
  });

  it('blocks high spread-drag traps before entry', () => {
    const candles = makeTrendCandles(60);
    const core = makeHealthyCore(candles);
    const idx = candles.length - 2;
    const entry = candles[idx].close;
    const sig = makeSignal(entry, entry - 0.0018, entry + 0.0028, idx, 'ark');

    const res = evaluateFakeTradeFilter({
      engineMode: 'ark',
      signal: sig,
      candles,
      core,
      pair: 'EURUSD',
      spread: 0.0005, // ~27% of SL
    });
    assert.equal(res.passed, false);
    assert.ok(res.blockCodes.includes('SPREAD_DRAG_TRAP'));
  });

  it('handles 0-5000ms live pre-trade verification ticks correctly', () => {
    const base = {
      side: 'BUY' as const,
      signalEntry: 2500,
      stopLoss: 2496, // risk = 4.0
      tp1: 2506, // tp1Dist = 6.0
      initialPrice: 2500,
      initialSpread: 0.25,
      targetVerifyMs: 1500,
    };

    const verifying = evaluateLiveVerificationTick({
      ...base,
      currentPrice: 2500.2,
      currentSpread: 0.25,
      elapsedMs: 600,
    });
    assert.equal(verifying.status, 'VERIFYING');

    const approved = evaluateLiveVerificationTick({
      ...base,
      currentPrice: 2500.4,
      currentSpread: 0.28,
      elapsedMs: 1500,
    });
    assert.equal(approved.status, 'APPROVED');

    const reversed = evaluateLiveVerificationTick({
      ...base,
      currentPrice: 2498.4, // -1.6 adverse = 40% of SL
      currentSpread: 0.25,
      elapsedMs: 400,
    });
    assert.equal(reversed.status, 'BLOCKED');
    assert.match(reversed.reason ?? '', /reversal/i);

    const chased = evaluateLiveVerificationTick({
      ...base,
      currentPrice: 2504.2, // +4.2 = 70% to TP1
      currentSpread: 0.25,
      elapsedMs: 400,
    });
    assert.equal(chased.status, 'BLOCKED');
    assert.match(chased.reason ?? '', /chased/i);

    const spreadSpike = evaluateLiveVerificationTick({
      ...base,
      currentPrice: 2500.1,
      currentSpread: 0.65, // 2.6x initial spread
      elapsedMs: 300,
    });
    assert.equal(spreadSpike.status, 'BLOCKED');
    assert.match(spreadSpike.reason ?? '', /spread/i);

    const dangerBlocked = evaluateLiveVerificationTick({
      ...base,
      currentPrice: 2500,
      currentSpread: 0.25,
      elapsedMs: 0,
      initialAnalysis: {
        iterations: 10000,
        elapsedMs: 2.1,
        winProbPct: 28,
        tp2ProbPct: 12,
        slRiskPct: 68,
        whipsawPct: 14,
        atrRatio: 1.1,
        spreadDragPct: 9,
        adxAtBar: 14,
        emaExitRiskPct: 14,
        verdict: 'DANGER',
        verdictLabel: 'FAKE MOMENTUM · BLOCKED',
        momentumVerdict: 'FAKE_MOMENTUM',
        warnings: [],
      },
    });
    assert.equal(dangerBlocked.status, 'BLOCKED');
  });
});
