import { formatPaiseToInr } from '../../domain/currency.js';
import { formatIsoToDisplay } from '../../domain/dates.js';
import { Button } from '../common/Button.jsx';
import { EmptyState } from '../common/EmptyState.jsx';

export function TransactionTable({
  transactions,
  onEdit,
  onDelete,
  emptyTitle = 'No transactions found',
  emptyDescription = 'Add a transaction or adjust your filters to see records here.',
  emptyAction,
}) {
  if (!transactions || transactions.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Description</th>
            <th>Category</th>
            <th>Payment Method</th>
            <th className="numeric">Amount</th>
            {(onEdit || onDelete) && <th className="numeric">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {transactions.map((tx) => (
            <tr key={tx.id}>
              <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                {formatIsoToDisplay(tx.date)}
              </td>
              <td>
                <div style={{ fontWeight: 500 }}>{tx.description}</div>
                {tx.notes && (
                  <div className="field-hint" style={{ marginTop: 2 }}>
                    {tx.notes}
                  </div>
                )}
              </td>
              <td>
                <span
                  className={`badge ${
                    tx.type === 'income' ? 'badge-income' : 'badge-expense'
                  }`}
                >
                  {tx.categoryName}
                </span>
              </td>
              <td>{tx.paymentMethod}</td>
              <td
                className={`numeric tabular-nums ${
                  tx.type === 'income' ? 'text-income' : 'text-expense'
                }`}
                style={{ fontWeight: 600, whiteSpace: 'nowrap' }}
              >
                {formatPaiseToInr(tx.amountPaise, {
                  includePlus: tx.type === 'income',
                })}
              </td>
              {(onEdit || onDelete) && (
                <td className="numeric">
                  <div className="row-actions">
                    {onEdit && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onEdit(tx)}
                      >
                        Edit
                      </Button>
                    )}
                    {onDelete && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => onDelete(tx)}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
