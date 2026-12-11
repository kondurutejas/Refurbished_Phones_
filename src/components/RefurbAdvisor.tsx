import React, { useEffect, useMemo, useState } from 'react';
import {
  REFURB_SPECS,
  findSpec,
  handleCompareBody,
  type CompareResponse,
  type MetricKey,
  type PhoneResult,
  type Usage,
} from '../lib/refurbEngine';

interface Slot {
  id: string;
  ageMonths: number;
  batteryHealth: string;
}

const USAGE_OPTIONS: { value: Usage; label: string; hint: string }[] = [
  { value: 'light', label: 'Light', hint: 'Calls, chat, some browsing' },
  { value: 'moderate', label: 'Everyday', hint: 'Social, maps, photos' },
  { value: 'heavy', label: 'Heavy', hint: 'Gaming, video, hotspot' },
];

const METRIC_LABELS: Record<MetricKey, string> = {
  runtime: 'Battery life',
  longevity: 'Battery longevity',
  updates: 'Software updates',
  health: 'Battery health',
  service: 'Charging & repair',
};

const SPEC_LABELS: Record<string, string> = {
  batteryMah: 'battery size',
  ratedVideoHours: 'rated battery life',
  ratedCyclesTo80: 'cycle rating',
  wiredChargingW: 'charging speed',
  updatesUntil: 'update end date',
};

const BRANDS = Array.from(new Set(REFURB_SPECS.map((s) => s.brand)));

function monthsSinceRelease(released: string): number {
  const [y, m] = released.split('-').map(Number);
  const now = new Date();
  return Math.max(0, (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m));
}

function formatAge(months: number): string {
  if (months === 0) return 'Unused / brand new';
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? `${y} yr${y > 1 ? 's' : ''}` : '', m ? `${m} mo` : ''].filter(Boolean).join(' ');
}

async function requestComparison(body: unknown, signal: AbortSignal): Promise<CompareResponse> {
  let res: Response | null = null;
  try {
    res = await fetch('/api/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    res = null;
  }
  if (res?.headers.get('content-type')?.includes('application/json')) {
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? 'Comparison failed');
    return data as CompareResponse;
  }
  // API not reachable (static hosting / preview): run the same engine locally.
  return handleCompareBody(body);
}

const ScoreRing: React.FC<{ score: number; tone: 'a' | 'b'; win: boolean }> = ({ score, tone, win }) => {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className={`ra-ring ra-ring--${tone} ${win ? 'is-winner' : ''}`}>
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r={r} className="ra-ring__track" />
        <circle
          cx="40"
          cy="40"
          r={r}
          className="ra-ring__value"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
        />
      </svg>
      <span className="ra-ring__num">{score}</span>
    </div>
  );
};

const PhonePicker: React.FC<{
  tone: 'a' | 'b';
  slot: Slot;
  otherId: string;
  onChange: (next: Slot) => void;
}> = ({ tone, slot, otherId, onChange }) => {
  const spec = findSpec(slot.id)!;
  const maxAge = monthsSinceRelease(spec.released);
  const idBase = `ra-${tone}`;
  return (
    <fieldset className={`ra-picker ra-picker--${tone}`}>
      <legend className="ra-picker__legend">Phone {tone.toUpperCase()}</legend>

      <label htmlFor={`${idBase}-model`} className="ra-label">Model</label>
      <select
        id={`${idBase}-model`}
        className="ra-select"
        value={slot.id}
        onChange={(e) => {
          const nextSpec = findSpec(e.target.value)!;
          const nextMax = monthsSinceRelease(nextSpec.released);
          onChange({ ...slot, id: e.target.value, ageMonths: Math.min(slot.ageMonths, nextMax) });
        }}
      >
        {BRANDS.map((brand) => (
          <optgroup key={brand} label={brand}>
            {REFURB_SPECS.filter((s) => s.brand === brand).map((s) => (
              <option key={s.id} value={s.id} disabled={s.id === otherId}>
                {s.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>

      <div className="ra-row">
        <label htmlFor={`${idBase}-age`} className="ra-label">How old is it?</label>
        <output htmlFor={`${idBase}-age`} className="ra-age">{formatAge(slot.ageMonths)}</output>
      </div>
      <input
        id={`${idBase}-age`}
        type="range"
        className="ra-range"
        min={0}
        max={Math.max(1, maxAge)}
        value={slot.ageMonths}
        onChange={(e) => onChange({ ...slot, ageMonths: Number(e.target.value) })}
        style={{ '--fill': `${(slot.ageMonths / Math.max(1, maxAge)) * 100}%` } as React.CSSProperties}
      />
      <p className="ra-hint">Released {spec.released.replace('-', '/')} · up to {formatAge(maxAge)} old</p>

      <label htmlFor={`${idBase}-health`} className="ra-label">
        Battery health % <span className="ra-optional">(optional, if the seller shows it)</span>
      </label>
      <input
        id={`${idBase}-health`}
        type="number"
        inputMode="numeric"
        min={40}
        max={100}
        placeholder="We'll estimate it"
        className="ra-input"
        value={slot.batteryHealth}
        onChange={(e) => onChange({ ...slot, batteryHealth: e.target.value })}
      />
    </fieldset>
  );
};

const PhoneSummary: React.FC<{ p: PhoneResult; tone: 'a' | 'b'; win: boolean }> = ({ p, tone, win }) => (
  <article className={`ra-summary ra-summary--${tone} ${win ? 'is-winner' : ''}`}>
    <header className="ra-summary__head">
      <div>
        <p className="ra-summary__brand">{p.brand}</p>
        <h3 className="ra-summary__name">{p.name}</h3>
        {win && <span className="ra-badge">Best pick</span>}
      </div>
      <ScoreRing score={p.score} tone={tone} win={win} />
    </header>

    <div className="ra-battery" aria-label={`Battery health ${p.healthNow}% now, ${p.healthAfterRefurb}% after refurb`}>
      <div className="ra-battery__bar">
        <span className="ra-battery__now" style={{ width: `${p.healthNow}%` }} />
        {p.replaceBattery && <span className="ra-battery__after" style={{ width: '100%' }} />}
      </div>
      <div className="ra-battery__legend">
        <span>Now {p.healthNow}%{p.healthSource === 'estimated' ? ' est.' : ''}</span>
        <span>After refurb {p.healthAfterRefurb}%</span>
      </div>
    </div>
    <p className={`ra-advice ${p.replaceBattery ? 'is-warn' : ''}`}>{p.refurbAdvice}</p>

    <dl className="ra-stats">
      <div><dt>Per charge</dt><dd>{p.dailyHoursAfterRefurb} h</dd></div>
      <div><dt>To 80% wear</dt><dd>{p.yearsTo80} yrs</dd></div>
      <div><dt>Updates left</dt><dd>{p.updateYearsLeft} yrs</dd></div>
    </dl>

    <ul className="ra-bars">
      {(Object.keys(METRIC_LABELS) as MetricKey[]).map((k) => (
        <li key={k}>
          <span>{METRIC_LABELS[k]}</span>
          <span className="ra-bars__track"><span style={{ width: `${p.scoreParts[k]}%` }} /></span>
          <span className="ra-bars__val">{p.scoreParts[k]}</span>
        </li>
      ))}
    </ul>
    {p.estimatedSpecs.length > 0 && (
      <p className="ra-est">Not yet confirmed by {p.brand}: {p.estimatedSpecs.map((k) => SPEC_LABELS[k] ?? k).join(', ')}</p>
    )}
  </article>
);

export const RefurbAdvisor: React.FC = () => {
  const [a, setA] = useState<Slot>({ id: 'iphone-18-pro-max', ageMonths: 3, batteryHealth: '' });
  const [b, setB] = useState<Slot>({ id: 'galaxy-s26-ultra', ageMonths: 9, batteryHealth: '' });
  const [usage, setUsage] = useState<Usage>('moderate');
  const [result, setResult] = useState<CompareResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const body = useMemo(
    () => ({
      a: { id: a.id, ageMonths: a.ageMonths, batteryHealth: a.batteryHealth === '' ? null : Number(a.batteryHealth) },
      b: { id: b.id, ageMonths: b.ageMonths, batteryHealth: b.batteryHealth === '' ? null : Number(b.batteryHealth) },
      usage,
    }),
    [a, b, usage]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setLoading(true);
      requestComparison(body, ctrl.signal)
        .then((r) => {
          setResult(r);
          setError(null);
        })
        .catch((err: Error) => {
          if (err.name !== 'AbortError') setError(err.message);
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false);
        });
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [body]);

  const swap = () => {
    setA(b);
    setB(a);
  };

  return (
    <section id="refurb-advisor" className="ra" aria-labelledby="ra-title">
      <div className="container">
        <header className="ra-intro">
          <p className="ra-eyebrow">Refurb battery advisor</p>
          <h2 id="ra-title">Which refurbished phone will last you longer?</h2>
          <p className="ra-lede">
            Pick two phones and tell us how old each one is. We estimate how worn the battery is,
            whether the refurbisher should replace it, and how each phone holds up after.
          </p>
        </header>

        <div className="ra-inputs">
          <PhonePicker tone="a" slot={a} otherId={b.id} onChange={setA} />
          <button type="button" className="ra-swap" onClick={swap} aria-label="Swap phone A and phone B">
            ⇄
          </button>
          <PhonePicker tone="b" slot={b} otherId={a.id} onChange={setB} />
        </div>

        <div className="ra-usage" role="radiogroup" aria-label="How do you use your phone?">
          <span className="ra-label">How do you use your phone?</span>
          <div className="ra-usage__opts">
            {USAGE_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={usage === o.value}
                className={`ra-chip ${usage === o.value ? 'is-on' : ''}`}
                onClick={() => setUsage(o.value)}
              >
                <strong>{o.label}</strong>
                <small>{o.hint}</small>
              </button>
            ))}
          </div>
        </div>

        {error && <p className="ra-error" role="alert">{error}</p>}

        {result && (
          <div className={`ra-results ${loading ? 'is-loading' : ''}`} aria-live="polite">
            <div className={`ra-verdict ra-verdict--${result.winner}`}>
              <p className="ra-verdict__eyebrow">Verdict</p>
              <p className="ra-verdict__headline">{result.headline}</p>
              {result.reasons.length > 0 && (
                <ul className="ra-verdict__reasons">
                  {result.reasons.map((r) => <li key={r}>{r}</li>)}
                </ul>
              )}
            </div>

            <div className="ra-summaries">
              <PhoneSummary p={result.a} tone="a" win={result.winner === 'a'} />
              <PhoneSummary p={result.b} tone="b" win={result.winner === 'b'} />
            </div>

            <div className="ra-diff">
              <h3>Every difference</h3>
              <table className="ra-table">
                <thead>
                  <tr>
                    <th scope="col">What</th>
                    <th scope="col" className="ra-th--a">{result.a.name}</th>
                    <th scope="col" className="ra-th--b">{result.b.name}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.differences.map((d) => (
                    <tr key={d.key}>
                      <th scope="row">
                        {d.label}
                        {d.note && <small>{d.note}</small>}
                      </th>
                      <td className={d.winner === 'a' ? 'is-better is-a' : ''}>
                        {d.a}
                        {d.winner === 'a' && <span className="sr-only"> (better)</span>}
                      </td>
                      <td className={d.winner === 'b' ? 'is-better is-b' : ''}>
                        {d.b}
                        {d.winner === 'b' && <span className="sr-only"> (better)</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <details className="ra-assumptions">
              <summary>How we work this out</summary>
              <ul>
                {result.assumptions.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </details>
          </div>
        )}
      </div>
    </section>
  );
};

export default RefurbAdvisor;
