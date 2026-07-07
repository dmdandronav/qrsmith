import { describe, expect, test } from 'vitest';
import { applyMask, MASKS, penalty } from './mask';
import type { Matrix } from './matrix';

function blank(size: number): Matrix {
  return {
    size,
    modules: new Uint8Array(size * size),
    isFunction: new Uint8Array(size * size),
  };
}

describe('mask predicates', () => {
  test('mask 0 is the checkerboard', () => {
    expect(MASKS[0](0, 0)).toBe(true);
    expect(MASKS[0](1, 0)).toBe(false);
    expect(MASKS[0](1, 1)).toBe(true);
  });

  test('mask 1 is horizontal stripes (row-based)', () => {
    expect(MASKS[1](5, 0)).toBe(true);
    expect(MASKS[1](5, 1)).toBe(false);
  });

  test('applying the same mask twice is the identity', () => {
    const m = blank(21);
    for (let i = 0; i < m.modules.length; i += 7) m.modules[i] = 1;
    m.isFunction[3] = 1;
    const before = Uint8Array.from(m.modules);
    for (let mask = 0; mask < 8; mask++) {
      applyMask(m, mask);
      applyMask(m, mask);
      expect(m.modules).toEqual(before);
    }
  });

  test('masks never touch function modules', () => {
    const m = blank(21);
    m.isFunction.fill(1);
    const before = Uint8Array.from(m.modules);
    applyMask(m, 0);
    expect(m.modules).toEqual(before);
  });
});

describe('penalty rules', () => {
  test('N1+N2+N4 on a uniform 5×5: rows/cols 30, blocks 48, balance 100', () => {
    const m = blank(5);
    const p = penalty(m);
    expect(p.runs).toBe(30); // 10 lines × (3 + 0)
    expect(p.blocks).toBe(48); // 16 2×2 blocks × 3
    expect(p.finderLike).toBe(0);
    expect(p.balance).toBe(100); // 0% dark
  });

  test('N1 counts overlong runs as 3 + (len − 5)', () => {
    const m = blank(7);
    for (let x = 0; x < 6; x++) m.modules[0 * 7 + x] = 1; // run of 6 dark + 1 light
    const p = penalty(m);
    // row 0: dark run 6 → 4; rows 1–6: light run 7 → 5 each (30)
    // cols: col 6 all light run 7 → 5; cols 0–5 have runs 1 then 6 → 4 each (24)
    expect(p.runs).toBe(4 + 30 + 5 + 24);
  });

  test('N3 fires on the finder-like pattern with light margin', () => {
    const m = blank(11);
    const row = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    row.forEach((v, x) => (m.modules[5 * 11 + x] = v));
    expect(penalty(m).finderLike).toBe(40);
  });

  test('N4 balance: exactly half dark scores zero', () => {
    const m = blank(4);
    for (let i = 0; i < 8; i++) m.modules[i] = 1;
    expect(penalty(m).balance).toBe(0);
  });
});
