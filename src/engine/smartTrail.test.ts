import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPairSpec } from '../config/pairs';
import { evaluateSmartTrail, evaluateThreeStageBe } from './smartTrail';

describe('3-Stage Smart BE+ (evaluateThreeStageBe)', () => {
  const gold = getPairSpec('XAUUSD');

  it('activates Stage 1 (+$0.35 spread-safe lock) at +$1.50 profit on BUY', () => {
    const r0 = evaluateThreeStageBe({
      side: 'BUY',
      entry: 3600,
      initialSl: 3597,
      currentSl: 3597,
      currentStage: 0,
      currentLabel: 'Initial SL',
      bestPrice: 3601.2, // below $1.50
      spec: gold,
    });
    assert.equal(r0.stage, 0);
    assert.equal(r0.nextStop, 3597);
    assert.equal(r0.improved, false);

    const r1 = evaluateThreeStageBe({
      side: 'BUY',
      entry: 3600,
      initialSl: 3597,
      currentSl: 3597,
      currentStage: 0,
      currentLabel: 'Initial SL',
      bestPrice: 3601.5, // hits Stage 1!
      spec: gold,
    });
    assert.equal(r1.stage, 1);
    assert.equal(r1.nextStop, 3600.35);
    assert.equal(r1.improved, true);
  });

  it('advances smoothly through Stage 2 (55% @ +$3.00) and Stage 3 (75% @ +$5.50) on BUY & SELL', () => {
    const s2Buy = evaluateThreeStageBe({
      side: 'BUY',
      entry: 3600,
      initialSl: 3597,
      currentSl: 3600.35,
      currentStage: 1,
      currentLabel: 'BE+ S1 (+$0.35)',
      bestPrice: 3603.0,
      spec: gold,
    });
    assert.equal(s2Buy.stage, 2);
    assert.equal(s2Buy.nextStop, 3601.65);

    const s3Buy = evaluateThreeStageBe({
      side: 'BUY',
      entry: 3600,
      initialSl: 3597,
      currentSl: s2Buy.nextStop,
      currentStage: s2Buy.stage,
      currentLabel: s2Buy.label,
      bestPrice: 3606.0, // 75% of 6.00 = +4.50
      spec: gold,
    });
    assert.equal(s3Buy.stage, 3);
    assert.equal(s3Buy.nextStop, 3604.5);

    const s3Sell = evaluateThreeStageBe({
      side: 'SELL',
      entry: 3600,
      initialSl: 3603,
      currentSl: 3603,
      currentStage: 0,
      currentLabel: 'Initial SL',
      bestPrice: 3594.0, // 75% of 6.00 = 4.50 profit locked
      spec: gold,
    });
    assert.equal(s3Sell.stage, 3);
    assert.equal(s3Sell.nextStop, 3595.5);
  });

  it('never moves SL backwards when price pulls back (strictly monotonic)', () => {
    const pulled = evaluateThreeStageBe({
      side: 'BUY',
      entry: 3600,
      initialSl: 3597,
      currentSl: 3604.5,
      currentStage: 3,
      currentLabel: 'BE+ S3 (75%)',
      bestPrice: 3602.0,
      spec: gold,
    });
    assert.equal(pulled.nextStop, 3604.5);
    assert.equal(pulled.stage, 3);
    assert.equal(pulled.improved, false);
  });

  it('wires 3-Stage Smart BE+ into Ark Algo XAUUSD evaluateSmartTrail', () => {
    const r = evaluateSmartTrail({
      side: 'BUY',
      entry: 3600,
      stopLoss: 3597,
      tp1: 3607,
      tp2: 3612,
      currentTrailStop: 3597,
      currentStage: 0,
      currentLabel: 'Initial SL',
      favorablePrice: 3601.6,
      tp1Reached: false,
      spec: gold,
    });
    assert.equal(r.stage, 1);
    assert.equal(r.nextStop, 3600.35);

    const r3 = evaluateSmartTrail({
      side: 'BUY',
      entry: 3600,
      stopLoss: 3597,
      tp1: 3607,
      tp2: 3612,
      currentTrailStop: r.nextStop,
      currentStage: r.stage,
      currentLabel: r.label,
      favorablePrice: 3606.0,
      tp1Reached: false,
      spec: gold,
    });
    assert.equal(r3.stage, 3);
    assert.equal(r3.nextStop, 3604.5);
  });
});
