import { describe, it, expect } from 'vitest';
import {
  validateTransactionInput,
  validateCategoryName,
  validateBudgetLimitInput,
} from '../../src/domain/validation.js';

describe('domain input validation', () => {
  it('accepts valid transaction input and trims description/notes', () => {
    const res = validateTransactionInput({
      type: 'expense',
      amount: '450.75',
      categoryId: 1,
      description: '  Lunch at cafe  ',
      date: '2026-12-02',
      paymentMethod: 'UPI',
      notes: '  Team meal  ',
    });

    expect(res).toEqual({
      ok: true,
      value: {
        type: 'expense',
        amountPaise: 45075,
        categoryId: 1,
        description: 'Lunch at cafe',
        date: '2026-12-02',
        paymentMethod: 'UPI',
        notes: 'Team meal',
      },
    });
  });

  it('rejects missing or invalid required transaction fields', () => {
    const res = validateTransactionInput({
      type: 'transfer',
      amount: '0',
      categoryId: 0,
      description: '   ',
      date: '2026-02-30',
      paymentMethod: 'Crypto',
    });

    expect(res.ok).toBe(false);
    expect(Object.keys(res.errors)).toEqual(
      expect.arrayContaining([
        'type',
        'amount',
        'categoryId',
        'description',
        'date',
        'paymentMethod',
      ])
    );
  });

  it('validates custom category names and budget limits', () => {
    expect(validateCategoryName('  Pet Care ')).toEqual({ ok: true, name: 'Pet Care' });
    expect(validateCategoryName('   ')).toMatchObject({ ok: false });
    expect(validateCategoryName('a'.repeat(51))).toMatchObject({ ok: false });

    expect(validateBudgetLimitInput('15000')).toEqual({ ok: true, limitPaise: 1500000 });
    expect(validateBudgetLimitInput('0')).toMatchObject({ ok: false });
  });
});
