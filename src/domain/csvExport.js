import { formatPaiseDecimal } from './currency.js';
import { formatIsoToDisplay } from './dates.js';

const CSV_HEADERS = [
  'Date (DD-MM-YYYY)',
  'Type',
  'Category',
  'Description',
  'Amount (INR)',
  'Payment Method',
  'Notes',
];

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

/**
 * Neutralize spreadsheet formula prefixes on text cells and apply RFC-4180 quoting.
 *
 * @param {unknown} rawValue
 * @param {{ sanitizeFormula?: boolean }} [options]
 * @returns {string}
 */
function escapeCsvCell(rawValue, options = {}) {
  const { sanitizeFormula = true } = options;
  let str = rawValue === null || rawValue === undefined ? '' : String(rawValue);

  if (sanitizeFormula && str.length > 0 && FORMULA_PREFIX_REGEX.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serialize transaction rows into an RFC-4180 CSV string with UTF-8 BOM.
 *
 * @param {Array<object>} transactions
 * @returns {string}
 */
export function serializeTransactionsToCsv(transactions) {
  const lines = [CSV_HEADERS.map((h) => escapeCsvCell(h, { sanitizeFormula: false })).join(',')];

  for (const tx of transactions ?? []) {
    const typeLabel = tx.type === 'income' ? 'Income' : 'Expense';
    const row = [
      escapeCsvCell(formatIsoToDisplay(tx.date), { sanitizeFormula: false }),
      escapeCsvCell(typeLabel, { sanitizeFormula: false }),
      escapeCsvCell(tx.categoryName ?? ''),
      escapeCsvCell(tx.description ?? ''),
      escapeCsvCell(formatPaiseDecimal(tx.amountPaise), { sanitizeFormula: false }),
      escapeCsvCell(tx.paymentMethod ?? '', { sanitizeFormula: false }),
      escapeCsvCell(tx.notes ?? ''),
    ];
    lines.push(row.join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}
