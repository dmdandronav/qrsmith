import type { Matrix } from './matrix';

/** The 8 mask predicates, ISO 18004 §8.8.1. x = column, y = row. */
export const MASKS: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** XOR the mask into every non-function module (self-inverse). */
export function applyMask(m: Matrix, mask: number): void {
  const predicate = MASKS[mask];
  for (let y = 0; y < m.size; y++) {
    for (let x = 0; x < m.size; x++) {
      const i = y * m.size + x;
      if (!m.isFunction[i] && predicate(x, y)) m.modules[i] ^= 1;
    }
  }
}

export interface PenaltyBreakdown {
  runs: number;
  blocks: number;
  finderLike: number;
  balance: number;
  total: number;
}

/** ISO 18004 penalty rules N1–N4. */
export function penalty(m: Matrix): PenaltyBreakdown {
  const { size, modules } = m;
  let runs = 0;
  let finderLike = 0;

  const scanLine = (get: (i: number) => number) => {
    // N1: runs of ≥5 same-colour modules
    let runColor = get(0);
    let runLen = 1;
    for (let i = 1; i < size; i++) {
      if (get(i) === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) runs += 3 + (runLen - 5);
        runColor = get(i);
        runLen = 1;
      }
    }
    if (runLen >= 5) runs += 3 + (runLen - 5);
    // N3: finder-like 1011101 with 0000 on either side
    for (let i = 0; i + 11 <= size; i++) {
      const w = Array.from({ length: 11 }, (_, k) => get(i + k)).join('');
      if (w === '10111010000' || w === '00001011101') finderLike += 40;
    }
  };

  for (let y = 0; y < size; y++) scanLine((x) => modules[y * size + x]);
  for (let x = 0; x < size; x++) scanLine((y) => modules[y * size + x]);

  // N2: 2×2 blocks of one colour
  let blocks = 0;
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = modules[y * size + x];
      if (
        c === modules[y * size + x + 1] &&
        c === modules[(y + 1) * size + x] &&
        c === modules[(y + 1) * size + x + 1]
      ) {
        blocks += 3;
      }
    }
  }

  // N4: dark-module balance
  let dark = 0;
  for (const v of modules) dark += v;
  const balance = 10 * Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5);

  return { runs, blocks, finderLike, balance, total: runs + blocks + finderLike + balance };
}
