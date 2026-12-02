# Data Model & SQLite Schema: Personal Expense Tracker

**Feature**: `001-personal-expense-tracker` | **Date**: 2026-12-02

## 1. Schema Principles

- **Foreign Keys**: `PRAGMA foreign_keys = ON;` MUST be enabled on every database connection open and after every restore.
- **Monetary Precision**: All monetary values are stored strictly as `INTEGER` columns named `*_paise` (`1 INR = 100 paise`), constrained with `typeof(...) = 'integer'` and `> 0`.
- **Dates & Timestamps**:
  - Transaction calendar dates use ISO 8601 `YYYY-MM-DD` strings (`CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')` + calendar validation in domain layer).
  - Monthly budget alert periods use ISO `YYYY-MM`.
  - Audit/metadata timestamps use UTC ISO 8601 (`YYYY-MM-DDTHH:MM:SS.sssZ`).
- **Schema Versioning**: Tracked via SQLite `PRAGMA user_version` (initial schema = `1`). Migrations execute forward-only inside explicit transactions (`BEGIN IMMEDIATE ... COMMIT / ROLLBACK`).

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
    CATEGORIES ||--o{ TRANSACTIONS : "classifies"
    CATEGORIES ||--o| BUDGETS : "optional category limit"
    BUDGETS ||--o{ BUDGET_ALERT_STATE : "tracks monthly thresholds"

    CATEGORIES {
        INTEGER id PK
        TEXT name
        TEXT type
        INTEGER is_predefined
        TEXT created_at
    }

    TRANSACTIONS {
        INTEGER id PK
        TEXT type
        INTEGER amount_paise
        INTEGER category_id FK
        TEXT description
        TEXT date
        TEXT payment_method
        TEXT notes
        TEXT created_at
        TEXT updated_at
    }

    BUDGETS {
        INTEGER id PK
        TEXT scope
        INTEGER category_id FK
        INTEGER limit_paise
        TEXT created_at
        TEXT updated_at
    }

    BUDGET_ALERT_STATE {
        INTEGER id PK
        INTEGER budget_id FK
        TEXT period_month
        INTEGER threshold_percent
        TEXT triggered_at
    }

    APP_SETTINGS {
        TEXT key PK
        TEXT value
        TEXT updated_at
    }
```

---

## 3. SQLite DDL (Version 1)

```sql
PRAGMA foreign_keys = ON;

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

PRAGMA user_version = 1;
```

---

## 4. Seed Data (Idempotent Initial Setup)

Seeded inside the v1 migration transaction when `categories` / `app_settings` are initialized:

- **Predefined Income Categories (`type = 'income'`, `is_predefined = 1`)**:
  `Salary`, `Freelance`, `Investment`, `Gifts`, `Refunds`, `Others`
- **Predefined Expense Categories (`type = 'expense'`, `is_predefined = 1`)**:
  `Food`, `Travel`, `Shopping`, `Rent`, `Bills`, `Health`, `Entertainment`, `Education`, `Others`
- **Default Settings**:
  - `theme`: `'system'`
  - `last_backup_at`: `''` (empty until first successful `.db` export)

---

## 5. Business Rule & Lifecycle Behavior

### 5.1 Custom Category Rename & Delete (FR-015)

- **Predefined protection**: Reject rename or delete when `is_predefined = 1`.
- **Rename**: Update `categories.name` inside a transaction; `UNIQUE (type, name COLLATE NOCASE)` rejects collisions with existing categories of the same type. Because `transactions` and `budgets` reference `category_id`, all historical records reflect the new name automatically.
- **Delete**: Inside a single `BEGIN IMMEDIATE ... COMMIT` transaction:
  1. Look up the predefined `Others` category ID for the same `type` (`income` or `expense`).
  2. Reassign `UPDATE transactions SET category_id = ?, updated_at = ? WHERE category_id = ?`.
  3. Delete `DELETE FROM categories WHERE id = ? AND is_predefined = 0` (`ON DELETE CASCADE` removes any category budget and its `budget_alert_state`).

### 5.2 Budget Threshold Alert State Machine (FR-019, FR-020)

- **Recurring Monthly Scope**: Each row in `budgets` represents a recurring monthly limit applied to any calendar month `YYYY-MM` queried by the user.
- **Threshold Evaluation** (executed inside the same worker transaction whenever an expense is created/updated or a budget limit is created/updated):
  1. Determine affected `period_month = substr(date, 1, 7)` (for expenses) or current `YYYY-MM` (for budget edits).
  2. Compute `spent_paise` in `period_month`:
     - Overall budget: `SUM(amount_paise)` across all `type = 'expense'` transactions in `period_month`.
     - Category budget: `SUM(amount_paise)` across `type = 'expense'` transactions with `category_id` in `period_month`.
  3. Compute exact percentage without floating-point drift for threshold comparison:
     - Crossed threshold `T` (`50`, `80`, or `100`) iff `spent_paise * 100 >= limit_paise * T`.
  4. Query existing `budget_alert_state` rows for `(budget_id, period_month)`.
  5. For each threshold `T` in `[50, 80, 100]` that is newly crossed (`spent_paise * 100 >= limit_paise * T` and not yet recorded):
     - `INSERT OR IGNORE INTO budget_alert_state (budget_id, period_month, threshold_percent, triggered_at) ...`
  6. Return at most **one** UI notification per affected budget: the **highest** newly crossed threshold (`100` > `80` > `50`), preventing alert spam when a single expense jumps from `<50%` to `>=100%`.
  7. Never delete `budget_alert_state` rows when transactions are later edited or deleted—ensuring suppressed thresholds do not re-fire within the same calendar month.

### 5.3 Derived Financial Calculations

- **Available Balance (Dashboard)**:
  `SUM(CASE WHEN type = 'income' THEN amount_paise ELSE -amount_paise END)` across **all** rows in `transactions` (starts at `0` paise).
- **Dashboard Monthly Totals**:
  `SUM(amount_paise)` grouped by `type` where `date LIKE 'YYYY-MM-%'` for the selected month/year.
- **Analytics Savings & Percentage**:
  - `savings_paise = total_income_paise - total_expense_paise`
  - If `total_income_paise > 0`, compute `savings_percent = (savings_paise * 100) / total_income_paise` (formatted to 1 decimal place for display).
  - If `total_income_paise === 0`, return `null` and display `"—"`.
