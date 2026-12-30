import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MT5_EXECUTION_RULES,
  decideMt5OrderType,
  formatPendingCountdown,
  sanitizeMt5ExecutionRules,
  summarizeMt5Portfolio,
} from './mt5BridgeRules';

test('sanitizeMt5ExecutionRules clamps pending expiry strictly to 2..5 min and orders BE stages', () => {
  const low = sanitizeMt5ExecutionRules({ pendingExpiryMinutes: 0, samePriceToleranceUsd: 0.01, cancelAtTpPct: 10 });
  assert.equal(low.pendingExpiryMinutes, 2);
  assert.equal(low.samePriceToleranceUsd, 0.05);
  assert.equal(low.cancelAtTpPct, 30);

  const high = sanitizeMt5ExecutionRules({ pendingExpiryMinutes: 12, samePriceToleranceUsd: 10, cancelAtTpPct: 120 });
  assert.equal(high.pendingExpiryMinutes, 5);
  assert.equal(high.samePriceToleranceUsd, 3.0);
  assert.equal(high.cancelAtTpPct, 95);

  const def = sanitizeMt5ExecutionRules(null);
  assert.equal(def.pendingExpiryMinutes, 5);
  assert.equal(def.beStage1TriggerUsd, 1.5);
  assert.equal(def.beStage1LockUsd, 0.35);
  assert.equal(def.beStage2TriggerUsd, 3.0);
  assert.equal(def.beStage3TriggerUsd, 5.5);
});

test('decideMt5OrderType fills immediately at market when live price is within tolerance', () => {
  const res = decideMt5OrderType({
    side: 'BUY',
    entry: 3320.0,
    stopLoss: 3315.0,
    takeProfit: 3328.0,
    ask: 3320.25,
    bid: 3320.05,
    rules: DEFAULT_MT5_EXECUTION_RULES,
  });
  assert.equal(res.kind, 'MARKET');
});

test('decideMt5OrderType places BUY_LIMIT or SELL_LIMIT at exact signal entry when price ran away', () => {
  const buy = decideMt5OrderType({
    side: 'BUY',
    entry: 3320.0,
    stopLoss: 3315.0,
    takeProfit: 3328.0,
    ask: 3321.8,
    bid: 3321.6,
    stopsMinDist: 0.2,
    rules: { ...DEFAULT_MT5_EXECUTION_RULES, pendingExpiryMinutes: 3 },
  });
  assert.equal(buy.kind, 'BUY_LIMIT');
  if (buy.kind === 'BUY_LIMIT') {
    assert.equal(buy.price, 3320.0);
    assert.equal(buy.expirySeconds, 180);
  }

  const sell = decideMt5OrderType({
    side: 'SELL',
    entry: 3320.0,
    stopLoss: 3325.0,
    takeProfit: 3312.0,
    ask: 3318.2,
    bid: 3318.0,
    stopsMinDist: 0.2,
    rules: DEFAULT_MT5_EXECUTION_RULES,
  });
  assert.equal(sell.kind, 'SELL_LIMIT');
  if (sell.kind === 'SELL_LIMIT') {
    assert.equal(sell.price, 3320.0);
    assert.equal(sell.expirySeconds, 300);
  }
});

test('decideMt5OrderType falls back to WATCHER inside broker stops level and CANCELS on SL cross or TP runaway', () => {
  const close = decideMt5OrderType({
    side: 'BUY',
    entry: 3320.0,
    stopLoss: 3315.0,
    takeProfit: 3328.0,
    ask: 3320.5,
    bid: 3320.3,
    stopsMinDist: 0.8,
    rules: DEFAULT_MT5_EXECUTION_RULES,
  });
  assert.equal(close.kind, 'WATCHER');

  const tpRun = decideMt5OrderType({
    side: 'BUY',
    entry: 3320.0,
    stopLoss: 3315.0,
    takeProfit: 3328.0,
    ask: 3326.5,
    bid: 3326.3,
    rules: DEFAULT_MT5_EXECUTION_RULES,
  });
  assert.equal(tpRun.kind, 'CANCEL');

  const slHit = decideMt5OrderType({
    side: 'SELL',
    entry: 3320.0,
    stopLoss: 3325.0,
    takeProfit: 3312.0,
    ask: 3325.1,
    bid: 3324.9,
    rules: DEFAULT_MT5_EXECUTION_RULES,
  });
  assert.equal(slHit.kind, 'CANCEL');
});

test('formatPendingCountdown formats mm:ss and EXPIRED accurately', () => {
  assert.equal(formatPendingCountdown(10_000 + 245_000, 10_000), '04:05');
  assert.equal(formatPendingCountdown(9_000, 10_000), 'EXPIRED');
  assert.equal(formatPendingCountdown(null, 10_000), '—');
});

test('summarizeMt5Portfolio aggregates connected accounts balance, equity, P/L, open & pending counts', () => {
  const out = summarizeMt5Portfolio([
    {
      connected: true,
      balance: 1000.5,
      equity: 1012.25,
      freeMargin: 980,
      floatingProfit: 11.75,
      currency: 'USD',
      openPositions: 2,
      pendingOrdersCount: 1,
    },
    {
      connected: true,
      balance: 500,
      equity: 495.5,
      freeMargin: 470,
      floatingProfit: -4.5,
      currency: 'USD',
      openPositions: 1,
      pendingOrdersCount: 0,
    },
    {
      connected: false,
      balance: 9999,
      equity: 9999,
      freeMargin: 9999,
      floatingProfit: 0,
      currency: 'USD',
      openPositions: 0,
      pendingOrdersCount: 0,
    },
  ]);
  assert.deepEqual(out, {
    totalBalance: 1500.5,
    totalEquity: 1507.75,
    totalFreeMargin: 1450,
    totalFloatingProfit: 7.25,
    totalOpenPositions: 3,
    totalPendingOrders: 1,
    currency: 'USD',
  });
});
