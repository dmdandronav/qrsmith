import { describe, expect, test } from 'vitest';
import {
  buildCodewords,
  charCapacity,
  chooseVersion,
  dataBitLength,
  detectMode,
  encodedLength,
} from './segments';
import { blockStructure } from './tables';

describe('mode detection', () => {
  test('classifies numeric, alphanumeric, byte', () => {
    expect(detectMode('0123456789')).toBe('numeric');
    expect(detectMode('HELLO WORLD $%*+-./:')).toBe('alphanumeric');
    expect(detectMode('hello')).toBe('byte'); // lowercase is not alphanumeric-mode
    expect(detectMode('münchen ✒️')).toBe('byte');
  });

  test('byte mode counts UTF-8 bytes, not code points', () => {
    expect(encodedLength('é', 'byte')).toBe(2);
    expect(encodedLength('✒', 'byte')).toBe(3);
    expect(encodedLength('abc', 'byte')).toBe(3);
  });
});

describe('bit stream', () => {
  test('hand-computed codewords for "1" at version 1', () => {
    // 0001 | 0000000001 | 0001 | 0000 terminator | pad to byte
    const cw = buildCodewords('1', 1, 'L');
    expect(cw.slice(0, 3)).toEqual([0x10, 0x04, 0x40]);
    expect(cw).toHaveLength(19); // version 1-L data capacity
    expect(cw.slice(3)).toEqual([
      0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11,
      0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11,
    ]);
  });

  test('numeric groups: 3 digits→10 bits, 2→7, 1→4', () => {
    expect(dataBitLength('numeric', 3, 1)).toBe(4 + 10 + 10);
    expect(dataBitLength('numeric', 4, 1)).toBe(4 + 10 + 10 + 4);
    expect(dataBitLength('numeric', 5, 1)).toBe(4 + 10 + 10 + 7);
  });

  test('alphanumeric pairs: 2 chars→11 bits, 1→6', () => {
    expect(dataBitLength('alphanumeric', 2, 1)).toBe(4 + 9 + 11);
    expect(dataBitLength('alphanumeric', 3, 1)).toBe(4 + 9 + 11 + 6);
  });

  test('char count field widens at versions 10 and 27', () => {
    expect(dataBitLength('byte', 1, 9) - dataBitLength('byte', 0, 9)).toBe(8);
    expect(dataBitLength('byte', 0, 10) - dataBitLength('byte', 0, 9)).toBe(8);
    expect(dataBitLength('numeric', 0, 27) - dataBitLength('numeric', 0, 26)).toBe(2);
  });
});

describe('version selection', () => {
  test('well-known capacities: version 1-M holds 34 digits, 1-H holds 17 digits', () => {
    expect(charCapacity('numeric', 1, 'M')).toBe(34);
    expect(charCapacity('numeric', 1, 'H')).toBe(17);
    expect(charCapacity('alphanumeric', 1, 'L')).toBe(25);
    expect(charCapacity('byte', 1, 'L')).toBe(17);
  });

  test('chooseVersion returns the smallest fitting version', () => {
    expect(chooseVersion('1'.repeat(34), 'M')).toBe(1);
    expect(chooseVersion('1'.repeat(35), 'M')).toBe(2);
    expect(chooseVersion('x', 'H')).toBe(1);
    expect(chooseVersion('x'.repeat(2953), 'L')).toBe(40); // the famous byte max
    expect(chooseVersion('x'.repeat(2954), 'L')).toBeNull();
    expect(chooseVersion('9'.repeat(8000), 'L')).toBeNull(); // beyond version 40
  });

  test('capacity is exact: capacity fits, capacity+1 does not', () => {
    for (const level of ['L', 'M', 'Q', 'H'] as const) {
      for (const version of [1, 9, 10, 26, 27, 40]) {
        const cap = charCapacity('numeric', version, level);
        const bits = blockStructure(version, level).dataCodewords * 8;
        expect(dataBitLength('numeric', cap, version)).toBeLessThanOrEqual(bits);
        expect(dataBitLength('numeric', cap + 1, version)).toBeGreaterThan(bits);
      }
    }
  });
});
