import { setFunction, type Matrix } from './matrix';
import { EC_FORMAT_BITS, type EcLevel } from './tables';

/** Polynomial remainder of value·x^degree mod generator, over GF(2). */
export function bchRemainder(value: number, generator: number, degree: number): number {
  const genBits = 32 - Math.clz32(generator); // generator bit length
  let rem = value << degree;
  for (let i = 31 - Math.clz32(rem); rem !== 0 && i >= genBits - 1; i = 31 - Math.clz32(rem)) {
    rem ^= generator << (i - (genBits - 1));
  }
  return rem;
}

export const FORMAT_GENERATOR = 0x537; // x^10+x^8+x^5+x^4+x^2+x+1
export const FORMAT_MASK = 0x5412;
export const VERSION_GENERATOR = 0x1f25; // x^12+x^11+x^10+x^9+x^8+x^5+x^2+1

/** 15-bit format info: 2 EC bits + 3 mask bits + 10 BCH bits, XOR-masked. */
export function formatBits(level: EcLevel, mask: number): number {
  const data = (EC_FORMAT_BITS[level] << 3) | mask;
  return ((data << 10) | bchRemainder(data, FORMAT_GENERATOR, 10)) ^ FORMAT_MASK;
}

/** 18-bit version info: 6 version bits + 12 Golay bits (versions ≥ 7). */
export function versionBits(version: number): number {
  return (version << 12) | bchRemainder(version, VERSION_GENERATOR, 12);
}

const bit = (value: number, i: number): boolean => ((value >>> i) & 1) === 1;

/** Draw both copies of the format info and the always-dark module. */
export function drawFormat(m: Matrix, level: EcLevel, mask: number): void {
  const bits = formatBits(level, mask);
  // first copy, around the top-left finder
  for (let i = 0; i <= 5; i++) setFunction(m, 8, i, bit(bits, i));
  setFunction(m, 8, 7, bit(bits, 6));
  setFunction(m, 8, 8, bit(bits, 7));
  setFunction(m, 7, 8, bit(bits, 8));
  for (let i = 9; i < 15; i++) setFunction(m, 14 - i, 8, bit(bits, i));
  // second copy, split bottom-left / top-right
  for (let i = 0; i < 8; i++) setFunction(m, m.size - 1 - i, 8, bit(bits, i));
  for (let i = 8; i < 15; i++) setFunction(m, 8, m.size - 15 + i, bit(bits, i));
  setFunction(m, 8, m.size - 8, true); // dark module
}

/** Draw both copies of the version info (no-op below version 7). */
export function drawVersion(m: Matrix, version: number): void {
  if (version < 7) return;
  const bits = versionBits(version);
  for (let i = 0; i < 18; i++) {
    const a = m.size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFunction(m, a, b, bit(bits, i));
    setFunction(m, b, a, bit(bits, i));
  }
}
