/**
 * Refurb battery engine.
 *
 * Pure functions shared by the API (functions/api/compare.ts and the Vite dev
 * middleware) and the unit tests. Given two phones, how old each one is and
 * how hard the buyer uses a phone, it estimates battery wear, what a refurb
 * should do about the battery, the battery life after refurbishing, and
 * scores the two phones against each other.
 *
 * Every number here is an estimate from published specs plus a simple wear
 * model; the response says so and lists which spec fields are themselves
 * estimates.
 */
import specsJson from '../data/refurbSpecs.json';

export type Usage = 'light' | 'moderate' | 'heavy';
export type SwapDifficulty = 'easy' | 'moderate' | 'hard';

export interface RefurbSpec {
  id: string;
  brand: string;
  name: string;
  released: string; // YYYY-MM
  batteryMah: number;
  ratedVideoHours: number;
  ratedCyclesTo80: number;
  wiredChargingW: number;
  updatesUntil: number; // last calendar year of OS / security updates
  batterySwap: SwapDifficulty;
  finish: string;
  estimated: string[];
}

export const REFURB_SPECS: RefurbSpec[] = specsJson as RefurbSpec[];

export interface PhoneInput {
  id: string;
  /** Months the phone has been in use. */
  ageMonths: number;
  /** Battery health % shown by the seller or the phone, if known. */
  batteryHealth?: number | null;
}

export interface CompareRequest {
  a: PhoneInput;
  b: PhoneInput;
  usage?: Usage;
}

export interface PhoneResult {
  id: string;
  name: string;
  brand: string;
  finish: string;
  ageMonths: number;
  maxAgeMonths: number;
  estimatedCycles: number;
  healthNow: number;
  healthSource: 'reported' | 'estimated';
  replaceBattery: boolean;
  refurbAdvice: string;
  healthAfterRefurb: number;
  dailyHoursAfterRefurb: number;
  yearsTo80: number;
  updateYearsLeft: number;
  chargingW: number;
  batterySwap: SwapDifficulty;
  score: number;
  scoreParts: Record<MetricKey, number>;
  estimatedSpecs: string[];
}

export type MetricKey = 'runtime' | 'longevity' | 'updates' | 'health' | 'service';

export interface Difference {
  key: string;
  label: string;
  a: string;
  b: string;
  winner: 'a' | 'b' | 'tie';
  note?: string;
}

export interface CompareResponse {
  usage: Usage;
  a: PhoneResult;
  b: PhoneResult;
  winner: 'a' | 'b' | 'tie';
  margin: number;
  headline: string;
  reasons: string[];
  differences: Difference[];
  assumptions: string[];
}

export class CompareInputError extends Error {
  override name = 'CompareInputError';
}

/** Full charge cycles per day for each usage profile. */
export const CYCLES_PER_DAY: Record<Usage, number> = {
  light: 0.6,
  moderate: 1,
  heavy: 1.4,
};

/** Share of a "video playback" rating a buyer gets in mixed real-world use. */
const REAL_WORLD_FACTOR: Record<Usage, number> = {
  light: 0.6,
  moderate: 0.45,
  heavy: 0.33,
};

/** Below this health a refurbisher should fit a new battery. */
export const REPLACE_BELOW = 85;

const WEIGHTS: Record<MetricKey, number> = {
  runtime: 0.3,
  longevity: 0.2,
  updates: 0.25,
  health: 0.15,
  service: 0.1,
};

const SWAP_POINTS: Record<SwapDifficulty, number> = { easy: 100, moderate: 70, hard: 40 };

const round1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function findSpec(id: string): RefurbSpec | undefined {
  return REFURB_SPECS.find((s) => s.id === id);
}

function monthsSinceRelease(released: string, now: Date): number {
  const [y, m] = released.split('-').map(Number);
  return Math.max(0, (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m));
}

/**
 * Lithium-ion wear: ~20% capacity lost over the rated cycle count, faster
 * once past it, plus ~1.5% a year of calendar ageing.
 */
export function estimateHealth(cycles: number, ratedCycles: number, years: number): number {
  const ratio = cycles / ratedCycles;
  const cycleLoss = ratio <= 1 ? 20 * ratio : 20 + 30 * (ratio - 1);
  return clamp(100 - cycleLoss - 1.5 * years, 50, 100);
}

function analysePhone(input: PhoneInput, usage: Usage, now: Date): Omit<PhoneResult, 'score' | 'scoreParts'> {
  const spec = findSpec(input.id);
  if (!spec) throw new CompareInputError(`Unknown phone id "${input.id}"`);

  const maxAgeMonths = monthsSinceRelease(spec.released, now);
  if (!Number.isFinite(input.ageMonths) || input.ageMonths < 0) {
    throw new CompareInputError(`Age for ${spec.name} must be 0 or more months`);
  }
  const ageMonths = Math.min(Math.round(input.ageMonths), maxAgeMonths);
  const years = ageMonths / 12;
  const cyclesPerDay = CYCLES_PER_DAY[usage];
  const estimatedCycles = Math.round(ageMonths * 30.4 * cyclesPerDay);

  const reported =
    input.batteryHealth !== undefined && input.batteryHealth !== null && Number.isFinite(input.batteryHealth)
      ? clamp(input.batteryHealth, 40, 100)
      : null;
  const healthNow = round1(reported ?? estimateHealth(estimatedCycles, spec.ratedCyclesTo80, years));
  const replaceBattery = healthNow < REPLACE_BELOW;
  const healthAfterRefurb = replaceBattery ? 100 : healthNow;

  const refurbAdvice = replaceBattery
    ? `Battery at ${healthNow}% — insist on a new battery as part of the refurb.`
    : healthNow >= 95
      ? `Battery at ${healthNow}% — nearly new, no replacement needed.`
      : `Battery at ${healthNow}% — fine to keep; plan a swap in ~${round1(
          ((healthNow - 80) / 20) * spec.ratedCyclesTo80 / (cyclesPerDay * 365)
        )} years.`;

  const dailyHoursAfterRefurb = round1(
    spec.ratedVideoHours * REAL_WORLD_FACTOR[usage] * (healthAfterRefurb / 100)
  );
  const cyclesLeftTo80 = Math.max(0, ((healthAfterRefurb - 80) / 20) * spec.ratedCyclesTo80);
  const yearsTo80 = round1(cyclesLeftTo80 / (cyclesPerDay * 365));
  const updateYearsLeft = round1(
    Math.max(0, spec.updatesUntil + 1 - (now.getFullYear() + now.getMonth() / 12))
  );

  return {
    id: spec.id,
    name: spec.name,
    brand: spec.brand,
    finish: spec.finish,
    ageMonths,
    maxAgeMonths,
    estimatedCycles,
    healthNow,
    healthSource: reported === null ? 'estimated' : 'reported',
    replaceBattery,
    refurbAdvice,
    healthAfterRefurb,
    dailyHoursAfterRefurb,
    yearsTo80,
    updateYearsLeft,
    chargingW: spec.wiredChargingW,
    batterySwap: spec.batterySwap,
    estimatedSpecs: spec.estimated,
  };
}

function scorePhone(p: Omit<PhoneResult, 'score' | 'scoreParts'>): Pick<PhoneResult, 'score' | 'scoreParts'> {
  const parts: Record<MetricKey, number> = {
    runtime: clamp((p.dailyHoursAfterRefurb / 18) * 100, 0, 100),
    longevity: clamp((p.yearsTo80 / 5) * 100, 0, 100),
    updates: clamp((p.updateYearsLeft / 7) * 100, 0, 100),
    // A kept battery that is still good is worth less than a fresh one.
    health: p.healthAfterRefurb,
    service: SWAP_POINTS[p.batterySwap] * 0.7 + clamp(p.chargingW / 60, 0, 1) * 30,
  };
  const score = (Object.keys(WEIGHTS) as MetricKey[]).reduce((sum, k) => sum + parts[k] * WEIGHTS[k], 0);
  const rounded = Object.fromEntries(
    Object.entries(parts).map(([k, v]) => [k, Math.round(v)])
  ) as Record<MetricKey, number>;
  return { score: Math.round(score), scoreParts: rounded };
}

function pick(a: number, b: number, higherIsBetter = true, tolerance = 0): 'a' | 'b' | 'tie' {
  if (Math.abs(a - b) <= tolerance) return 'tie';
  return (a > b) === higherIsBetter ? 'a' : 'b';
}

const usageLabel: Record<Usage, string> = {
  light: 'light use',
  moderate: 'everyday use',
  heavy: 'heavy use',
};

export function compareRefurb(req: CompareRequest, now: Date = new Date()): CompareResponse {
  if (!req?.a?.id || !req?.b?.id) throw new CompareInputError('Choose two phones');
  if (req.a.id === req.b.id) throw new CompareInputError('Choose two different phones');
  const usage: Usage = req.usage && req.usage in CYCLES_PER_DAY ? req.usage : 'moderate';

  const baseA = analysePhone(req.a, usage, now);
  const baseB = analysePhone(req.b, usage, now);
  const a: PhoneResult = { ...baseA, ...scorePhone(baseA) };
  const b: PhoneResult = { ...baseB, ...scorePhone(baseB) };

  const differences: Difference[] = [
    {
      key: 'healthNow',
      label: 'Battery health today',
      a: `${a.healthNow}%${a.healthSource === 'estimated' ? ' (est.)' : ''}`,
      b: `${b.healthNow}%${b.healthSource === 'estimated' ? ' (est.)' : ''}`,
      winner: pick(a.healthNow, b.healthNow, true, 0.5),
    },
    {
      key: 'refurb',
      label: 'Refurb battery step',
      a: a.replaceBattery ? 'Replace battery' : 'Keep battery',
      b: b.replaceBattery ? 'Replace battery' : 'Keep battery',
      winner: 'tie',
      note: `Batteries under ${REPLACE_BELOW}% should be replaced by the refurbisher.`,
    },
    {
      key: 'healthAfter',
      label: 'Health after refurb',
      a: `${a.healthAfterRefurb}%`,
      b: `${b.healthAfterRefurb}%`,
      winner: pick(a.healthAfterRefurb, b.healthAfterRefurb, true, 0.5),
    },
    {
      key: 'runtime',
      label: `Battery life per charge (${usageLabel[usage]})`,
      a: `${a.dailyHoursAfterRefurb} h`,
      b: `${b.dailyHoursAfterRefurb} h`,
      winner: pick(a.dailyHoursAfterRefurb, b.dailyHoursAfterRefurb, true, 0.3),
    },
    {
      key: 'yearsTo80',
      label: 'Years until battery wears to 80%',
      a: `${a.yearsTo80} yrs`,
      b: `${b.yearsTo80} yrs`,
      winner: pick(a.yearsTo80, b.yearsTo80, true, 0.1),
    },
    {
      key: 'updates',
      label: 'Software updates left',
      a: `${a.updateYearsLeft} yrs`,
      b: `${b.updateYearsLeft} yrs`,
      winner: pick(a.updateYearsLeft, b.updateYearsLeft, true, 0.2),
    },
    {
      key: 'cycles',
      label: 'Charge cycles so far',
      a: `~${a.estimatedCycles}`,
      b: `~${b.estimatedCycles}`,
      winner: pick(a.estimatedCycles, b.estimatedCycles, false, 20),
    },
    {
      key: 'charging',
      label: 'Wired charging',
      a: `${a.chargingW} W`,
      b: `${b.chargingW} W`,
      winner: pick(a.chargingW, b.chargingW, true, 2),
    },
    {
      key: 'swap',
      label: 'Next battery swap',
      a: a.batterySwap,
      b: b.batterySwap,
      winner: pick(SWAP_POINTS[a.batterySwap], SWAP_POINTS[b.batterySwap]),
    },
  ];

  const winner = pick(a.score, b.score, true, 1);
  const margin = Math.abs(a.score - b.score);
  const best = winner === 'b' ? b : a;
  const other = winner === 'b' ? a : b;
  const bestKey = winner === 'b' ? 'b' : 'a';

  const reasons = differences
    .filter((d) => d.winner === bestKey && d.key !== 'refurb')
    .slice(0, 4)
    .map((d) => `${d.label}: ${bestKey === 'a' ? d.a : d.b} vs ${bestKey === 'a' ? d.b : d.a}`);

  const headline =
    winner === 'tie'
      ? `${a.name} and ${b.name} come out even for ${usageLabel[usage]} — pick on price.`
      : `${best.name} is the better refurb buy for ${usageLabel[usage]} (${best.score} vs ${other.score}).`;

  return {
    usage,
    a,
    b,
    winner,
    margin,
    headline,
    reasons,
    differences,
    assumptions: [
      `${CYCLES_PER_DAY[usage]} full charge cycles a day for ${usageLabel[usage]}.`,
      'Wear model: ~20% capacity lost over the maker\'s rated cycle count, plus ~1.5% a year of ageing.',
      `Batteries under ${REPLACE_BELOW}% are assumed to be replaced during the refurb.`,
      'Battery life is scaled from the maker\'s video-playback rating; real results vary.',
      'Specs marked "est." are not yet confirmed by the maker.',
    ],
  };
}

/** Validate an untrusted JSON body and run the comparison. */
export function handleCompareBody(body: unknown, now?: Date): CompareResponse {
  if (!body || typeof body !== 'object') throw new CompareInputError('Body must be a JSON object');
  const raw = body as Record<string, unknown>;
  const readPhone = (v: unknown, label: string): PhoneInput => {
    if (!v || typeof v !== 'object') throw new CompareInputError(`Missing phone ${label}`);
    const p = v as Record<string, unknown>;
    const health = p.batteryHealth;
    return {
      id: String(p.id ?? ''),
      ageMonths: Number(p.ageMonths ?? 0),
      batteryHealth: health === null || health === undefined || health === '' ? null : Number(health),
    };
  };
  return compareRefurb(
    { a: readPhone(raw.a, 'A'), b: readPhone(raw.b, 'B'), usage: raw.usage as Usage },
    now
  );
}
