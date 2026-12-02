import { PAYMENT_METHODS, TRANSACTION_TYPES } from '../../domain/constants.js';
import { formatYearMonth } from '../../domain/dates.js';
import { validateTransactionInput } from '../../domain/validation.js';
import { runInTransaction } from '../schema.js';
import { evaluateAndRecordThresholds } from './budgetsRepo.js';

const SORT_MAP = {
  date_desc: 't.date DESC, t.id DESC',
  date_asc: 't.date ASC, t.id ASC',
  amount_desc: 't.amount_paise DESC, t.date DESC, t.id DESC',
  amount_asc: 't.amount_paise ASC, t.date DESC, t.id DESC',
};

function escapeLike(str) {
  return str.replace(/[\\%_]/g, '\\$&');
}

function mapTransactionRow(row) {
  return {
    id: row.id,
    type: row.type,
    amountPaise: row.amount_paise,
    categoryId: row.category_id,
    categoryName: row.category_name,
    description: row.description,
    date: row.date,
    paymentMethod: row.payment_method,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * List transactions with parameterized filtering, search, and allowlisted sorting.
 *
 * @param {object} db
 * @param {object} [filters]
 */
export function listTransactions(db, filters = {}) {
  const conditions = [];
  const bindings = [];

  if (filters.type && TRANSACTION_TYPES.includes(filters.type)) {
    conditions.push('t.type = ?');
    bindings.push(filters.type);
  }

  if (filters.categoryId !== undefined && filters.categoryId !== null && filters.categoryId !== '') {
    conditions.push('t.category_id = ?');
    bindings.push(Number(filters.categoryId));
  }

  if (filters.dateFrom) {
    conditions.push('t.date >= ?');
    bindings.push(filters.dateFrom);
  }

  if (filters.dateTo) {
    conditions.push('t.date <= ?');
    bindings.push(filters.dateTo);
  }

  if (filters.paymentMethod && PAYMENT_METHODS.includes(filters.paymentMethod)) {
    conditions.push('t.payment_method = ?');
    bindings.push(filters.paymentMethod);
  }

  if (Number.isSafeInteger(filters.minPaise) && filters.minPaise >= 0) {
    conditions.push('t.amount_paise >= ?');
    bindings.push(filters.minPaise);
  }

  if (Number.isSafeInteger(filters.maxPaise) && filters.maxPaise >= 0) {
    conditions.push('t.amount_paise <= ?');
    bindings.push(filters.maxPaise);
  }

  if (typeof filters.search === 'string' && filters.search.trim().length > 0) {
    const pattern = `%${escapeLike(filters.search.trim().toLowerCase())}%`;
    conditions.push("(LOWER(t.description) LIKE ? ESCAPE '\\' OR LOWER(t.notes) LIKE ? ESCAPE '\\')");
    bindings.push(pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sortKey = `${filters.sortBy ?? 'date'}_${filters.sortDir ?? 'desc'}`;
  const orderBy = SORT_MAP[sortKey] ?? SORT_MAP.date_desc;

  const items = [];
  db.exec({
    sql: `SELECT t.id, t.type, t.amount_paise, t.category_id, c.name AS category_name,
                 t.description, t.date, t.payment_method, t.notes, t.created_at, t.updated_at
          FROM transactions t
          INNER JOIN categories c ON c.id = t.category_id
          ${whereClause}
          ORDER BY ${orderBy};`,
    bind: bindings,
    rowMode: 'object',
    callback: (row) => items.push(mapTransactionRow(row)),
  });

  return { items };
}

/**
 * Create a validated transaction and evaluate budget thresholds for its month.
 *
 * @param {object} db
 * @param {object} payload
 */
export function createTransaction(db, payload) {
  const checked = validateTransactionInput(payload);
  if (!checked.ok) {
    const err = new Error(Object.values(checked.errors)[0] || 'Invalid transaction data.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const v = checked.value;

  return runInTransaction(db, () => {
    const cat = db.selectObject('SELECT id, type FROM categories WHERE id = ?;', [v.categoryId]);
    if (!cat || cat.type !== v.type) {
      const err = new Error('Selected category does not match transaction type.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }

    const nowIso = new Date().toISOString();
    db.exec({
      sql: `INSERT INTO transactions
            (type, amount_paise, category_id, description, date, payment_method, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      bind: [
        v.type,
        v.amountPaise,
        v.categoryId,
        v.description,
        v.date,
        v.paymentMethod,
        v.notes,
        nowIso,
        nowIso,
      ],
    });

    const id = db.selectValue('SELECT last_insert_rowid();');
    const row = db.selectObject(
      `SELECT t.id, t.type, t.amount_paise, t.category_id, c.name AS category_name,
              t.description, t.date, t.payment_method, t.notes, t.created_at, t.updated_at
       FROM transactions t
       INNER JOIN categories c ON c.id = t.category_id
       WHERE t.id = ?;`,
      [id]
    );

    const triggeredAlerts =
      v.type === 'expense'
        ? evaluateAndRecordThresholds(db, v.date.slice(0, 7), v.categoryId)
        : [];

    return { transaction: mapTransactionRow(row), triggeredAlerts };
  });
}

/**
 * Update an existing transaction and evaluate budget thresholds for its month.
 *
 * @param {object} db
 * @param {object} payload
 */
export function updateTransaction(db, payload) {
  const id = Number(payload?.id);
  if (!Number.isInteger(id) || id <= 0) {
    const err = new Error('Invalid transaction ID.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const checked = validateTransactionInput(payload);
  if (!checked.ok) {
    const err = new Error(Object.values(checked.errors)[0] || 'Invalid transaction data.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const v = checked.value;

  return runInTransaction(db, () => {
    const existing = db.selectValue('SELECT id FROM transactions WHERE id = ?;', [id]);
    if (!existing) {
      const err = new Error('Transaction not found.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }

    const cat = db.selectObject('SELECT id, type FROM categories WHERE id = ?;', [v.categoryId]);
    if (!cat || cat.type !== v.type) {
      const err = new Error('Selected category does not match transaction type.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }

    const nowIso = new Date().toISOString();
    db.exec({
      sql: `UPDATE transactions
            SET type = ?, amount_paise = ?, category_id = ?, description = ?,
                date = ?, payment_method = ?, notes = ?, updated_at = ?
            WHERE id = ?;`,
      bind: [
        v.type,
        v.amountPaise,
        v.categoryId,
        v.description,
        v.date,
        v.paymentMethod,
        v.notes,
        nowIso,
        id,
      ],
    });

    const row = db.selectObject(
      `SELECT t.id, t.type, t.amount_paise, t.category_id, c.name AS category_name,
              t.description, t.date, t.payment_method, t.notes, t.created_at, t.updated_at
       FROM transactions t
       INNER JOIN categories c ON c.id = t.category_id
       WHERE t.id = ?;`,
      [id]
    );

    const triggeredAlerts =
      v.type === 'expense'
        ? evaluateAndRecordThresholds(db, v.date.slice(0, 7), v.categoryId)
        : [];

    return { transaction: mapTransactionRow(row), triggeredAlerts };
  });
}

/**
 * Delete a transaction by id.
 *
 * @param {object} db
 * @param {{ id: number }} payload
 */
export function deleteTransaction(db, { id }) {
  const numId = Number(id);
  db.exec({ sql: 'DELETE FROM transactions WHERE id = ?;', bind: [numId] });
  return { deletedId: numId };
}

/**
 * Compute Dashboard KPIs, recent transactions, category breakdown, and 12-month chart series.
 * Available Balance is cumulative all-time; monthly metrics reflect (year, month).
 *
 * @param {object} db
 * @param {{ year: number, month: number }} payload
 */
export function getDashboardSummary(db, { year, month }) {
  const periodMonth = formatYearMonth(year, month);
  const monthPattern = `${periodMonth}-%`;
  const yearPattern = `${year}-%`;

  const availableBalancePaise =
    db.selectValue(
      "SELECT COALESCE(SUM(CASE WHEN type = 'income' THEN amount_paise ELSE -amount_paise END), 0) FROM transactions;"
    ) ?? 0;

  const monthIncomePaise =
    db.selectValue(
      "SELECT COALESCE(SUM(amount_paise), 0) FROM transactions WHERE type = 'income' AND date LIKE ?;",
      [monthPattern]
    ) ?? 0;

  const monthExpensePaise =
    db.selectValue(
      "SELECT COALESCE(SUM(amount_paise), 0) FROM transactions WHERE type = 'expense' AND date LIKE ?;",
      [monthPattern]
    ) ?? 0;

  const recentTransactions = [];
  db.exec({
    sql: `SELECT t.id, t.type, t.amount_paise, t.category_id, c.name AS category_name,
                 t.description, t.date, t.payment_method, t.notes, t.created_at, t.updated_at
          FROM transactions t
          INNER JOIN categories c ON c.id = t.category_id
          WHERE t.date LIKE ?
          ORDER BY t.date DESC, t.id DESC
          LIMIT 8;`,
    bind: [monthPattern],
    rowMode: 'object',
    callback: (row) => recentTransactions.push(mapTransactionRow(row)),
  });

  const expenseByCategory = [];
  db.exec({
    sql: `SELECT c.id AS category_id, c.name AS category_name,
                 COALESCE(SUM(t.amount_paise), 0) AS total_paise
          FROM transactions t
          INNER JOIN categories c ON c.id = t.category_id
          WHERE t.type = 'expense' AND t.date LIKE ?
          GROUP BY c.id, c.name
          ORDER BY total_paise DESC, c.name COLLATE NOCASE ASC;`,
    bind: [monthPattern],
    rowMode: 'object',
    callback: (row) =>
      expenseByCategory.push({
        categoryId: row.category_id,
        categoryName: row.category_name,
        totalPaise: row.total_paise,
      }),
  });

  const monthBuckets = new Map();
  for (let m = 1; m <= 12; m += 1) {
    monthBuckets.set(String(m).padStart(2, '0'), {
      monthNumber: m,
      incomePaise: 0,
      expensePaise: 0,
    });
  }

  db.exec({
    sql: `SELECT substr(date, 6, 2) AS month_str, type, COALESCE(SUM(amount_paise), 0) AS total_paise
          FROM transactions
          WHERE date LIKE ?
          GROUP BY month_str, type;`,
    bind: [yearPattern],
    rowMode: 'object',
    callback: (row) => {
      const bucket = monthBuckets.get(row.month_str);
      if (!bucket) return;
      if (row.type === 'income') {
        bucket.incomePaise = row.total_paise;
      } else {
        bucket.expensePaise = row.total_paise;
      }
    },
  });

  return {
    periodMonth,
    availableBalancePaise,
    monthIncomePaise,
    monthExpensePaise,
    recentTransactions,
    expenseByCategory,
    monthlySeries12: Array.from(monthBuckets.values()),
  };
}
