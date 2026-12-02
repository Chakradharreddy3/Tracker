import { TransactionLedgerView } from '../components/transactions/TransactionLedgerView.jsx';

export function IncomePage() {
  return (
    <TransactionLedgerView
      type="income"
      title="Income"
      description="Track salary, freelance earnings, investments, gifts, refunds, and custom income sources."
      addLabel="Add Income"
    />
  );
}
