import { describe, expect, it } from 'vitest';
import { CompareInputError, compareRefurb, estimateHealth, handleCompareBody } from '../../src/lib/refurbEngine';

const NOW = new Date('2026-12-11');

describe('refurb engine', () => {
  it('estimates ~80% health at the rated cycle count (before calendar ageing)', () => {
    expect(estimateHealth(1000, 1000, 0)).toBe(80);
    expect(estimateHealth(0, 1000, 0)).toBe(100);
  });

  it('prefers a nearly new phone over an older one of similar class', () => {
    const r = compareRefurb(
      { a: { id: 'iphone-18-pro-max', ageMonths: 3 }, b: { id: 'galaxy-s26-ultra', ageMonths: 10 } },
      NOW
    );
    expect(r.winner).toBe('a');
    expect(r.differences.length).toBeGreaterThan(5);
  });

  it('assumes a worn battery is replaced during refurb', () => {
    const r = compareRefurb(
      { a: { id: 'iphone-15', ageMonths: 36 }, b: { id: 'galaxy-s23-ultra', ageMonths: 12, batteryHealth: 90 } },
      NOW
    );
    expect(r.a.replaceBattery).toBe(true);
    expect(r.a.healthAfterRefurb).toBe(100);
    expect(r.b.healthSource).toBe('reported');
    expect(r.b.replaceBattery).toBe(false);
  });

  it('caps age at the time since release', () => {
    const r = compareRefurb({ a: { id: 'iphone-18-pro-max', ageMonths: 99 }, b: { id: 'iphone-15', ageMonths: 1 } }, NOW);
    expect(r.a.ageMonths).toBe(3);
  });

  it('rejects bad input', () => {
    expect(() => handleCompareBody({ a: { id: 'nope' }, b: { id: 'iphone-15' } }, NOW)).toThrow(CompareInputError);
    expect(() => handleCompareBody({ a: { id: 'iphone-15' }, b: { id: 'iphone-15' } }, NOW)).toThrow(CompareInputError);
    expect(() => handleCompareBody('x', NOW)).toThrow(CompareInputError);
  });
});
