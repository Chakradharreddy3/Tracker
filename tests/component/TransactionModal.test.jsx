import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TransactionModal } from '../../src/components/transactions/TransactionModal.jsx';

vi.mock('../../src/hooks/useCategories.js', () => ({
  useCategories: () => ({
    categories: [
      { id: 1, name: 'Food', type: 'expense', isPredefined: true },
      { id: 2, name: 'Salary', type: 'income', isPredefined: true },
      { id: 3, name: 'Refunds', type: 'income', isPredefined: true },
    ],
  }),
}));

describe('TransactionModal', () => {
  it('validates required fields and submits exact integer paise', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue({});
    const onClose = vi.fn();

    render(
      <TransactionModal
        isOpen
        defaultType="expense"
        onClose={onClose}
        onSubmit={onSubmit}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Add Transaction' }));
    expect(screen.getByText('Amount is required.')).toBeInTheDocument();
    expect(screen.getByText('Description is required.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Amount/i), '1250.50');
    await user.type(screen.getByLabelText(/Description/i), 'Weekly groceries');
    await user.click(screen.getByRole('button', { name: 'Add Transaction' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'expense',
          amountPaise: 125050,
          categoryId: 1,
          description: 'Weekly groceries',
          paymentMethod: 'UPI',
        })
      );
      expect(onClose).toHaveBeenCalled();
    });
  });
});
