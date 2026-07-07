import { blockStructure, MAX_VERSION, MIN_VERSION, type EcLevel } from './tables';

/**
 * Mode analysis + bit stream assembly.
 * ponytail: one segment per message (whole text in the densest mode that fits
 * all of it); per-substring mode switching would only matter for mixed inputs
 * near a capacity boundary.
 */

export type Mode = 'numeric' | 'alphanumeric' | 'byte';

const MODE_INDICATOR: Record<Mode, number> = { numeric: 1, alphanumeric: 2, byte: 4 };

export const ALPHANUMERIC_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

export function detectMode(text: string): Mode {
  if (/^[0-9]+$/.test(text)) return 'numeric';
  if ([...text].every((c) => ALPHANUMERIC_CHARSET.includes(c))) return 'alphanumeric';
  return 'byte';
}

export function charCountBits(mode: Mode, version: number): number {
  const band = version <= 9 ? 0 : version <= 26 ? 1 : 2;
  return { numeric: [10, 12, 14], alphanumeric: [9, 11, 13], byte: [8, 16, 16] }[mode][band];
}

/** Data bits (mode indicator + count field + payload) for text in mode at version. */
export function dataBitLength(mode: Mode, charCount: number, version: number): number {
  const cc = charCountBits(mode, version);
  switch (mode) {
    case 'numeric':
      return 4 + cc + 10 * Math.floor(charCount / 3) + [0, 4, 7][charCount % 3];
    case 'alphanumeric':
      return 4 + cc + 11 * Math.floor(charCount / 2) + 6 * (charCount % 2);
    case 'byte':
      return 4 + cc + 8 * charCount;
  }
}

/** Character count for byte mode is the UTF-8 byte length, not code points. */
export function encodedLength(text: string, mode: Mode): number {
  return mode === 'byte' ? new TextEncoder().encode(text).length : text.length;
}

/** Smallest version whose data capacity fits the text, or null if none. */
export function chooseVersion(text: string, level: EcLevel): number | null {
  const mode = detectMode(text);
  const count = encodedLength(text, mode);
  for (let v = MIN_VERSION; v <= MAX_VERSION; v++) {
    const capacityBits = blockStructure(v, level).dataCodewords * 8;
    if (dataBitLength(mode, count, v) <= capacityBits) return v;
  }
  return null;
}

/** Max characters of the given mode that fit in version/level. */
export function charCapacity(mode: Mode, version: number, level: EcLevel): number {
  const capacityBits = blockStructure(version, level).dataCodewords * 8;
  let lo = 0;
  let hi = capacityBits; // bits per char ≥ 1 in every mode
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (dataBitLength(mode, mid, version) <= capacityBits) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

class BitBuffer {
  bits: number[] = [];

  push(value: number, length: number): void {
    for (let i = length - 1; i >= 0; i--) this.bits.push((value >>> i) & 1);
  }
}

/** Assemble the padded data codewords for text at version/level. */
export function buildCodewords(text: string, version: number, level: EcLevel): number[] {
  const mode = detectMode(text);
  const count = encodedLength(text, mode);
  const capacityBits = blockStructure(version, level).dataCodewords * 8;
  const needed = dataBitLength(mode, count, version);
  if (needed > capacityBits) {
    throw new Error(`"${text.slice(0, 20)}…" does not fit version ${version}-${level}`);
  }

  const buf = new BitBuffer();
  buf.push(MODE_INDICATOR[mode], 4);
  buf.push(count, charCountBits(mode, version));

  if (mode === 'numeric') {
    for (let i = 0; i < text.length; i += 3) {
      const group = text.slice(i, i + 3);
      buf.push(parseInt(group, 10), [0, 4, 7, 10][group.length]);
    }
  } else if (mode === 'alphanumeric') {
    for (let i = 0; i < text.length; i += 2) {
      const a = ALPHANUMERIC_CHARSET.indexOf(text[i]);
      if (i + 1 < text.length) {
        buf.push(a * 45 + ALPHANUMERIC_CHARSET.indexOf(text[i + 1]), 11);
      } else {
        buf.push(a, 6);
      }
    }
  } else {
    for (const byte of new TextEncoder().encode(text)) buf.push(byte, 8);
  }

  // terminator, pad to byte boundary, then alternating pad codewords
  buf.push(0, Math.min(4, capacityBits - buf.bits.length));
  buf.push(0, (8 - (buf.bits.length % 8)) % 8);
  const codewords: number[] = [];
  for (let i = 0; i < buf.bits.length; i += 8) {
    codewords.push(parseInt(buf.bits.slice(i, i + 8).join(''), 2));
  }
  const padBytes = [0xec, 0x11];
  for (let i = 0; codewords.length < capacityBits / 8; i++) {
    codewords.push(padBytes[i % 2]);
  }
  return codewords;
}
