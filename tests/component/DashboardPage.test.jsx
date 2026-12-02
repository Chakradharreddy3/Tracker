import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppContext } from '../../src/context/contexts.js';
import { DashboardPage } from '../../src/pages/DashboardPage.jsx';

vi.mock('../../src/hooks/useDashboard.js', () => ({
  useDashboard: () => ({
    loading: false,
    error: '',
    summary: {
      availableBalancePaise: 150000,
      monthIncomePaise: 500000,
      monthExpensePaise: 350000,
      recentTransactions: [],
      expenseByCategory: [],
      monthlySeries12: [],
    },
  }),
}));

vi.mock('../../src/hooks/useTransactions.js', () => ({
  useTransactions: () => ({
    createTransaction: vi.fn(),
    updateTransaction: vi.fn(),
    deleteTransaction: vi.fn(),
  }),
}));

describe('DashboardPage', () => {
  it('displays cumulative available balance and selected month summaries', () => {
    render(
      <AppContext.Provider
        value={{
          dataVersion: 0,
          bumpDataVersion: vi.fn(),
          pushToast: vi.fn(),
          notifyBudgetAlerts: vi.fn(),
        }}
      >
        <DashboardPage onNavigate={vi.fn()} />
      </AppContext.Provider>
    );

    expect(screen.getByText('₹1,500.00')).toBeInTheDocument();
    expect(screen.getByText('₹5,000.00')).toBeInTheDocument();
    expect(screen.getByText('₹3,500.00')).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Quick Add Transaction' }).length
    ).toBeGreaterThanOrEqual(1);
  });
});
