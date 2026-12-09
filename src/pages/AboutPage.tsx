import React from 'react';
import { GRADE_BANDS } from '../lib/grade';

interface AboutPageProps {
  onNavigate: (path: string) => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ onNavigate }) => {
  return (
    <main id="main-content" className="container" style={{ paddingBlock: 'var(--space-7)', maxWidth: '52rem' }}>
      <h1>About and sources</h1>
      <p>
        This site compares two exact smartphone models for refurbished-phone buyers worldwide. It pairs each model's overall repairability grade with the practical requirements for replacing its battery. It never ranks phones or declares a winner.
      </p>

      <section aria-labelledby="method-heading" style={{ marginTop: 'var(--space-6)' }}>
        <h2 id="method-heading">Method and data rules</h2>
        <ul>
          <li>
            <strong>Single grading source:</strong> Overall repairability scores come from{' '}
            <a
              href="https://www.ifixit.com/repairability/smartphone-repairability-scores"
              target="_blank"
              rel="noopener noreferrer"
            >
              iFixit's smartphone repairability pages
            </a>
            . Scores are evaluated under{' '}
            <a
              href="https://www.ifixit.com/Wiki/Repairability_Scoring_Rubric_v1.6"
              target="_blank"
              rel="noopener noreferrer"
            >
              iFixit Repairability Scoring Rubric v1.6
            </a>
            .
          </li>
          <li>
            <strong>Provisional scores:</strong> Some models carry a provisional score on iFixit until official manuals and parts are published. See{' '}
            <a
              href="https://www.ifixit.com/Wiki/Provisional_Repairability_Scores"
              target="_blank"
              rel="noopener noreferrer"
            >
              iFixit's provisional scores explanation
            </a>
            .
          </li>
          <li>
            <strong>Manufacturer battery listings:</strong> A battery is marked "Listed by manufacturer" only when a verified manufacturer or authorized-store product page identifies a compatible battery for the model. Otherwise it is marked "Not yet verified" or "No listing found".
          </li>
          <li>
            <strong>Guide facts:</strong> Required tools, optional tools, and consumables are recorded as printed facts from iFixit's battery replacement guides. Step-by-step guide text is not copied; each row links directly to the iFixit guide.
          </li>
        </ul>
      </section>

      <section aria-labelledby="band-mapping-heading" style={{ marginTop: 'var(--space-6)' }}>
        <h2 id="band-mapping-heading">Band mapping (v1)</h2>
        <p>
          The five-band label on the bench rule is an editorial reading aid. It does not alter iFixit's score, which always appears beneath the band alongside the rubric version.
        </p>
        <table className="comparison-table" style={{ marginTop: 'var(--space-3)' }}>
          <thead>
            <tr>
              <th scope="col">iFixit score</th>
              <th scope="col">Band label</th>
            </tr>
          </thead>
          <tbody>
            {GRADE_BANDS.map((b) => (
              <tr key={b.band}>
                <td>
                  {b.min} to {b.max}
                </td>
                <td>
                  <strong>{b.band}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="glossary" aria-labelledby="glossary-heading" style={{ marginTop: 'var(--space-6)' }}>
        <h2 id="glossary-heading">Tool glossary</h2>
        <dl className="faq-list">
          <div className="faq-item">
            <dt>Common</dt>
            <dd>
              General-purpose tools sold in standard precision kits across brands (such as Phillips drivers, spudgers, opening picks, tweezers, and suction handles).
            </dd>
          </div>
          <div className="faq-item">
            <dt>Specialized</dt>
            <dd>
              Tools built for one manufacturer's fasteners that standard Phillips, flat, and Torx sets omit (such as a P2 pentalobe or tri-point Y000 driver).
            </dd>
          </div>
        </dl>
        <p style={{ marginTop: 'var(--space-3)', color: 'var(--text-secondary)' }}>
          The exact tool name always appears beside its label. A label says nothing about price or how hard a tool is to buy, and you may already own the tool. Heat tools and consumables (adhesive, isopropyl alcohol, cloths) are listed without a label.
        </p>
      </section>

      <section aria-labelledby="attribution-heading" style={{ marginTop: 'var(--space-6)' }}>
        <h2 id="attribution-heading">Attribution</h2>
        <p>
          Repairability scores, rubrics, and battery guide tool lists link to iFixit. Typefaces are self-hosted Fraunces, IBM Plex Sans, and IBM Plex Mono. All 3D phone models in the scroll story are procedural with no external 3D assets.
        </p>
        <p>
          <strong>Disclaimer:</strong> This site is not affiliated with iFixit, Apple, or Samsung.
        </p>
      </section>

      <p style={{ marginTop: 'var(--space-6)' }}>
        <a
          href="/"
          className="btn-primary"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onNavigate('/');
          }}
        >
          Back to comparison
        </a>
      </p>
    </main>
  );
};
