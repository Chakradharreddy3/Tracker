import { BUDGET_THRESHOLDS } from '../../domain/constants.js';
import { formatYearMonth } from '../../domain/dates.js';
import { runInTransaction } from '../schema.js';

/**
 * Evaluate overall and optional category budgets for a YYYY-MM month and
 * persist newly crossed thresholds (50, 80, 100) without duplicate alerts.
 *
 * Must be invoked inside an active transaction or standalone safe context.
 *
 * @param {object} db
 * @param {string} periodMonth YYYY-MM
 * @param {number | null} [targetCategoryId]
 * @returns {Array<object>} Highest newly crossed alert per affected budget
 */
export function evaluateAndRecordThresholds(db, periodMonth, targetCategoryId = null) {
  const budgets = [];
  if (targetCategoryId) {
    db.exec({
      sql: `SELECT b.id, b.scope, b.category_id, b.limit_paise, c.name AS category_name
            FROM budgets b
            LEFT JOIN categories c ON c.id = b.category_id
            WHERE b.scope = 'overall' OR (b.scope = 'category' AND b.category_id = ?);`,
      bind: [targetCategoryId],
      rowMode: 'object',
      callback: (row) => budgets.push(row),
    });
  } else {
    db.exec({
      sql: `SELECT b.id, b.scope, b.category_id, b.limit_paise, c.name AS category_name
            FROM budgets b
            LEFT JOIN categories c ON c.id = b.category_id;`,
      rowMode: 'object',
      callback: (row) => budgets.push(row),
    });
  }

  if (budgets.length === 0) return [];

  const nowIso = new Date().toISOString();
  const datePattern = `${periodMonth}-%`;
  const triggeredAlerts = [];

  for (const budget of budgets) {
    const spentPaise =
      budget.scope === 'overall'
        ? db.selectValue(
            "SELECT COALESCE(SUM(amount_paise), 0) FROM transactions WHERE type = 'expense' AND date LIKE ?;",
            [datePattern]
          )
        : db.selectValue(
            "SELECT COALESCE(SUM(amount_paise), 0) FROM transactions WHERE type = 'expense' AND category_id = ? AND date LIKE ?;",
            [budget.category_id, datePattern]
          );

    const existingThresholds = new Set();
    db.exec({
      sql: 'SELECT threshold_percent FROM budget_alert_state WHERE budget_id = ? AND period_month = ?;',
      bind: [budget.id, periodMonth],
      rowMode: 'object',
      callback: (r) => existingThresholds.add(r.threshold_percent),
    });

    let highestNew = null;
    for (const threshold of BUDGET_THRESHOLDS) {
      const isCrossed = spentPaise * 100 >= budget.limit_paise * threshold;
      if (isCrossed && !existingThresholds.has(threshold)) {
        db.exec({
          sql: `INSERT OR IGNORE INTO budget_alert_state
                (budget_id, period_month, threshold_percent, triggered_at)
                VALUES (?, ?, ?, ?);`,
          bind: [budget.id, periodMonth, threshold, nowIso],
        });
        highestNew = threshold;
      }
    }

    if (highestNew !== null) {
      triggeredAlerts.push({
        budgetId: budget.id,
        scope: budget.scope,
        categoryId: budget.category_id,
        categoryName: budget.scope === 'overall' ? 'Overall Monthly Budget' : budget.category_name,
        periodMonth,
        thresholdPercent: highestNew,
        spentPaise,
        limitPaise: budget.limit_paise,
      });
    }
  }

  return triggeredAlerts;
}

/**
 * Fetch overall and category budgets with spending utilization for a month.
 *
 * @param {object} db
 * @param {{ year: number, month: number }} payload
 */
export function getBudgetsForMonth(db, { year, month }) {
  const periodMonth = formatYearMonth(year, month);
  const datePattern = `${periodMonth}-%`;

  const totalMonthExpensePaise =
    db.selectValue(
      "SELECT COALESCE(SUM(amount_paise), 0) FROM transactions WHERE type = 'expense' AND date LIKE ?;",
      [datePattern]
    ) ?? 0;

  const categorySpendMap = new Map();
  db.exec({
    sql: `SELECT category_id, COALESCE(SUM(amount_paise), 0) AS spent_paise
          FROM transactions
          WHERE type = 'expense' AND date LIKE ?
          GROUP BY category_id;`,
    bind: [datePattern],
    rowMode: 'object',
    callback: (row) => categorySpendMap.set(row.category_id, row.spent_paise),
  });

  const alertedMap = new Map();
  db.exec({
    sql: `SELECT budget_id, threshold_percent
          FROM budget_alert_state
          WHERE period_month = ?
          ORDER BY threshold_percent ASC;`,
    bind: [periodMonth],
    rowMode: 'object',
    callback: (row) => {
      const list = alertedMap.get(row.budget_id) ?? [];
      list.push(row.threshold_percent);
      alertedMap.set(row.budget_id, list);
    },
  });

  let overallBudget = null;
  const categoryBudgets = [];

  db.exec({
    sql: `SELECT b.id, b.scope, b.category_id, b.limit_paise, b.created_at, b.updated_at,
                 c.name AS category_name
          FROM budgets b
          LEFT JOIN categories c ON c.id = b.category_id
          ORDER BY CASE WHEN b.scope = 'overall' THEN 0 ELSE 1 END, c.name COLLATE NOCASE ASC;`,
    rowMode: 'object',
    callback: (row) => {
      const spentPaise =
        row.scope === 'overall'
          ? totalMonthExpensePaise
          : categorySpendMap.get(row.category_id) ?? 0;
      const remainingPaise = row.limit_paise - spentPaise;
      const utilizationPercent = Math.round((spentPaise * 1000) / row.limit_paise) / 10;

      const item = {
        id: row.id,
        scope: row.scope,
        categoryId: row.category_id,
        categoryName: row.scope === 'overall' ? 'Overall Monthly Budget' : row.category_name,
        limitPaise: row.limit_paise,
        spentPaise,
        remainingPaise,
        utilizationPercent,
        triggeredThresholds: alertedMap.get(row.id) ?? [],
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };

      if (row.scope === 'overall') {
        overallBudget = item;
      } else {
        categoryBudgets.push(item);
      }
    },
  });

  return { periodMonth, overallBudget, categoryBudgets };
}

/**
 * Create or update a recurring monthly budget and evaluate active month alerts.
 *
 * @param {object} db
 * @param {{ scope: 'overall' | 'category', categoryId?: number | null, limitPaise: number, activeYear: number, activeMonth: number }} payload
 */
export function upsertBudget(db, payload) {
  const { scope, categoryId = null, limitPaise, activeYear, activeMonth } = payload ?? {};

  if (scope !== 'overall' && scope !== 'category') {
    const err = new Error('Budget scope must be overall or category.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  if (!Number.isSafeInteger(limitPaise) || limitPaise <= 0) {
    const err = new Error('Budget limit must be greater than ₹0.00.');
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  return runInTransaction(db, () => {
    const nowIso = new Date().toISOString();
    let budgetId;

    if (scope === 'overall') {
      const existingId = db.selectValue("SELECT id FROM budgets WHERE scope = 'overall';");
      if (existingId) {
        db.exec({
          sql: 'UPDATE budgets SET limit_paise = ?, updated_at = ? WHERE id = ?;',
          bind: [limitPaise, nowIso, existingId],
        });
        budgetId = existingId;
      } else {
        db.exec({
          sql: "INSERT INTO budgets (scope, category_id, limit_paise, created_at, updated_at) VALUES ('overall', NULL, ?, ?, ?);",
          bind: [limitPaise, nowIso, nowIso],
        });
        budgetId = db.selectValue('SELECT last_insert_rowid();');
      }
    } else {
      const cat = db.selectObject('SELECT id, type FROM categories WHERE id = ?;', [
        Number(categoryId),
      ]);
      if (!cat || cat.type !== 'expense') {
        const err = new Error('Category budgets must reference a valid expense category.');
        err.code = 'VALIDATION_ERROR';
        throw err;
      }
      const existingId = db.selectValue(
        "SELECT id FROM budgets WHERE scope = 'category' AND category_id = ?;",
        [cat.id]
      );
      if (existingId) {
        db.exec({
          sql: 'UPDATE budgets SET limit_paise = ?, updated_at = ? WHERE id = ?;',
          bind: [limitPaise, nowIso, existingId],
        });
        budgetId = existingId;
      } else {
        db.exec({
          sql: "INSERT INTO budgets (scope, category_id, limit_paise, created_at, updated_at) VALUES ('category', ?, ?, ?, ?);",
          bind: [cat.id, limitPaise, nowIso, nowIso],
        });
        budgetId = db.selectValue('SELECT last_insert_rowid();');
      }
    }

    const periodMonth = formatYearMonth(activeYear, activeMonth);
    const triggeredAlerts = evaluateAndRecordThresholds(
      db,
      periodMonth,
      scope === 'category' ? Number(categoryId) : null
    );

    const budget = db.selectObject(
      `SELECT b.id, b.scope, b.category_id, b.limit_paise, b.created_at, b.updated_at, c.name AS category_name
       FROM budgets b
       LEFT JOIN categories c ON c.id = b.category_id
       WHERE b.id = ?;`,
      [budgetId]
    );

    return {
      budget: {
        id: budget.id,
        scope: budget.scope,
        categoryId: budget.category_id,
        categoryName:
          budget.scope === 'overall' ? 'Overall Monthly Budget' : budget.category_name,
        limitPaise: budget.limit_paise,
        createdAt: budget.created_at,
        updatedAt: budget.updated_at,
      },
      triggeredAlerts,
    };
  });
}

/**
 * Delete a recurring budget by id.
 *
 * @param {object} db
 * @param {{ id: number }} payload
 */
export function deleteBudget(db, { id }) {
  const numId = Number(id);
  db.exec({ sql: 'DELETE FROM budgets WHERE id = ?;', bind: [numId] });
  return { deletedId: numId };
}
