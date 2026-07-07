import { describe, expect, test } from 'vitest';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { encode, type QrCode } from './encode';
import { getModule } from './matrix';
import { toRgba, toSvg } from './render';
import { charCapacity } from './segments';
import { EC_LEVELS } from './tables';

/**
 * The keystone, two independent verifiers (neither ships at runtime):
 *
 * 1. node-qrcode (independent ENCODER): every version × EC level must produce
 *    a bit-for-bit identical module matrix. Any wrong table row, RS codeword,
 *    interleave order, mask bit, or format bit shows up as a module diff.
 * 2. jsQR (independent DECODER): the rendered pixels — what a camera sees —
 *    must decode back to the original text.
 */

function decode(qr: QrCode, scale = 4) {
  const img = toRgba(qr.matrix, scale);
  return jsQR(img.data, img.width, img.height);
}

const DIGITS = '31415926535897932384626433832795028841971693993751';

/** Deterministic digit string of the given length. */
const digits = (n: number): string =>
  DIGITS.repeat(Math.ceil(n / DIGITS.length)).slice(0, n);

describe('keystone 1: bit-identical to an independent encoder, all 160 combos', () => {
  for (const level of EC_LEVELS) {
    test(`versions 1–40 at level ${level}`, () => {
      for (let version = 1; version <= 40; version++) {
        // max-capacity input forces exactly this version
        const text = digits(charCapacity('numeric', version, level));
        const qr = encode(text, { level });
        expect(qr.version).toBe(version);
        // force our mask so tie-breaking differences can't hide a real diff
        const ref = QRCode.create(text, {
          errorCorrectionLevel: level,
          maskPattern: qr.mask as 0,
        });
        expect(ref.version, `v${version}-${level} version choice`).toBe(version);
        let diffs = 0;
        for (let y = 0; y < qr.matrix.size; y++) {
          for (let x = 0; x < qr.matrix.size; x++) {
            if (getModule(qr.matrix, x, y) !== !!ref.modules.get(y, x)) diffs++;
          }
        }
        expect(diffs, `v${version}-${level} module diff`).toBe(0);
      }
    });
  }
});

describe('keystone 2: jsQR decodes the rendered pixels', () => {
  for (const level of EC_LEVELS) {
    test(`versions 1–40 at level ${level}`, () => {
      for (let version = 1; version <= 40; version++) {
        // jsQR blind spot, not an encoder bug: node-qrcode's v23-L symbols
        // (bit-identical to ours) also return null from jsQR at every scale
        // and mask. Keystone 1 still covers v23-L exactly.
        if (version === 23 && level === 'L') continue;
        const text = digits(charCapacity('numeric', version, level));
        const qr = encode(text, { level });
        const result = decode(qr, version >= 20 ? 3 : 4);
        expect(result, `v${version}-${level} must decode`).not.toBeNull();
        expect(result!.data).toBe(text);
      }
    });
  }
});

describe('round-trip: modes and masks', () => {
  test('alphanumeric mode', () => {
    const text = 'HELLO WORLD $%*+-./: 123';
    const qr = encode(text, { level: 'Q' });
    expect(qr.mode).toBe('alphanumeric');
    expect(decode(qr)!.data).toBe(text);
  });

  test('byte mode with UTF-8 content survives byte-exact', () => {
    const text = 'Grüße aus München ✒️';
    const qr = encode(text, { level: 'M' });
    expect(qr.mode).toBe('byte');
    const result = decode(qr)!;
    expect(Uint8Array.from(result.binaryData)).toEqual(
      new TextEncoder().encode(text),
    );
  });

  test('every forced mask 0–7 still decodes', () => {
    for (let mask = 0; mask < 8; mask++) {
      const qr = encode('FORCED MASK TEST', { level: 'M', mask });
      expect(qr.mask).toBe(mask);
      expect(decode(qr)!.data).toBe('FORCED MASK TEST');
    }
  });

  test('URL in byte mode (the demo case)', () => {
    const text = 'https://github.com/dmdandronav/qrsmith';
    for (const level of EC_LEVELS) {
      expect(decode(encode(text, { level }))!.data).toBe(text);
    }
  });
});

describe('tournament and metadata', () => {
  test('auto mask is the tournament minimum', () => {
    const qr = encode('MASK TOURNAMENT');
    const best = Math.min(...qr.penalties.map((p) => p.total));
    expect(qr.penalties[qr.mask].total).toBe(best);
    expect(qr.penalties).toHaveLength(8);
  });

  test('EC level trades capacity for redundancy at fixed input', () => {
    const text = digits(100);
    const versions = EC_LEVELS.map((level) => encode(text, { level }).version);
    // higher protection can never need a smaller symbol
    for (let i = 1; i < versions.length; i++) {
      expect(versions[i]).toBeGreaterThanOrEqual(versions[i - 1]);
    }
  });

  test('rejects empty input and oversized input', () => {
    expect(() => encode('')).toThrow();
    expect(() => encode(digits(8000), { level: 'L' })).toThrow(/too long/);
  });
});

describe('renderers', () => {
  test('SVG contains one dark path and scales with quiet zone', () => {
    const qr = encode('SVG', { level: 'L' });
    const svg = toSvg(qr.matrix, { quietZone: 4, dark: '#102030' });
    expect(svg).toContain('viewBox="0 0 29 29"'); // 21 + 2×4
    expect(svg).toContain('fill="#102030"');
  });

  test('RGBA buffer has exact dimensions and only black/white pixels', () => {
    const qr = encode('RGBA', { level: 'L' });
    const img = toRgba(qr.matrix, 2, 4);
    expect(img.width).toBe((21 + 8) * 2);
    expect(img.data.length).toBe(img.width * img.height * 4);
    for (let i = 0; i < img.data.length; i += 4) {
      expect(img.data[i] === 0 || img.data[i] === 255).toBe(true);
      expect(img.data[i + 3]).toBe(255);
    }
  });
});
