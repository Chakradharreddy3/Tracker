import { TransactionLedgerView } from '../components/transactions/TransactionLedgerView.jsx';

export function ExpensesPage() {
  return (
    <TransactionLedgerView
      type="expense"
      title="Expenses"
      description="Track, search, filter, and categorize all your personal expenses."
      addLabel="Add Expense"
    />
  );
}
