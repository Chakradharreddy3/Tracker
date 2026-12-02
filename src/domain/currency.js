/**
 * Integer-paise monetary utilities (1 INR = 100 paise).
 * Avoids floating-point arithmetic for parsing, summation, and formatting.
 */

const INDIAN_GROUPING_FORMATTER = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

/**
 * Parse a user-entered INR rupee string or number into safe integer paise.
 *
 * @param {string | number} input
 * @returns {{ ok: true, paise: number } | { ok: false, error: string }}
 */
export function parseRupeesToPaise(input) {
  if (input === null || input === undefined) {
    return { ok: false, error: 'Amount is required.' };
  }

  const raw = typeof input === 'number' ? String(input) : String(input).trim();
  if (!raw) {
    return { ok: false, error: 'Amount is required.' };
  }

  if (raw.startsWith('-')) {
    return { ok: false, error: 'Amount must be greater than ₹0.00.' };
  }

  // Reject scientific notation or unexpected characters early.
  if (/[eE+]/.test(raw)) {
    return { ok: false, error: 'Enter a valid numeric amount (up to 2 decimals).' };
  }

  // Strip optional grouping commas, then validate strict decimal grammar.
  const cleaned = raw.replace(/,/g, '');
  const match = /^(\d+)(?:\.(\d*))?$/.exec(cleaned);
  if (!match) {
    return { ok: false, error: 'Enter a valid numeric amount (up to 2 decimals).' };
  }

  const wholePart = match[1];
  const fracPart = match[2] ?? '';

  if (fracPart.length > 2) {
    return { ok: false, error: 'Amount can have at most 2 decimal places.' };
  }

  const wholeNum = Number(wholePart);
  const fracNum = Number(fracPart.padEnd(2, '0'));
  const paise = wholeNum * 100 + fracNum;

  if (!Number.isSafeInteger(paise)) {
    return { ok: false, error: 'Amount exceeds the maximum supported safe value.' };
  }

  if (paise <= 0) {
    return { ok: false, error: 'Amount must be greater than ₹0.00.' };
  }

  return { ok: true, paise };
}

/**
 * Format integer paise as Indian Rupee display string with en-IN grouping.
 *
 * @param {number} paise
 * @param {{ showDecimals?: boolean, includePlus?: boolean }} [options]
 * @returns {string}
 */
export function formatPaiseToInr(paise, options = {}) {
  if (!Number.isSafeInteger(paise)) {
    throw new TypeError(`Expected safe integer paise, received: ${String(paise)}`);
  }

  const { showDecimals = true, includePlus = false } = options;
  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const whole = Math.trunc(absPaise / 100);
  const rem = absPaise % 100;

  const groupedWhole = INDIAN_GROUPING_FORMATTER.format(whole);
  const decimalSuffix = showDecimals ? `.${String(rem).padStart(2, '0')}` : '';
  const sign = isNegative ? '-' : includePlus && paise > 0 ? '+' : '';

  return `${sign}₹${groupedWhole}${decimalSuffix}`;
}

/**
 * Format integer paise as an ungrouped 2-decimal INR string (e.g., "1250.50")
 * suitable for edit inputs and CSV export cells.
 *
 * @param {number} paise
 * @returns {string}
 */
export function formatPaiseDecimal(paise) {
  if (!Number.isSafeInteger(paise)) {
    throw new TypeError(`Expected safe integer paise, received: ${String(paise)}`);
  }

  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const whole = Math.trunc(absPaise / 100);
  const rem = absPaise % 100;

  return `${isNegative ? '-' : ''}${whole}.${String(rem).padStart(2, '0')}`;
}
