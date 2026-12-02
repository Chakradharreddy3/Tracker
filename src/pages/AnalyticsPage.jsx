import { useState } from 'react';
import { formatPaiseToInr } from '../domain/currency.js';
import {
  formatIsoToDisplay,
  getMonthDateBounds,
  MONTH_NAMES,
  validateDateRange,
} from '../domain/dates.js';
import { useAnalytics } from '../hooks/useAnalytics.js';
import { Button } from '../components/common/Button.jsx';
import { Card } from '../components/common/Card.jsx';
import { ErrorBanner } from '../components/common/ErrorBanner.jsx';
import { FormField } from '../components/common/FormField.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { CategoryBreakdownChart } from '../components/charts/CategoryBreakdownChart.jsx';
import { DailySpendingTrendChart } from '../components/charts/DailySpendingTrendChart.jsx';
import { IncomeExpenseBarChart } from '../components/charts/IncomeExpenseBarChart.jsx';
import { PageHeader } from '../components/layout/PageHeader.jsx';

export function AnalyticsPage() {
  const now = new Date();
  const initialBounds = getMonthDateBounds(now.getFullYear(), now.getMonth() + 1);

  const [draftFrom, setDraftFrom] = useState(initialBounds.startDate);
  const [draftTo, setDraftTo] = useState(initialBounds.endDate);
  const [appliedRange, setAppliedRange] = useState(initialBounds);
  const [rangeError, setRangeError] = useState('');

  const [compYear, setCompYear] = useState(now.getFullYear());
  const [compMonth, setCompMonth] = useState(now.getMonth() + 1);

  const { report, loading, error } = useAnalytics(
    appliedRange.startDate,
    appliedRange.endDate,
    compYear,
    compMonth
  );

  const handleApplyRange = (e) => {
    e.preventDefault();
    const check = validateDateRange(draftFrom, draftTo);
    if (!check.ok) {
      setRangeError(check.error);
      return;
    }
    setRangeError('');
    setAppliedRange({ startDate: draftFrom, endDate: draftTo });
  };

  const applyPresetYear = () => {
    const yr = now.getFullYear();
    const range = { startDate: `${yr}-01-01`, endDate: `${yr}-12-31` };
    setDraftFrom(range.startDate);
    setDraftTo(range.endDate);
    setRangeError('');
    setAppliedRange(range);
  };

  const savingsPctDisplay =
    report?.savingsPercent === null || report?.savingsPercent === undefined
      ? '—'
      : `${report.savingsPercent.toFixed(1)}%`;

  const mom = report?.monthOverMonth;

  return (
    <>
      <PageHeader
        title="Analytics & Reports"
        description="Analyze category breakdowns, daily spending trends, savings rate, and custom date ranges."
      />

      <Card title="Custom Date-Range Filter">
        <form onSubmit={handleApplyRange} className="filter-bar">
          <FormField id="analytics-from" label="Start Date">
            <input
              id="analytics-from"
              type="date"
              className="input"
              value={draftFrom}
              onChange={(e) => setDraftFrom(e.target.value)}
            />
          </FormField>

          <FormField id="analytics-to" label="End Date">
            <input
              id="analytics-to"
              type="date"
              className="input"
              value={draftTo}
              onChange={(e) => setDraftTo(e.target.value)}
            />
          </FormField>

          <FormField id="analytics-comp-month" label="MoM Reference Month">
            <select
              id="analytics-comp-month"
              className="select"
              value={compMonth}
              onChange={(e) => setCompMonth(Number(e.target.value))}
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="analytics-comp-year" label="MoM Reference Year">
            <input
              id="analytics-comp-year"
              type="number"
              className="input"
              min={2000}
              max={2100}
              value={compYear}
              onChange={(e) => setCompYear(Number(e.target.value) || now.getFullYear())}
            />
          </FormField>

          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="submit">Apply Range</Button>
            <Button variant="secondary" onClick={applyPresetYear}>
              This Year
            </Button>
          </div>
        </form>

        {rangeError && (
          <div style={{ marginTop: 10 }}>
            <ErrorBanner message={rangeError} onDismiss={() => setRangeError('')} />
          </div>
        )}
      </Card>

      {error && <ErrorBanner message={error} />}

      {loading && !report ? (
        <LoadingState message="Calculating analytics…" />
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <span className="kpi-label">Savings Amount</span>
              <span
                className={`kpi-value tabular-nums ${
                  (report?.savingsPaise ?? 0) >= 0 ? 'text-income' : 'text-expense'
                }`}
              >
                {formatPaiseToInr(report?.savingsPaise ?? 0)}
              </span>
              <span className="kpi-meta">
                {formatIsoToDisplay(appliedRange.startDate)} to{' '}
                {formatIsoToDisplay(appliedRange.endDate)}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Savings Percentage</span>
              <span className="kpi-value tabular-nums">{savingsPctDisplay}</span>
              <span className="kpi-meta">
                {report?.totalIncomePaise > 0
                  ? `Income: ${formatPaiseToInr(report.totalIncomePaise)}`
                  : 'Displays — when total income is ₹0.00'}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Highest Spending Category</span>
              <span className="kpi-value" style={{ fontSize: 20 }}>
                {report?.highestExpenseCategory?.categoryName ?? '—'}
              </span>
              <span className="kpi-meta tabular-nums">
                {report?.highestExpenseCategory
                  ? formatPaiseToInr(report.highestExpenseCategory.totalPaise)
                  : 'No expenses in range'}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">
                Month-over-Month ({mom?.currentPeriod} vs {mom?.previousPeriod})
              </span>
              <span className="kpi-value tabular-nums" style={{ fontSize: 18 }}>
                {mom
                  ? `Exp ${formatPaiseToInr(mom.expenseDeltaPaise, { includePlus: true })}`
                  : '—'}
              </span>
              <span className="kpi-meta tabular-nums">
                {mom
                  ? `Inc ${formatPaiseToInr(mom.incomeDeltaPaise, { includePlus: true })}${
                      mom.expenseChangePercent !== null
                        ? ` · Exp ${mom.expenseChangePercent > 0 ? '+' : ''}${
                            mom.expenseChangePercent
                          }%`
                        : ''
                    }`
                  : ''}
              </span>
            </div>
          </div>

          <div className="two-col-grid">
            <Card title="Daily Spending Trend">
              <DailySpendingTrendChart items={report?.dailyTrend ?? []} />
            </Card>

            <Card title="Monthly Income vs. Expense Comparison">
              <IncomeExpenseBarChart
                series={report?.monthlyComparison ?? []}
                labelMode="periodMonth"
              />
            </Card>
          </div>

          <div className="two-col-grid">
            <Card title="Category-Wise Expense Breakdown">
              <CategoryBreakdownChart
                items={report?.expenseByCategory ?? []}
                emptyTitle="No expense data in range"
                emptyDescription="Expense breakdown will appear when expenses exist in the selected dates."
              />
            </Card>

            <Card title="Category-Wise Income Breakdown">
              <CategoryBreakdownChart
                items={report?.incomeByCategory ?? []}
                emptyTitle="No income data in range"
                emptyDescription="Income breakdown will appear when income exists in the selected dates."
              />
            </Card>
          </div>
        </>
      )}
    </>
  );
}
