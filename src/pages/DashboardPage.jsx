import { useMemo, useState } from 'react';
import { formatPaiseToInr } from '../domain/currency.js';
import { MONTH_NAMES } from '../domain/dates.js';
import { useDashboard } from '../hooks/useDashboard.js';
import { useTransactions } from '../hooks/useTransactions.js';
import { Button } from '../components/common/Button.jsx';
import { Card } from '../components/common/Card.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { ErrorBanner } from '../components/common/ErrorBanner.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { CategoryBreakdownChart } from '../components/charts/CategoryBreakdownChart.jsx';
import { IncomeExpenseBarChart } from '../components/charts/IncomeExpenseBarChart.jsx';
import { PageHeader } from '../components/layout/PageHeader.jsx';
import { TransactionModal } from '../components/transactions/TransactionModal.jsx';
import { TransactionTable } from '../components/transactions/TransactionTable.jsx';

export function DashboardPage({ onNavigate }) {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { summary, loading, error } = useDashboard(selectedYear, selectedMonth);
  const { createTransaction, updateTransaction, deleteTransaction } = useTransactions({});

  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    const years = [];
    for (let y = current + 1; y >= current - 6; y -= 1) {
      years.push(y);
    }
    return years;
  }, []);

  const handleSave = async (payload) => {
    if (editingTx) {
      await updateTransaction(payload);
    } else {
      await createTransaction(payload);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTx) return;
    setIsDeleting(true);
    try {
      await deleteTransaction(deletingTx.id);
      setDeletingTx(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const monthLabel = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Overview of your personal balance, monthly cashflow, and recent activity."
        actions={
          <>
            <label className="sr-only" htmlFor="dash-month">
              Select Month
            </label>
            <select
              id="dash-month"
              className="select"
              style={{ width: 'auto' }}
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="dash-year">
              Select Year
            </label>
            <select
              id="dash-year"
              className="select"
              style={{ width: 'auto' }}
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <Button
              onClick={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
            >
              Quick Add Transaction
            </Button>
          </>
        }
      />

      {error && <ErrorBanner message={error} />}

      {loading && !summary ? (
        <LoadingState message="Loading dashboard…" />
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <span className="kpi-label">Available Balance (All-Time)</span>
              <span
                className={`kpi-value tabular-nums ${
                  (summary?.availableBalancePaise ?? 0) < 0 ? 'text-expense' : ''
                }`}
              >
                {formatPaiseToInr(summary?.availableBalancePaise ?? 0)}
              </span>
              <span className="kpi-meta">All-time Total Income minus Total Expenses</span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Total Income ({monthLabel})</span>
              <span className="kpi-value tabular-nums text-income">
                {formatPaiseToInr(summary?.monthIncomePaise ?? 0)}
              </span>
              <span className="kpi-meta">Includes salary, freelance, and refunds</span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Total Expenses ({monthLabel})</span>
              <span className="kpi-value tabular-nums text-expense">
                {formatPaiseToInr(summary?.monthExpensePaise ?? 0)}
              </span>
              <span className="kpi-meta">Selected month total spending</span>
            </div>
          </div>

          <div className="two-col-grid">
            <Card title={`Monthly Income vs. Expenses (${selectedYear})`}>
              <IncomeExpenseBarChart
                series={summary?.monthlySeries12 ?? []}
                labelMode="monthNumber"
              />
            </Card>

            <Card title={`Expense Category Breakdown (${monthLabel})`}>
              <CategoryBreakdownChart
                items={summary?.expenseByCategory ?? []}
                emptyTitle="No expenses for this month"
                emptyDescription="Expense transactions recorded in this month will appear broken down by category."
              />
            </Card>
          </div>

          <Card
            title={`Recent Transactions (${monthLabel})`}
            action={
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="secondary" size="sm" onClick={() => onNavigate('income')}>
                  All Income
                </Button>
                <Button variant="secondary" size="sm" onClick={() => onNavigate('expenses')}>
                  All Expenses
                </Button>
              </div>
            }
          >
            <TransactionTable
              transactions={summary?.recentTransactions ?? []}
              onEdit={(tx) => {
                setEditingTx(tx);
                setModalOpen(true);
              }}
              onDelete={(tx) => setDeletingTx(tx)}
              emptyTitle="No transactions in this month"
              emptyDescription="Use Quick Add Transaction to record your first income or expense."
              emptyAction={
                <Button
                  onClick={() => {
                    setEditingTx(null);
                    setModalOpen(true);
                  }}
                >
                  Quick Add Transaction
                </Button>
              }
            />
          </Card>
        </>
      )}

      <TransactionModal
        isOpen={modalOpen}
        initialTransaction={editingTx}
        defaultType="expense"
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSave}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTx)}
        title="Delete Transaction"
        message={`Delete "${deletingTx?.description}" (${
          deletingTx ? formatPaiseToInr(deletingTx.amountPaise) : ''
        })?`}
        details="Your Available Balance and monthly summaries will update immediately."
        confirmLabel="Delete"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </>
  );
}
