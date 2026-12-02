import { formatYearMonth, validateDateRange } from '../../domain/dates.js';

function enumerateDaysIfCompact(dateFrom, dateTo) {
  const start = new Date(`${dateFrom}T00:00:00Z`);
  const end = new Date(`${dateTo}T00:00:00Z`);
  const diffDays = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (diffDays <= 0 || diffDays > 92) return null;

  const days = [];
  for (let i = 0; i < diffDays; i += 1) {
    const dt = new Date(start.getTime() + i * 86_400_000);
    days.push(dt.toISOString().slice(0, 10));
  }
  return days;
}

function getPreviousYearMonth(year, month) {
  if (month === 1) {
    return { year: year - 1, month: 12 };
  }
  return { year, month: month - 1 };
}

/**
 * Compute comprehensive analytics report for an inclusive custom date range
 * plus month-over-month comparison for the selected reference month.
 *
 * @param {object} db
 * @param {{ dateFrom: string, dateTo: string, comparisonYear: number, comparisonMonth: number }} payload
 */
export function getAnalyticsReport(db, payload) {
  const { dateFrom, dateTo, comparisonYear, comparisonMonth } = payload ?? {};
  const rangeCheck = validateDateRange(dateFrom, dateTo);
  if (!rangeCheck.ok) {
    const err = new Error(rangeCheck.error);
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const totalIncomePaise =
    db.selectValue(
      "SELECT COALESCE(SUM(amount_paise), 0) FROM transactions WHERE type = 'income' AND date >= ? AND date <= ?;",
      [dateFrom, dateTo]
    ) ?? 0;

  const totalExpensePaise =
    db.selectValue(
      "SELECT COALESCE(SUM(amount_paise), 0) FROM transactions WHERE type = 'expense' AND date >= ? AND date <= ?;",
      [dateFrom, dateTo]
    ) ?? 0;

  const savingsPaise = totalIncomePaise - totalExpensePaise;
  const savingsPercent =
    totalIncomePaise > 0
      ? Math.round((savingsPaise * 1000) / totalIncomePaise) / 10
      : null;

  const incomeByCategory = [];
  db.exec({
    sql: `SELECT c.id AS category_id, c.name AS category_name,
                 COALESCE(SUM(t.amount_paise), 0) AS total_paise
          FROM transactions t
          INNER JOIN categories c ON c.id = t.category_id
          WHERE t.type = 'income' AND t.date >= ? AND t.date <= ?
          GROUP BY c.id, c.name
          ORDER BY total_paise DESC, c.name COLLATE NOCASE ASC;`,
    bind: [dateFrom, dateTo],
    rowMode: 'object',
    callback: (row) =>
      incomeByCategory.push({
        categoryId: row.category_id,
        categoryName: row.category_name,
        totalPaise: row.total_paise,
      }),
  });

  const expenseByCategory = [];
  db.exec({
    sql: `SELECT c.id AS category_id, c.name AS category_name,
                 COALESCE(SUM(t.amount_paise), 0) AS total_paise
          FROM transactions t
          INNER JOIN categories c ON c.id = t.category_id
          WHERE t.type = 'expense' AND t.date >= ? AND t.date <= ?
          GROUP BY c.id, c.name
          ORDER BY total_paise DESC, c.name COLLATE NOCASE ASC;`,
    bind: [dateFrom, dateTo],
    rowMode: 'object',
    callback: (row) =>
      expenseByCategory.push({
        categoryId: row.category_id,
        categoryName: row.category_name,
        totalPaise: row.total_paise,
      }),
  });

  const highestExpenseCategory = expenseByCategory[0] ?? null;

  const monthlyMap = new Map();
  db.exec({
    sql: `SELECT substr(date, 1, 7) AS period_month, type, COALESCE(SUM(amount_paise), 0) AS total_paise
          FROM transactions
          WHERE date >= ? AND date <= ?
          GROUP BY period_month, type
          ORDER BY period_month ASC;`,
    bind: [dateFrom, dateTo],
    rowMode: 'object',
    callback: (row) => {
      const entry = monthlyMap.get(row.period_month) ?? {
        periodMonth: row.period_month,
        incomePaise: 0,
        expensePaise: 0,
      };
      if (row.type === 'income') {
        entry.incomePaise = row.total_paise;
      } else {
        entry.expensePaise = row.total_paise;
      }
      monthlyMap.set(row.period_month, entry);
    },
  });

  const dailyRawMap = new Map();
  db.exec({
    sql: `SELECT date, COALESCE(SUM(amount_paise), 0) AS expense_paise
          FROM transactions
          WHERE type = 'expense' AND date >= ? AND date <= ?
          GROUP BY date
          ORDER BY date ASC;`,
    bind: [dateFrom, dateTo],
    rowMode: 'object',
    callback: (row) => dailyRawMap.set(row.date, row.expense_paise),
  });

  const compactDays = enumerateDaysIfCompact(dateFrom, dateTo);
  const dailyTrend = compactDays
    ? compactDays.map((date) => ({
        date,
        expensePaise: dailyRawMap.get(date) ?? 0,
      }))
    : Array.from(dailyRawMap.entries()).map(([date, expensePaise]) => ({
        date,
        expensePaise,
      }));

  // Month-over-month comparison
  const currYm = formatYearMonth(comparisonYear, comparisonMonth);
  const prev = getPreviousYearMonth(comparisonYear, comparisonMonth);
  const prevYm = formatYearMonth(prev.year, prev.month);

  const currentIncomePaise =
    db.selectValue(
      "SELECT COALESCE(SUM(amount_paise), 0) FROM transactions WHERE type = 'income' AND date LIKE ?;",
      [`${currYm}-%`]
    ) ?? 0;
  const previousIncomePaise =
    db.selectValue(
      "SELECT COALESCE(SUM(amount_paise), 0) FROM transactions WHERE type = 'income' AND date LIKE ?;",
      [`${prevYm}-%`]
    ) ?? 0;

  const currentExpensePaise =
    db.selectValue(
      "SELECT COALESCE(SUM(amount_paise), 0) FROM transactions WHERE type = 'expense' AND date LIKE ?;",
      [`${currYm}-%`]
    ) ?? 0;
  const previousExpensePaise =
    db.selectValue(
      "SELECT COALESCE(SUM(amount_paise), 0) FROM transactions WHERE type = 'expense' AND date LIKE ?;",
      [`${prevYm}-%`]
    ) ?? 0;

  return {
    dateFrom,
    dateTo,
    totalIncomePaise,
    totalExpensePaise,
    savingsPaise,
    savingsPercent,
    incomeByCategory,
    expenseByCategory,
    highestExpenseCategory,
    monthlyComparison: Array.from(monthlyMap.values()),
    dailyTrend,
    monthOverMonth: {
      currentPeriod: currYm,
      previousPeriod: prevYm,
      currentIncomePaise,
      previousIncomePaise,
      incomeDeltaPaise: currentIncomePaise - previousIncomePaise,
      incomeChangePercent:
        previousIncomePaise > 0
          ? Math.round(((currentIncomePaise - previousIncomePaise) * 1000) / previousIncomePaise) /
            10
          : null,
      currentExpensePaise,
      previousExpensePaise,
      expenseDeltaPaise: currentExpensePaise - previousExpensePaise,
      expenseChangePercent:
        previousExpensePaise > 0
          ? Math.round(((currentExpensePaise - previousExpensePaise) * 1000) / previousExpensePaise) /
            10
          : null,
    },
  };
}
