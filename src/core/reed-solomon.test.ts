import { describe, expect, test } from 'vitest';
import { EXP, polyEval } from './galois';
import { rsEncode, rsGenerator } from './reed-solomon';

describe('Reed-Solomon', () => {
  test('generator polynomial is monic with the right degree and roots', () => {
    for (const degree of [7, 10, 13, 18, 30]) {
      const gen = rsGenerator(degree);
      expect(gen).toHaveLength(degree + 1);
      expect(gen[0]).toBe(1);
      for (let i = 0; i < degree; i++) expect(polyEval(gen, EXP[i])).toBe(0);
    }
  });

  test('codeword polynomial vanishes at every generator root', () => {
    // the defining RS property: (data·x^deg + ec) ≡ 0 mod generator,
    // so the full codeword evaluates to zero at α^0..α^(deg-1)
    const messages = [
      { data: [0x10, 0x20, 0x0c, 0x56, 0x61, 0x80, 0xec, 0x11], degree: 7 },
      { data: Array.from({ length: 19 }, (_, i) => (i * 37 + 5) & 0xff), degree: 7 },
      { data: Array.from({ length: 55 }, (_, i) => (i * 91 + 13) & 0xff), degree: 30 },
    ];
    for (const { data, degree } of messages) {
      const ec = rsEncode(data, degree);
      expect(ec).toHaveLength(degree);
      const codeword = [...data, ...ec];
      for (let i = 0; i < degree; i++) {
        expect(polyEval(codeword, EXP[i])).toBe(0);
      }
    }
  });

  test('single codeword corruption breaks the root property', () => {
    const data = [1, 2, 3, 4, 5];
    const ec = rsEncode(data, 10);
    const corrupted = [...data, ...ec];
    corrupted[3] ^= 0x40;
    const failures = Array.from({ length: 10 }, (_, i) =>
      polyEval(corrupted, EXP[i]),
    ).filter((v) => v !== 0);
    expect(failures.length).toBeGreaterThan(0);
  });
});
