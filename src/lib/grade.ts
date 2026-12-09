import type { GradeInfo, PhoneRecord } from '../data/schema';

export type GradeBand = 'Low' | 'Limited' | 'Fair' | 'Good' | 'Very good';

export interface BandRange {
  band: GradeBand;
  min: number;
  max: number;
}

export const GRADE_BANDS: BandRange[] = [
  { band: 'Low', min: 0, max: 2 },
  { band: 'Limited', min: 3, max: 4 },
  { band: 'Fair', min: 5, max: 6 },
  { band: 'Good', min: 7, max: 8 },
  { band: 'Very good', min: 9, max: 10 },
];

export function mapScoreToBand(value: number): GradeBand {
  if (value <= 2) return 'Low';
  if (value <= 4) return 'Limited';
  if (value <= 6) return 'Fair';
  if (value <= 8) return 'Good';
  return 'Very good';
}

/**
 * Two phones may share one bench rule only if source, scale, and rubricVersion match,
 * and both have a published numeric grade.
 */
export function canShareBenchRule(a: GradeInfo, b: GradeInfo): boolean {
  if (a.value === null || b.value === null) return false;
  return (
    a.source === b.source &&
    a.scale === b.scale &&
    a.rubricVersion === b.rubricVersion
  );
}

/**
 * The site may state "same score" only when source, scale, rubricVersion, and value all match.
 */
export function hasSameScore(a: GradeInfo, b: GradeInfo): boolean {
  if (a.value === null || b.value === null) return false;
  return (
    canShareBenchRule(a, b) &&
    a.value === b.value
  );
}

export function formatEvidenceLine(grade: GradeInfo): string {
  if (grade.value === null) {
    return 'Overall grade unavailable';
  }
  return `${grade.source} ${grade.value}/10, rubric ${grade.rubricVersion}`;
}

export function getDistinctCatalogPair(
  phones: PhoneRecord[],
  idA?: string | null,
  idB?: string | null
): {
  phoneA: PhoneRecord;
  phoneB: PhoneRecord;
  hadInvalidId: boolean;
} {
  const defaultA = phones[0];
  const defaultB = phones[1] ?? phones[0];

  const foundA = idA ? phones.find((p) => p.id === idA) : undefined;
  const foundB = idB ? phones.find((p) => p.id === idB) : undefined;

  const hadInvalidId = Boolean((idA && !foundA) || (idB && !foundB) || (idA && idB && idA === idB));

  let phoneA = foundA ?? defaultA;
  let phoneB = foundB ?? defaultB;

  if (phoneA.id === phoneB.id) {
    phoneB = phones.find((p) => p.id !== phoneA.id) ?? defaultB;
  }

  return { phoneA, phoneB, hadInvalidId };
}
