import { drawFormat, drawVersion } from './format';
import { applyMask, penalty, type PenaltyBreakdown } from './mask';
import { drawFunctionPatterns, newMatrix, placeData, type Matrix } from './matrix';
import { rsEncode } from './reed-solomon';
import { buildCodewords, chooseVersion, detectMode, type Mode } from './segments';
import { blockStructure, type EcLevel } from './tables';

export interface QrCode {
  matrix: Matrix;
  version: number;
  level: EcLevel;
  mode: Mode;
  mask: number;
  /** Penalty score of every mask, for the tournament scoreboard. */
  penalties: PenaltyBreakdown[];
  dataCodewords: number;
  ecCodewords: number;
}

export interface EncodeOptions {
  level?: EcLevel;
  /** Force a mask 0–7 instead of running the penalty tournament. */
  mask?: number;
}

/** Split data codewords into RS blocks, append EC, interleave per ISO 18004. */
export function assembleCodewords(
  data: readonly number[],
  version: number,
  level: EcLevel,
): number[] {
  const { ecPerBlock, blockDataLengths } = blockStructure(version, level);
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (const len of blockDataLengths) {
    const block = data.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(block as number[]);
    ecBlocks.push(rsEncode(block, ecPerBlock));
  }
  const out: number[] = [];
  const maxLen = Math.max(...blockDataLengths);
  for (let i = 0; i < maxLen; i++) {
    for (const block of dataBlocks) if (i < block.length) out.push(block[i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const block of ecBlocks) out.push(block[i]);
  }
  return out;
}

export function encode(text: string, options: EncodeOptions = {}): QrCode {
  if (text.length === 0) throw new Error('nothing to encode');
  const level = options.level ?? 'M';
  const version = chooseVersion(text, level);
  if (version === null) {
    throw new Error(`input too long for any QR version at level ${level}`);
  }

  const data = buildCodewords(text, version, level);
  const codewords = assembleCodewords(data, version, level);

  const matrix = newMatrix(version);
  drawFunctionPatterns(matrix, version);
  placeData(matrix, codewords);
  drawVersion(matrix, version);

  // mask tournament: score the complete symbol (format bits included) per mask
  const penalties: PenaltyBreakdown[] = [];
  for (let mask = 0; mask < 8; mask++) {
    applyMask(matrix, mask);
    drawFormat(matrix, level, mask);
    penalties.push(penalty(matrix));
    applyMask(matrix, mask); // XOR mask is self-inverse
  }
  const mask =
    options.mask ??
    penalties.reduce((best, p, i) => (p.total < penalties[best].total ? i : best), 0);
  if (mask < 0 || mask > 7) throw new Error(`mask must be 0–7, got ${mask}`);

  applyMask(matrix, mask);
  drawFormat(matrix, level, mask);

  const { dataCodewords, ecPerBlock, numBlocks } = blockStructure(version, level);
  return {
    matrix,
    version,
    level,
    mode: detectMode(text),
    mask,
    penalties,
    dataCodewords,
    ecCodewords: ecPerBlock * numBlocks,
  };
}
