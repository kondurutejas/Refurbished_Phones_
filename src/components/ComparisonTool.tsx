import React, { useState } from 'react';
import type { PhoneRecord } from '../data/schema';
import {
  canShareBenchRule,
  formatEvidenceLine,
  mapScoreToBand,
} from '../lib/grade';
import { generateTakeaway } from '../lib/takeaway';
import { BenchRule } from './BenchRule';
import { GlossaryLabel } from './GlossaryLabel';
import { PhoneSelector } from './PhoneSelector';

interface ComparisonToolProps {
  phones: PhoneRecord[];
  phoneA: PhoneRecord;
  phoneB: PhoneRecord;
  hadInvalidId: boolean;
  onSelectA: (id: string) => void;
  onSelectB: (id: string) => void;
  onResetDefault: () => void;
  onNavigate: (path: string) => void;
}

export const ComparisonTool: React.FC<ComparisonToolProps> = ({
  phones,
  phoneA,
  phoneB,
  hadInvalidId,
  onSelectA,
  onSelectB,
  onResetDefault,
  onNavigate,
}) => {
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?a=${encodeURIComponent(phoneA.id)}&b=${encodeURIComponent(phoneB.id)}`
      : `/?a=${phoneA.id}&b=${phoneB.id}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const takeawayLines = generateTakeaway(phoneA, phoneB);
  const shareRule = canShareBenchRule(phoneA.grade, phoneB.grade);

  const renderGradeCell = (phone: PhoneRecord, showRule: boolean) => {
    const { grade } = phone;
    if (grade.value === null) {
      return (
        <div className="grade-cell">
          <div className="grade-headline">Overall grade unavailable</div>
          <p className="grade-scope-tag">Model-level grade, not battery difficulty</p>
          <p className="cell-note">
            No published {grade.source} score is available for this model. Battery rows below remain visible.
          </p>
          <a href={grade.sourceUrl} target="_blank" rel="noopener noreferrer">
            View device page on {grade.source}
          </a>
        </div>
      );
    }

    const band = mapScoreToBand(grade.value);
    return (
      <div className="grade-cell">
        <div className="grade-headline">
          <span className="grade-band">{band}</span>
          {grade.provisional && (
            <span className="provisional-pill">Provisional</span>
          )}
        </div>

        {showRule && (
          <BenchRule
            markers={[
              {
                id: phone.id,
                label: phone.model.replace(/^(Apple|Samsung)\s+/, ''),
                grade,
                variant: 'primary',
              },
            ]}
            ariaLabel={`${phone.model} overall repairability: ${band}, ${grade.source} ${grade.value} out of 10, rubric ${grade.rubricVersion}${grade.provisional ? ', Provisional' : ''}`}
          />
        )}

        <div className="grade-evidence">
          <span>{formatEvidenceLine(grade)}</span>
          {' · '}
          <a
            href={grade.methodologyUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Rubric {grade.rubricVersion}
          </a>
          {' · '}
          <a href={grade.sourceUrl} target="_blank" rel="noopener noreferrer">
            Device source
          </a>
        </div>

        <div className="grade-tags">
          <span className="grade-scope-tag">
            Model-level grade, not battery difficulty
          </span>
        </div>

        {grade.provisional && grade.provisionalUrl && (
          <p className="cell-note">
            <a
              href={grade.provisionalUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              What provisional scores mean on iFixit
            </a>
          </p>
        )}

        {grade.history && (
          <p className="cell-note">
            Score history: {grade.history.note} (
            <a
              href={grade.history.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              iFixit update
            </a>
            )
          </p>
        )}
      </div>
    );
  };

  const renderBatteryCell = (phone: PhoneRecord) => {
    const { battery } = phone;
    if (battery.status === 'listed' && battery.listingUrl) {
      return (
        <div className="battery-cell">
          <div className="status-label status-label--listed">
            Listed by manufacturer
          </div>
          {battery.storeName && (
            <p className="cell-note">Store: {battery.storeName}</p>
          )}
          <p className="cell-note">{battery.evidence}</p>
          <a
            href={battery.listingUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            View battery listing
          </a>
        </div>
      );
    }

    if (battery.status === 'not_found') {
      return (
        <div className="battery-cell">
          <div className="status-label">No listing found</div>
          <p className="cell-note">
            Checked on {battery.lastChecked}.{' '}
            {battery.evidence}
          </p>
          <a
            href={battery.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            View source
          </a>
        </div>
      );
    }

    return (
      <div className="battery-cell">
        <div className="status-label">Not yet verified</div>
        <p className="cell-note">
          {battery.evidence} A compatible manufacturer listing could still exist.
        </p>
        <a href={battery.sourceUrl} target="_blank" rel="noopener noreferrer">
          View source
        </a>
      </div>
    );
  };

  const renderToolsCell = (phone: PhoneRecord) => {
    const { tools } = phone;
    return (
      <div className="tools-cell">
        {!tools.complete && (
          <p className="cell-note status-warning">
            Tool list incomplete or under review. Tool-difference summary omitted.
          </p>
        )}

        <div className="tool-group">
          <h4 className="tool-group__heading">Required tools</h4>
          <ul className="tool-list">
            {tools.required.map((tool) => (
              <li key={tool}>
                <GlossaryLabel toolName={tool} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>

        <div className="tool-group">
          <h4 className="tool-group__heading">Optional tools</h4>
          {tools.optional.length > 0 ? (
            <ul className="tool-list">
              {tools.optional.map((tool) => (
                <li key={tool}>
                  <GlossaryLabel toolName={tool} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="cell-note">None recorded in the guide.</p>
          )}
        </div>

        <div className="tool-group">
          <h4 className="tool-group__heading">Consumables</h4>
          <ul className="tool-list">
            {tools.consumables.map((item) => (
              <li key={item}>
                <GlossaryLabel
                  toolName={item}
                  isConsumable
                  onNavigate={onNavigate}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  };

  const renderGuideCell = (phone: PhoneRecord) => {
    const { tools } = phone;
    return (
      <div className="guide-cell">
        <p style={{ marginBottom: 'var(--space-2)' }}>
          Publisher: <strong>{tools.guidePublisher}</strong> (Guide #{tools.guideId})
        </p>
        {tools.guideLastUpdated && (
          <p className="cell-note">
            Guide last updated: {tools.guideLastUpdated}
          </p>
        )}
        <a href={tools.sourceUrl} target="_blank" rel="noopener noreferrer">
          Open {tools.guidePublisher} battery guide
        </a>
      </div>
    );
  };

  const renderCheckedCell = (phone: PhoneRecord) => (
    <div className="checked-cell">
      <ul className="checked-list">
        <li>Overall grade: {phone.grade.lastChecked}</li>
        <li>Battery listing: {phone.battery.lastChecked}</li>
        <li>Battery tools & guide: {phone.tools.lastChecked}</li>
      </ul>
    </div>
  );

  const rows: Array<{
    key: string;
    question: string;
    render: (phone: PhoneRecord, isSecond?: boolean) => React.ReactNode;
  }> = [
    {
      key: 'grade',
      question: 'Overall repairability',
      render: (phone) => renderGradeCell(phone, !shareRule),
    },
    {
      key: 'battery',
      question: 'Manufacturer battery listing',
      render: (phone) => renderBatteryCell(phone),
    },
    {
      key: 'tools',
      question: 'Required battery tools',
      render: (phone) => renderToolsCell(phone),
    },
    {
      key: 'guide',
      question: 'Repair guide',
      render: (phone) => renderGuideCell(phone),
    },
    {
      key: 'checked',
      question: 'Sources last checked',
      render: (phone) => renderCheckedCell(phone),
    },
  ];

  return (
    <section
      id="comparison-tool"
      className="comparison-section container"
      aria-labelledby="comparison-heading"
    >
      <div className="comparison-header">
        <div>
          <h2 id="comparison-heading">Side-by-side comparison</h2>
          <p className="comparison-subtitle">
            Coverage: <strong>All countries</strong> · Grading source:{' '}
            <strong>iFixit</strong>
          </p>
        </div>
        <div className="share-controls">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleCopyLink}
          >
            {copied ? 'Link copied' : 'Copy comparison link'}
          </button>
        </div>
      </div>

      {hadInvalidId && (
        <div className="recovery-banner" role="alert">
          <p style={{ margin: 0 }}>
            One or both phone identifiers in the URL were invalid or identical. Showing a valid pair instead.
          </p>
          <button
            type="button"
            className="btn-secondary"
            onClick={onResetDefault}
          >
            Reset to default pair
          </button>
        </div>
      )}

      <div className="selectors-grid">
        <PhoneSelector
          id="phone-select-a"
          label="First phone"
          phones={phones}
          selectedId={phoneA.id}
          excludedId={phoneB.id}
          onSelect={onSelectA}
        />
        <PhoneSelector
          id="phone-select-b"
          label="Second phone"
          phones={phones}
          selectedId={phoneB.id}
          excludedId={phoneA.id}
          onSelect={onSelectB}
        />
      </div>

      <div className="takeaway-box" aria-live="polite">
        <h3 className="takeaway-box__title">Key factual differences</h3>
        {takeawayLines.map((line, i) => (
          <p key={i} className="takeaway-box__line">
            {line}
          </p>
        ))}
      </div>

      <p className="scope-explanation">
        <strong>Scope note:</strong> The overall grade covers the whole phone under iFixit's scoring rubric. The battery rows below cover one specific repair: replacing the battery.
      </p>

      {shareRule && phoneA.grade.value !== null && phoneB.grade.value !== null && (
        <div className="shared-bench-rule-box">
          <div className="shared-bench-rule-box__label">
            Shared bench rule ({phoneA.grade.source}, {phoneA.grade.scale}, rubric {phoneA.grade.rubricVersion})
          </div>
          <BenchRule
            markers={[
              {
                id: phoneA.id,
                label: phoneA.model.replace(/^(Apple|Samsung)\s+/, ''),
                grade: phoneA.grade,
                variant: 'primary',
              },
              {
                id: phoneB.id,
                label: phoneB.model.replace(/^(Apple|Samsung)\s+/, ''),
                grade: phoneB.grade,
                variant: 'secondary',
              },
            ]}
            ariaLabel={`Shared bench rule comparing ${phoneA.model} (${phoneA.grade.value}/10) and ${phoneB.model} (${phoneB.grade.value}/10) under ${phoneA.grade.source} rubric ${phoneA.grade.rubricVersion}`}
          />
        </div>
      )}

      {/* Desktop semantic table */}
      <div className="comparison-table-wrap">
        <table className="comparison-table">
          <caption className="sr-only">
            Comparison of {phoneA.model} and {phoneB.model}
          </caption>
          <thead>
            <tr>
              <th scope="col">Question</th>
              <th scope="col">
                {phoneA.model}
                <span className="th-variant">{phoneA.variant}</span>
              </th>
              <th scope="col">
                {phoneB.model}
                <span className="th-variant">{phoneB.variant}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.question}</th>
                <td>{row.render(phoneA)}</td>
                <td>{row.render(phoneB, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile question-first layout: each question heading followed immediately by both phones' answers */}
      <div className="comparison-mobile-list">
        {rows.map((row) => (
          <article key={row.key} className="mobile-question-block">
            <h3 className="mobile-question-block__title">{row.question}</h3>
            <div className="mobile-question-block__answers">
              <div className="mobile-answer-card">
                <div className="mobile-answer-card__phone">
                  {phoneA.model}{' '}
                  <span className="th-variant">({phoneA.variant})</span>
                </div>
                {row.render(phoneA)}
              </div>
              <div className="mobile-answer-card">
                <div className="mobile-answer-card__phone">
                  {phoneB.model}{' '}
                  <span className="th-variant">({phoneB.variant})</span>
                </div>
                {row.render(phoneB, true)}
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* FAQ section */}
      <section className="faq-section" aria-labelledby="faq-heading">
        <h2 id="faq-heading">Frequently asked questions</h2>
        <dl className="faq-list">
          <div className="faq-item">
            <dt>Does a higher overall grade mean easier battery replacement?</dt>
            <dd>
              No. The overall grade summarizes repairability across the whole phone under iFixit's scoring rubric. Battery replacement depends on the specific fasteners, adhesives, and parts availability for that one repair.
            </dd>
          </div>
          <div className="faq-item">
            <dt>Does "Listed by manufacturer" mean the battery is in stock?</dt>
            <dd>
              No. A verified listing confirms that a manufacturer or authorized-store product page identifies a compatible battery for the selected model. Stock and pricing can change at any time.
            </dd>
          </div>
          <div className="faq-item">
            <dt>What does "Specialized" mean for a tool?</dt>
            <dd>
              "Specialized" marks tools built for one manufacturer's fasteners that standard Phillips, flat, and Torx kits omit, such as a P2 pentalobe or tri-point Y000 driver. It says nothing about price or availability, and you may already own the tool.
            </dd>
          </div>
        </dl>
      </section>
    </section>
  );
};
