import { alignmentPositions, matrixSize } from './tables';

/**
 * Module matrix construction: function patterns, then zigzag data placement.
 * Coordinates are (x = column, y = row), origin top-left.
 */

export interface Matrix {
  size: number;
  /** 1 = dark, 0 = light */
  modules: Uint8Array;
  /** 1 = function pattern (never masked, never data) */
  isFunction: Uint8Array;
}

export function newMatrix(version: number): Matrix {
  const size = matrixSize(version);
  return {
    size,
    modules: new Uint8Array(size * size),
    isFunction: new Uint8Array(size * size),
  };
}

export function setModule(m: Matrix, x: number, y: number, dark: boolean): void {
  m.modules[y * m.size + x] = dark ? 1 : 0;
}

export function setFunction(m: Matrix, x: number, y: number, dark: boolean): void {
  m.modules[y * m.size + x] = dark ? 1 : 0;
  m.isFunction[y * m.size + x] = 1;
}

export function getModule(m: Matrix, x: number, y: number): boolean {
  return m.modules[y * m.size + x] === 1;
}

function drawFinder(m: Matrix, cx: number, cy: number): void {
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || x >= m.size || y < 0 || y >= m.size) continue;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      setFunction(m, x, y, dist !== 2 && dist !== 4);
    }
  }
}

function drawAlignment(m: Matrix, cx: number, cy: number): void {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      setFunction(m, cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
}

/** All function patterns except format/version info (those need the mask choice). */
export function drawFunctionPatterns(m: Matrix, version: number): void {
  // timing patterns
  for (let i = 0; i < m.size; i++) {
    setFunction(m, 6, i, i % 2 === 0);
    setFunction(m, i, 6, i % 2 === 0);
  }
  // finders (overwrite timing at overlaps) + separators via the dist===4 ring
  drawFinder(m, 3, 3);
  drawFinder(m, m.size - 4, 3);
  drawFinder(m, 3, m.size - 4);
  // alignment patterns, skipping the three finder corners
  const pos = alignmentPositions(version);
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      const isCorner =
        (i === 0 && j === 0) ||
        (i === 0 && j === pos.length - 1) ||
        (i === pos.length - 1 && j === 0);
      if (!isCorner) drawAlignment(m, pos[i], pos[j]);
    }
  }
  // reserve format info areas (values drawn after mask selection)
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      setFunction(m, 8, i, false);
      setFunction(m, i, 8, false);
    }
  }
  setFunction(m, 8, 8, false);
  for (let i = 0; i < 8; i++) {
    setFunction(m, m.size - 1 - i, 8, false);
    setFunction(m, 8, m.size - 1 - i, false);
  }
  // reserve version info areas
  if (version >= 7) {
    for (let i = 0; i < 18; i++) {
      const a = m.size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunction(m, a, b, false);
      setFunction(m, b, a, false);
    }
  }
}

/**
 * Zigzag placement: column pairs right-to-left (skipping the timing column),
 * alternating upward/downward. Modules beyond the codeword bits stay light
 * (the spec's remainder bits).
 */
export function placeData(m: Matrix, codewords: readonly number[]): void {
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let right = m.size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < m.size; vert++) {
      const y = upward ? m.size - 1 - vert : vert;
      for (const x of [right, right - 1]) {
        if (m.isFunction[y * m.size + x]) continue;
        if (bitIndex < totalBits) {
          const bit = (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
          setModule(m, x, y, bit === 1);
          bitIndex++;
        }
      }
    }
    upward = !upward;
  }
  if (bitIndex !== totalBits) {
    throw new Error(`placed ${bitIndex} bits, expected ${totalBits}`);
  }
}
