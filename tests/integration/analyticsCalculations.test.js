// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { ensureSchema } from '../../src/db/schema.js';
import { listCategories } from '../../src/db/repositories/categoriesRepo.js';
import { createTransaction } from '../../src/db/repositories/transactionsRepo.js';
import { getAnalyticsReport } from '../../src/db/repositories/analyticsRepo.js';

let sqlite3;
let db;

describe('Analytics & Savings Calculations', () => {
  beforeEach(async () => {
    sqlite3 = await sqlite3InitModule({ print: () => {}, printErr: () => {} });
    db = new sqlite3.oo1.DB();
    ensureSchema(db);
  });

  afterEach(() => {
    db?.close();
  });

  it('computes savings amount, savings percentage, highest spending category, and MoM deltas', () => {
    const { items: inc } = listCategories(db, { type: 'income' });
    const { items: exp } = listCategories(db, { type: 'expense' });
    const salary = inc.find((c) => c.name === 'Salary');
    const food = exp.find((c) => c.name === 'Food');
    const rent = exp.find((c) => c.name === 'Rent');

    createTransaction(db, {
      type: 'expense',
      amountPaise: 500000,
      categoryId: rent.id,
      description: 'Nov rent',
      date: '2026-11-05',
      paymentMethod: 'Bank Transfer',
      notes: '',
    });

    createTransaction(db, {
      type: 'income',
      amountPaise: 10000000, // ₹1,00,000
      categoryId: salary.id,
      description: 'Dec salary',
      date: '2026-12-01',
      paymentMethod: 'Bank Transfer',
      notes: '',
    });
    createTransaction(db, {
      type: 'expense',
      amountPaise: 4000000,
      categoryId: rent.id,
      description: 'Dec rent',
      date: '2026-12-02',
      paymentMethod: 'Bank Transfer',
      notes: '',
    });
    createTransaction(db, {
      type: 'expense',
      amountPaise: 2500000,
      categoryId: food.id,
      description: 'Dec food',
      date: '2026-12-03',
      paymentMethod: 'UPI',
      notes: '',
    });

    const report = getAnalyticsReport(db, {
      dateFrom: '2026-12-01',
      dateTo: '2026-12-31',
      comparisonYear: 2026,
      comparisonMonth: 12,
    });

    expect(report.totalIncomePaise).toBe(10000000);
    expect(report.totalExpensePaise).toBe(6500000);
    expect(report.savingsPaise).toBe(3500000);
    expect(report.savingsPercent).toBe(35);
    expect(report.highestExpenseCategory.categoryName).toBe('Rent');
    expect(report.monthOverMonth.previousExpensePaise).toBe(500000);
    expect(report.monthOverMonth.currentExpensePaise).toBe(6500000);
    expect(report.dailyTrend).toHaveLength(31);
  });

  it('returns null savingsPercent when total income is zero', () => {
    const { items: exp } = listCategories(db, { type: 'expense' });
    createTransaction(db, {
      type: 'expense',
      amountPaise: 10000,
      categoryId: exp[0].id,
      description: 'Snack',
      date: '2026-12-02',
      paymentMethod: 'Cash',
      notes: '',
    });

    const report = getAnalyticsReport(db, {
      dateFrom: '2026-12-01',
      dateTo: '2026-12-31',
      comparisonYear: 2026,
      comparisonMonth: 12,
    });

    expect(report.totalIncomePaise).toBe(0);
    expect(report.savingsPaise).toBe(-10000);
    expect(report.savingsPercent).toBeNull();
  });
});
