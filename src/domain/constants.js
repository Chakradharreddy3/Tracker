/**
 * Domain constants shared across UI, domain validation, and SQLite repositories.
 */

export const SCHEMA_VERSION = 1;

export const TRANSACTION_TYPES = Object.freeze(['income', 'expense']);

export const PREDEFINED_INCOME_CATEGORIES = Object.freeze([
  'Salary',
  'Freelance',
  'Investment',
  'Gifts',
  'Refunds',
  'Others',
]);

export const PREDEFINED_EXPENSE_CATEGORIES = Object.freeze([
  'Food',
  'Travel',
  'Shopping',
  'Rent',
  'Bills',
  'Health',
  'Entertainment',
  'Education',
  'Others',
]);

export const PAYMENT_METHODS = Object.freeze([
  'UPI',
  'Cash',
  'Debit/Credit Card',
  'Bank Transfer',
  'Other',
]);

export const BUDGET_THRESHOLDS = Object.freeze([50, 80, 100]);

export const THEME_OPTIONS = Object.freeze(['system', 'light', 'dark']);

export const THEME_STORAGE_KEY = 'expense-tracker-theme';

export const DB_PATH = '/expense-tracker.sqlite3';
