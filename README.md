# qrsmith ⬛

[![CI](https://github.com/dmdandronav/qrsmith/actions/workflows/ci.yml/badge.svg)](https://github.com/dmdandronav/qrsmith/actions/workflows/ci.yml)

**QR codes forged from scratch. No QR library at runtime — just the math.**

Every module on screen comes out of code in this repo: GF(256) finite-field
arithmetic → Reed-Solomon error correction → zigzag placement → a live
tournament where all 8 ISO masks are scored by the four penalty rules and the
winner is applied. The scoreboard is on the page, because showing the work
*is* the product.

## 30-second demo

1. `npm install && npm run dev` — open the local URL.
2. The demo payload is already encoded. **Point your phone camera at the
   screen** — it scans, because the symbol is real.
3. Type anything: the code, version readout, and mask tournament update live.
4. Switch error correction L→H and watch the symbol grow denser; force a mask
   from the dropdown and watch the tournament flag your override.
5. **Download PNG** → send it to someone. It scans.

Zero API keys. Zero network calls. Works offline.

## How it works

```
text → mode analysis (numeric | alphanumeric | byte)
     → smallest fitting version (1–40) at the chosen EC level
     → bit stream (mode, count, terminator, 0xEC/0x11 padding)
     → Reed-Solomon blocks over GF(256), interleaved per ISO 18004
     → matrix: finders, timing, alignment, zigzag data placement
     → mask tournament: 8 masks × 4 penalty rules, lowest total wins
     → BCH(15,5) format bits + Golay(18,6) version bits
```

## Verified two independent ways

Neither verifier ships at runtime — both are dev dependencies used only in CI:

1. **Bit-identity vs an independent encoder.** For all 160 version × EC-level
   combinations at max capacity, qrsmith's module matrix must equal
   node-qrcode's exactly. One wrong table row, RS codeword, mask bit, or
   format bit = a failing diff.
2. **Camera truth via an independent decoder.** The rendered pixel buffer —
   the same bytes a camera would see — must decode back to the original text
   with jsQR. (159/160; v23-L is a documented jsQR blind spot: node-qrcode's
   bit-identical symbols return null there too.)

## Development

```bash
npm install
npm run dev     # local dev server
npm test        # vitest — 54 tests
npm run lint    # eslint
npm run build   # typecheck + production build
```

## License

MIT
