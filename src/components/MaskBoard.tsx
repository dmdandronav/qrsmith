import type { PenaltyBreakdown } from '../core/mask';

interface MaskBoardProps {
  penalties: PenaltyBreakdown[];
  chosen: number;
  forced: boolean;
}

const RULES: { key: keyof Omit<PenaltyBreakdown, 'total'>; label: string }[] = [
  { key: 'runs', label: 'runs' },
  { key: 'blocks', label: '2×2' },
  { key: 'finderLike', label: 'finder' },
  { key: 'balance', label: 'balance' },
];

/** The mask tournament, shown — all 8 candidates scored by the ISO penalty rules. */
export default function MaskBoard({ penalties, chosen, forced }: MaskBoardProps) {
  const best = Math.min(...penalties.map((p) => p.total));
  return (
    <section className="maskboard" aria-label="Mask penalty tournament">
      <header className="maskboard-head">
        <h2>mask tournament</h2>
        <p>
          all 8 masks scored by the four ISO penalty rules — lowest total wins
          {forced && ' (overridden by you)'}
        </p>
      </header>
      <ol className="maskboard-grid">
        {penalties.map((p, i) => (
          <li
            key={i}
            className={`mask-tile${i === chosen ? ' is-chosen' : ''}${
              p.total === best && i !== chosen ? ' is-best' : ''
            }`}
          >
            <span className="mask-name">
              m{i}
              {i === chosen && <em>{forced ? 'forced' : 'winner'}</em>}
            </span>
            <span className="mask-total">{p.total}</span>
            <dl className="mask-rules">
              {RULES.map(({ key, label }) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{p[key]}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}
