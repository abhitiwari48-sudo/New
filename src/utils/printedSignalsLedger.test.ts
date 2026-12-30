import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { TradeSignal } from '../types/trading';
import {
  makePrintedSignalKey,
  mergeIncomingIntoLedger,
  mergeSignalsWithPrintedLedger,
  prunePrintedSignalsLedger,
  type PrintedSignalsLedger,
} from './printedSignalsLedger';

function makeSig(overrides: Partial<TradeSignal> = {}): TradeSignal {
  return {
    id: 'sig-XAUUSD-1000-BUY',
    engineMode: 'ark',
    index: 10,
    time: 1_798_600_000_000,
    side: 'BUY',
    strength: 'STRONG',
    entry: 3540,
    stopLoss: 3537,
    tp1: 3544,
    tp2: 3547,
    tp3: 3547,
    riskPoints: 3,
    rrTarget: 2.33,
    confluenceScore: 7,
    maxScore: 8,
    luxConfirmed: true,
    candlePattern: null,
    session: 'London',
    outcome: 'LOSS',
    exitReasonType: 'SL',
    exitIndex: 12,
    exitTime: 1_798_600_600_000,
    exitPrice: 3537,
    pnlPoints: -3,
    entryReason: 'Test entry',
    outcomeReason: 'SL HIT',
    factors: [],
    ...overrides,
  };
}

describe('printedSignalsLedger', () => {
  it('preserves vanished SL and TP printed trades when live feed drops from 4 to 2 trades', () => {
    const t1 = 1_798_600_000_000;
    const t2 = t1 + 1_800_000;
    const t3 = t2 + 1_800_000;
    const t4 = t3 + 1_800_000;

    const all4 = [
      makeSig({ id: 's1', time: t1, side: 'SELL', outcome: 'LOSS', exitReasonType: 'SL', pnlPoints: -3 }),
      makeSig({ id: 's2', time: t2, side: 'SELL', outcome: 'LOSS', exitReasonType: 'SL', pnlPoints: -3 }),
      makeSig({ id: 's3', time: t3, side: 'SELL', outcome: 'WIN_TP1', exitReasonType: 'BE_EXIT', pnlPoints: 1.5 }),
      makeSig({ id: 's4', time: t4, side: 'BUY', outcome: 'WIN_TP1', exitReasonType: 'BE_EXIT', pnlPoints: 2.1 }),
    ];

    const ledger: PrintedSignalsLedger = {};
    for (const s of all4) {
      const key = makePrintedSignalKey('ark', 'XAUUSD', '5m', s.side, s.time);
      const merged = mergeIncomingIntoLedger(ledger[key], {
        key,
        engineMode: 'ark',
        pair: 'XAUUSD',
        timeframe: '5m',
        printedAt: s.time,
        cfgSig: 'cfg1',
        signal: s,
      });
      if (merged) ledger[key] = merged;
    }

    // Feed switches from Binance (4 trades) to OKX (only last 2 trades)
    const liveOnly2 = [all4[2], all4[3]];
    const restored = mergeSignalsWithPrintedLedger({
      engineMode: 'ark',
      pair: 'XAUUSD',
      timeframe: '5m',
      currentSignals: liveOnly2,
      ledger,
      activeConfigSignature: 'cfg1',
    });

    assert.equal(restored.length, 4);
    assert.equal(restored[0].outcome, 'LOSS');
    assert.equal(restored[1].outcome, 'LOSS');
    assert.equal(restored[2].outcome, 'WIN_TP1');
    assert.equal(restored[3].outcome, 'WIN_TP1');
  });

  it('never downgrades a closed printed trade back to ACTIVE under same config', () => {
    const t1 = 1_798_600_000_000;
    const key = makePrintedSignalKey('ark', 'XAUUSD', '5m', 'BUY', t1);
    const closed = mergeIncomingIntoLedger(undefined, {
      key,
      engineMode: 'ark',
      pair: 'XAUUSD',
      timeframe: '5m',
      printedAt: t1,
      cfgSig: 'cfgA',
      signal: makeSig({ time: t1, outcome: 'WIN_TP2', exitReasonType: 'TP2', pnlPoints: 7 }),
    });
    assert.ok(closed);

    const downgrade = mergeIncomingIntoLedger(closed!, {
      key,
      engineMode: 'ark',
      pair: 'XAUUSD',
      timeframe: '5m',
      printedAt: t1 + 5000,
      cfgSig: 'cfgA',
      signal: makeSig({ time: t1, outcome: 'ACTIVE', exitReasonType: undefined, pnlPoints: 1 }),
    });
    assert.equal(downgrade, null);
  });

  it('updates matching trade when manual SL/TP config changes while keeping non-emitted trades', () => {
    const t1 = 1_798_600_000_000;
    const key = makePrintedSignalKey('ark', 'XAUUSD', '5m', 'BUY', t1);
    const initial = mergeIncomingIntoLedger(undefined, {
      key,
      engineMode: 'ark',
      pair: 'XAUUSD',
      timeframe: '5m',
      printedAt: t1,
      cfgSig: 'old_4_7_10',
      signal: makeSig({ time: t1, stopLoss: 3536, tp1: 3547, tp2: 3550, pnlPoints: -4 }),
    });
    assert.ok(initial);

    const updated = mergeIncomingIntoLedger(initial!, {
      key,
      engineMode: 'ark',
      pair: 'XAUUSD',
      timeframe: '5m',
      printedAt: t1 + 60000,
      cfgSig: 'new_3_4_7',
      signal: makeSig({ time: t1, stopLoss: 3537, tp1: 3544, tp2: 3547, pnlPoints: -3 }),
    });
    assert.ok(updated);
    assert.equal(updated!.signal.stopLoss, 3537);
    assert.equal(updated!.signal.pnlPoints, -3);
    assert.equal(updated!.printedAt, t1);
  });

  it('prunes entries older than maxAgeDays cleanly', () => {
    const now = 1_798_600_000_000;
    const oldTime = now - 40 * 86_400_000;
    const recentTime = now - 2 * 86_400_000;
    const kOld = makePrintedSignalKey('ark', 'XAUUSD', '5m', 'BUY', oldTime);
    const kNew = makePrintedSignalKey('ark', 'XAUUSD', '5m', 'SELL', recentTime);
    const pruned = prunePrintedSignalsLedger(
      {
        [kOld]: { key: kOld, engineMode: 'ark', pair: 'XAUUSD', timeframe: '5m', printedAt: oldTime, signal: makeSig({ time: oldTime }) },
        [kNew]: { key: kNew, engineMode: 'ark', pair: 'XAUUSD', timeframe: '5m', printedAt: recentTime, signal: makeSig({ time: recentTime, side: 'SELL' }) },
      },
      now,
      35,
      1500
    );
    assert.equal(Object.keys(pruned).length, 1);
    assert.ok(pruned[kNew]);
  });
});
