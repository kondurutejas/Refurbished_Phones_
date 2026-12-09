import React from 'react';
import type { PhoneRecord } from '../data/schema';
import { buildStoryBeats } from '../lib/storyBeats';

interface ScrollStoryFallbackProps {
  phones: PhoneRecord[];
  reason: 'reduced-motion' | 'no-webgl' | 'loading-fallback';
}

const BeatIllustration: React.FC<{ beatIndex: number }> = ({ beatIndex }) => {
  return (
    <svg
      className="story-static__illustration"
      viewBox="0 0 180 120"
      role="img"
      aria-hidden="true"
    >
      <rect
        x="10"
        y="10"
        width="160"
        height="100"
        rx="8"
        fill="var(--bg-surface-alt)"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
      />
      {beatIndex === 0 && (
        <g stroke="var(--accent-brass)" strokeWidth="1.5" fill="none">
          <rect x="65" y="18" width="50" height="84" rx="6" stroke="var(--text-primary)" />
          <path d="M72 30 L95 48 L82 65 L108 82" />
          <path d="M95 48 L110 38" />
          <path d="M82 65 L68 74" />
        </g>
      )}
      {beatIndex === 1 && (
        <g strokeWidth="1.5" fill="none">
          <rect x="30" y="24" width="38" height="72" rx="4" stroke="var(--text-muted)" />
          <rect x="72" y="34" width="36" height="52" rx="2" stroke="var(--accent-brass)" fill="var(--accent-brass-bg)" />
          <rect x="112" y="24" width="38" height="72" rx="4" stroke="var(--text-primary)" />
        </g>
      )}
      {beatIndex === 2 && (
        <g stroke="var(--accent-brass)" strokeWidth="2" fill="none">
          <line x1="45" y1="30" x2="45" y2="90" />
          <rect x="40" y="28" width="10" height="24" rx="2" fill="var(--bg-elevated)" />
          <line x1="90" y1="30" x2="90" y2="90" />
          <rect x="85" y="28" width="10" height="24" rx="2" fill="var(--bg-elevated)" />
          <line x1="135" y1="30" x2="135" y2="90" />
          <rect x="130" y="28" width="10" height="24" rx="2" fill="var(--bg-elevated)" />
        </g>
      )}
      {beatIndex === 3 && (
        <g strokeWidth="1.5" fill="none">
          <rect x="42" y="22" width="42" height="76" rx="6" stroke="var(--text-primary)" />
          <rect x="96" y="20" width="44" height="80" rx="3" stroke="var(--accent-brass)" />
        </g>
      )}
      {beatIndex === 4 && (
        <g stroke="var(--accent-brass)" strokeWidth="2" fill="none">
          <line x1="90" y1="26" x2="90" y2="86" />
          <polyline points="76,72 90,88 104,72" />
        </g>
      )}
    </svg>
  );
};

export const ScrollStoryFallback: React.FC<ScrollStoryFallbackProps> = ({
  phones,
  reason,
}) => {
  const beats = buildStoryBeats(phones);

  return (
    <section
      className="scroll-story-section story-static"
      aria-label="Battery repair overview"
      data-story-mode={reason}
    >
      <div className="container">
        <div className="story-skip-bar">
          <a href="#comparison-tool" className="story-skip-link">
            Skip to comparison tool
          </a>
        </div>

        <div className="story-static__grid" style={{ marginTop: 'var(--space-4)' }}>
          {beats.map((beat, idx) => (
            <article key={beat.id} className="story-static__beat">
              <BeatIllustration beatIndex={idx} />
              <div>
                <div className="story-beat-eyebrow">{beat.eyebrow}</div>
                {idx === 0 ? (
                  <h1>{beat.title}</h1>
                ) : (
                  <h2>{beat.title}</h2>
                )}
                <p style={{ color: 'var(--text-secondary)' }}>{beat.body}</p>
                {beat.driversByPhone && (
                  <ul className="story-driver-list">
                    {beat.driversByPhone.map((item) => (
                      <li key={item.model}>
                        <strong>{item.model}:</strong>{' '}
                        {item.drivers.map((d, i) => (
                          <React.Fragment key={d}>
                            {i > 0 && ', '}
                            <code className="mono-tool">{d}</code>
                          </React.Fragment>
                        ))}
                      </li>
                    ))}
                  </ul>
                )}
                {idx === beats.length - 1 && (
                  <p style={{ marginTop: 'var(--space-3)', marginBottom: 0 }}>
                    <a href="#comparison-tool" className="btn-primary">
                      Jump to comparison
                    </a>
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
