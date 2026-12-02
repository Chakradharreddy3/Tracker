// @vitest-environment node
import { describe, it, expect } from 'vitest';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { ensureSchema } from '../../src/db/schema.js';
import { validateBackupBuffer } from '../../src/db/backupValidator.js';
import { createTransaction } from '../../src/db/repositories/transactionsRepo.js';
import { listCategories } from '../../src/db/repositories/categoriesRepo.js';

describe('T006: SQLite WASM export & isolated deserialization spike', () => {
  it('initializes schema, exports standalone .db bytes, and validates in isolated memory', async () => {
    const sqlite3 = await sqlite3InitModule({
      print: () => {},
      printErr: () => {},
    });

    const db = new sqlite3.oo1.DB();
    try {
      const version = ensureSchema(db);
      expect(version).toBe(1);

      const { items: incomeCats } = listCategories(db, { type: 'income' });
      const salary = incomeCats.find((c) => c.name === 'Salary');
      expect(salary).toBeTruthy();

      createTransaction(db, {
        type: 'income',
        amountPaise: 500000,
        categoryId: salary.id,
        description: 'Spike salary',
        date: '2026-12-01',
        paymentMethod: 'Bank Transfer',
        notes: '',
      });

      const exported = sqlite3.capi.sqlite3_js_db_export(db.pointer);
      expect(exported).toBeInstanceOf(Uint8Array);
      expect(exported.byteLength).toBeGreaterThan(100);
      expect(new TextDecoder().decode(exported.slice(0, 15))).toBe('SQLite format 3');

      const validation = validateBackupBuffer(sqlite3, exported);
      expect(validation.valid).toBe(true);
      expect(validation.summary.transactionCount).toBe(1);
      expect(validation.summary.earliestDate).toBe('2026-12-01');
    } finally {
      db.close();
    }
  });
});
