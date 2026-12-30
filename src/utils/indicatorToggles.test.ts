import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areAllEnginesEnabled,
  countEnabledEngines,
  formatEngineToggleFeedback,
  getEngineStatusSummary,
  toggleAllEngines,
  toggleSingleEngine,
} from './indicatorToggles';

test('counts enabled engines accurately', () => {
  assert.equal(countEnabledEngines({ ark: false, amb_zona: false, ambi: false }), 0);
  assert.equal(countEnabledEngines({ ark: true, amb_zona: false, ambi: false }), 1);
  assert.equal(countEnabledEngines({ ark: true, amb_zona: true, ambi: false }), 2);
  assert.equal(countEnabledEngines({ ark: true, amb_zona: true, ambi: true }), 3);
});

test('areAllEnginesEnabled only returns true when all 3 are ON', () => {
  assert.equal(areAllEnginesEnabled({ ark: true, amb_zona: true, ambi: true }), true);
  assert.equal(areAllEnginesEnabled({ ark: true, amb_zona: true, ambi: false }), false);
  assert.equal(areAllEnginesEnabled({ ark: false, amb_zona: false, ambi: false }), false);
});

test('toggleAllEngines turns all 3 ON when all are OFF or partial, and all 3 OFF when all are ON', () => {
  assert.deepEqual(toggleAllEngines({ ark: false, amb_zona: false, ambi: false }), {
    next: { ark: true, amb_zona: true, ambi: true },
    turnedOn: true,
  });

  assert.deepEqual(toggleAllEngines({ ark: true, amb_zona: false, ambi: false }), {
    next: { ark: true, amb_zona: true, ambi: true },
    turnedOn: true,
  });

  assert.deepEqual(toggleAllEngines({ ark: true, amb_zona: false, ambi: true }), {
    next: { ark: true, amb_zona: true, ambi: true },
    turnedOn: true,
  });

  assert.deepEqual(toggleAllEngines({ ark: true, amb_zona: true, ambi: true }), {
    next: { ark: false, amb_zona: false, ambi: false },
    turnedOn: false,
  });
});

test('getEngineStatusSummary produces accurate badge labels', () => {
  assert.deepEqual(getEngineStatusSummary({ ark: false, amb_zona: false, ambi: false }), {
    enabledCount: 0,
    total: 3,
    allOn: false,
    allOff: true,
    label: '0/3 OFF',
  });
  assert.deepEqual(getEngineStatusSummary({ ark: false, amb_zona: true, ambi: false }), {
    enabledCount: 1,
    total: 3,
    allOn: false,
    allOff: false,
    label: '1/3 ON',
  });
  assert.deepEqual(getEngineStatusSummary({ ark: true, amb_zona: true, ambi: true }), {
    enabledCount: 3,
    total: 3,
    allOn: true,
    allOff: false,
    label: '3/3 ON',
  });
});

test('toggleSingleEngine flips only target mode and handles rapid sequential taps cleanly', () => {
  const start = { ark: false, amb_zona: true, ambi: false };
  const s1 = toggleSingleEngine(start, 'ark');
  assert.deepEqual(s1, { next: { ark: true, amb_zona: true, ambi: false }, turnedOn: true });
  // Input map must stay immutable
  assert.deepEqual(start, { ark: false, amb_zona: true, ambi: false });

  const s2 = toggleSingleEngine(s1.next, 'ambi');
  assert.deepEqual(s2, { next: { ark: true, amb_zona: true, ambi: true }, turnedOn: true });

  const s3 = toggleSingleEngine(s2.next, 'amb_zona');
  assert.deepEqual(s3, { next: { ark: true, amb_zona: false, ambi: true }, turnedOn: false });
});

test('formatEngineToggleFeedback produces clear instant status copy', () => {
  assert.deepEqual(
    formatEngineToggleFeedback('ark', true, { ark: true, amb_zona: true, ambi: false }),
    { message: 'ARK ALGO ON · 2/3 active', tone: 'on' }
  );
  assert.deepEqual(
    formatEngineToggleFeedback('amb_zona', false, { ark: true, amb_zona: false, ambi: false }),
    { message: 'AMB-2.0 OFF · 1/3 active', tone: 'off' }
  );
  assert.deepEqual(
    formatEngineToggleFeedback('all', true, { ark: true, amb_zona: true, ambi: true }),
    { message: 'ALL 3 INDICATORS ON', tone: 'on' }
  );
  assert.deepEqual(
    formatEngineToggleFeedback('all', false, { ark: false, amb_zona: false, ambi: false }),
    { message: 'ALL 3 INDICATORS OFF', tone: 'off' }
  );
});
