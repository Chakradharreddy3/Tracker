import {
  PAYMENT_METHODS,
  THEME_OPTIONS,
  TRANSACTION_TYPES,
} from './constants.js';
import { parseRupeesToPaise } from './currency.js';
import { isValidIsoDate } from './dates.js';

/**
 * Validate transaction form/payload fields.
 *
 * @param {object} input
 * @returns {{ ok: true, value: object } | { ok: false, errors: Record<string, string> }}
 */
export function validateTransactionInput(input) {
  const errors = {};
  const data = input ?? {};

  if (!TRANSACTION_TYPES.includes(data.type)) {
    errors.type = 'Transaction type must be Income or Expense.';
  }

  let amountPaise = null;
  if (typeof data.amountPaise === 'number' && data.amount === undefined) {
    if (!Number.isSafeInteger(data.amountPaise) || data.amountPaise <= 0) {
      errors.amount = 'Amount must be greater than ₹0.00.';
    } else {
      amountPaise = data.amountPaise;
    }
  } else {
    const parsed = parseRupeesToPaise(data.amount);
    if (!parsed.ok) {
      errors.amount = parsed.error;
    } else {
      amountPaise = parsed.paise;
    }
  }

  const categoryId = Number(data.categoryId);
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    errors.categoryId = 'Please select a category.';
  }

  const description = typeof data.description === 'string' ? data.description.trim() : '';
  if (!description) {
    errors.description = 'Description is required.';
  } else if (description.length > 200) {
    errors.description = 'Description must be 200 characters or fewer.';
  }

  if (!isValidIsoDate(data.date)) {
    errors.date = 'Please select a valid date.';
  }

  if (!PAYMENT_METHODS.includes(data.paymentMethod)) {
    errors.paymentMethod = 'Please select a supported payment method.';
  }

  const notes = typeof data.notes === 'string' ? data.notes.trim() : '';
  if (notes.length > 500) {
    errors.notes = 'Notes must be 500 characters or fewer.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      type: data.type,
      amountPaise,
      categoryId,
      description,
      date: data.date,
      paymentMethod: data.paymentMethod,
      notes,
    },
  };
}

/**
 * Validate custom category name.
 *
 * @param {string} name
 * @returns {{ ok: true, name: string } | { ok: false, error: string }}
 */
export function validateCategoryName(name) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed) {
    return { ok: false, error: 'Category name is required.' };
  }
  if (trimmed.length > 50) {
    return { ok: false, error: 'Category name must be 50 characters or fewer.' };
  }
  return { ok: true, name: trimmed };
}

/**
 * Validate budget limit input in rupees or integer paise.
 *
 * @param {string | number} amountInput
 * @returns {{ ok: true, limitPaise: number } | { ok: false, error: string }}
 */
export function validateBudgetLimitInput(amountInput) {
  const parsed = parseRupeesToPaise(amountInput);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }
  return { ok: true, limitPaise: parsed.paise };
}

/**
 * Validate theme option.
 *
 * @param {string} theme
 * @returns {boolean}
 */
export function isValidTheme(theme) {
  return THEME_OPTIONS.includes(theme);
}
