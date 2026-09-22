import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from './kernel.mjs';

const WHITE = { r: 255, g: 255, b: 255 };
const BLACK = { r: 0, g: 0, b: 0 };
const GRAY = { r: 128, g: 128, b: 128 };

test('relativeLuminance: black is exactly 0, white is ~1', () => {
  const black = K.relativeLuminance(BLACK);
  assert.equal(black.ok, true);
  assert.equal(black.value, 0);

  const white = K.relativeLuminance(WHITE);
  assert.equal(white.ok, true);
  assert.ok(Math.abs(white.value - 1) < 1e-6, `expected ~1, got ${white.value}`);
});

test('relativeLuminance: rejects out-of-range or malformed input instead of throwing', () => {
  assert.equal(K.relativeLuminance({ r: 300, g: 0, b: 0 }).ok, false);
  assert.equal(K.relativeLuminance(null).ok, false);
  assert.equal(K.relativeLuminance({ r: 'x', g: 0, b: 0 }).ok, false);
});

test('relativeLuminance: channel gamma boundary at cs === 0.03928 uses the LINEAR branch, not the power curve', () => {
  // r/255 round-trips to exactly 0.03928 (verified bit-exact), pinning the <= boundary itself.
  const r = 0.03928 * 255;
  const result = K.relativeLuminance({ r, g: 0, b: 0 });
  assert.equal(result.ok, true);
  // Same expression the kernel uses on the cs <= 0.03928 branch: cs / 12.92.
  const expectedR = 0.03928 / 12.92;
  const expectedL = 0.2126 * expectedR;
  assert.equal(result.value, expectedL);
});

test('contrastRatio: black vs white is the maximum, 21:1', () => {
  const result = K.contrastRatio(WHITE, BLACK);
  assert.equal(result.ok, true);
  assert.ok(Math.abs(result.value - 21) < 1e-6, `expected ~21, got ${result.value}`);
});

test('contrastRatio: a color against itself is exactly 1:1', () => {
  const result = K.contrastRatio(GRAY, GRAY);
  assert.equal(result.ok, true);
  assert.equal(result.value, 1);
});

test('classify: normal-text AA/AAA thresholds at 4.5 and 7.0', () => {
  const atAA = K.classify(4.5, { large: false });
  assert.deepEqual([atAA.value.AA, atAA.value.AAA], [true, false]);

  const atAAA = K.classify(7.0, { large: false });
  assert.deepEqual([atAAA.value.AA, atAAA.value.AAA], [true, true]);

  const bad = K.classify(NaN, {});
  assert.equal(bad.ok, false);
});

test('classify: ratio boundary at exactly 1 is VALID (not rejected)', () => {
  const atOne = K.classify(1, {});
  assert.equal(atOne.ok, true);
  assert.equal(atOne.value.ratio, 1);
});

test('classify: rejection carries the exact reason text', () => {
  const bad = K.classify(0.5, {});
  assert.equal(bad.ok, false);
  assert.equal(bad.why, 'ratio must be a finite number >= 1');
});

test('isLargeText: 18pt/14pt-bold px boundaries (24px, 18.667px)', () => {
  assert.equal(K.isLargeText(24, false).value, true);
  assert.equal(K.isLargeText(23, false).value, false);
  assert.equal(K.isLargeText(19, true).value, true);
  assert.equal(K.isLargeText(18, true).value, false);
  // pin the bold threshold itself, not just points either side of it
  assert.equal(K.isLargeText(18.667, true).value, true);
});

test('isLargeText: fontSizePx <= 0 is rejected at the exact boundary (0), not just below it', () => {
  const atZero = K.isLargeText(0, false);
  assert.equal(atZero.ok, false);
  assert.equal(atZero.why, 'fontSizePx must be a positive finite number');
});

test('isLargeText: NaN is a number but not finite — must be rejected via the guard OR-chain, not silently accepted', () => {
  // typeof NaN === 'number' (first clause false) and NaN <= 0 is false (third clause false);
  // only the middle !Number.isFinite clause is true. This isolates each || from collapsing to &&.
  const result = K.isLargeText(NaN, false);
  assert.equal(result.ok, false);
});
