import test from 'node:test';
import assert from 'node:assert/strict';
import {
  commitNumericDraft,
  formatNumericValue,
  isIntegerStep,
  sanitizeNumericDraft,
  tryParseLiveNumeric,
} from './numericInput';

test('sanitizeNumericDraft keeps valid editing intermediates and strips junk', () => {
  assert.equal(sanitizeNumericDraft('', true, false), '');
  assert.equal(sanitizeNumericDraft('3.5', true, false), '3.5');
  assert.equal(sanitizeNumericDraft('3,5', true, false), '3.5');
  assert.equal(sanitizeNumericDraft('3.', true, false), '3.');
  assert.equal(sanitizeNumericDraft('3.5.9', true, false), '3.59');
  assert.equal(sanitizeNumericDraft('abc12.4x', true, false), '12.4');
  assert.equal(sanitizeNumericDraft('-12.5', true, true), '-12.5');
  assert.equal(sanitizeNumericDraft('-12.5', true, false), '12.5');
  assert.equal(sanitizeNumericDraft('12.5', false, false), '125');
});

test('tryParseLiveNumeric skips incomplete or intermediate out-of-range drafts', () => {
  assert.equal(tryParseLiveNumeric('', { min: 5 }), null);
  assert.equal(tryParseLiveNumeric('2.', { min: 0.5 }), null);
  assert.equal(tryParseLiveNumeric('.', { min: 0 }), null);
  assert.equal(tryParseLiveNumeric('-', { min: -10 }), null);
  // User typing "20" when min=5 types "2" first -> must NOT clamp/commit mid-typing
  assert.equal(tryParseLiveNumeric('2', { min: 5, max: 50 }), null);
  assert.equal(tryParseLiveNumeric('20', { min: 5, max: 50 }), 20);
  assert.equal(tryParseLiveNumeric('3.5', { min: 0.5, max: 100 }), 3.5);
});

test('commitNumericDraft parses, clamps, rounds, and preserves fallback on empty', () => {
  assert.equal(commitNumericDraft('', 14, { min: 2, max: 50, integer: true }), 14);
  assert.equal(commitNumericDraft('2.', 3.5, { min: 0.5 }), 2);
  assert.equal(commitNumericDraft('2', 14, { min: 5, max: 50, integer: true }), 5);
  assert.equal(commitNumericDraft('99', 14, { min: 5, max: 50, integer: true }), 50);
  assert.equal(commitNumericDraft('12.6', 10, { integer: true }), 13);
  assert.equal(commitNumericDraft('abc', 7.5, { min: 1 }), 7.5);
});

test('isIntegerStep and formatNumericValue handle edge cases', () => {
  assert.equal(isIntegerStep(1), true);
  assert.equal(isIntegerStep(5), true);
  assert.equal(isIntegerStep(0.1), false);
  assert.equal(isIntegerStep(0.01), false);
  assert.equal(isIntegerStep(undefined), false);
  assert.equal(formatNumericValue(3.5), '3.5');
  assert.equal(formatNumericValue(NaN), '');
  assert.equal(formatNumericValue(undefined), '');
});
