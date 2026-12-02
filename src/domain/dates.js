/**
 * Calendar date utilities.
 * Internal storage uses ISO YYYY-MM-DD; UI display uses DD-MM-YYYY.
 */

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export const MONTH_NAMES = Object.freeze([
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]);

export const SHORT_MONTH_NAMES = Object.freeze([
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]);

/**
 * Validate whether a string is a real calendar date in YYYY-MM-DD format.
 *
 * @param {string} isoDate
 * @returns {boolean}
 */
export function isValidIsoDate(isoDate) {
  if (typeof isoDate !== 'string') return false;
  const match = ISO_DATE_REGEX.exec(isoDate);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Convert ISO YYYY-MM-DD to display DD-MM-YYYY.
 *
 * @param {string} isoDate
 * @returns {string}
 */
export function formatIsoToDisplay(isoDate) {
  if (!isValidIsoDate(isoDate)) return '';
  const [year, month, day] = isoDate.split('-');
  return `${day}-${month}-${year}`;
}

/**
 * Format an ISO UTC timestamp string to local DD-MM-YYYY, HH:MM AM/PM display.
 *
 * @param {string} isoTimestamp
 * @returns {string}
 */
export function formatTimestampDisplay(isoTimestamp) {
  if (!isoTimestamp) return 'Never';
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return 'Never';

  const day = String(dt.getDate()).padStart(2, '0');
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const year = dt.getFullYear();

  const hours24 = dt.getHours();
  const minutes = String(dt.getMinutes()).padStart(2, '0');
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = String(hours24 % 12 || 12).padStart(2, '0');

  return `${day}-${month}-${year}, ${hours12}:${minutes} ${ampm}`;
}

/**
 * Validate inclusive custom date range.
 *
 * @param {string} dateFrom
 * @param {string} dateTo
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function validateDateRange(dateFrom, dateTo) {
  if (!isValidIsoDate(dateFrom)) {
    return { ok: false, error: 'Start date must be a valid calendar date.' };
  }
  if (!isValidIsoDate(dateTo)) {
    return { ok: false, error: 'End date must be a valid calendar date.' };
  }
  if (dateFrom > dateTo) {
    return { ok: false, error: 'Start date cannot be later than end date.' };
  }
  return { ok: true };
}

/**
 * Get today's local date in ISO YYYY-MM-DD.
 *
 * @param {Date} [now]
 * @returns {string}
 */
export function getTodayIsoDate(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Format year and 1-based month as YYYY-MM.
 *
 * @param {number} year
 * @param {number} month
 * @returns {string}
 */
export function formatYearMonth(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * Return start and end ISO YYYY-MM-DD bounds for a calendar month.
 *
 * @param {number} year
 * @param {number} month 1..12
 * @returns {{ startDate: string, endDate: string }}
 */
export function getMonthDateBounds(year, month) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const ym = formatYearMonth(year, month);
  return {
    startDate: `${ym}-01`,
    endDate: `${ym}-${String(lastDay).padStart(2, '0')}`,
  };
}
