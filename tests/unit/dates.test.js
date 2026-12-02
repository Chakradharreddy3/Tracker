import { describe, it, expect } from 'vitest';
import {
  isValidIsoDate,
  formatIsoToDisplay,
  formatTimestampDisplay,
  validateDateRange,
  getMonthDateBounds,
} from '../../src/domain/dates.js';

describe('date utilities', () => {
  it('validates real ISO calendar dates and rejects invalid ones', () => {
    expect(isValidIsoDate('2026-12-02')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('02-12-2026')).toBe(false);
  });

  it('formats ISO YYYY-MM-DD to DD-MM-YYYY', () => {
    expect(formatIsoToDisplay('2026-12-02')).toBe('02-12-2026');
    expect(formatIsoToDisplay('invalid')).toBe('');
  });

  it('validates inclusive date ranges', () => {
    expect(validateDateRange('2026-01-01', '2026-12-31')).toEqual({ ok: true });
    expect(validateDateRange('2026-05-05', '2026-05-05')).toEqual({ ok: true });
    expect(validateDateRange('2026-05-10', '2026-05-01')).toMatchObject({ ok: false });
    expect(validateDateRange('2026-02-30', '2026-05-01')).toMatchObject({ ok: false });
  });

  it('computes month bounds accurately including leap years', () => {
    expect(getMonthDateBounds(2024, 2)).toEqual({
      startDate: '2024-02-01',
      endDate: '2024-02-29',
    });
    expect(getMonthDateBounds(2026, 2)).toEqual({
      startDate: '2026-02-01',
      endDate: '2026-02-28',
    });
  });

  it('handles missing or invalid backup timestamps safely', () => {
    expect(formatTimestampDisplay('')).toBe('Never');
    expect(formatTimestampDisplay('not-a-date')).toBe('Never');
  });
});
