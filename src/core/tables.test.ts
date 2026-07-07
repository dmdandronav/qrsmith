import { describe, expect, test } from 'vitest';
import {
  alignmentPositions,
  blockStructure,
  EC_LEVELS,
  matrixSize,
  rawDataModules,
  totalCodewords,
} from './tables';

describe('version geometry', () => {
  test('matrix sizes: 21 (v1) to 177 (v40)', () => {
    expect(matrixSize(1)).toBe(21);
    expect(matrixSize(40)).toBe(177);
  });

  test('well-known total codeword counts', () => {
    expect(totalCodewords(1)).toBe(26);
    expect(totalCodewords(2)).toBe(44);
    expect(totalCodewords(5)).toBe(134);
    expect(totalCodewords(7)).toBe(196);
    expect(totalCodewords(40)).toBe(3706);
  });

  test('raw data modules leave 0–7 remainder bits', () => {
    for (let v = 1; v <= 40; v++) {
      const rem = rawDataModules(v) - totalCodewords(v) * 8;
      expect(rem).toBeGreaterThanOrEqual(0);
      expect(rem).toBeLessThanOrEqual(7);
    }
  });
});

describe('block structure', () => {
  test('version 1-L: single block, 19 data + 7 EC codewords', () => {
    expect(blockStructure(1, 'L')).toEqual({
      ecPerBlock: 7,
      numBlocks: 1,
      blockDataLengths: [19],
      dataCodewords: 19,
    });
  });

  test('version 5-Q: the classic split — two 15s then two 16s', () => {
    const s = blockStructure(5, 'Q');
    expect(s.blockDataLengths).toEqual([15, 15, 16, 16]);
    expect(s.ecPerBlock).toBe(18);
  });

  test('data + EC codewords account for every codeword, all 160 combos', () => {
    for (let v = 1; v <= 40; v++) {
      for (const level of EC_LEVELS) {
        const s = blockStructure(v, level);
        const data = s.blockDataLengths.reduce((a, b) => a + b, 0);
        expect(data).toBe(s.dataCodewords);
        expect(data + s.ecPerBlock * s.numBlocks).toBe(totalCodewords(v));
        // short blocks strictly before long blocks, lengths differ by ≤1
        const sorted = [...s.blockDataLengths].sort((a, b) => a - b);
        expect(s.blockDataLengths).toEqual(sorted);
        expect(sorted[sorted.length - 1] - sorted[0]).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('alignment patterns', () => {
  test('known rows of the spec table, including the v32 irregularity', () => {
    expect(alignmentPositions(1)).toEqual([]);
    expect(alignmentPositions(2)).toEqual([6, 18]);
    expect(alignmentPositions(7)).toEqual([6, 22, 38]);
    expect(alignmentPositions(32)).toEqual([6, 34, 60, 86, 112, 138]);
    expect(alignmentPositions(40)).toEqual([6, 30, 58, 86, 114, 142, 170]);
  });

  test('positions are evenly stepped, first 6, last size−7', () => {
    for (let v = 2; v <= 40; v++) {
      const pos = alignmentPositions(v);
      expect(pos[0]).toBe(6);
      expect(pos[pos.length - 1]).toBe(matrixSize(v) - 7);
      for (let i = 2; i < pos.length; i++) {
        expect(pos[i] - pos[i - 1]).toBe(pos[2] - pos[1]);
        expect((pos[i] - pos[i - 1]) % 2).toBe(0);
      }
    }
  });
});
