import { useId, useMemo, useState } from 'react';
import { PAYMENT_METHODS } from '../../domain/constants.js';
import { formatPaiseDecimal } from '../../domain/currency.js';
import { getTodayIsoDate } from '../../domain/dates.js';
import { validateTransactionInput } from '../../domain/validation.js';
import { useCategories } from '../../hooks/useCategories.js';
import { Button } from '../common/Button.jsx';
import { ErrorBanner } from '../common/ErrorBanner.jsx';
import { FormField } from '../common/FormField.jsx';
import { Modal } from '../common/Modal.jsx';

function TransactionModalContent({
  initialTransaction,
  defaultType,
  onClose,
  onSubmit,
}) {
  const formId = useId();
  const isEditing = Boolean(initialTransaction?.id);
  const { categories } = useCategories();

  const [type, setType] = useState(initialTransaction?.type ?? defaultType);
  const [amount, setAmount] = useState(
    initialTransaction ? formatPaiseDecimal(initialTransaction.amountPaise) : ''
  );
  const [categoryId, setCategoryId] = useState(
    initialTransaction ? String(initialTransaction.categoryId) : ''
  );
  const [description, setDescription] = useState(initialTransaction?.description ?? '');
  const [date, setDate] = useState(initialTransaction?.date ?? getTodayIsoDate());
  const [paymentMethod, setPaymentMethod] = useState(
    initialTransaction?.paymentMethod ?? 'UPI'
  );
  const [notes, setNotes] = useState(initialTransaction?.notes ?? '');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const effectiveCategoryId = useMemo(() => {
    if (filteredCategories.some((c) => String(c.id) === String(categoryId))) {
      return String(categoryId);
    }
    return filteredCategories[0] ? String(filteredCategories[0].id) : '';
  }, [filteredCategories, categoryId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    const checked = validateTransactionInput({
      type,
      amount,
      categoryId: effectiveCategoryId,
      description,
      date,
      paymentMethod,
      notes,
    });

    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    try {
      await onSubmit(
        isEditing
          ? { id: initialTransaction.id, ...checked.value }
          : checked.value
      );
      onClose();
    } catch (err) {
      setSubmitError(err?.message || 'Unable to save transaction.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen
      title={isEditing ? 'Edit Transaction' : 'Add Transaction'}
      onClose={isSubmitting ? () => {} : onClose}
      closeOnBackdrop={!isSubmitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : isEditing ? 'Save Changes' : 'Add Transaction'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <FormField id="tx-type" label="Transaction Type" error={errors.type} required>
            <select
              id="tx-type"
              className={`select ${errors.type ? 'has-error' : ''}`.trim()}
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </FormField>

          <FormField
            id="tx-amount"
            label="Amount (₹)"
            error={errors.amount}
            hint="Enter amount in rupees (e.g. 1250.50)"
            required
          >
            <input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              className={`input ${errors.amount ? 'has-error' : ''}`.trim()}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </FormField>

          <FormField
            id="tx-category"
            label="Category"
            error={errors.categoryId}
            hint={
              type === 'income'
                ? 'Tip: Record refunds under Income → Refunds.'
                : undefined
            }
            required
          >
            <select
              id="tx-category"
              className={`select ${errors.categoryId ? 'has-error' : ''}`.trim()}
              value={effectiveCategoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="tx-date" label="Date" error={errors.date} required>
            <input
              id="tx-date"
              type="date"
              className={`input ${errors.date ? 'has-error' : ''}`.trim()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </FormField>

          <FormField
            id="tx-description"
            label="Description"
            error={errors.description}
            required
            fullSpan
          >
            <input
              id="tx-description"
              type="text"
              maxLength={200}
              placeholder={
                type === 'income'
                  ? 'e.g. Monthly salary or client invoice'
                  : 'e.g. Grocery shopping'
              }
              className={`input ${errors.description ? 'has-error' : ''}`.trim()}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>

          <FormField
            id="tx-payment"
            label="Payment Method"
            error={errors.paymentMethod}
            required
            fullSpan
          >
            <select
              id="tx-payment"
              className={`select ${errors.paymentMethod ? 'has-error' : ''}`.trim()}
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="tx-notes" label="Notes (Optional)" error={errors.notes} fullSpan>
            <textarea
              id="tx-notes"
              rows={2}
              maxLength={500}
              placeholder="Optional reference details…"
              className={`textarea ${errors.notes ? 'has-error' : ''}`.trim()}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>
        </div>

        {submitError && (
          <div style={{ marginTop: 12 }}>
            <ErrorBanner message={submitError} />
          </div>
        )}
      </form>
    </Modal>
  );
}

export function TransactionModal({
  isOpen,
  initialTransaction = null,
  defaultType = 'expense',
  onClose,
  onSubmit,
}) {
  if (!isOpen) return null;
  const modalKey = `${initialTransaction?.id ?? 'new'}-${defaultType}`;
  return (
    <TransactionModalContent
      key={modalKey}
      initialTransaction={initialTransaction}
      defaultType={defaultType}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}
