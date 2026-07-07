/**
 * Version geometry + RS block structure, ISO/IEC 18004.
 *
 * Only two 40-entry tables are transcribed from the spec; everything else
 * (raw module count, total codewords, short/long block split, alignment
 * pattern positions) is derived. Every derived value is verified empirically
 * by the round-trip test sweep (versions 1–40 × EC levels, decoded by jsQR).
 */

export type EcLevel = 'L' | 'M' | 'Q' | 'H';

export const EC_LEVELS: readonly EcLevel[] = ['L', 'M', 'Q', 'H'];

/** Format-info bit pairs per ISO 18004 (not ordered by strength). */
export const EC_FORMAT_BITS: Record<EcLevel, number> = { L: 1, M: 0, Q: 3, H: 2 };

export const MIN_VERSION = 1;
export const MAX_VERSION = 40;

/** EC codewords per block, indexed [version-1], per level. */
const EC_PER_BLOCK: Record<EcLevel, readonly number[]> = {
  L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28,
      28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26,
      26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30,
      28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28,
      30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};

/** Number of RS blocks, indexed [version-1], per level. */
const NUM_BLOCKS: Record<EcLevel, readonly number[]> = {
  L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8,
      8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16,
      17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20,
      23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25,
      25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};

export function matrixSize(version: number): number {
  return version * 4 + 17;
}

/** Modules available for codewords + remainder bits (spec geometry, derived). */
export function rawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

export function totalCodewords(version: number): number {
  return Math.floor(rawDataModules(version) / 8);
}

export interface BlockStructure {
  ecPerBlock: number;
  numBlocks: number;
  /** blocks[i] = data codewords in block i (short blocks first) */
  blockDataLengths: number[];
  dataCodewords: number;
}

export function blockStructure(version: number, level: EcLevel): BlockStructure {
  const ecPerBlock = EC_PER_BLOCK[level][version - 1];
  const numBlocks = NUM_BLOCKS[level][version - 1];
  const total = totalCodewords(version);
  const dataCodewords = total - ecPerBlock * numBlocks;
  const shortLen = Math.floor(dataCodewords / numBlocks);
  const numLong = dataCodewords % numBlocks;
  const blockDataLengths = Array.from({ length: numBlocks }, (_, i) =>
    i < numBlocks - numLong ? shortLen : shortLen + 1,
  );
  return { ecPerBlock, numBlocks, blockDataLengths, dataCodewords };
}

/** Alignment pattern centre coordinates (empty for version 1). */
export function alignmentPositions(version: number): number[] {
  if (version === 1) return [];
  const numAlign = Math.floor(version / 7) + 2;
  const size = matrixSize(version);
  const step =
    version === 32
      ? 26
      : Math.floor((version * 4 + numAlign * 2 + 1) / (numAlign * 2 - 2)) * 2;
  const result = [6];
  for (let i = numAlign - 1, pos = size - 7; i >= 1; i--, pos -= step) {
    result[i] = pos;
  }
  return result;
}
