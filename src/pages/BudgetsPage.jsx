import { useMemo, useState } from 'react';
import { formatPaiseDecimal } from '../domain/currency.js';
import { MONTH_NAMES } from '../domain/dates.js';
import { validateBudgetLimitInput } from '../domain/validation.js';
import { useBudgets } from '../hooks/useBudgets.js';
import { useCategories } from '../hooks/useCategories.js';
import { BudgetCard } from '../components/budgets/BudgetCard.jsx';
import { Button } from '../components/common/Button.jsx';
import { Card } from '../components/common/Card.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ErrorBanner } from '../components/common/ErrorBanner.jsx';
import { FormField } from '../components/common/FormField.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { PageHeader } from '../components/layout/PageHeader.jsx';

export function BudgetsPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const { overallBudget, categoryBudgets, loading, error, saveBudget, removeBudget } =
    useBudgets(year, month);
  const { categories: expenseCategories } = useCategories('expense');

  const [modalOpen, setModalOpen] = useState(false);
  const [scope, setScope] = useState('overall');
  const [categoryId, setCategoryId] = useState('');
  const [limitInput, setLimitInput] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [deletingBudget, setDeletingBudget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 6 }, (_, i) => current + 1 - i);
  }, []);

  const openCreateModal = (targetScope = 'overall') => {
    setScope(targetScope);
    if (targetScope === 'overall' && overallBudget) {
      setLimitInput(formatPaiseDecimal(overallBudget.limitPaise));
      setCategoryId('');
    } else {
      setLimitInput('');
      setCategoryId(expenseCategories[0] ? String(expenseCategories[0].id) : '');
    }
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (budget) => {
    setScope(budget.scope);
    setCategoryId(budget.categoryId ? String(budget.categoryId) : '');
    setLimitInput(formatPaiseDecimal(budget.limitPaise));
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    const checked = validateBudgetLimitInput(limitInput);
    if (!checked.ok) {
      setFormError(checked.error);
      return;
    }

    if (scope === 'category' && !categoryId) {
      setFormError('Please select an expense category.');
      return;
    }

    setIsSaving(true);
    try {
      await saveBudget({
        scope,
        categoryId: scope === 'category' ? Number(categoryId) : null,
        limitPaise: checked.limitPaise,
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err?.message || 'Unable to save budget.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingBudget) return;
    setIsDeleting(true);
    try {
      await removeBudget(deletingBudget.id);
      setDeletingBudget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const hasAnyBudget = Boolean(overallBudget) || categoryBudgets.length > 0;

  return (
    <>
      <PageHeader
        title="Budgets"
        description="Set recurring monthly spending limits overall and by expense category, with 50%, 80%, and 100% alerts."
        actions={
          <>
            <select
              aria-label="Select Budget Month"
              className="select"
              style={{ width: 'auto' }}
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>

            <select
              aria-label="Select Budget Year"
              className="select"
              style={{ width: 'auto' }}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <Button variant="secondary" onClick={() => openCreateModal('overall')}>
              {overallBudget ? 'Edit Overall Budget' : 'Set Overall Budget'}
            </Button>
            <Button onClick={() => openCreateModal('category')}>
              Add Category Budget
            </Button>
          </>
        }
      />

      {error && <ErrorBanner message={error} />}

      {loading && !hasAnyBudget ? (
        <LoadingState message="Loading budgets…" />
      ) : !hasAnyBudget ? (
        <Card>
          <EmptyState
            title="No monthly budgets configured yet"
            description="Create an Overall Monthly Budget or Category-wise Monthly Budgets. Configured budgets recur automatically each month until edited or removed."
            action={
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <Button onClick={() => openCreateModal('overall')}>
                  Set Overall Budget
                </Button>
                <Button variant="secondary" onClick={() => openCreateModal('category')}>
                  Add Category Budget
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          {overallBudget && (
            <BudgetCard
              budget={overallBudget}
              onEdit={openEditModal}
              onDelete={setDeletingBudget}
            />
          )}

          <Card title="Category Monthly Budgets">
            {categoryBudgets.length === 0 ? (
              <EmptyState
                title="No category budgets yet"
                description="Add category-specific limits (such as Food or Travel) to monitor individual spending."
                action={
                  <Button variant="secondary" onClick={() => openCreateModal('category')}>
                    Add Category Budget
                  </Button>
                }
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {categoryBudgets.map((b) => (
                  <BudgetCard
                    key={b.id}
                    budget={b}
                    onEdit={openEditModal}
                    onDelete={setDeletingBudget}
                  />
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      <Modal
        isOpen={modalOpen}
        title={scope === 'overall' ? 'Overall Monthly Budget' : 'Category Monthly Budget'}
        onClose={isSaving ? () => {} : () => setModalOpen(false)}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" form="budget-form" disabled={isSaving}>
              {isSaving ? 'Saving…' : 'Save Budget'}
            </Button>
          </>
        }
      >
        <form id="budget-form" onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {scope === 'category' && (
            <FormField id="budget-cat" label="Expense Category" required>
              <select
                id="budget-cat"
                className="select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {expenseCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <FormField
            id="budget-limit"
            label="Monthly Limit (₹)"
            hint="Applies as a recurring monthly limit across months until edited or removed."
            required
          >
            <input
              id="budget-limit"
              type="text"
              inputMode="decimal"
              className="input"
              placeholder="e.g. 20000"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
            />
          </FormField>

          {formError && <ErrorBanner message={formError} />}
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingBudget)}
        title="Remove Budget"
        message={`Remove recurring budget for "${deletingBudget?.categoryName}"?`}
        details="Your expense transactions will remain untouched."
        confirmLabel="Remove"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingBudget(null)}
      />
    </>
  );
}
