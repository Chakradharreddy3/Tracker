# Contract: Domain Utilities, Validation & Export/Restore Rules

**Feature**: `001-personal-expense-tracker` | **Date**: 2026-12-02

## 1. Currency & Integer-Paise Contract (`src/domain/currency.js`)

- `parseRupeesToPaise(input)`:
  - Accepts numeric strings or numbers representing INR (up to 2 decimal places, optional commas stripped cleanly only when valid, e.g., `"1,250.50"` or `"500"`).
  - Rejects empty strings, negative values, `0`, `NaN`, `Infinity`, scientific notation, > 2 decimal digits (`"12.345"`), or values producing unsafe integers (`!Number.isSafeInteger(paise)`).
  - Parses using string splitting on `.` (`whole * 100 + fractionPaddedTo2Digits`) — **never** `Math.round(parseFloat(x) * 100)` — eliminating float parsing drift.
  - Returns `{ ok: true, paise: number }` or `{ ok: false, error: string }`.
- `formatPaiseToInr(paise, options?)`:
  - Requires `Number.isSafeInteger(paise)`.
  - Formats using Indian grouping (`en-IN`) with `₹` prefix and 2 decimals (e.g., `10000000` paise -> `"₹1,00,000.00"`; `-50000` paise -> `"-₹500.00"`).
- `formatPaiseForInput(paise)` / `formatPaiseDecimal(paise)`:
  - Produces ungrouped `"1250.50"` string for edit-modal inputs and CSV export cells.

---

## 2. Date Formatting & Range Contract (`src/domain/dates.js`)

- **Internal storage format**: Strictly ISO `YYYY-MM-DD`.
- **UI display format**: Strictly `DD-MM-YYYY` (`formatIsoToDisplay("2026-12-02") -> "02-12-2026"`).
- **Timestamp display**: `"Last Successful Backup"` formats UTC ISO timestamp to local `DD-MM-YYYY, HH:mm` (or locale-clear `DD-MM-YYYY hh:mm AM/PM`).
- **Validation**:
  - `isValidIsoDate(str)` checks `YYYY-MM-DD` pattern AND calendar validity (rejecting `"2026-02-30"` or `"2026-13-01"`).
  - `validateDateRange(dateFrom, dateTo)` requires both dates valid and `dateFrom <= dateTo`.

---

## 3. Input Validation Contract (`src/domain/validation.js`)

- `validateTransactionInput(input)`:
  - `type`: `'income' | 'expense'`
  - `amountPaise`: integer `> 0` and `Number.isSafeInteger`
  - `categoryId`: positive integer
  - `description`: trimmed length `1..200`
  - `date`: valid `YYYY-MM-DD`
  - `paymentMethod`: one of `['UPI', 'Cash', 'Debit/Credit Card', 'Bank Transfer', 'Other']`
  - `notes`: optional string, trimmed length `0..500`
- `validateCategoryName(name)`:
  - Trimmed length `1..50`; case-insensitive uniqueness enforced before and at DB insert/update.
- `validateBudgetLimit(paise)`:
  - Integer `> 0` and `Number.isSafeInteger`.

---

## 4. CSV Export Contract (`src/domain/csvExport.js`)

- Columns: `Date (DD-MM-YYYY)`, `Type`, `Category`, `Description`, `Amount (INR)`, `Payment Method`, `Notes`.
- Escaping (RFC 4180): Wrap fields containing `,`, `"`, `\r`, or `\n` in double quotes and double internal quotes (`"` -> `""`).
- Formula-injection hardening (CSV hygiene): Prefix text cells starting with `=`, `+`, `-`, or `@` (excluding numeric `Amount (INR)`) with a leading single quote `'` or document-safe escaping if opened in spreadsheets.
- UTF-8 BOM (`\uFEFF`) prepended for clean Excel/spreadsheet display of `₹` / UTF-8 characters.

---

## 5. Backup Validation Pipeline (`src/db/backupValidator.js` inside Worker)

Every candidate `.db` file MUST pass all 5 stages in an **isolated in-memory SQLite instance** before touching OPFS:
1. **Header check**: `byteLength >= 100` and first 16 bytes match `"SQLite format 3\0"`.
2. **Deserialization**: Load via `sqlite3_deserialize` into an in-memory `DB` with `SQLITE_DESERIALIZE_READONLY`.
3. **Integrity check**: `PRAGMA integrity_check;` returns single row `'ok'`.
4. **Schema compatibility**:
   - `PRAGMA user_version` is `>= 1` and `<= CURRENT_SCHEMA_VERSION`.
   - Required tables exist (`categories`, `transactions`, `budgets`, `budget_alert_state`, `app_settings`) with required columns.
5. **Domain invariant queries**:
   - Count of invalid `transactions` (`typeof(amount_paise) != 'integer' OR amount_paise <= 0`, invalid `type`, invalid `payment_method`, invalid `date` format, orphan `category_id`, or mismatched category `type`) equals `0`.
   - Count of invalid `budgets` (`typeof(limit_paise) != 'integer' OR limit_paise <= 0`, invalid `scope`) equals `0`.
   - Predefined `Others` categories exist for both `'income'` and `'expense'`, and `'Refunds'` exists for `'income'`.
