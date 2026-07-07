import { useMemo, useRef, useState } from 'react';
import MaskBoard from './components/MaskBoard';
import { encode, type QrCode } from './core/encode';
import { toRgba, toSvg } from './core/render';
import { contrastRatio } from './lib/color';
import { EC_LEVELS, matrixSize, type EcLevel } from './core/tables';

const DEMO_TEXT = 'https://github.com/dmdandronav/qrsmith';
const MIN_SCAN_CONTRAST = 2.5;
const PNG_SCALE = 16;

const EC_HINT: Record<EcLevel, string> = {
  L: '~7% damage',
  M: '~15% damage',
  Q: '~25% damage',
  H: '~30% damage',
};

export default function App() {
  const [text, setText] = useState(DEMO_TEXT);
  const [level, setLevel] = useState<EcLevel>('M');
  const [maskChoice, setMaskChoice] = useState<'auto' | number>('auto');
  const [dark, setDark] = useState('#1c1d22');
  const [light, setLight] = useState('#ffffff');
  const lastGood = useRef<QrCode | null>(null);

  const { qr, error } = useMemo(() => {
    if (text.length === 0) return { qr: null, error: null };
    try {
      const options = maskChoice === 'auto' ? { level } : { level, mask: maskChoice };
      const next = encode(text, options);
      lastGood.current = next;
      return { qr: next, error: null };
    } catch (e) {
      return { qr: lastGood.current, error: (e as Error).message };
    }
  }, [text, level, maskChoice]);

  const contrast = contrastRatio(dark, light);
  const svg = qr ? toSvg(qr.matrix, { dark, light }) : null;

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadSvg = () => {
    if (!svg) return;
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), 'qrsmith.svg');
  };

  const downloadPng = () => {
    if (!qr) return;
    const img = toRgba(qr.matrix, PNG_SCALE);
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d')!;
    ctx.putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
    canvas.toBlob((blob) => blob && downloadBlob(blob, 'qrsmith.png'));
  };

  return (
    <div className="app">
      <header className="masthead">
        <div>
          <h1 className="wordmark">
            qr<em>smith</em>
          </h1>
          <p className="tagline">
            every module below is forged from scratch — finite fields, Reed-Solomon,
            mask tournament. no QR library.
          </p>
        </div>
        <div className="masthead-actions">
          <button type="button" className="btn" onClick={downloadSvg} disabled={!qr}>
            SVG
          </button>
          <button type="button" className="btn btn--accent" onClick={downloadPng} disabled={!qr}>
            Download PNG
          </button>
        </div>
      </header>

      <main className="studio">
        <section className="controls" aria-label="Encoder controls">
          <label className="field-label" htmlFor="payload">
            payload
          </label>
          <textarea
            id="payload"
            className="payload"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            spellCheck={false}
          />

          <fieldset className="seg-group">
            <legend className="field-label">error correction</legend>
            <div className="seg" role="group">
              {EC_LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  className={`seg-btn${l === level ? ' is-active' : ''}`}
                  onClick={() => setLevel(l)}
                  title={EC_HINT[l]}
                >
                  {l}
                </button>
              ))}
            </div>
            <p className="field-hint">survives {EC_HINT[level]}</p>
          </fieldset>

          <label className="field-label" htmlFor="mask">
            mask
          </label>
          <select
            id="mask"
            className="select"
            value={maskChoice}
            onChange={(e) =>
              setMaskChoice(e.target.value === 'auto' ? 'auto' : Number(e.target.value))
            }
          >
            <option value="auto">auto — penalty tournament</option>
            {Array.from({ length: 8 }, (_, i) => (
              <option key={i} value={i}>
                mask {i}
              </option>
            ))}
          </select>

          <div className="color-row">
            <label className="color-field">
              <span className="field-label">modules</span>
              <input type="color" value={dark} onChange={(e) => setDark(e.target.value)} />
            </label>
            <label className="color-field">
              <span className="field-label">ground</span>
              <input type="color" value={light} onChange={(e) => setLight(e.target.value)} />
            </label>
            <p
              className={`contrast${contrast < MIN_SCAN_CONTRAST ? ' contrast--bad' : ''}`}
              role={contrast < MIN_SCAN_CONTRAST ? 'alert' : undefined}
            >
              contrast {contrast.toFixed(1)}:1
              {contrast < MIN_SCAN_CONTRAST && ' — scanners may refuse this'}
            </p>
          </div>

          {qr && (
            <dl className="spec">
              <div>
                <dt>version</dt>
                <dd>
                  {qr.version} · {matrixSize(qr.version)}×{matrixSize(qr.version)}
                </dd>
              </div>
              <div>
                <dt>mode</dt>
                <dd>{qr.mode}</dd>
              </div>
              <div>
                <dt>data</dt>
                <dd>{qr.dataCodewords} cw</dd>
              </div>
              <div>
                <dt>ec</dt>
                <dd>{qr.ecCodewords} cw</dd>
              </div>
            </dl>
          )}
        </section>

        <section className="sign" aria-label="Live QR code">
          {svg ? (
            <div
              className="sign-panel"
              // svg is generated by our own renderer from trusted geometry
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : (
            <p className="sign-empty">type something to forge a code</p>
          )}
          <p className="sign-caption">point your phone camera at it — it is real</p>
        </section>
      </main>

      {qr && <MaskBoard penalties={qr.penalties} chosen={qr.mask} forced={maskChoice !== 'auto'} />}

      {error && (
        <p className="toast" role="alert">
          {error} — showing the last good code.
        </p>
      )}

      <footer className="colophon">
        <span>MIT · no network · no QR library at runtime</span>
        <a href="https://github.com/dmdandronav/qrsmith">github.com/dmdandronav/qrsmith</a>
      </footer>
    </div>
  );
}
