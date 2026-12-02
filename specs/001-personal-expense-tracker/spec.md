# Feature Specification: Personal Expense Tracker

**Feature Branch**: `001-personal-expense-tracker`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Create a detailed specification for a modern, single-user Personal Expense Tracker web application..."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dashboard Overview & Quick Transaction Entry (Priority: P1)

As a single personal user, I want the application to open directly into a clean financial dashboard showing my balance, income, expenses, recent activity, category breakdown, and monthly trends, with a quick way to record a transaction so I can understand and update my finances immediately without login friction.

**Why this priority**: Direct-to-dashboard access, immediate visibility into balances, and fast transaction recording form the core daily habit and viable MVP of the application.

**Independent Test**: Open the application in a fresh browser profile with no prior data, verify it opens directly to the Dashboard with ₹0.00 balance and helpful empty states, add an income and an expense via Quick Add Transaction, switch the month/year selector, edit/delete a transaction, and confirm all dashboard summaries, charts, and persisted data update accurately across page refreshes.

**Acceptance Scenarios**:

1. **Given** a fresh browser profile with no saved data, **When** the user opens the application, **Then** the application opens directly to the Dashboard without any login, PIN, or registration screen, displaying Available Balance as ₹0.00, Total Income as ₹0.00, Total Expenses as ₹0.00, and clear empty-state guidance for recent transactions and charts.
2. **Given** the user is on the Dashboard, **When** the user clicks the Quick Add Transaction action, enters valid required fields (Amount `5000`, Type `Income`, Category `Salary`, Description `Monthly pay`, Date `01-12-2026`, Payment Method `Bank Transfer`), and submits, **Then** the modal closes, a success confirmation appears, and the Dashboard updates Total Income, Available Balance, Recent Transactions, and the Monthly Income vs. Expenses chart immediately.
3. **Given** an existing Income of `₹5,000` and Expense of `₹1,250.50`, **When** the user views the Dashboard, **Then** Total Income shows `₹5,000.00`, Total Expenses shows `₹1,250.50`, and Available Balance equals `Total Income - Total Expenses` (`₹3,749.50`) formatted with Indian number grouping.
4. **Given** transactions exist across multiple months and years, **When** the user changes the Dashboard Month and Year selector, **Then** Total Income, Total Expenses, Expense Category Breakdown, and Recent Transactions update to reflect the selected period, Available Balance continues to reflect the cumulative all-time balance (`All-Time Income - All-Time Expenses`), and the Monthly Income vs. Expenses chart displays all 12 months (January–December) of the selected year.
5. **Given** the user edits or deletes a transaction, **When** the change is saved or deletion is confirmed, **Then** the Dashboard totals, balance, category breakdown, and monthly chart recalculate immediately and remain persisted after refreshing or reopening the browser.
6. **Given** the user attempts to submit the Quick Add Transaction modal with missing required fields, a non-numeric amount, or an amount `<= 0`, **When** submission is attempted, **Then** the modal stays open, highlights the invalid fields with clear inline validation messages, and does not save any record.

---

### User Story 2 - Income & Expense Management with Custom Categories (Priority: P1)

As a user, I want dedicated Income and Expenses pages where I can view, search, filter, sort, add, edit, and delete my transactions, as well as create custom categories, so I can maintain an accurate, organized personal ledger.

**Why this priority**: Managing detailed income and expense records—including refunds, custom categories, and multi-criteria filtering—is essential for accurate day-to-day bookkeeping.

**Independent Test**: Navigate to the Income page and Expenses page via sidebar navigation, create a custom category on each, add transactions (including a refund under Income -> Refunds), search by keyword, filter by category, date range, payment method, and amount range, sort by date/amount, edit a record, and delete a record with confirmation.

**Acceptance Scenarios**:

1. **Given** the user opens the Income page, **When** adding an income transaction, **Then** the predefined categories (`Salary`, `Freelance`, `Investment`, `Gifts`, `Refunds`, `Others`), all supported payment methods (`UPI`, `Cash`, `Debit/Credit Card`, `Bank Transfer`, `Other`), required fields (Amount, Type, Category, Description, Date, Payment Method), and optional Notes field are available.
2. **Given** the user opens the Expenses page, **When** adding an expense transaction, **Then** the predefined categories (`Food`, `Travel`, `Shopping`, `Rent`, `Bills`, `Health`, `Entertainment`, `Education`, `Others`) and all supported payment methods are available.
3. **Given** the user receives a refund for a prior purchase, **When** the user records the refund, **Then** it is recorded as an `Income` transaction under the `Refunds` category and increases Total Income and Available Balance rather than altering historical expense totals.
4. **Given** the user wants to manage custom categories, **When** the user creates a valid non-empty, non-duplicate custom category (e.g., `Freelance Bonus` or `Pet Care`), renames an existing custom category, or deletes a custom category after confirming the prompt, **Then** the custom category changes persist across sessions, renaming updates all associated transactions and category budgets, deleting reassigns affected transactions to `Others` and removes any linked category budget, and predefined categories remain locked against renaming or deletion.
5. **Given** multiple transactions exist on the Income or Expenses page, **When** the user enters a search term or applies filters (category, date range, payment method, minimum/maximum amount) and changes sort order (e.g., Date newest/oldest, Amount high/low), **Then** only matching transactions are displayed in the selected order, and clearing filters restores the full list.
6. **Given** the user clicks Edit on a transaction, **When** they modify any field (including switching type, category, amount, date, payment method, description, or notes) and save, **Then** the updated values are validated, persisted, and reflected across the ledger, Dashboard, Analytics, and Budgets.
7. **Given** the user clicks Delete on a transaction, **When** the confirmation dialog appears and the user confirms, **Then** the transaction is permanently removed and all totals and reports update; if the user cancels the dialog, the transaction remains untouched.

---

### User Story 3 - Monthly Budget Management & Threshold Alerts (Priority: P2)

As a user, I want to set an overall monthly expense budget and category-wise monthly expense budgets, track progress visually, and receive timely non-repetitive alerts at 50%, 80%, and 100%+ utilization so I can control my spending before overspending.

**Why this priority**: Proactive budget monitoring and threshold alerts prevent overspending once core transaction tracking is established.

**Independent Test**: On the Budgets page, configure an overall monthly budget (e.g., `₹20,000`) and a category budget (e.g., `Food` = `₹5,000`), record expenses crossing 50%, 80%, and 100% of each budget, verify utilization percentages, remaining amounts, visual progress states, and confirm each threshold alert fires once per threshold per budget period without nagging on repeated visits.

**Acceptance Scenarios**:

1. **Given** the user opens the Budgets page for a month, **When** no budgets exist yet, **Then** the page displays a clear empty state prompting the user to create an overall monthly budget or category-wise expense budgets.
2. **Given** the user sets an Overall Monthly Expense Budget of `₹20,000` and a `Food` category budget of `₹5,000`, **When** expenses of `₹2,500` in `Food` and `₹1,500` in `Travel` are recorded in that month, **Then** the `Food` budget shows `₹2,500.00` spent, `₹2,500.00` remaining, `50%` utilization, and the Overall budget shows `₹4,000.00` spent, `₹16,000.00` remaining, and `20%` utilization.
3. **Given** an active budget (overall or category-specific), **When** an added or edited expense causes utilization in that budget period to reach or cross `50%`, `80%`, or `100%` (or more), **Then** the application surfaces a clear alert identifying the budget (Overall or Category name), threshold reached, current spent amount, and budget limit.
4. **Given** a threshold alert (e.g., `80%` for `Food` in December 2026) has already been triggered and acknowledged/shown for that budget period, **When** the user navigates between pages, refreshes the browser, or adds another small expense that stays within the same `80%–99.99%` band, **Then** the same `80%` alert is NOT shown repeatedly during that same budget period.
5. **Given** a single expense jumps utilization from `40%` directly to `105%`, **When** the transaction is saved, **Then** the user receives the highest crossed threshold alert (`100%+` exceeded) without spamming multiple stacked alerts for 50% and 80% simultaneously, and lower thresholds are marked satisfied for that period.
6. **Given** spending exceeds `100%` of a budget (e.g., `₹5,500` spent against `₹5,000`), **When** the user views the Budgets page, **Then** the remaining amount clearly indicates the over-budget deficit (e.g., `-₹500.00` / `₹500.00 over budget`) and the progress indicator displays an exceeded/warning state.

---

### User Story 4 - Analytics, Savings & Custom Date-Range Reports (Priority: P2)

As a user, I want an Analytics page with category breakdowns, monthly income vs. expense comparisons, daily spending trends, highest spending category, month-over-month comparisons, savings metrics, and custom date-range filtering so I can analyze my financial habits over any timeframe.

**Why this priority**: Deep analytical insights and custom date-range reports turn raw transactions into actionable personal finance decisions.

**Independent Test**: Populate transactions across at least two consecutive months and multiple categories, open the Analytics page, inspect all charts and KPI cards (including savings amount, savings percentage, highest spending category, and month-over-month change), apply a custom date range, and verify zero-income edge cases display `—` for savings percentage.

**Acceptance Scenarios**:

1. **Given** recorded income and expense transactions in the selected period, **When** the user opens the Analytics page, **Then** the page displays: category-wise income breakdown, category-wise expense breakdown, monthly income vs. expense comparison, daily spending trend, highest spending category, month-over-month comparison, savings amount (`Total Income - Total Expenses`), and savings percentage.
2. **Given** Total Income is `₹1,00,000.00` and Total Expenses are `₹65,000.00` for the selected period, **When** viewing Analytics, **Then** Savings Amount displays `₹35,000.00` and Savings Percentage displays `35.0%` (or equivalent formatted percentage).
3. **Given** Total Income is `₹0.00` for the selected period (even if expenses are greater than zero), **When** viewing Analytics, **Then** Savings Percentage displays `"—"` instead of dividing by zero or showing `NaN`/`Infinity`.
4. **Given** the user selects a custom start date and end date (in `DD-MM-YYYY` display / valid range where start date <= end date), **When** the report updates, **Then** all analytics charts, category breakdowns, highest spending category, and savings figures recalculate strictly for transactions within that inclusive date range.
5. **Given** the user selects an invalid custom date range (start date later than end date), **When** attempting to apply the filter, **Then** a clear validation message is shown and existing valid report data remains intact.

---

### User Story 5 - Backup, Restore & Portable Data Export (Priority: P2)

As a user, I want to back up my complete local database as a `.db` file, export transactions as CSV, restore from a `.db` backup file with strict validation and safety warnings, and see when I last backed up my data so I can protect against browser data loss or move my data to another device.

**Why this priority**: Because all data lives locally inside a single browser profile, reliable backup, export, and non-destructive restore are critical for user trust and data portability.

**Independent Test**: Populate transactions, custom categories, and budgets; export a `.db` backup and a CSV file; verify the Last Successful Backup timestamp updates only after backup export succeeds; attempt to restore an invalid/corrupted file and confirm existing data is untouched; then add/modify data, restore the valid `.db` backup after confirming the warning dialog, and verify all original transactions, categories, and budgets are restored intact.

**Acceptance Scenarios**:

1. **Given** the user is on the Backup & Restore page, **When** the user triggers "Export Database Backup (.db)", **Then** a complete, self-contained SQLite `.db` backup file downloads to the user's device, a success message appears, and the "Last Successful Backup" date and time (in `DD-MM-YYYY` and local time) updates immediately and persists across sessions.
2. **Given** the user cancels or experiences a failure during database backup export, **When** the export does not complete, **Then** an error or cancellation notice is displayed and the "Last Successful Backup" timestamp is NOT updated.
3. **Given** transactions exist, **When** the user triggers "Export Transactions as CSV", **Then** a valid `.csv` file containing all transactions (with clear headers, formatted/unambiguous values, and properly escaped commas/quotes/newlines) downloads without altering the Last Successful Backup timestamp (unless explicitly defined as database backup only).
4. **Given** the user selects a file to restore on the Backup & Restore page, **When** the selected file is NOT a valid application SQLite database backup (e.g., wrong file type, empty file, corrupted bytes, missing required tables/columns, or invalid negative/non-integer monetary values), **Then** the application rejects the file with a clear error message and leaves the current live database completely unchanged.
5. **Given** the user selects a valid `.db` backup file, **When** validation succeeds, **Then** the application presents an explicit confirmation warning stating that restoring will permanently replace all current local transactions, custom categories, and budgets; only after explicit user confirmation does it replace the database and refresh all views with the restored data.
6. **Given** the user cancels at the restore confirmation warning, **When** they dismiss the dialog, **Then** no data is modified and the current database remains intact.

---

### User Story 6 - Settings, Theme Persistence & Responsive Accessible Navigation (Priority: P3)

As a user, I want a clean sidebar-navigated interface with light and dark theme switching, clear local privacy/data-ownership documentation on Settings, and full responsiveness and accessibility across desktop and mobile devices so the application is comfortable and reliable to use anywhere.

**Why this priority**: Consistent navigation, persistent light/dark theming, responsive layouts, and clear local-storage transparency complete the polished user experience.

**Independent Test**: Navigate across all 7 pages via the sidebar on desktop and mobile viewports, toggle between Light and Dark themes in Settings (and any quick toggle if provided), refresh and reopen the browser to confirm theme persistence, verify keyboard-only navigation and contrast, and review Application Information & Data Management notices on Settings.

**Acceptance Scenarios**:

1. **Given** the user opens the application on desktop or mobile, **When** viewing navigation, **Then** all 7 pages (`Dashboard`, `Income`, `Expenses`, `Analytics`, `Budgets`, `Backup & Restore`, `Settings`) are accessible via a modern sidebar layout (collapsible/drawer on mobile viewports) with zero horizontal page overflow.
2. **Given** the user navigates to Settings, **When** they switch the theme between `Light` and `Dark`, **Then** the entire application (surfaces, text, forms, tables, modals, and charts) updates immediately to the selected theme with readable contrast, and the theme choice persists after browser refresh and reopening.
3. **Given** the user opens Settings, **When** reading the Application Information and Data Management sections, **Then** the page clearly states: the application is single-user and local-only, anyone with access to the same browser profile can access the stored data, data is specific to the current browser/device and does NOT synchronize automatically across devices or cloud servers, and `.db` Backup & Restore can be used to transfer data between devices.
4. **Given** a keyboard-only user navigates the application, **When** tabbing through sidebar links, buttons, filters, modals, and confirmation dialogs, **Then** all interactive controls have visible focus indicators, logical focus order, accessible labels, and dialogs trap/restore focus cleanly with `Escape` support.

---

### Edge Cases

- **Invalid & Boundary Monetary Inputs**: Amounts of `0`, negative values (`-100`), non-numeric strings, more than 2 decimal places (e.g., `12.345`), or values exceeding safe integer bounds must be rejected with clear inline validation messages; valid amounts such as `0.01` (1 paisa), `99.99`, and `10000000` (`₹1,00,00,000.00`) must compute with zero floating-point drift (e.g., `₹0.10 + ₹0.20 = ₹0.30`).
- **Date Validation & Ordering**: Future-dated transactions or historical dates must be stored consistently as `YYYY-MM-DD` and displayed as `DD-MM-YYYY`; custom date-range filters with `startDate > endDate` must show a validation error without clearing current results.
- **Duplicate or Blank Custom Categories**: Creating a custom category with blank/whitespace-only text or matching an existing category name (case-insensitive) within the same transaction type (`Income` or `Expense`) must be rejected with a clear error message.
- **Empty & Zero-Data States**: Fresh launch (`₹0.00` balance), months with zero transactions, search/filter combinations yielding zero matches, budgets with zero spending, and Analytics periods with zero income (`Savings % = "—"`) must each render helpful empty states rather than broken charts or blank screens.
- **Persistence & Storage Errors**: If browser storage is unavailable, restricted (e.g., private browsing limitations), or encounters a read/write/quota failure, the application must catch the error gracefully, display an actionable user-facing message, and prevent silent data loss.
- **Corrupted or Incompatible Backup Files**: Attempting to restore a non-SQLite file, renamed `.txt`/`.csv` file, empty file, or `.db` missing expected schema tables/constraints must fail validation before touching active data, leaving existing records intact.
- **No Unsaved/Partial Corruption on Restore**: If a restore fails mid-operation, the prior database state must remain intact (atomic replacement or automatic rollback).
- **Large Dataset Responsiveness**: Filtering, sorting, chart rendering, and CSV/DB export with hundreds or thousands of transactions must remain responsive with clear loading states if operations take noticeable time.
- **Browser Profile & Multi-Device Access**: Opening the deployed URL on another device or browser profile starts an independent empty local database (`₹0.00`); no automatic sync occurs, and users transfer data manually via `.db` export/restore.

## Requirements *(mandatory)*

### Functional Requirements

#### Access, Privacy & Navigation
- **FR-001**: The application MUST serve a single user with zero authentication—no registration, login, password, PIN, or multi-user switching—and MUST open directly to the Dashboard.
- **FR-002**: The application MUST provide a persistent sidebar navigation layout (adaptive/collapsible on mobile viewports) linking to exactly seven primary views: `Dashboard`, `Income`, `Expenses`, `Analytics`, `Budgets`, `Backup & Restore`, and `Settings`.
- **FR-003**: All financial records, categories, budgets, and user preferences MUST remain local to the user's browser profile on their device, with zero transmission of financial data or telemetry to external servers, and MUST persist across browser refreshes and sessions.
- **FR-004**: The Settings page (and/or onboarding/data-management notice) MUST explicitly inform the user that: (a) anyone with access to the same browser profile can view and modify the data, (b) local data is browser- and device-specific and does not automatically synchronize across devices or the cloud, and (c) data can be transferred across devices using `.db` Backup & Restore.

#### Regional & Financial Formatting
- **FR-005**: All monetary values MUST represent Indian Rupees (`INR`, symbol `₹`) formatted using Indian numbering grouping (e.g., `₹1,00,000` or `₹1,00,000.00`) and MUST be stored and computed internally as exact integer paise (`1 INR = 100 paise`) with zero floating-point rounding errors.
- **FR-006**: All dates MUST be displayed to users in `DD-MM-YYYY` format, follow a January–December calendar/financial year, and be stored/processed internally in unambiguous ISO `YYYY-MM-DD` format.

#### Dashboard
- **FR-007**: The Dashboard MUST display Available Balance, Total Income, Total Expenses, Recent Transactions, an Expense Category Breakdown chart/summary, a Monthly Income vs. Expenses chart, a Month & Year selector, and a Quick Add Transaction trigger.
- **FR-008**: Available Balance MUST represent the cumulative all-time balance across all recorded transactions (`All-Time Total Income - All-Time Total Expenses`), starting at `₹0.00` on initial empty state with no opening-balance feature, while the Dashboard's Total Income, Total Expenses, Expense Category Breakdown, and Recent Transactions reflect the selected Month and Year.
- **FR-009**: Adding, editing, or deleting any transaction MUST immediately recalculate and refresh all affected Dashboard cards, lists, and charts.

#### Transactions & Categories (Income & Expenses)
- **FR-010**: Every transaction MUST capture required fields—Amount (strictly `> 0`, up to 2 decimal places / integer paise), Transaction Type (`Income` or `Expense`), Category, Description (non-empty), Date, and Payment Method (`UPI`, `Cash`, `Debit/Credit Card`, `Bank Transfer`, or `Other`)—plus an optional Notes field.
- **FR-011**: Adding and editing transactions MUST occur through a modal dialog (accessible via Dashboard Quick Add and Income/Expenses pages) that validates all required fields and displays clear inline validation messages on invalid input.
- **FR-012**: Refunds MUST be treated as `Income` transactions under the predefined `Refunds` category.
- **FR-013**: The Income page MUST support adding, viewing, editing, and deleting (with confirmation dialog) income transactions, and MUST provide predefined income categories: `Salary`, `Freelance`, `Investment`, `Gifts`, `Refunds`, and `Others`.
- **FR-014**: The Expenses page MUST support adding, viewing, editing, and deleting (with confirmation dialog) expense transactions, and MUST provide predefined expense categories: `Food`, `Travel`, `Shopping`, `Rent`, `Bills`, `Health`, `Entertainment`, `Education`, and `Others`.
- **FR-015**: Both Income and Expenses pages MUST allow users to create, rename, and delete custom categories for their respective transaction type, rejecting empty or duplicate category names (case-insensitive). Predefined categories MUST remain locked (cannot be renamed or deleted). Deleting a custom category MUST require confirmation and reassign all transactions belonging to that category to `Others` (and remove any category budget tied to the deleted category).
- **FR-016**: Both Income and Expenses pages MUST support real-time search (by description/notes), multi-criteria filtering (by category, date range, payment method, and min/max amount), and sorting (by date and amount).

#### Analytics & Reports
- **FR-017**: The Analytics page MUST provide: category-wise income breakdown, category-wise expense breakdown, monthly income vs. expense comparison, daily spending trend, highest spending category, month-over-month comparison, savings amount (`Total Income - Total Expenses`), savings percentage (`(Savings Amount / Total Income) * 100` when `Total Income > 0`, otherwise `"—"`), and custom date-range filtering.
- **FR-018**: Custom date-range filters MUST validate that the start date is not after the end date and MUST recalculate all Analytics metrics and charts inclusively for the selected dates.

#### Budgets & Threshold Alerts
- **FR-019**: The Budgets page MUST allow users to create, view, edit, and remove an Overall Monthly Expense Budget (tracking all expenses) and Category-wise Monthly Expense Budgets (each tracking expenses in its respective category) as recurring monthly defaults that apply automatically across calendar months until updated or removed, displaying budget limit, amount spent, remaining amount (including over-budget deficit when exceeded), utilization percentage, and visual progress indicators for the viewed month.
- **FR-020**: The application MUST evaluate budget utilization for the affected transaction's calendar month (`YYYY-MM`) whenever expense transactions or budgets are added or edited and trigger alerts when spending reaches `50%`, `80%`, and `100%` or more of a budget. Each threshold (`50%`, `80%`, `100%`) MUST fire at most once per budget per calendar month and MUST remain suppressed for the remainder of that calendar month even if subsequent edits or deletions temporarily lower utilization.

#### Backup, Restore & Export
- **FR-021**: The Backup & Restore page MUST allow users to export the complete database as a `.db` file and export transactions as a `.csv` file.
- **FR-022**: The Backup & Restore page MUST record and display the "Last Successful Backup" date and time, updating this timestamp ONLY when a `.db` database backup export completes successfully.
- **FR-023**: The Backup & Restore page MUST allow users to select and import/restore a `.db` backup file, MUST validate file integrity, schema compatibility, and data constraints before altering live data, MUST display a clear destructive-replacement warning requiring explicit user confirmation, and MUST leave existing data untouched if validation fails or the user cancels.

#### Settings, UI States & Accessibility
- **FR-024**: The Settings page MUST provide Light and Dark theme selection (defaulting to system preference if no user choice is saved, and persisting the chosen preference across browser sessions) alongside Application Information and Data Management information.
- **FR-025**: Every page and asynchronous operation MUST provide clear loading, empty, success, and recoverable error states, confirmation dialogs before destructive actions (transaction deletion and database replacement), responsive desktop/mobile layouts, and accessible keyboard/screen-reader-friendly controls.

### Scope Boundaries & Out-of-Scope

- **OOS-001**: No user registration, login, password, PIN, or multi-user profiles.
- **OOS-002**: No shared accounts, collaborative ledgers, or role-based permissions.
- **OOS-003**: No bank account integrations, open-banking feeds, or automatic bank/SMS transaction imports.
- **OOS-004**: No payment gateway or money-transfer integrations.
- **OOS-005**: No cloud synchronization or automatic multi-device sync.
- **OOS-006**: No AI-based financial recommendations or automated forecasting.
- **OOS-007**: No CSV import (CSV is export-only; restore uses `.db` backups).
- **OOS-008**: No opening balance feature (initial balance MUST start at `₹0.00`).

### Key Entities

- **Transaction**: Represents a single personal financial entry with unique identifier, `type` (`income` | `expense`), `amountPaise` (positive integer > 0), `categoryId`, `description` (non-empty text), `date` (ISO `YYYY-MM-DD`), `paymentMethod` (`UPI` | `Cash` | `Debit/Credit Card` | `Bank Transfer` | `Other`), optional `notes`, and creation/update timestamps.
- **Category**: Represents a classification belonging to either `income` or `expense`, with unique identifier, `name` (unique per type), `type`, and `isPredefined` flag distinguishing built-in categories from user-created custom categories.
- **Budget**: Represents a recurring monthly spending target (`overall` or tied to a specific expense `categoryId`) that applies across calendar months until updated or removed, storing `limitPaise` (positive integer > 0).
- **BudgetAlertState**: Tracks which threshold levels (`50`, `80`, `100`) have already been notified for each budget within a monthly period so duplicate alerts are suppressed.
- **AppPreferences & BackupMetadata**: Stores persistent user settings (`theme`: `light` | `dark` | `system`) and `lastBackupAt` timestamp updated exclusively upon successful `.db` database export.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time user opens the application directly to the Dashboard with `₹0.00` balance and can record a complete income or expense transaction via Quick Add in under 20 seconds.
- **SC-002**: 100% of monetary calculations (balance, category totals, monthly summaries, savings amount, budget utilization, and exports) match exact integer-paise arithmetic with zero floating-point rounding discrepancies across arbitrary sequences of additions, edits, and deletions.
- **SC-003**: Dashboard, Analytics, and Budget views reflect transaction additions, edits, deletions, and restores immediately in the active session and retain 100% data fidelity after browser refresh or full browser restart.
- **SC-004**: Invalid transaction inputs, invalid custom date ranges, duplicate custom categories, and malformed/corrupted `.db` backup files are rejected 100% of the time with clear error messages and zero corruption or overwrite of existing user data.
- **SC-005**: Budget utilization indicators and threshold alerts accurately fire at `50%`, `80%`, and `100%+` crossings with zero repeat alert notifications for already-triggered thresholds in the same budget period.
- **SC-006**: Analytics savings percentage accurately evaluates `(Savings Amount / Total Income) * 100` whenever `Total Income > 0`, and displays `"—"` 100% of the time when `Total Income = 0`.
- **SC-007**: A full `.db` backup export followed by a validated restore reproduces 100% of transactions, custom categories, and budgets intact, and updates the Last Successful Backup timestamp only upon successful export completion.
- **SC-008**: All 7 application pages operate without horizontal scrolling across standard mobile (`360px` width) and desktop (`1280px+` width) viewports in both Light and Dark themes, with all primary actions reachable via keyboard alone.

## Assumptions

- **A-001 (Currency & Locale)**: All amounts default to Indian Rupees (`₹`) formatted using `en-IN` grouping rules (`₹1,00,000.00` or clean 2-decimal rupee display for paise precision).
- **A-002 (Dashboard Monthly Chart)**: The Dashboard "Monthly income versus expenses chart" displays all 12 calendar months (January through December) for the year selected in the Month & Year selector, enabling year-level comparison while the selected month drives monthly summary KPIs and category breakdown.
- **A-003 (CSV Export Scope)**: CSV export includes all transactions (or filtered transactions—defaulting to full transaction ledger export from Backup & Restore) with standard column headers, ISO or `DD-MM-YYYY` dates clearly labeled, exact rupee amount (`0.00` format), type, category, description, payment method, and notes.
- **A-004 (Theme Default)**: On first visit before a user selects a theme in Settings, the application respects the device/browser color-scheme preference (`Light` or `Dark`) and persists any explicit user override across sessions.
- **A-005 (Budget Period Alignment)**: Budget periods align with calendar months (`YYYY-MM`, matching the January–December financial year).
- **A-006 (Restore Semantics)**: Importing/restoring a `.db` backup replaces the entire local ledger (transactions, custom categories, and budgets) atomically rather than merging records, because `.db` is a complete database snapshot.
