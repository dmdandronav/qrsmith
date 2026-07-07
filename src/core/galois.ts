/**
 * GF(256) arithmetic with the QR primitive polynomial x^8+x^4+x^3+x^2+1 (0x11D).
 * Everything downstream (Reed-Solomon, BCH checks in tests) sits on these tables.
 */

const PRIMITIVE = 0x11d;

export const EXP = new Uint8Array(512);
export const LOG = new Uint8Array(256);

{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= PRIMITIVE;
  }
  // duplicate so mul can skip the mod-255 wrap
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}

export function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

/** Evaluate a polynomial (coefficients highest-degree first) at x. */
export function polyEval(poly: readonly number[], x: number): number {
  let y = 0;
  for (const coef of poly) y = gfMul(y, x) ^ coef;
  return y;
}

/** Multiply two polynomials over GF(256), highest-degree first. */
export function polyMul(a: readonly number[], b: readonly number[]): number[] {
  const out = new Array<number>(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      out[i + j] ^= gfMul(a[i], b[j]);
    }
  }
  return out;
}
