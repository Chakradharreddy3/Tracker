// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { ensureSchema } from '../../src/db/schema.js';
import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
} from '../../src/db/repositories/categoriesRepo.js';
import {
  createTransaction,
  deleteTransaction,
  getDashboardSummary,
  listTransactions,
  updateTransaction,
} from '../../src/db/repositories/transactionsRepo.js';
import { getSettings, markBackupSuccess, updateTheme } from '../../src/db/repositories/settingsRepo.js';

let sqlite3;
let db;

describe('Phase 2: Data Layer (schema, categories, transactions, settings)', () => {
  beforeEach(async () => {
    sqlite3 = await sqlite3InitModule({ print: () => {}, printErr: () => {} });
    db = new sqlite3.oo1.DB();
    ensureSchema(db);
  });

  afterEach(() => {
    db?.close();
  });

  it('seeds predefined categories and locks them against rename or delete', () => {
    const { items: income } = listCategories(db, { type: 'income' });
    const { items: expense } = listCategories(db, { type: 'expense' });

    expect(income.map((c) => c.name)).toEqual([
      'Freelance',
      'Gifts',
      'Investment',
      'Refunds',
      'Salary',
      'Others',
    ]);
    expect(expense.map((c) => c.name)).toEqual([
      'Bills',
      'Education',
      'Entertainment',
      'Food',
      'Health',
      'Rent',
      'Shopping',
      'Travel',
      'Others',
    ]);

    const food = expense.find((c) => c.name === 'Food');
    expect(() => renameCategory(db, { id: food.id, name: 'Dining' })).toThrow(
      /Predefined/
    );
    expect(() => deleteCategory(db, { id: food.id })).toThrow(/Predefined/);
  });

  it('creates, renames, and deletes custom categories with reassignment to Others', () => {
    const { category } = createCategory(db, { type: 'expense', name: 'Pet Care' });
    expect(category.isPredefined).toBe(false);

    expect(() => createCategory(db, { type: 'expense', name: 'pet care' })).toThrow(
      /already exists/
    );

    const { category: renamed } = renameCategory(db, {
      id: category.id,
      name: 'Veterinary',
    });
    expect(renamed.name).toBe('Veterinary');

    createTransaction(db, {
      type: 'expense',
      amountPaise: 120000,
      categoryId: renamed.id,
      description: 'Vet checkup',
      date: '2026-12-02',
      paymentMethod: 'UPI',
      notes: '',
    });

    const delRes = deleteCategory(db, { id: renamed.id });
    expect(delRes.reassignedCount).toBe(1);

    const { items } = listTransactions(db, { type: 'expense' });
    expect(items).toHaveLength(1);
    expect(items[0].categoryName).toBe('Others');
  });

  it('enforces DB constraints against float amounts and mismatched category types', () => {
    const { items: incomeCats } = listCategories(db, { type: 'income' });
    const { items: expenseCats } = listCategories(db, { type: 'expense' });

    expect(() =>
      db.exec({
        sql: `INSERT INTO transactions
              (type, amount_paise, category_id, description, date, payment_method, notes, created_at, updated_at)
              VALUES ('expense', 12.5, ?, 'Bad float', '2026-12-01', 'Cash', '', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z');`,
        bind: [expenseCats[0].id],
      })
    ).toThrow();

    expect(() =>
      db.exec({
        sql: `INSERT INTO transactions
              (type, amount_paise, category_id, description, date, payment_method, notes, created_at, updated_at)
              VALUES ('expense', 500, ?, 'Mismatch', '2026-12-01', 'Cash', '', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z');`,
        bind: [incomeCats[0].id],
      })
    ).toThrow(/Transaction type must match category type/);
  });

  it('computes cumulative available balance, monthly summaries, refunds, and filtered lists', () => {
    const { items: incomeCats } = listCategories(db, { type: 'income' });
    const { items: expenseCats } = listCategories(db, { type: 'expense' });
    const salary = incomeCats.find((c) => c.name === 'Salary');
    const refunds = incomeCats.find((c) => c.name === 'Refunds');
    const food = expenseCats.find((c) => c.name === 'Food');

    createTransaction(db, {
      type: 'income',
      amountPaise: 5000000,
      categoryId: salary.id,
      description: 'Oct salary',
      date: '2026-10-31',
      paymentMethod: 'Bank Transfer',
      notes: '',
    });

    const exp = createTransaction(db, {
      type: 'expense',
      amountPaise: 25050,
      categoryId: food.id,
      description: 'Grocery order',
      date: '2026-11-10',
      paymentMethod: 'UPI',
      notes: 'Milk and veggies',
    });

    createTransaction(db, {
      type: 'income',
      amountPaise: 5050,
      categoryId: refunds.id,
      description: 'Order refund',
      date: '2026-11-12',
      paymentMethod: 'UPI',
      notes: '',
    });

    const novSummary = getDashboardSummary(db, { year: 2026, month: 11 });
    expect(novSummary.monthIncomePaise).toBe(5050);
    expect(novSummary.monthExpensePaise).toBe(25050);
    // Cumulative all-time: 5000000 - 25050 + 5050 = 4980000
    expect(novSummary.availableBalancePaise).toBe(4980000);

    updateTransaction(db, {
      id: exp.transaction.id,
      type: 'expense',
      amountPaise: 35050,
      categoryId: food.id,
      description: 'Grocery order updated',
      date: '2026-11-10',
      paymentMethod: 'Debit/Credit Card',
      notes: 'Updated note',
    });

    const filtered = listTransactions(db, {
      type: 'expense',
      search: 'updated',
      paymentMethod: 'Debit/Credit Card',
      minPaise: 30000,
      maxPaise: 40000,
    });
    expect(filtered.items).toHaveLength(1);
    expect(filtered.items[0].amountPaise).toBe(35050);

    deleteTransaction(db, { id: exp.transaction.id });
    const afterDelete = getDashboardSummary(db, { year: 2026, month: 11 });
    expect(afterDelete.availableBalancePaise).toBe(5005050);
  });

  it('persists theme and backup timestamp in app_settings', () => {
    expect(getSettings(db)).toEqual({ theme: 'system', lastBackupAt: '' });
    updateTheme(db, { theme: 'dark' });
    markBackupSuccess(db, { timestampIso: '2026-12-02T10:00:00.000Z' });
    expect(getSettings(db)).toEqual({
      theme: 'dark',
      lastBackupAt: '2026-12-02T10:00:00.000Z',
    });
  });
});
