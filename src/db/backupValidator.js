import { SCHEMA_VERSION } from '../domain/constants.js';

const SQLITE_HEADER_BYTES = new TextEncoder().encode('SQLite format 3\0');

const REQUIRED_SCHEMA = {
  categories: ['id', 'name', 'type', 'is_predefined', 'created_at'],
  transactions: [
    'id',
    'type',
    'amount_paise',
    'category_id',
    'description',
    'date',
    'payment_method',
    'notes',
    'created_at',
    'updated_at',
  ],
  budgets: ['id', 'scope', 'category_id', 'limit_paise', 'created_at', 'updated_at'],
  budget_alert_state: ['id', 'budget_id', 'period_month', 'threshold_percent', 'triggered_at'],
  app_settings: ['key', 'value', 'updated_at'],
};

function makeInvalidBackupError(message) {
  const err = new Error(message);
  err.code = 'INVALID_BACKUP_FILE';
  return err;
}

function hasSqliteMagicHeader(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 100) {
    return false;
  }
  for (let i = 0; i < SQLITE_HEADER_BYTES.length; i += 1) {
    if (bytes[i] !== SQLITE_HEADER_BYTES[i]) return false;
  }
  return true;
}

/**
 * Validate a candidate .db backup file in an isolated read-only in-memory SQLite instance.
 * Never touches the active OPFS database.
 *
 * @param {object} sqlite3 Initialized sqlite3 WASM module
 * @param {ArrayBuffer | Uint8Array} bufferOrBytes
 * @returns {{
 *   valid: true,
 *   summary: {
 *     schemaVersion: number,
 *     transactionCount: number,
 *     categoryCount: number,
 *     budgetCount: number,
 *     earliestDate: string | null,
 *     latestDate: string | null
 *   }
 * }}
 */
export function validateBackupBuffer(sqlite3, bufferOrBytes) {
  const bytes =
    bufferOrBytes instanceof Uint8Array
      ? bufferOrBytes
      : new Uint8Array(bufferOrBytes || new ArrayBuffer(0));

  if (!hasSqliteMagicHeader(bytes)) {
    throw makeInvalidBackupError(
      'The selected file is not a valid SQLite (.db) database backup.'
    );
  }

  let memDb = null;
  let pData = 0;

  try {
    memDb = new sqlite3.oo1.DB();
    pData = sqlite3.wasm.allocFromTypedArray(bytes);
    const rc = sqlite3.capi.sqlite3_deserialize(
      memDb.pointer,
      'main',
      pData,
      bytes.byteLength,
      bytes.byteLength,
      sqlite3.capi.SQLITE_DESERIALIZE_READONLY
    );
    if (rc !== 0) {
      throw makeInvalidBackupError('Unable to read the SQLite backup file.');
    }

    // Stage 3: Structural integrity check
    let integrity = null;
    try {
      integrity = memDb.selectValue('PRAGMA integrity_check;');
    } catch {
      throw makeInvalidBackupError('Backup file failed SQLite integrity verification.');
    }
    if (integrity !== 'ok') {
      throw makeInvalidBackupError('Backup file is corrupted and failed integrity check.');
    }

    // Stage 4: Schema version & required tables/columns
    const schemaVersion = memDb.selectValue('PRAGMA user_version;');
    if (
      typeof schemaVersion !== 'number' ||
      schemaVersion < 1 ||
      schemaVersion > SCHEMA_VERSION
    ) {
      throw makeInvalidBackupError(
        `Unsupported backup schema version (${String(schemaVersion)}).`
      );
    }

    const tables = new Set();
    memDb.exec({
      sql: "SELECT name FROM sqlite_master WHERE type = 'table';",
      rowMode: 'object',
      callback: (row) => tables.add(row.name),
    });

    for (const [tableName, requiredCols] of Object.entries(REQUIRED_SCHEMA)) {
      if (!tables.has(tableName)) {
        throw makeInvalidBackupError(
          `Backup is missing required Expense Tracker table "${tableName}".`
        );
      }
      const cols = new Set();
      memDb.exec({
        sql: `PRAGMA table_info(${tableName});`,
        rowMode: 'object',
        callback: (row) => cols.add(row.name),
      });
      for (const col of requiredCols) {
        if (!cols.has(col)) {
          throw makeInvalidBackupError(
            `Backup table "${tableName}" is missing required column "${col}".`
          );
        }
      }
    }

    // Stage 5: Domain invariants (integer paise, valid enums, referential integrity, predefined categories)
    const invalidTxCount = memDb.selectValue(`
      SELECT COUNT(*) FROM transactions t
      LEFT JOIN categories c ON c.id = t.category_id
      WHERE typeof(t.amount_paise) != 'integer'
         OR t.amount_paise <= 0
         OR t.type NOT IN ('income', 'expense')
         OR t.payment_method NOT IN ('UPI', 'Cash', 'Debit/Credit Card', 'Bank Transfer', 'Other')
         OR t.date NOT GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
         OR length(trim(t.description)) = 0
         OR c.id IS NULL
         OR c.type != t.type;
    `);
    if (invalidTxCount > 0) {
      throw makeInvalidBackupError(
        'Backup contains invalid or corrupted transaction records.'
      );
    }

    const invalidBudgetCount = memDb.selectValue(`
      SELECT COUNT(*) FROM budgets b
      LEFT JOIN categories c ON c.id = b.category_id
      WHERE typeof(b.limit_paise) != 'integer'
         OR b.limit_paise <= 0
         OR b.scope NOT IN ('overall', 'category')
         OR (b.scope = 'overall' AND b.category_id IS NOT NULL)
         OR (b.scope = 'category' AND (c.id IS NULL OR c.type != 'expense'));
    `);
    if (invalidBudgetCount > 0) {
      throw makeInvalidBackupError(
        'Backup contains invalid or corrupted budget records.'
      );
    }

    const hasIncomeOthers = memDb.selectValue(
      "SELECT COUNT(*) FROM categories WHERE type = 'income' AND name = 'Others';"
    );
    const hasExpenseOthers = memDb.selectValue(
      "SELECT COUNT(*) FROM categories WHERE type = 'expense' AND name = 'Others';"
    );
    const hasRefunds = memDb.selectValue(
      "SELECT COUNT(*) FROM categories WHERE type = 'income' AND name = 'Refunds';"
    );
    if (!hasIncomeOthers || !hasExpenseOthers || !hasRefunds) {
      throw makeInvalidBackupError(
        'Backup is missing mandatory predefined categories.'
      );
    }

    const transactionCount = memDb.selectValue('SELECT COUNT(*) FROM transactions;') ?? 0;
    const categoryCount = memDb.selectValue('SELECT COUNT(*) FROM categories;') ?? 0;
    const budgetCount = memDb.selectValue('SELECT COUNT(*) FROM budgets;') ?? 0;
    const bounds = memDb.selectObject(
      'SELECT MIN(date) AS earliest_date, MAX(date) AS latest_date FROM transactions;'
    );

    return {
      valid: true,
      summary: {
        schemaVersion,
        transactionCount,
        categoryCount,
        budgetCount,
        earliestDate: bounds?.earliest_date ?? null,
        latestDate: bounds?.latest_date ?? null,
      },
    };
  } catch (err) {
    if (err?.code === 'INVALID_BACKUP_FILE') {
      throw err;
    }
    throw makeInvalidBackupError(
      err?.message || 'The selected file could not be validated as a backup.'
    );
  } finally {
    if (memDb) {
      try {
        memDb.close();
      } catch {
        // Ignore close cleanup failure.
      }
    }
    if (pData) {
      try {
        sqlite3.wasm.dealloc(pData);
      } catch {
        // Ignore cleanup failure.
      }
    }
  }
}
