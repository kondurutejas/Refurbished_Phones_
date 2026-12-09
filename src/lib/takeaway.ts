import type { PhoneRecord } from '../data/schema';
import { classifyTool, isDriverTool } from './glossary';
import { canShareBenchRule, hasSameScore } from './grade';

function formatListWithAnd(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and a ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and a ${items[items.length - 1]}`;
}

function getShortModelName(phone: PhoneRecord): string {
  return phone.model
    .replace(/^Apple\s+/i, '')
    .replace(/^Samsung\s+/i, '');
}

/**
 * Generates a factual takeaway from verified fields only.
 * Never hard-coded, never recommends or declares a winner.
 * Tool difference is stated only when both tool lists have complete === true.
 */
export function generateTakeaway(phoneA: PhoneRecord, phoneB: PhoneRecord): string[] {
  const lines: string[] = [];

  const driversA = phoneA.tools.required.filter(isDriverTool);
  const driversB = phoneB.tools.required.filter(isDriverTool);

  const bothToolsComplete = phoneA.tools.complete && phoneB.tools.complete;

  if (bothToolsComplete && (driversA.length > 0 || driversB.length > 0)) {
    const nameA = getShortModelName(phoneA);
    const nameB = getShortModelName(phoneB);

    const partA =
      driversA.length > 0
        ? `The ${nameA} guide lists a ${formatListWithAnd(driversA)}.`
        : `The ${nameA} guide lists no driver tools.`;
    const partB =
      driversB.length > 0
        ? `The ${nameB} guide lists a ${formatListWithAnd(driversB)}.`
        : `The ${nameB} guide lists no driver tools.`;

    lines.push(`${partA} ${partB}`);
  } else if (!bothToolsComplete) {
    lines.push(
      'One or both battery tool lists are incomplete, so a tool-by-tool difference is omitted.'
    );
  }

  // Second line: check if model-level grades differ under the same rubric
  // and whether overall grade and specialized battery tools point in different directions.
  if (
    bothToolsComplete &&
    phoneA.grade.value !== null &&
    phoneB.grade.value !== null &&
    canShareBenchRule(phoneA.grade, phoneB.grade) &&
    !hasSameScore(phoneA.grade, phoneB.grade)
  ) {
    const specializedCountA = driversA.filter(
      (d) => classifyTool(d) === 'Specialized'
    ).length;
    const specializedCountB = driversB.filter(
      (d) => classifyTool(d) === 'Specialized'
    ).length;

    const aHigherGradeMoreSpecialized =
      phoneA.grade.value > phoneB.grade.value && specializedCountA > specializedCountB;
    const bHigherGradeMoreSpecialized =
      phoneB.grade.value > phoneA.grade.value && specializedCountB > specializedCountA;

    if (aHigherGradeMoreSpecialized || bHigherGradeMoreSpecialized) {
      lines.push(
        `Model-level scores differ under rubric ${phoneA.grade.rubricVersion}, and the overall grade and battery driver requirements point in different directions.`
      );
    } else {
      lines.push(
        `Model-level scores differ under rubric ${phoneA.grade.rubricVersion}.`
      );
    }
  } else if (
    phoneA.grade.value !== null &&
    phoneB.grade.value !== null &&
    hasSameScore(phoneA.grade, phoneB.grade)
  ) {
    lines.push(
      `Both models have the same score (${phoneA.grade.value}/10) under ${phoneA.grade.source} rubric ${phoneA.grade.rubricVersion}.`
    );
  }

  // Battery listing factual note if one is listed and the other is not
  if (phoneA.battery.status === 'listed' && phoneB.battery.status !== 'listed') {
    lines.push(
      `${getShortModelName(phoneA)} has a verified battery listing; ${getShortModelName(phoneB)} is ${phoneB.battery.status === 'not_found' ? 'not listed' : 'not yet verified'}.`
    );
  } else if (phoneB.battery.status === 'listed' && phoneA.battery.status !== 'listed') {
    lines.push(
      `${getShortModelName(phoneB)} has a verified battery listing; ${getShortModelName(phoneA)} is ${phoneA.battery.status === 'not_found' ? 'not listed' : 'not yet verified'}.`
    );
  }

  return lines;
}
