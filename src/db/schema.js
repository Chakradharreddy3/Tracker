import {
  PREDEFINED_EXPENSE_CATEGORIES,
  PREDEFINED_INCOME_CATEGORIES,
  SCHEMA_VERSION,
} from '../domain/constants.js';

const V1_DDL = `
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  is_predefined INTEGER NOT NULL DEFAULT 0 CHECK (is_predefined IN (0, 1)),
  created_at TEXT NOT NULL,
  UNIQUE (type, name COLLATE NOCASE)
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  amount_paise INTEGER NOT NULL CHECK (typeof(amount_paise) = 'integer' AND amount_paise > 0),
  category_id INTEGER NOT NULL REFERENCES categories(id) ON UPDATE CASCADE,
  description TEXT NOT NULL CHECK (length(trim(description)) > 0),
  date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  payment_method TEXT NOT NULL CHECK (
    payment_method IN ('UPI', 'Cash', 'Debit/Credit Card', 'Bank Transfer', 'Other')
  ),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transactions_date
  ON transactions(date DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_type_date
  ON transactions(type, date DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_category
  ON transactions(category_id);

CREATE TRIGGER IF NOT EXISTS trg_tx_category_type_insert
BEFORE INSERT ON transactions
WHEN (SELECT type FROM categories WHERE id = NEW.category_id) IS NOT NEW.type
BEGIN
  SELECT RAISE(ABORT, 'Transaction type must match category type');
END;

CREATE TRIGGER IF NOT EXISTS trg_tx_category_type_update
BEFORE UPDATE OF type, category_id ON transactions
WHEN (SELECT type FROM categories WHERE id = NEW.category_id) IS NOT NEW.type
BEGIN
  SELECT RAISE(ABORT, 'Transaction type must match category type');
END;

CREATE TABLE IF NOT EXISTS budgets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scope TEXT NOT NULL CHECK (scope IN ('overall', 'category')),
  category_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
  limit_paise INTEGER NOT NULL CHECK (typeof(limit_paise) = 'integer' AND limit_paise > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (
    (scope = 'overall' AND category_id IS NULL) OR
    (scope = 'category' AND category_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_budgets_overall_unique
  ON budgets(scope) WHERE scope = 'overall';

CREATE UNIQUE INDEX IF NOT EXISTS idx_budgets_category_unique
  ON budgets(category_id) WHERE category_id IS NOT NULL;

CREATE TRIGGER IF NOT EXISTS trg_budget_expense_category_insert
BEFORE INSERT ON budgets
WHEN NEW.scope = 'category' AND (SELECT type FROM categories WHERE id = NEW.category_id) IS NOT 'expense'
BEGIN
  SELECT RAISE(ABORT, 'Category budgets may only reference expense categories');
END;

CREATE TRIGGER IF NOT EXISTS trg_budget_expense_category_update
BEFORE UPDATE OF scope, category_id ON budgets
WHEN NEW.scope = 'category' AND (SELECT type FROM categories WHERE id = NEW.category_id) IS NOT 'expense'
BEGIN
  SELECT RAISE(ABORT, 'Category budgets may only reference expense categories');
END;

CREATE TABLE IF NOT EXISTS budget_alert_state (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  budget_id INTEGER NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
  period_month TEXT NOT NULL CHECK (period_month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
  threshold_percent INTEGER NOT NULL CHECK (threshold_percent IN (50, 80, 100)),
  triggered_at TEXT NOT NULL,
  UNIQUE (budget_id, period_month, threshold_percent)
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

/**
 * Execute a callback inside an explicit SQLite transaction.
 *
 * @template T
 * @param {object} db
 * @param {() => T} fn
 * @returns {T}
 */
export function runInTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // Ignore secondary rollback failure if connection closed.
    }
    throw err;
  }
}

/**
 * Read current schema version via PRAGMA user_version.
 *
 * @param {object} db
 * @returns {number}
 */
export function getUserVersion(db) {
  return db.selectValue('PRAGMA user_version;');
}

/**
 * Seed predefined categories and default application settings idempotently.
 *
 * @param {object} db
 * @param {string} nowIso
 */
export function seedDefaults(db, nowIso) {
  const insertCat = db.prepare(
    'INSERT OR IGNORE INTO categories (name, type, is_predefined, created_at) VALUES (?, ?, 1, ?);'
  );
  try {
    for (const name of PREDEFINED_INCOME_CATEGORIES) {
      insertCat.bind([name, 'income', nowIso]).stepReset();
    }
    for (const name of PREDEFINED_EXPENSE_CATEGORIES) {
      insertCat.bind([name, 'expense', nowIso]).stepReset();
    }
  } finally {
    insertCat.finalize();
  }

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?);'
  );
  try {
    insertSetting.bind(['theme', 'system', nowIso]).stepReset();
    insertSetting.bind(['last_backup_at', '', nowIso]).stepReset();
  } finally {
    insertSetting.finalize();
  }
}

/**
 * Enable foreign keys and migrate database schema up to SCHEMA_VERSION.
 *
 * @param {object} db
 * @returns {number} Active schema version
 */
export function ensureSchema(db) {
  db.exec('PRAGMA foreign_keys = ON;');
  const currentVersion = getUserVersion(db);

  if (currentVersion > SCHEMA_VERSION) {
    const err = new Error(
      `Database schema version (${currentVersion}) is newer than this app supports (${SCHEMA_VERSION}).`
    );
    err.code = 'INVALID_BACKUP_FILE';
    throw err;
  }

  if (currentVersion < 1) {
    const nowIso = new Date().toISOString();
    runInTransaction(db, () => {
      db.exec(V1_DDL);
      seedDefaults(db, nowIso);
      db.exec(`PRAGMA user_version = 1;`);
    });
  }

  return getUserVersion(db);
}
