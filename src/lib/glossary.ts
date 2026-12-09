export type ToolGlossaryLabel = 'Common' | 'Specialized' | null;

const SPECIALIZED_PATTERNS = [
  /pentalobe/i,
  /p2\b/i,
  /tri-?point/i,
  /y000/i,
];

const HEAT_OR_UNLABELED_PATTERNS = [
  /hair dryer/i,
  /heat gun/i,
  /iopener/i,
  /hot plate/i,
];

const COMMON_PATTERNS = [
  /phillips/i,
  /spudger/i,
  /opening picks/i,
  /tweezers/i,
  /suction/i,
  /pipette/i,
  /plastic cards/i,
];

/**
 * Classifies a tool name according to the published glossary:
 * - Specialized: manufacturer-specific fasteners omitted from standard Phillips/flat/Torx kits.
 * - Common: general-purpose tools sold in standard precision kits across brands.
 * - null: heat tools and consumables are listed without a label.
 */
export function classifyTool(toolName: string, isConsumable = false): ToolGlossaryLabel {
  if (isConsumable) return null;
  if (HEAT_OR_UNLABELED_PATTERNS.some((re) => re.test(toolName))) {
    return null;
  }
  if (SPECIALIZED_PATTERNS.some((re) => re.test(toolName))) {
    return 'Specialized';
  }
  if (COMMON_PATTERNS.some((re) => re.test(toolName))) {
    return 'Common';
  }
  return 'Common';
}

export function isDriverTool(toolName: string): boolean {
  return /screwdriver|pentalobe|tri-?point|phillips|torx|y000|p2\b/i.test(toolName);
}
