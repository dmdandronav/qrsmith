import { getModule, type Matrix } from './matrix';

export const DEFAULT_QUIET_ZONE = 4;

export interface SvgOptions {
  quietZone?: number;
  dark?: string;
  light?: string;
}

/** Crisp vector rendering: one path, one module = one unit square. */
export function toSvg(m: Matrix, options: SvgOptions = {}): string {
  const quiet = options.quietZone ?? DEFAULT_QUIET_ZONE;
  const dark = options.dark ?? '#000000';
  const light = options.light ?? '#ffffff';
  const total = m.size + quiet * 2;
  const parts: string[] = [];
  for (let y = 0; y < m.size; y++) {
    for (let x = 0; x < m.size; x++) {
      if (getModule(m, x, y)) parts.push(`M${x + quiet},${y + quiet}h1v1h-1z`);
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" ` +
    `shape-rendering="crispEdges" role="img" aria-label="QR code">` +
    `<rect width="${total}" height="${total}" fill="${light}"/>` +
    `<path d="${parts.join('')}" fill="${dark}"/></svg>`
  );
}

export interface RgbaImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Rasterize to an opaque RGBA buffer. Feeds both the PNG download (via a
 * canvas in the UI) and the CI keystone test (jsQR decodes this buffer
 * directly — the same bytes a camera would see).
 */
export function toRgba(m: Matrix, scale = 4, quietZone = DEFAULT_QUIET_ZONE): RgbaImage {
  const side = (m.size + quietZone * 2) * scale;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < m.size; y++) {
    for (let x = 0; x < m.size; x++) {
      if (!getModule(m, x, y)) continue;
      const x0 = (x + quietZone) * scale;
      const y0 = (y + quietZone) * scale;
      for (let py = y0; py < y0 + scale; py++) {
        for (let px = x0; px < x0 + scale; px++) {
          const i = (py * side + px) * 4;
          data[i] = 0;
          data[i + 1] = 0;
          data[i + 2] = 0;
        }
      }
    }
  }
  return { data, width: side, height: side };
}
