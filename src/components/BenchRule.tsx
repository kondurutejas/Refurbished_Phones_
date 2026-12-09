import React from 'react';
import { GRADE_BANDS, mapScoreToBand } from '../lib/grade';
import type { GradeInfo } from '../data/schema';

export interface BenchRuleMarker {
  id: string;
  label: string;
  grade: GradeInfo;
  variant: 'primary' | 'secondary';
}

interface BenchRuleProps {
  markers: BenchRuleMarker[];
  ariaLabel: string;
}

/**
 * Horizontal 5-band "bench rule" graphic.
 * Provisional scores use a hollow marker and the word "Provisional".
 * Meaning never depends on color alone.
 */
export const BenchRule: React.FC<BenchRuleProps> = ({ markers, ariaLabel }) => {
  return (
    <div className="bench-rule" role="img" aria-label={ariaLabel}>
      <div className="bench-rule__segments" aria-hidden="true">
        {GRADE_BANDS.map((seg) => (
          <div key={seg.band} className="bench-rule__segment">
            <span className="bench-rule__seg-label">{seg.band}</span>
            <span className="bench-rule__seg-range">
              {seg.min}–{seg.max}
            </span>
          </div>
        ))}
      </div>

      <div className="bench-rule__track" aria-hidden="true">
        {markers.map((m) => {
          if (m.grade.value === null) return null;
          const pct = Math.max(2, Math.min(98, (m.grade.value / 10) * 100));
          const band = mapScoreToBand(m.grade.value);
          return (
            <div
              key={m.id}
              className={`bench-rule__marker ${
                m.grade.provisional
                  ? 'bench-rule__marker--hollow'
                  : 'bench-rule__marker--solid'
              } bench-rule__marker--${m.variant}`}
              style={{ left: `${pct}%` }}
              title={`${m.label}: ${band} (${m.grade.value}/10${
                m.grade.provisional ? ', Provisional' : ''
              })`}
            >
              <span className="bench-rule__pin" />
              <span className="bench-rule__tag">
                {m.label}: {m.grade.value}/10
                {m.grade.provisional ? ' (Provisional)' : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
