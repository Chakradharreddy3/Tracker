import { useMemo, useState } from 'react';
import { formatPaiseToInr, parseRupeesToPaise } from '../../domain/currency.js';
import { useCategories } from '../../hooks/useCategories.js';
import { useTransactions } from '../../hooks/useTransactions.js';
import { Button } from '../common/Button.jsx';
import { Card } from '../common/Card.jsx';
import { ConfirmDialog } from '../common/ConfirmDialog.jsx';
import { ErrorBanner } from '../common/ErrorBanner.jsx';
import { LoadingState } from '../common/LoadingState.jsx';
import { PageHeader } from '../layout/PageHeader.jsx';
import { CategoryManagerModal } from './CategoryManagerModal.jsx';
import { TransactionFilters } from './TransactionFilters.jsx';
import { TransactionModal } from './TransactionModal.jsx';
import { TransactionTable } from './TransactionTable.jsx';

const INITIAL_FILTERS = {
  search: '',
  categoryId: '',
  paymentMethod: '',
  dateFrom: '',
  dateTo: '',
  minRupees: '',
  maxRupees: '',
  sortBy: 'date',
  sortDir: 'desc',
};

function parseFilterPaise(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed === '0' || trimmed === '0.0' || trimmed === '0.00') return 0;
  const parsed = parseRupeesToPaise(trimmed);
  return parsed.ok ? parsed.paise : undefined;
}

export function TransactionLedgerView({ type, title, description, addLabel }) {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [deletingTx, setDeletingTx] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { categories } = useCategories(type);

  const queryFilters = useMemo(
    () => ({
      type,
      search: filters.search,
      categoryId: filters.categoryId,
      paymentMethod: filters.paymentMethod,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      minPaise: parseFilterPaise(filters.minRupees),
      maxPaise: parseFilterPaise(filters.maxRupees),
      sortBy: filters.sortBy,
      sortDir: filters.sortDir,
    }),
    [type, filters]
  );

  const {
    transactions,
    loading,
    error,
    createTransaction,
    updateTransaction,
    deleteTransaction,
  } = useTransactions(queryFilters);

  const filteredTotalPaise = useMemo(
    () => transactions.reduce((sum, tx) => sum + tx.amountPaise, 0),
    [transactions]
  );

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

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            <Button variant="secondary" onClick={() => setCatModalOpen(true)}>
              Manage Categories
            </Button>
            <Button
              onClick={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
            >
              {addLabel}
            </Button>
          </>
        }
      />

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Matching {title} Total</span>
          <span
            className={`kpi-value tabular-nums ${
              type === 'income' ? 'text-income' : 'text-expense'
            }`}
          >
            {formatPaiseToInr(filteredTotalPaise)}
          </span>
          <span className="kpi-meta">{transactions.length} transaction(s) shown</span>
        </div>
      </div>

      <Card title="Search & Filters">
        <TransactionFilters
          filters={filters}
          categories={categories}
          onChange={setFilters}
          onClear={() => setFilters(INITIAL_FILTERS)}
        />
      </Card>

      {error && <ErrorBanner message={error} />}

      <Card title={`${title} Ledger`}>
        {loading ? (
          <LoadingState message={`Loading ${title.toLowerCase()}…`} />
        ) : (
          <TransactionTable
            transactions={transactions}
            onEdit={(tx) => {
              setEditingTx(tx);
              setModalOpen(true);
            }}
            onDelete={(tx) => setDeletingTx(tx)}
            emptyTitle={`No ${title.toLowerCase()} records yet`}
            emptyDescription={
              type === 'income'
                ? 'Record salary, freelance earnings, gifts, or refunds using Add Income.'
                : 'Record your daily spending using Add Expense.'
            }
            emptyAction={
              <Button
                onClick={() => {
                  setEditingTx(null);
                  setModalOpen(true);
                }}
              >
                {addLabel}
              </Button>
            }
          />
        )}
      </Card>

      <TransactionModal
        isOpen={modalOpen}
        initialTransaction={editingTx}
        defaultType={type}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSave}
      />

      <CategoryManagerModal
        isOpen={catModalOpen}
        type={type}
        onClose={() => setCatModalOpen(false)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTx)}
        title="Delete Transaction"
        message={`Delete "${deletingTx?.description}" (${
          deletingTx ? formatPaiseToInr(deletingTx.amountPaise) : ''
        })?`}
        details="This permanently removes the transaction and recalculates your Dashboard, Analytics, and Budget totals."
        confirmLabel="Delete"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </>
  );
}
