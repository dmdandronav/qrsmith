# qrsmith — design

## One-liner

A QR code studio where the **entire encoder is written from scratch** — GF(256)
arithmetic, Reed-Solomon error correction, data masking with ISO penalty
scoring, BCH format bits. No QR library at runtime; an independent decoder
(jsQR, dev-only) proves correctness in CI by reading every code back.

## Why this concept

- Non-overlapping with the org's 24 existing repos (nothing touches
  error-correction coding or ISO/IEC 18004).
- The core trick is real math executed cleanly: finite fields → RS codewords →
  mask tournament, all pure functions, all unit-testable.
- The demo is instant and physical: type text, scan the screen with your phone.
- Zero API keys, zero network calls, works offline.

## Architecture

Pure-function pipeline (all in `src/core/`, no DOM):

```
text → segments (mode analysis: numeric | alphanumeric | byte)
     → version + EC level selection (capacity tables)
     → bit stream (mode indicator, char count, terminator, pad 0xEC/0x11)
     → RS blocks (GF(256) polynomial division per ISO block structure)
     → interleave data + EC codewords
     → matrix (finder/timing/alignment patterns, zigzag placement)
     → mask tournament (all 8 masks scored by penalty rules N1–N4)
     → format/version info (BCH(15,5) + Golay(18,6))
     → QrCode { modules, version, mask, penalties }
```

Renderers consume the module matrix:
- `toSvg` — crisp vector path (download + live preview)
- `toRgba` — raw pixel buffer (PNG download **and** the CI keystone test)

## Modules

| File | Responsibility |
|---|---|
| `core/galois.ts` | GF(256) exp/log tables, multiply, polynomial ops |
| `core/reed-solomon.ts` | generator polynomials, EC codeword computation |
| `core/tables.ts` | version capacities + RS block structure (1–40 × L/M/Q/H), alignment positions |
| `core/segments.ts` | mode detection, bit stream assembly, version selection |
| `core/matrix.ts` | function patterns, zigzag data placement |
| `core/mask.ts` | 8 mask predicates, penalty rules N1–N4 |
| `core/format.ts` | BCH format info, Golay version info |
| `core/encode.ts` | top-level `encode(text, opts)` |
| `core/render.ts` | matrix → SVG path / RGBA buffer |

## Testing

- **Keystone (CI-honest):** for every version 1–40 × EC level L/M/Q/H, generate
  input sized to force that exact version, encode, rasterize with `toRgba`,
  decode with jsQR, assert the text round-trips. 160 independent-decoder proofs.
- **Property tests over memorized vectors:** RS codewords verified by evaluating
  the full codeword polynomial at the generator roots (must be ≡ 0); BCH format
  codes verified divisible by the generator and pairwise Hamming distance ≥ 5.
  No hand-copied spec tables in tests — properties can't be transcribed wrong.
- Unit tests: GF identities, mask predicates, each penalty rule on hand-built
  matrices, capacity/version selection edges, UTF-8 byte mode.

## UI — "wayfinding signage" direction

High-contrast studio: near-black ink on warm signal-white, one acid accent,
Space Grotesk (display) + JetBrains Mono (data). Layout: input panel left,
live SVG code right, and a **mask tournament scoreboard** underneath — the
penalty score of all 8 masks with the winner flagged, because showing the
work *is* the product. Controls: EC level, mask override, quiet zone, module
color (with scannability contrast guard), download SVG/PNG.

## Out of scope (deliberate)

- Kanji mode, ECI, structured append — byte mode covers all real input.
- Micro QR.
- Logo embedding / styled dots — cosmetics that hide the math.

## Quality bar checklist

- [ ] 5+ progressive commits (docs → scaffold → core → UI → CI)
- [ ] Tests pass locally before every push
- [ ] Green GitHub Actions CI
- [ ] Zero-API-key demo (trivially: no network at all)
- [ ] MIT license, README with 30-second demo script
- [ ] oklch tokens, display+mono pairing, non-template UI
