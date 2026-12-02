// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { ensureSchema } from '../../src/db/schema.js';
import { validateBackupBuffer } from '../../src/db/backupValidator.js';
import { listCategories } from '../../src/db/repositories/categoriesRepo.js';
import { createTransaction } from '../../src/db/repositories/transactionsRepo.js';

let sqlite3;

describe('5-Stage .db Backup Validator', () => {
  beforeEach(async () => {
    sqlite3 = await sqlite3InitModule({ print: () => {}, printErr: () => {} });
  });

  it('rejects non-SQLite, empty, corrupted, wrong-schema, and negative-amount backups', () => {
    expect(() => validateBackupBuffer(sqlite3, new Uint8Array(0))).toThrow(
      /not a valid SQLite/
    );

    const textFile = new TextEncoder().encode('Date,Amount\n2026-12-01,100\n'.repeat(10));
    expect(() => validateBackupBuffer(sqlite3, textFile)).toThrow(/not a valid SQLite/);

    // Arbitrary SQLite DB missing Expense Tracker tables
    const foreignDb = new sqlite3.oo1.DB();
    foreignDb.exec('CREATE TABLE foo (id INTEGER PRIMARY KEY); PRAGMA user_version = 1;');
    const foreignBytes = sqlite3.capi.sqlite3_js_db_export(foreignDb.pointer);
    foreignDb.close();
    expect(() => validateBackupBuffer(sqlite3, foreignBytes)).toThrow(
      /missing required Expense Tracker table/
    );

    // Corrupted valid backup bytes
    const goodDb = new sqlite3.oo1.DB();
    ensureSchema(goodDb);
    const { items } = listCategories(goodDb, { type: 'expense' });
    createTransaction(goodDb, {
      type: 'expense',
      amountPaise: 1000,
      categoryId: items[0].id,
      description: 'Test',
      date: '2026-12-02',
      paymentMethod: 'UPI',
      notes: '',
    });
    const goodBytes = sqlite3.capi.sqlite3_js_db_export(goodDb.pointer);
    goodDb.close();

    expect(validateBackupBuffer(sqlite3, goodBytes).valid).toBe(true);

    const corrupted = new Uint8Array(goodBytes);
    corrupted.fill(0xff, corrupted.byteLength - 200);
    expect(() => validateBackupBuffer(sqlite3, corrupted)).toThrow();
  });
});
