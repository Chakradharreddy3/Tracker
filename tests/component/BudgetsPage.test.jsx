import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BudgetsPage } from '../../src/pages/BudgetsPage.jsx';

vi.mock('../../src/hooks/useBudgets.js', () => ({
  useBudgets: () => ({
    loading: false,
    error: '',
    overallBudget: {
      id: 1,
      scope: 'overall',
      categoryId: null,
      categoryName: 'Overall Monthly Budget',
      limitPaise: 1000000,
      spentPaise: 1100000,
      remainingPaise: -100000,
      utilizationPercent: 110,
      triggeredThresholds: [50, 80, 100],
    },
    categoryBudgets: [],
    saveBudget: vi.fn(),
    removeBudget: vi.fn(),
  }),
}));

vi.mock('../../src/hooks/useCategories.js', () => ({
  useCategories: () => ({
    categories: [{ id: 1, name: 'Food', type: 'expense', isPredefined: true }],
  }),
}));

describe('BudgetsPage', () => {
  it('renders over-budget deficit and threshold badge cleanly', () => {
    render(<BudgetsPage />);

    expect(screen.getByText('Overall Monthly Budget')).toBeInTheDocument();
    expect(screen.getByText('100%+ Limit Reached')).toBeInTheDocument();
    expect(screen.getByText('₹1,000.00 over budget')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '110');
  });
});
