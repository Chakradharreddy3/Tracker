// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { ensureSchema } from '../../src/db/schema.js';
import { listCategories } from '../../src/db/repositories/categoriesRepo.js';
import { createTransaction, deleteTransaction } from '../../src/db/repositories/transactionsRepo.js';
import {
  deleteBudget,
  getBudgetsForMonth,
  upsertBudget,
} from '../../src/db/repositories/budgetsRepo.js';

let sqlite3;
let db;

describe('Budgets & Non-Repeating Threshold Alerts', () => {
  let food;
  let travel;

  beforeEach(async () => {
    sqlite3 = await sqlite3InitModule({ print: () => {}, printErr: () => {} });
    db = new sqlite3.oo1.DB();
    ensureSchema(db);
    const { items } = listCategories(db, { type: 'expense' });
    food = items.find((c) => c.name === 'Food');
    travel = items.find((c) => c.name === 'Travel');
  });

  afterEach(() => {
    db?.close();
  });

  it('tracks overall and category monthly budgets across months as recurring defaults', () => {
    upsertBudget(db, {
      scope: 'overall',
      limitPaise: 2000000, // ₹20,000
      activeYear: 2026,
      activeMonth: 12,
    });
    upsertBudget(db, {
      scope: 'category',
      categoryId: food.id,
      limitPaise: 500000, // ₹5,000
      activeYear: 2026,
      activeMonth: 12,
    });

    createTransaction(db, {
      type: 'expense',
      amountPaise: 250000,
      categoryId: food.id,
      description: 'Groceries',
      date: '2026-12-05',
      paymentMethod: 'UPI',
      notes: '',
    });
    createTransaction(db, {
      type: 'expense',
      amountPaise: 150000,
      categoryId: travel.id,
      description: 'Cab',
      date: '2026-12-06',
      paymentMethod: 'UPI',
      notes: '',
    });

    const dec = getBudgetsForMonth(db, { year: 2026, month: 12 });
    expect(dec.overallBudget.spentPaise).toBe(400000);
    expect(dec.overallBudget.remainingPaise).toBe(1600000);
    expect(dec.overallBudget.utilizationPercent).toBe(20);
    expect(dec.categoryBudgets[0].spentPaise).toBe(250000);
    expect(dec.categoryBudgets[0].utilizationPercent).toBe(50);

    // Recurring into January 2027 automatically
    const jan = getBudgetsForMonth(db, { year: 2027, month: 1 });
    expect(jan.overallBudget.limitPaise).toBe(2000000);
    expect(jan.overallBudget.spentPaise).toBe(0);
    expect(jan.categoryBudgets[0].limitPaise).toBe(500000);
  });

  it('fires 50%, 80%, 100% alerts once per month without repeat even after edits/deletes', () => {
    upsertBudget(db, {
      scope: 'category',
      categoryId: food.id,
      limitPaise: 100000, // ₹1,000
      activeYear: 2026,
      activeMonth: 12,
    });

    // 50% crossing
    const res1 = createTransaction(db, {
      type: 'expense',
      amountPaise: 50000,
      categoryId: food.id,
      description: 'Meal 1',
      date: '2026-12-02',
      paymentMethod: 'Cash',
      notes: '',
    });
    expect(res1.triggeredAlerts).toHaveLength(1);
    expect(res1.triggeredAlerts[0].thresholdPercent).toBe(50);

    // Still under 80% -> no repeat 50% alert
    const res2 = createTransaction(db, {
      type: 'expense',
      amountPaise: 20000,
      categoryId: food.id,
      description: 'Meal 2',
      date: '2026-12-03',
      paymentMethod: 'Cash',
      notes: '',
    });
    expect(res2.triggeredAlerts).toHaveLength(0);

    // Delete Meal 1 (drops below 50%), then re-add 50000 -> 50% remains suppressed for Dec
    deleteTransaction(db, { id: res1.transaction.id });
    const res3 = createTransaction(db, {
      type: 'expense',
      amountPaise: 50000,
      categoryId: food.id,
      description: 'Meal 3',
      date: '2026-12-04',
      paymentMethod: 'Cash',
      notes: '',
    });
    expect(res3.triggeredAlerts).toHaveLength(0);

    // Jump straight past 80% and 100% -> only highest (100%) emitted, 80% & 100% both recorded
    const res4 = createTransaction(db, {
      type: 'expense',
      amountPaise: 40000,
      categoryId: food.id,
      description: 'Meal 4',
      date: '2026-12-05',
      paymentMethod: 'Cash',
      notes: '',
    });
    expect(res4.triggeredAlerts).toHaveLength(1);
    expect(res4.triggeredAlerts[0].thresholdPercent).toBe(100);

    const state = getBudgetsForMonth(db, { year: 2026, month: 12 });
    expect(state.categoryBudgets[0].triggeredThresholds).toEqual([50, 80, 100]);
    expect(state.categoryBudgets[0].remainingPaise).toBe(-10000);

    // Next month starts fresh for alerts
    const resNextMonth = createTransaction(db, {
      type: 'expense',
      amountPaise: 85000,
      categoryId: food.id,
      description: 'Jan feast',
      date: '2027-01-02',
      paymentMethod: 'UPI',
      notes: '',
    });
    expect(resNextMonth.triggeredAlerts).toHaveLength(1);
    expect(resNextMonth.triggeredAlerts[0].thresholdPercent).toBe(80);

    deleteBudget(db, { id: state.categoryBudgets[0].id });
    expect(getBudgetsForMonth(db, { year: 2026, month: 12 }).categoryBudgets).toHaveLength(0);
  });
});
