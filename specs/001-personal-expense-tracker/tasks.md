# Tasks: Personal Expense Tracker

**Input**: Design documents from `/specs/001-personal-expense-tracker/`
**Prerequisites**: [plan.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/plan.md) (required), [spec.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/spec.md) (required), [research.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/research.md), [data-model.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/data-model.md), [contracts/](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/contracts), [quickstart.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/quickstart.md)

**Tests**: Required per Constitution Principle IX and Phase 9 QA requirements (Vitest unit, integration, and component tests + Playwright real-browser OPFS E2E tests).

**Format**: `- [ ] [TaskID] [P?] [Story?] Description with exact file path` followed by Outcome, Dependencies, Spec/Design Refs, and Verification criteria.

---

## Phase 1: Project Setup and Technical Validation

**Purpose**: Scaffold the React + Vite JavaScript project, configure code quality/test tooling, and validate `@sqlite.org/sqlite-wasm` + OPFS (`opfs-sahpool`) + export/import capabilities in a real browser worker before building application features.

- [X] T001 Initialize React + Vite JavaScript project and install approved dependencies (`react`, `react-dom`, `recharts`, `react-is`, `@sqlite.org/sqlite-wasm`) in `package.json`, `index.html`, and `src/main.jsx`
  - Outcome: Runnable Vite React JavaScript scaffold with strictly minimal approved dependencies and no backend/auth/unrequested packages.
  - Depends on: None
  - Refs: Constitution III, X; `plan.md` (Selected Libraries)
  - Verify: `npm run dev` serves `index.html` cleanly and `npm run build` produces `dist/` without errors.

- [X] T002 Establish vertical-layered directory structure across `src/` and `tests/` per `plan.md` in `src/domain/`, `src/db/repositories/`, `src/context/`, `src/hooks/`, `src/components/`, `src/pages/`, `src/styles/`, and `tests/`
  - Outcome: Clean separation of UI, state/hooks, pure domain logic, and Web Worker persistence folders matching `plan.md`.
  - Depends on: T001
  - Refs: Constitution V; `plan.md` (Project Structure)
  - Verify: All planned directories exist with clear module boundaries and zero circular imports.

- [X] T003 [P] Configure ESLint, formatting rules, Vitest (`jsdom` + `@testing-library/react`), and Playwright test runner in `eslint.config.js`, `vitest.config.js`, and `playwright.config.js`
  - Outcome: Automated lint (`npm run lint`), unit/component test (`npm test`), and browser E2E (`npm run test:e2e`) commands ready.
  - Depends on: T001
  - Refs: Constitution IX; `research.md` (Â§5); `quickstart.md` (Â§2)
  - Verify: `npm run lint` and a smoke test in `npm test` execute cleanly with exit code 0.

- [X] T004 Configure Vite bundler for `@sqlite.org/sqlite-wasm` (`optimizeDeps.exclude`, `worker.format: 'es'`) and verify WASM worker initialization in `vite.config.js` and `src/db/sqlite.worker.js`
  - Outcome: Dedicated ES module Web Worker loads `@sqlite.org/sqlite-wasm` without Vite pre-bundling path errors in both dev and production builds.
  - Depends on: T002, T003
  - Refs: Constitution III; `research.md` (Â§1, Â§2)
  - Verify: Starting `vite dev` and `vite preview` loads the worker and logs SQLite WASM `libVersion` with zero console/network WASM errors.

- [X] T005 Validate OPFS (`opfs-sahpool` VFS) persistence, startup capability probing, and single-tab lock coordination in `src/db/sqlite.worker.js`, `src/db/workerClient.js`, and `tests/e2e/expenseTracker.spec.js`
  - Outcome: Verified OPFS persistence across page reloads in Chromium without `COOP`/`COEP` headers, typed error codes (`OPFS_UNSUPPORTED`, `PRIVATE_BROWSING_RESTRICTED`, `TAB_LOCK_CONFLICT`), and `navigator.locks` tab guard.
  - Depends on: T004
  - Refs: Constitution III, IX; `research.md` (Â§2, Â§3); `contracts/worker-protocol.md`
  - Verify: Playwright E2E verifies OPFS persistence across reload and confirms second-tab lock detection renders `Already Open in Another Tab`.

- [X] T006 Verify `.db` binary export (`poolUtil.exportFile`), read-only in-memory deserialization (`sqlite3_deserialize`), and `poolUtil.importDb` round-trip in `src/db/sqlite.worker.js` and `tests/integration/sqliteExportImportSpike.test.js`
  - Outcome: Proven mechanism to extract a clean standalone SQLite `.db` byte array, inspect arbitrary `.db` bytes in isolated memory without touching OPFS, and swap into OPFS.
  - Depends on: T005
  - Refs: Constitution VIII; `research.md` (Â§1); `contracts/worker-protocol.md`
  - Verify: Automated test verifies exported bytes start with `"SQLite format 3\0"`, deserialize cleanly in memory, and restore expected table state.

---

## Phase 2: Database and Data Layer

**Purpose**: Implement pure domain utilities (integer-paise currency, ISO/display dates, strict validation), SQLite schema/migrations/seeds, parameterized repositories, and typed error handling. Blocks all UI feature phases.

- [X] T007 [P] Implement domain constants (predefined income/expense categories, payment methods, budget thresholds `[50, 80, 100]`, schema version) in `src/domain/constants.js`
  - Outcome: Single source of truth for predefined category names, payment method enums, and threshold constants.
  - Depends on: T002
  - Refs: `spec.md` (FR-010, FR-012, FR-013, FR-014, FR-020); `data-model.md` (Â§4)
  - Verify: Constants match `spec.md` lists verbatim (`Salary`, `Refunds`, `Food`, `UPI`, etc.).

- [X] T008 [P] Implement integer-paise currency parser and Indian grouping formatter (`parseRupeesToPaise`, `formatPaiseToInr`, `formatPaiseDecimal`) in `src/domain/currency.js` and unit tests in `tests/unit/currency.test.js`
  - Outcome: String-based decimal parser enforcing `Number.isSafeInteger` and `> 0` with zero floating-point arithmetic, plus `â‚¹1,00,000.00` `en-IN` formatting.
  - Depends on: T002, T003
  - Refs: Constitution IV; `spec.md` (FR-005); `contracts/domain-services.md` (Â§1)
  - Verify: `tests/unit/currency.test.js` passes for `0.01`, `0.10 + 0.20`, `1,00,000.50`, negative/zero/`12.345`/overflow rejections.

- [X] T009 [P] Implement ISO `YYYY-MM-DD` <-> `DD-MM-YYYY` date utilities and date-range validator in `src/domain/dates.js` and unit tests in `tests/unit/dates.test.js`
  - Outcome: Calendar-strict ISO date validation (rejecting `2026-02-30`), `DD-MM-YYYY` UI formatting, timestamp formatting, and `dateFrom <= dateTo` range validation.
  - Depends on: T002, T003
  - Refs: `spec.md` (FR-006, FR-018); `contracts/domain-services.md` (Â§2)
  - Verify: `tests/unit/dates.test.js` passes for leap years, invalid calendar dates, formatting, and invalid ranges.

- [X] T010 [P] Implement strict domain input validators (`validateTransactionInput`, `validateCategoryName`, `validateBudgetLimit`) in `src/domain/validation.js` and unit tests in `tests/unit/validation.test.js`
  - Outcome: Boundary validation returning field-keyed error messages before any worker RPC call.
  - Depends on: T007, T008, T009
  - Refs: Constitution VI; `spec.md` (FR-010, FR-015, FR-019); `contracts/domain-services.md` (Â§3)
  - Verify: `tests/unit/validation.test.js` confirms field-level errors on empty descriptions, zero/negative amounts, invalid payment methods, and blank category names.

- [X] T011 Implement SQLite v1 DDL, `CHECK`/`FOREIGN KEY`/`UNIQUE` constraints, category-type triggers, `PRAGMA user_version` migration runner, and idempotent seed data in `src/db/schema.js`
  - Outcome: Complete transactional schema creation (`categories`, `transactions`, `budgets`, `budget_alert_state`, `app_settings`) and predefined category/setting seeding.
  - Depends on: T005, T007
  - Refs: Constitution VI; `data-model.md` (Â§3, Â§4)
  - Verify: Integration test confirms `PRAGMA foreign_keys = ON`, `PRAGMA user_version = 1`, predefined seeds exist, and invalid inserts (float/zero amount, type mismatch) fail with constraint errors.

- [X] T012 Implement parameterized category repository (list, create, rename, delete with atomic reassignment to `Others` and predefined lock) in `src/db/repositories/categoriesRepo.js`
  - Outcome: All category CRUD queries using bound SQL parameters inside explicit transactions where multi-step.
  - Depends on: T011
  - Refs: Constitution VI; `spec.md` (FR-013, FR-014, FR-015); `data-model.md` (Â§5.1)
  - Verify: Integration test confirms case-insensitive duplicate rejection, predefined rename/delete rejection, and custom category deletion reassigning transactions to `Others` and cascading linked category budgets.

- [X] T013 Implement parameterized transaction repository (create, update, delete, filtered/sorted list, and dashboard summary queries) in `src/db/repositories/transactionsRepo.js`
  - Outcome: Transaction CRUD + dynamic parameterized search/filter/sort (allowlisted `ORDER BY`) + all-time cumulative balance and monthly summary queries.
  - Depends on: T011, T012
  - Refs: Constitution IV, VI; `spec.md` (FR-007â€“FR-016); `contracts/worker-protocol.md`
  - Verify: Integration test confirms parameterized filtering (category, date range, payment method, min/max paise), cumulative `availableBalancePaise`, and Refunds counted as income.

- [X] T014 Implement parameterized budget repository and month-scoped threshold alert evaluator (`50%`, `80%`, `100%`) in `src/db/repositories/budgetsRepo.js`
  - Outcome: Recurring overall/category budget CRUD, exact integer utilization math (`spent * 100 >= limit * T`), and `budget_alert_state` deduplication returning only the highest newly crossed threshold per budget per `YYYY-MM`.
  - Depends on: T011, T013
  - Refs: `spec.md` (FR-019, FR-020); `data-model.md` (Â§5.2)
  - Verify: Integration test verifies overall vs. category spending tracking, jump from `40%` to `105%` emitting only `100%` alert, and non-repetition after edits/deletes within the same month.

- [X] T015 [P] Implement parameterized analytics repository (category breakdowns, monthly comparison, daily trend, highest category, MoM comparison, savings metrics) in `src/db/repositories/analyticsRepo.js`
  - Outcome: Date-range inclusive analytics queries returning exact paise sums and `savingsPercent = null` when `totalIncomePaise === 0`.
  - Depends on: T011, T013
  - Refs: `spec.md` (FR-017, FR-018); `data-model.md` (Â§5.3)
  - Verify: Integration test verifies custom date ranges, MoM delta, and `savingsPercent === null` on zero-income periods.

- [X] T016 [P] Implement application settings repository (`getSettings`, `updateTheme`, `markBackupSuccess`) in `src/db/repositories/settingsRepo.js`
  - Outcome: Parameterized persistence of `theme` (`system` | `light` | `dark`) and `last_backup_at` in `app_settings`.
  - Depends on: T011
  - Refs: `spec.md` (FR-022, FR-024); `data-model.md` (Â§3, Â§4)
  - Verify: Integration test verifies theme persistence and `last_backup_at` update behavior.

- [X] T017 Wire worker RPC action router, request queue serialization, and typed `WorkerErrorCode` error mapping across `src/db/sqlite.worker.js` and `src/db/workerClient.js`, plus integration suite in `tests/integration/dataLayer.test.js`
  - Outcome: End-to-end typed RPC bridge connecting repositories to main-thread consumers with zero raw SQL outside `src/db/` and explicit constraint/storage error handling.
  - Depends on: T012, T013, T014, T015, T016
  - Refs: Constitution V, VI, IX; `contracts/worker-protocol.md`
  - Verify: `tests/integration/dataLayer.test.js` passes all repository, trigger, budget alert, and error-mapping cases.

---

## Phase 3: Application Foundation and UI (`US6` - Navigation, Settings, Dual Themes & Reusable Primitives)

**Purpose**: Build the custom CSS design system (Light & Dark tokens), responsive sidebar app shell, URL/hash router, reusable accessible UI primitives, compatibility/error recovery screens, and Settings page.

**Independent Test (US6)**: Navigate all 7 sidebar pages on `360px` mobile and `1280px+` desktop viewports with zero horizontal overflow, switch Light/Dark themes in Settings and confirm persistence across browser refresh without flash, and verify keyboard-only navigation and privacy/data-ownership notices.

- [X] T018 [P] Define custom CSS design tokens for Light & Dark themes (`prefers-color-scheme` + `[data-theme]`), typography, spacing, focus rings, and chart palette variables in `src/styles/tokens.css`, `src/styles/global.css`, and `index.html` pre-paint theme script
  - Outcome: Consistent design system with zero flash of wrong theme on reload and WCAG AA contrast tokens.
  - Depends on: T002
  - Refs: Constitution VII; `spec.md` (FR-024, FR-025); `plan.md` (Technical Decisions #2)
  - Verify: Toggling `data-theme="dark"` / `"light"` updates surfaces, text, inputs, borders, and chart variables cleanly.

- [X] T019 [P] Build reusable accessible UI primitives (`Button`, `Card`, `Modal`, `ConfirmDialog`, `FormField`, `EmptyState`, `LoadingState`, `ErrorBanner`, `ErrorBoundary`, `ToastHost`, `CompatibilityScreen`) and styles in `src/components/common/` and `src/styles/components.css`
  - Outcome: Single-responsibility, keyboard-accessible UI primitives with focus trapping, `Escape` closing, and explicit loading/empty/error/success states.
  - Depends on: T018
  - Refs: Constitution V, VII, IX; `spec.md` (FR-025)
  - Verify: Component tests confirm `Modal`/`ConfirmDialog` focus handling, `Escape` dismissal, and `ErrorBoundary` fallback rendering.

- [X] T020 [P] [US6] Implement lightweight URL/hash router hook (`useRouter`) for the 7 application routes and global `AppContext` + `ThemeContext` in `src/hooks/useRouter.js`, `src/context/AppContext.jsx`, and `src/context/ThemeContext.jsx`
  - Outcome: Zero-dependency route state across all 7 pages, worker initialization lifecycle, global budget-alert toast queue, and theme persistence synced with `app_settings` + `localStorage` paint hint.
  - Depends on: T017, T018
  - Refs: Constitution X; `spec.md` (FR-002, FR-024); `plan.md` (Approved Decisions #3)
  - Verify: Switching routes updates URL hash/history and active page; theme updates persist to SQLite and `localStorage`.

- [X] T021 [US6] Implement responsive sidebar layout (`Sidebar.jsx`, `AppShell.jsx`, `PageHeader.jsx`) with desktop persistent rail and mobile slide-over drawer in `src/components/layout/` and `src/App.jsx`
  - Outcome: Modern 7-item sidebar navigation (`Dashboard`, `Income`, `Expenses`, `Analytics`, `Budgets`, `Backup & Restore`, `Settings`) plus startup `CompatibilityScreen` / `TAB_LOCK_CONFLICT` gate and `ErrorBoundary`.
  - Depends on: T019, T020
  - Refs: `spec.md` (FR-001, FR-002, FR-025, SC-008)
  - Verify: Layout renders all 7 links cleanly at `360px` and `1280px` with zero horizontal overflow and keyboard-operable mobile drawer.

- [X] T022 [US6] Implement `SettingsPage.jsx` with Light/Dark/System theme selector, Application Information, and explicit Data & Privacy Ownership notices in `src/pages/SettingsPage.jsx`
  - Outcome: Persistent theme selection and clear documentation stating single-user local storage, browser-profile access risk, no cloud/auto-sync, and `.db` backup transfer workflow.
  - Depends on: T020, T021
  - Refs: `spec.md` (FR-003, FR-004, FR-024, US6 Scenarios 2â€“3)
  - Verify: Component test verifies theme switching calls `settings:updateTheme` and required privacy/non-sync disclosures render clearly.

---

## Phase 4: Transaction Management (`US2` - Income, Expenses, Categories, Search/Filter/Sort)

**Purpose**: Enable adding, viewing, editing, and deleting income and expense transactions via modal dialogs, managing custom categories, and filtering/searching/sorting ledgers.

**Independent Test (US2)**: Navigate to `Income` and `Expenses`, create/rename/delete a custom category (confirming reassignment to `Others` and predefined category protection), add income (including `Refunds`) and expense records via modal with validation, search/filter/sort transactions, edit a record, and delete with confirmation.

- [X] T023 [P] [US2] Implement `useTransactions` and `useCategories` hooks coordinating worker RPC calls, optimistic/refreshed state, and budget alert toast dispatch in `src/hooks/useTransactions.js` and `src/hooks/useCategories.js`
  - Outcome: Clean React hook interfaces abstracting transaction and category CRUD away from UI components.
  - Depends on: T017, T020
  - Refs: Constitution V; `spec.md` (FR-010â€“FR-016)
  - Verify: Hooks invoke worker actions with validated inputs and propagate triggered budget alerts to `AppContext`.

- [X] T024 [P] [US2] Implement accessible Add/Edit `TransactionModal` with required field validation, integer-paise amount parsing, payment method selector, type-filtered categories, and `Refunds` guidance in `src/components/transactions/TransactionModal.jsx`
  - Outcome: Reusable modal dialog supporting both creation (with optional default type) and editing of any transaction field with inline field-level error messages.
  - Depends on: T010, T019, T023
  - Refs: `spec.md` (FR-010, FR-011, FR-012, US1 Scenario 6, US2 Scenario 6)
  - Verify: Component test (`tests/component/TransactionModal.test.jsx`) confirms inline errors on `0`/negative/blank fields and successful submission payload in integer paise.

- [X] T025 [P] [US2] Implement `CategoryManagerModal` for creating, renaming, and deleting custom categories (with confirmation showing reassignment to `Others` and locking predefined categories) in `src/components/transactions/CategoryManagerModal.jsx`
  - Outcome: Full custom category lifecycle management per transaction type (`income` / `expense`).
  - Depends on: T019, T023
  - Refs: `spec.md` (FR-013, FR-014, FR-015, US2 Scenario 4)
  - Verify: Component test verifies duplicate/blank validation, locked predefined categories, and delete confirmation prompt.

- [X] T026 [P] [US2] Implement reusable `TransactionFilters` (search, category, date range, payment method, min/max amount, clear filters, sort selector) and `TransactionTable` (formatted `â‚¹` + `DD-MM-YYYY`, edit/delete actions, empty state) in `src/components/transactions/TransactionFilters.jsx` and `src/components/transactions/TransactionTable.jsx`
  - Outcome: Responsive, accessible ledger table/card view with multi-criteria filtering and sorting.
  - Depends on: T008, T009, T019
  - Refs: `spec.md` (FR-005, FR-006, FR-016, FR-025)
  - Verify: Filters trigger parameterized queries and table renders `DD-MM-YYYY` dates and `en-IN` `â‚¹` values accurately.

- [X] T027 [US2] Implement `IncomePage.jsx` and `ExpensesPage.jsx` wiring ledger totals, Quick Add, `TransactionModal`, `CategoryManagerModal`, `TransactionFilters`, `TransactionTable`, and `ConfirmDialog` for deletion in `src/pages/IncomePage.jsx` and `src/pages/ExpensesPage.jsx`
  - Outcome: Complete dedicated Income and Expenses pages supporting full CRUD, category management, search/filter/sort, and deletion confirmation.
  - Depends on: T021, T024, T025, T026
  - Refs: `spec.md` (FR-012â€“FR-016, US2 Scenarios 1â€“7)
  - Verify: Interactive verification confirms creating, editing, deleting (cancel vs. confirm), filtering, and custom category management persist across refresh.

---

## Phase 5: Dashboard (`US1` - MVP Overview & Quick Transaction Entry)

**Purpose**: Deliver the landing Dashboard with cumulative all-time Available Balance, selected-month Income/Expenses summaries, Month & Year selector, Recent Transactions, Expense Category Breakdown, 12-month Income vs. Expenses Recharts visualization, and Quick Add Transaction.

**Independent Test (US1)**: Launch fresh profile directly to Dashboard (`â‚¹0.00` initial balance), add Income & Expense via Quick Add, switch Month/Year selector confirming `Available Balance` stays cumulative all-time while monthly cards/breakdown update, and edit/delete transactions confirming automatic recalculation.

- [X] T028 [P] [US1] Implement `useDashboard` hook fetching `dashboard:getSummary` for selected `(year, month)` and refreshing on global ledger mutation events in `src/hooks/useDashboard.js`
  - Outcome: Reactive dashboard state synced with selected Month/Year and any transaction/restore mutation.
  - Depends on: T017, T020
  - Refs: `spec.md` (FR-007, FR-008, FR-009)
  - Verify: Mutating transactions triggers immediate dashboard summary refresh.

- [X] T029 [P] [US1] Implement reusable `IncomeExpenseBarChart` (12-month Janâ€“Dec grouped bars using Recharts + CSS theme tokens) and `CategoryBreakdownChart` (donut/bar breakdown with `â‚¹` tooltips and empty state) in `src/components/charts/IncomeExpenseBarChart.jsx` and `src/components/charts/CategoryBreakdownChart.jsx`
  - Outcome: Theme-aware, responsive Recharts visualizations with accessible summaries and clean zero-data empty states.
  - Depends on: T008, T018, T019
  - Refs: Constitution VII; `spec.md` (FR-007, FR-025); `research.md` (Â§4)
  - Verify: Charts render cleanly in Light & Dark themes at `360px` and `1280px` widths without clipping or overflow.

- [X] T030 [US1] Implement `DashboardPage.jsx` integrating cumulative `Available Balance` KPI, selected-month `Total Income` & `Total Expenses` KPIs, `Month & Year` selector, `Quick Add Transaction` button (`TransactionModal`), `Recent Transactions` list, `CategoryBreakdownChart`, and `IncomeExpenseBarChart` in `src/pages/DashboardPage.jsx`
  - Outcome: Complete landing Dashboard satisfying MVP user journey and automatic recalculation rules.
  - Depends on: T021, T024, T028, T029
  - Refs: `spec.md` (FR-001, FR-007, FR-008, FR-009, US1 Scenarios 1â€“6)
  - Verify: Component test (`tests/component/DashboardPage.test.jsx`) confirms `â‚¹0.00` empty state, cumulative balance vs. monthly totals on Month/Year change, and Quick Add flow.

---

## Phase 6: Analytics and Reports (`US4` - Insights, Savings & Custom Date Ranges)

**Purpose**: Build the Analytics page with category-wise income & expense breakdowns, monthly comparison, daily spending trend, highest spending category, month-over-month comparison, savings amount/percentage (`"â€”"` when income is zero), and validated custom date-range filtering.

**Independent Test (US4)**: Seed transactions across 2+ months, open Analytics, verify all metrics and charts, test zero-income date range displaying `"â€”"` for savings percentage, and verify invalid date range (`start > end`) rejection.

- [X] T031 [P] [US4] Implement `useAnalytics` hook and `DailySpendingTrendChart` (Recharts line/area chart formatted with `DD-MM-YYYY` ticks and `â‚¹` tooltips) in `src/hooks/useAnalytics.js` and `src/components/charts/DailySpendingTrendChart.jsx`
  - Outcome: Custom date-range query management with `validateDateRange` guard and responsive daily spending trend visualization.
  - Depends on: T009, T017, T029
  - Refs: `spec.md` (FR-017, FR-018, US4 Scenarios 1â€“5)
  - Verify: Invalid ranges (`startDate > endDate`) surface validation errors without clearing existing report state.

- [X] T032 [US4] Implement `AnalyticsPage.jsx` displaying custom date-range controls, Savings Amount & Savings Percentage (`"â€”"` on zero income), Highest Spending Category, Month-over-Month comparison, Income & Expense category breakdowns, Monthly Income vs. Expense chart, and Daily Spending Trend in `src/pages/AnalyticsPage.jsx`
  - Outcome: Full Analytics & Reports view with clean KPI cards, charts, and empty/error states.
  - Depends on: T021, T029, T031
  - Refs: `spec.md` (FR-017, FR-018, SC-006, US4 Scenarios 1â€“5)
  - Verify: Integration + component verification confirms `(Savings / Income) * 100` accuracy, `"â€”"` fallback when `Total Income = 0`, and inclusive custom date filtering.

---

## Phase 7: Budget Management (`US3` - Overall & Category Budgets + Threshold Alerts)

**Purpose**: Build the Budgets page supporting recurring overall and category-wise monthly expense limits, utilization percentages, remaining/over-budget amounts, visual progress bars, and non-repeating `50%`, `80%`, `100%+` threshold alerts.

**Independent Test (US3)**: Create an overall budget and category budget, verify spending updates utilization & remaining amounts accurately, cross `50%`, `80%`, and `100%` thresholds confirming single-fire alert notifications without duplicates on refresh or subsequent edits in the same month.

- [X] T033 [P] [US3] Implement `useBudgets` hook and reusable `BudgetCard` / progress indicator component (handling `<50%`, `50â€“79%`, `80â€“99%`, `>=100%` visual states and over-budget deficit display) in `src/hooks/useBudgets.js` and `src/components/budgets/BudgetCard.jsx`
  - Outcome: Reusable budget progress UI and hook for reading/upserting/removing recurring monthly budgets.
  - Depends on: T008, T017, T019, T020
  - Refs: `spec.md` (FR-019, FR-020, US3 Scenarios 1â€“6)
  - Verify: `BudgetCard` displays exact `â‚¹` spent, limit, remaining (or deficit), percentage, and accessible progressbar ARIA attributes.

- [X] T034 [US3] Implement `BudgetsPage.jsx` supporting month view switching, creating/editing/removing Overall Monthly Budget and Category-wise Monthly Budgets, and clear empty states in `src/pages/BudgetsPage.jsx`
  - Outcome: Complete Budgets management interface reflecting recurring monthly defaults across months and emitting threshold alerts via `ToastHost`.
  - Depends on: T021, T033
  - Refs: `spec.md` (FR-019, FR-020, SC-005, US3 Scenarios 1â€“6)
  - Verify: Component test (`tests/component/BudgetsPage.test.jsx`) confirms budget creation/editing, deficit display, and alert toast triggering without duplicate alerts.

---

## Phase 8: Backup and Restore (`US5` - `.db` Export, CSV Export, Validation & Atomic Restore)

**Purpose**: Implement safe `.db` database export, RFC-4180 `.csv` transaction export, 5-stage in-memory `.db` backup validation, atomic restore with destructive confirmation warning and rollback safety, and `Last Successful Backup` timestamp tracking.

**Independent Test (US5)**: Export `.db` and `.csv`, verify `Last Successful Backup` updates only after `.db` export succeeds, reject invalid/corrupted `.db` files with zero live-data loss, cancel and confirm restore flows, and verify full restoration of transactions, custom categories, and budgets.

- [X] T035 [P] [US5] Implement RFC-4180 CSV transaction serializer with UTF-8 BOM and spreadsheet formula-injection hardening in `src/domain/csvExport.js` and unit tests in `tests/unit/csvExport.test.js`
  - Outcome: Pure CSV generator producing `Date (DD-MM-YYYY)`, `Type`, `Category`, `Description`, `Amount (INR)`, `Payment Method`, `Notes` columns with safe escaping.
  - Depends on: T008, T009
  - Refs: `spec.md` (FR-021, OOS-007); `contracts/domain-services.md` (Â§4); `plan.md` (Approved Decisions #4)
  - Verify: `tests/unit/csvExport.test.js` passes for commas, quotes, multiline notes, formula prefixes (`=`, `+`, `-`, `@`), and exact decimal amounts.

- [X] T036 [US5] Implement 5-stage isolated in-memory `.db` backup validator (`validateBackupBuffer`) in `src/db/backupValidator.js` and worker export/validate/atomic-restore handlers (`backup:exportDb`, `backup:validateFile`, `backup:restoreFile` with RAM rollback snapshot) in `src/db/sqlite.worker.js`
  - Outcome: Bulletproof validation and atomic swap ensuring corrupted, non-SQLite, schema-incompatible, or constraint-violating files can never overwrite or corrupt OPFS data.
  - Depends on: T006, T011, T017
  - Refs: Constitution VI, VIII; `spec.md` (FR-021, FR-023, SC-004, SC-007); `contracts/domain-services.md` (Â§5)
  - Verify: Integration test (`tests/integration/backupValidationAndRestore.test.js`) confirms rejection of `.txt`/empty/corrupted/missing-table/negative-paise `.db` files and automatic rollback on simulated import failure.

- [X] T037 [US5] Implement `BackupRestorePage.jsx` with `.db` export trigger, `.csv` export trigger, `Last Successful Backup` (`DD-MM-YYYY` + local time) display updated ONLY on confirmed `.db` export success, file picker + pre-restore summary + destructive `ConfirmDialog`, and local-storage/cross-device guidance in `src/pages/BackupRestorePage.jsx`
  - Outcome: User-safe Backup & Restore UI with zero CSV-import functionality and explicit warnings before database replacement.
  - Depends on: T021, T035, T036
  - Refs: `spec.md` (FR-021, FR-022, FR-023, OOS-007, US5 Scenarios 1â€“6)
  - Verify: Export updates timestamp only after `.db` download completes; canceling restore or uploading invalid file preserves existing data intact.

---

## Phase 9: Quality Assurance & Verification

**Purpose**: Execute comprehensive automated and manual verification across all functional requirements, financial edge cases, persistence, themes, responsiveness, and error/empty/loading states, fixing any defects discovered.

- [X] T038 [P] Expand unit & integration test coverage for all transaction CRUD operations, integer-paise boundary arithmetic (`0.01`, `0.10 + 0.20`, large values), `Refunds` handling, and custom category edge cases in `tests/unit/` and `tests/integration/dataLayer.test.js`
  - Outcome: Complete regression coverage for financial precision and ledger operations.
  - Depends on: T027, T030
  - Refs: Constitution IV, IX; `spec.md` (SC-002, SC-003, SC-004)
  - Verify: `npm test` passes 100% of unit and transaction integration assertions.

- [X] T039 [P] Add integration tests for budget utilization, `50%`/`80%`/`100%` alerts, non-repetition across edits/months, and analytics date-range/zero-income (`"â€”"`) edge cases in `tests/integration/budgetsAndAlerts.test.js` and `tests/integration/analyticsCalculations.test.js`
  - Outcome: Verified accuracy of budget alert deduplication and analytics formulas.
  - Depends on: T032, T034
  - Refs: `spec.md` (SC-005, SC-006)
  - Verify: `npm test` passes all budget and analytics edge-case assertions.

- [X] T040 Write and run Playwright browser E2E suite testing real OPFS persistence across page refresh and fresh browser contexts, `.db` backup export -> invalid-file rejection -> valid restore, `.csv` export, Light/Dark theme persistence, `360px` mobile & `1280px` desktop responsiveness, and loading/empty/error states in `tests/e2e/expenseTracker.spec.js`
  - Outcome: End-to-end verification in a real browser engine proving OPFS persistence, restore safety, theming, accessibility basics, and responsive zero-overflow layout.
  - Depends on: T022, T027, T030, T032, T034, T037
  - Refs: Constitution VII, VIII, IX; `spec.md` (SC-001â€“SC-008); `quickstart.md` (Â§3)
  - Verify: `npm run test:e2e` passes all scenarios cleanly against `vite preview`.

- [X] T041 Audit keyboard accessibility, ARIA labels, Light/Dark contrast, loading/empty/error states, and resolve all bugs discovered during QA across `src/`
  - Outcome: Zero failing tests, zero lint warnings/errors, verified keyboard navigability, and resolved QA issues.
  - Depends on: T038, T039, T040
  - Refs: Constitution VII, IX; `spec.md` (FR-025, SC-008)
  - Verify: `npm run lint`, `npm test`, and `npm run test:e2e` all pass after final bug fixes.

---

## Phase 10: Production Build, Documentation, and Deployment

**Purpose**: Finalize production Vite build, verify bundled assets and dependencies, document setup/deployment/backup procedures, deploy to static HTTPS hosting, and verify the live site.

- [X] T042 Configure and verify production build (`npm run build`), inspect `dist/` chunking/WASM/worker output, and audit `package.json` to ensure zero unused or unapproved dependencies
  - Outcome: Clean production static bundle with verified worker and `.wasm` assets and lean dependency tree.
  - Depends on: T041
  - Refs: Constitution III, X; `plan.md` (Deployment Considerations)
  - Verify: `npm run build` succeeds cleanly and `npm run preview` serves the full app with working OPFS SQLite persistence.

- [X] T043 [P] Write comprehensive repository documentation covering local setup, architecture, schema/migration conventions, browser OPFS requirements, static deployment notes (HTTPS, optional CSP `'wasm-unsafe-eval'`, no `COOP`/`COEP` needed for `opfs-sahpool`), and user `.db`/`.csv` backup guidance in `README.md`
  - Outcome: Up-to-date documentation per Constitution Principle IX and Spec Section 12.
  - Depends on: T042
  - Refs: Constitution IX; `spec.md` (FR-004); `quickstart.md`
  - Verify: Following `README.md` from a fresh checkout runs dev, tests, and build without undocumented steps.

- [ ] T044 Deploy static production bundle (`dist/`) to target HTTPS static host (configuring optional `CSP` / `X-Content-Type-Options` headers if host supports custom headers) and verify live website end-to-end (direct Dashboard load, OPFS persistence across reload, `.db` export/restore, theme toggle, mobile/desktop responsiveness)
  - Outcome: Live, verified HTTPS deployment of the local-first Personal Expense Tracker.
  - Depends on: T042, T043
  - Refs: Constitution III, IX; `plan.md` (Deployment Considerations)
  - Verify: Live HTTPS URL loads directly to Dashboard, persists transactions in OPFS across reload, exports/restores `.db` cleanly, and reports zero worker/WASM console errors.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup & Validation)**: No dependencies â€” MUST complete technical validation (`T004`â€“`T006`) before Phase 2.
- **Phase 2 (Database & Data Layer)**: Depends on Phase 1 completion â€” BLOCKS all UI feature phases (Phases 3â€“8).
- **Phase 3 (App Foundation, UI Shell & US6)**: Depends on Phase 2 (`T017`) for settings/router wiring; CSS tokens (`T018`) and common primitives (`T019`) can begin in parallel once `T002` completes.
- **Phase 4 (`US2` Transactions)** & **Phase 5 (`US1` Dashboard)** & **Phase 6 (`US4` Analytics)** & **Phase 7 (`US3` Budgets)** & **Phase 8 (`US5` Backup & Restore)**: All depend on Phases 2 & 3 (`T017`, `T019`, `T021`). Phase 5 (`DashboardPage`) also integrates `TransactionModal` from `T024`.
- **Phase 9 (QA)**: Depends on completion of Phases 3â€“8.
- **Phase 10 (Build & Deployment)**: Depends on Phase 9 passing with zero open defects.

### Parallel Opportunities

- **Phase 2**: `T007`, `T008`, `T009` can run in parallel; `T015` and `T016` can run in parallel after `T011`/`T013`.
- **Phase 3**: `T018` and `T019` can start in parallel while Phase 2 finishes.
- **Phases 4â€“8**: Once `T021` (AppShell) and `T024` (TransactionModal) are ready, `US1` (Dashboard), `US4` (Analytics), `US3` (Budgets), and `US5` (Backup & Restore) hooks/pages can be developed in parallel across separate files.
- **Phase 9**: `T038` and `T039` test suites run in parallel before full `T040` Playwright E2E validation.

---

## Implementation Strategy

### MVP First (Phases 1â€“3 + Core Transaction Entry + Phase 5 Dashboard `US1`)

1. Complete Phase 1 (Setup & SQLite WASM / OPFS technical validation).
2. Complete Phase 2 (Domain utilities + SQLite schema/repositories).
3. Complete Phase 3 (`AppShell`, `Sidebar`, `Modal`, `SettingsPage` / Theme tokens) + `T023`/`T024` (`TransactionModal`) + Phase 5 (`DashboardPage`).
4. **STOP & VALIDATE**: Verify direct Dashboard entry, `â‚¹0.00` start, integer-paise Quick Add, cumulative balance, and OPFS persistence across reload.

### Incremental Delivery

1. Deliver **Phase 4 (`US2`)**: Dedicated Income & Expenses pages, custom categories, search/filter/sort.
2. Deliver **Phase 7 (`US3`)** & **Phase 6 (`US4`)**: Monthly budgets + threshold alerts and Analytics/Reports.
3. Deliver **Phase 8 (`US5`)**: `.db` export/validation/atomic restore and `.csv` export.
4. Complete **Phase 9 (QA)** and **Phase 10 (Production Build & Deployment)**.
