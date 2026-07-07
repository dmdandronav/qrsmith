import { describe, expect, test } from 'vitest';
import {
  bchRemainder,
  FORMAT_GENERATOR,
  FORMAT_MASK,
  formatBits,
  VERSION_GENERATOR,
  versionBits,
} from './format';
import { EC_LEVELS } from './tables';

const hamming = (a: number, b: number): number => {
  let x = a ^ b;
  let count = 0;
  while (x) {
    count += x & 1;
    x >>>= 1;
  }
  return count;
};

describe('BCH format info', () => {
  test('every unmasked format code is divisible by the BCH generator', () => {
    for (const level of EC_LEVELS) {
      for (let mask = 0; mask < 8; mask++) {
        const unmasked = formatBits(level, mask) ^ FORMAT_MASK;
        expect(bchRemainder(unmasked, FORMAT_GENERATOR, 0)).toBe(0);
      }
    }
  });

  test('all 32 format codes are pairwise Hamming distance ≥ 5', () => {
    const codes: number[] = [];
    for (const level of EC_LEVELS) {
      for (let mask = 0; mask < 8; mask++) codes.push(formatBits(level, mask));
    }
    expect(new Set(codes).size).toBe(32);
    for (let i = 0; i < codes.length; i++) {
      for (let j = i + 1; j < codes.length; j++) {
        expect(hamming(codes[i], codes[j])).toBeGreaterThanOrEqual(5);
      }
    }
  });

  test('format codes are 15 bits', () => {
    for (const level of EC_LEVELS) {
      for (let mask = 0; mask < 8; mask++) {
        expect(formatBits(level, mask)).toBeLessThan(1 << 15);
      }
    }
  });
});

describe('Golay version info', () => {
  test('every version code is divisible by the Golay generator', () => {
    for (let v = 7; v <= 40; v++) {
      expect(bchRemainder(versionBits(v), VERSION_GENERATOR, 0)).toBe(0);
      expect(versionBits(v) >>> 12).toBe(v);
    }
  });

  test('version codes are pairwise Hamming distance ≥ 8', () => {
    const codes = Array.from({ length: 34 }, (_, i) => versionBits(i + 7));
    for (let i = 0; i < codes.length; i++) {
      for (let j = i + 1; j < codes.length; j++) {
        expect(hamming(codes[i], codes[j])).toBeGreaterThanOrEqual(8);
      }
    }
  });
});
