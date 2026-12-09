import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import phonesData from '../../src/data/phones.json';
import { CatalogSchema, type PhoneRecord } from '../../src/data/schema';
import {
  canShareBenchRule,
  getDistinctCatalogPair,
  hasSameScore,
  mapScoreToBand,
} from '../../src/lib/grade';
import { generateTakeaway } from '../../src/lib/takeaway';
import { ComparisonTool } from '../../src/components/ComparisonTool';

const realCatalog: PhoneRecord[] = CatalogSchema.parse(phonesData);

// Synthetic FICTIONAL fixtures (used in tests only; never in shipped bundle)
const FICTIONAL_SAME_GRADE_A: PhoneRecord = {
  ...realCatalog[0],
  id: 'fictional-phone-a',
  model: 'FICTIONAL Phone A',
  variant: 'FICTIONAL Standard',
  grade: {
    ...realCatalog[0].grade,
    value: 6,
    rubricVersion: 'v1.6',
    provisional: false,
  },
};

const FICTIONAL_SAME_GRADE_B: PhoneRecord = {
  ...realCatalog[1],
  id: 'fictional-phone-b',
  model: 'FICTIONAL Phone B',
  variant: 'FICTIONAL Pro',
  grade: {
    ...realCatalog[1].grade,
    value: 6,
    rubricVersion: 'v1.6',
    provisional: false,
  },
};

const FICTIONAL_RUBRIC_MISMATCH: PhoneRecord = {
  ...FICTIONAL_SAME_GRADE_B,
  id: 'fictional-phone-rubric-v2',
  model: 'FICTIONAL Phone Rubric v2',
  grade: {
    ...FICTIONAL_SAME_GRADE_B.grade,
    rubricVersion: 'v2.0',
  },
};

const FICTIONAL_MISSING_GRADE: PhoneRecord = {
  ...realCatalog[0],
  id: 'fictional-missing-grade',
  model: 'FICTIONAL Missing Grade',
  grade: {
    ...realCatalog[0].grade,
    value: null,
  },
};

const FICTIONAL_INCOMPLETE_TOOLS: PhoneRecord = {
  ...realCatalog[1],
  id: 'fictional-incomplete-tools',
  model: 'FICTIONAL Incomplete Tools',
  tools: {
    ...realCatalog[1].tools,
    complete: false,
  },
};

describe('Band mapping boundaries', () => {
  it('maps 0-10 scores to the exact five bands', () => {
    expect(mapScoreToBand(0)).toBe('Low');
    expect(mapScoreToBand(2)).toBe('Low');
    expect(mapScoreToBand(3)).toBe('Limited');
    expect(mapScoreToBand(4)).toBe('Limited');
    expect(mapScoreToBand(5)).toBe('Fair');
    expect(mapScoreToBand(6)).toBe('Fair');
    expect(mapScoreToBand(7)).toBe('Good');
    expect(mapScoreToBand(8)).toBe('Good');
    expect(mapScoreToBand(9)).toBe('Very good');
    expect(mapScoreToBand(10)).toBe('Very good');
  });
});

describe('Same-score and shared bench rule logic', () => {
  it('returns true only when source, scale, rubricVersion, and value all match', () => {
    expect(hasSameScore(FICTIONAL_SAME_GRADE_A.grade, FICTIONAL_SAME_GRADE_B.grade)).toBe(true);
    expect(hasSameScore(FICTIONAL_SAME_GRADE_A.grade, FICTIONAL_RUBRIC_MISMATCH.grade)).toBe(false);
    expect(hasSameScore(realCatalog[0].grade, realCatalog[1].grade)).toBe(false);
    expect(hasSameScore(FICTIONAL_MISSING_GRADE.grade, realCatalog[1].grade)).toBe(false);
  });

  it('allows shared bench rule only when source, scale, and rubricVersion match', () => {
    expect(canShareBenchRule(realCatalog[0].grade, realCatalog[1].grade)).toBe(true);
    expect(canShareBenchRule(FICTIONAL_SAME_GRADE_A.grade, FICTIONAL_RUBRIC_MISMATCH.grade)).toBe(false);
    expect(canShareBenchRule(FICTIONAL_MISSING_GRADE.grade, realCatalog[1].grade)).toBe(false);
  });
});

describe('URL restore, invalid-id recovery, and no self-comparison', () => {
  it('restores valid distinct IDs and flags invalid or identical IDs', () => {
    const valid = getDistinctCatalogPair(
      realCatalog,
      'samsung-galaxy-s23-ultra-us',
      'apple-iphone-15-us'
    );
    expect(valid.hadInvalidId).toBe(false);
    expect(valid.phoneA.id).toBe('samsung-galaxy-s23-ultra-us');
    expect(valid.phoneB.id).toBe('apple-iphone-15-us');

    const invalid = getDistinctCatalogPair(realCatalog, 'nonexistent-id', 'apple-iphone-15-us');
    expect(invalid.hadInvalidId).toBe(true);
    expect(invalid.phoneA.id).not.toBe(invalid.phoneB.id);

    const identical = getDistinctCatalogPair(realCatalog, 'apple-iphone-15-us', 'apple-iphone-15-us');
    expect(identical.hadInvalidId).toBe(true);
    expect(identical.phoneA.id).not.toBe(identical.phoneB.id);
  });
});

describe('Takeaway generation and tool-summary suppression', () => {
  it('generates factual tool difference and different-direction note for default pair', () => {
    const lines = generateTakeaway(realCatalog[0], realCatalog[1]);
    expect(lines[0]).toContain('P2 Pentalobe Screwdriver iPhone');
    expect(lines[0]).toContain('Tri-point Y000 Screwdriver');
    expect(lines[0]).toContain('Phillips #00 Screwdriver');
    expect(lines[1]).toContain('point in different directions');
  });

  it('suppresses tool claims when complete is false', () => {
    const lines = generateTakeaway(realCatalog[0], FICTIONAL_INCOMPLETE_TOOLS);
    expect(lines[0]).toContain('incomplete');
    expect(lines.join(' ')).not.toContain('P2 Pentalobe');
  });
});

describe('ComparisonTool rendering', () => {
  it('renders provisional wording, unverified battery wording, and missing grade status', () => {
    const { rerender } = render(
      <ComparisonTool
        phones={realCatalog}
        phoneA={realCatalog[0]}
        phoneB={realCatalog[1]}
        hadInvalidId={false}
        onSelectA={() => {}}
        onSelectB={() => {}}
        onResetDefault={() => {}}
        onNavigate={() => {}}
      />
    );

    expect(screen.getAllByText(/Provisional/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Not yet verified/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/listing could still exist/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Available now/i)).toBeNull();

    rerender(
      <ComparisonTool
        phones={[FICTIONAL_MISSING_GRADE, realCatalog[1]]}
        phoneA={FICTIONAL_MISSING_GRADE}
        phoneB={realCatalog[1]}
        hadInvalidId={true}
        onSelectA={() => {}}
        onSelectB={() => {}}
        onResetDefault={() => {}}
        onNavigate={() => {}}
      />
    );

    expect(screen.getAllByText(/Overall grade unavailable/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
