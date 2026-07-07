import { EXP, gfMul, polyMul } from './galois';

/** Generator polynomial of the given degree: ∏ (x − α^i), i = 0..degree−1. */
export function rsGenerator(degree: number): number[] {
  let gen = [1];
  for (let i = 0; i < degree; i++) gen = polyMul(gen, [1, EXP[i]]);
  return gen;
}

const generatorCache = new Map<number, number[]>();

/**
 * Reed-Solomon EC codewords for one block: the remainder of
 * data(x) · x^degree divided by the generator polynomial.
 */
export function rsEncode(data: readonly number[], degree: number): number[] {
  let gen = generatorCache.get(degree);
  if (!gen) {
    gen = rsGenerator(degree);
    generatorCache.set(degree, gen);
  }
  const remainder = new Array<number>(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ remainder.shift()!;
    remainder.push(0);
    for (let i = 0; i < degree; i++) {
      remainder[i] ^= gfMul(gen[i + 1], factor);
    }
  }
  return remainder;
}
