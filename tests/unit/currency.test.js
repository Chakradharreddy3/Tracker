import { describe, it, expect } from 'vitest';
import {
  parseRupeesToPaise,
  formatPaiseToInr,
  formatPaiseDecimal,
} from '../../src/domain/currency.js';

describe('currency utilities (integer paise)', () => {
  it('parses valid rupee amounts into exact integer paise without float drift', () => {
    expect(parseRupeesToPaise('0.01')).toEqual({ ok: true, paise: 1 });
    expect(parseRupeesToPaise('0.10')).toEqual({ ok: true, paise: 10 });
    expect(parseRupeesToPaise('0.20')).toEqual({ ok: true, paise: 20 });
    expect(parseRupeesToPaise('19.99')).toEqual({ ok: true, paise: 1999 });
    expect(parseRupeesToPaise('1,00,000.5')).toEqual({ ok: true, paise: 10000050 });
    expect(parseRupeesToPaise('500')).toEqual({ ok: true, paise: 50000 });
    expect(parseRupeesToPaise(250.75)).toEqual({ ok: true, paise: 25075 });

    const sum =
      parseRupeesToPaise('0.10').paise + parseRupeesToPaise('0.20').paise;
    expect(sum).toBe(30);
    expect(formatPaiseToInr(sum)).toBe('₹0.30');
  });

  it('rejects zero, negative, non-numeric, >2 decimals, and unsafe integers', () => {
    expect(parseRupeesToPaise('')).toMatchObject({ ok: false });
    expect(parseRupeesToPaise('0')).toMatchObject({ ok: false });
    expect(parseRupeesToPaise('0.00')).toMatchObject({ ok: false });
    expect(parseRupeesToPaise('-100')).toMatchObject({ ok: false });
    expect(parseRupeesToPaise('12.345')).toMatchObject({ ok: false });
    expect(parseRupeesToPaise('1e5')).toMatchObject({ ok: false });
    expect(parseRupeesToPaise('abc')).toMatchObject({ ok: false });
    expect(parseRupeesToPaise('9999999999999999')).toMatchObject({ ok: false });
  });

  it('formats paise with Indian grouping and negative signs', () => {
    expect(formatPaiseToInr(0)).toBe('₹0.00');
    expect(formatPaiseToInr(10000000)).toBe('₹1,00,000.00');
    expect(formatPaiseToInr(123456789)).toBe('₹12,34,567.89');
    expect(formatPaiseToInr(-50025)).toBe('-₹500.25');
    expect(formatPaiseToInr(50000, { includePlus: true })).toBe('+₹500.00');
    expect(formatPaiseDecimal(125050)).toBe('1250.50');
  });

  it('throws when non-integer paise is passed to formatters', () => {
    expect(() => formatPaiseToInr(12.5)).toThrow(TypeError);
    expect(() => formatPaiseDecimal(NaN)).toThrow(TypeError);
  });
});
