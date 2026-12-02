# Implementation Plan: Personal Expense Tracker

**Branch**: `001-personal-expense-tracker` | **Date**: 2026-12-02 | **Spec**: [spec.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/spec.md)

**Input**: Feature specification from `/specs/001-personal-expense-tracker/spec.md`

## Summary

Build a local-first, single-user Personal Expense Tracker web application using React, Vite, JavaScript (ES modules), custom CSS design tokens (Light & Dark themes), Recharts for financial visualizations, and `@sqlite.org/sqlite-wasm` running inside a Dedicated Web Worker backed by OPFS (`opfs-sahpool` VFS). All monetary values are stored and calculated strictly as safe integer paise (`1 INR = 100 paise`), dates are persisted in ISO `YYYY-MM-DD` and displayed in `DD-MM-YYYY`, and users retain full data ownership through validated `.db` backup/atomic restore and RFC-4180 `.csv` exports—with zero backend server, zero authentication, and zero external data egress.

## Technical Context

**Language/Version**: JavaScript (ES2022+ ES Modules, JSDoc type documentation)
**Primary Dependencies**: `react`, `react-dom`, `recharts`, `react-is` (peer dep for Recharts), `@sqlite.org/sqlite-wasm`
**Storage**: Browser-local SQLite via WebAssembly (`@sqlite.org/sqlite-wasm`) persisted to OPFS (`opfs-sahpool` VFS) inside a Dedicated Web Worker
**Testing**: Vitest + `@testing-library/react` + `jsdom` (unit, domain, SQL/validation, component tests) and Playwright (real browser OPFS + Worker + reload + backup/restore E2E tests)
**Target Platform**: Modern evergreen desktop & mobile browsers (Chrome 102+, Edge 102+, Firefox 111+, Safari 15.2+ in standard mode) over Secure Context (`https://` or `http://localhost`)
**Project Type**: Client-only Single Page Web Application (static build, zero Node.js/Express backend)
**Performance Goals**: Instant UI updates after mutations, sub-100ms local SQLite queries across thousands of transactions, zero main-thread UI freeze during DB I/O or `.db`/`.csv` exports
**Constraints**: Offline-capable after initial static load; zero external network calls/telemetry; integer-paise arithmetic only; responsive across `360px` mobile to `1280px+` desktop; WCAG 2.1 AA accessibility in Light & Dark themes
**Scale/Scope**: Single user, 7 navigation views (`Dashboard`, `Income`, `Expenses`, `Analytics`, `Budgets`, `Backup & Restore`, `Settings`), ~10k+ local transactions comfortably handled

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Gate | Pre-Design Status | Post-Design Verification | Notes |
| --- | --- | --- | --- |
| I. Single-User Personal Finance Scope | PASS | PASS | Zero login, registration, PIN, or multi-user tables/flows; opens directly to Dashboard |
| II. Local-First Privacy & Data Ownership | PASS | PASS | Zero backend/REST API; zero telemetry; offline-capable static SPA; portable `.db` and `.csv` exports |
| III. Proposed Stack & Compatibility Validation | PASS | PASS | Validated in [research.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/research.md): React + Vite + JS + CSS + `@sqlite.org/sqlite-wasm` (`opfs-sahpool`) + Dedicated Worker; no `COOP`/`COEP` required; Private Browsing / OPFS compatibility probed on startup |
| IV. Integer-Paise Monetary Precision | PASS | PASS | All DB monetary columns are `INTEGER` `*_paise` with `CHECK (typeof(...) = 'integer' AND ... > 0)`; string-based decimal parsing (`src/domain/currency.js`), zero float math |
| V. Clean Architecture & Modular Design | PASS | PASS | Strict layering: `pages/` & `components/` -> `hooks/` & `context/` -> `domain/` & `services/` -> `db/workerClient.js` -> `db/sqlite.worker.js` |
| VI. Database Security & Strict Input Validation | PASS | PASS | Parameterized SQL bindings everywhere; domain validation + SQLite `CHECK`/`UNIQUE`/`FOREIGN KEY` + category-type triggers; React default escaping only |
| VII. Responsive, Accessible UI & Dual Themes | PASS | PASS | Custom CSS design tokens (`--bg-*`, `--text-*`, `--accent-*`) for Light/Dark themes + `prefers-color-scheme`; semantic HTML, ARIA, keyboard focus trapping, `360px`–`1280px+` grid/sidebar |
| VIII. Reliable Backup, Restore & Data Export | PASS | PASS | 5-stage in-memory `.db` validation before user confirmation + in-RAM rollback snapshot for atomic restore; `last_backup_at` updated only on confirmed export success |
| IX. Testing, Error Handling & Documentation | PASS | PASS | React Error Boundary + typed `WorkerErrorCode` recovery UI; Vitest + Playwright two-tier suite; `README.md` & Spec Kit docs planned |
| X. Minimal Dependencies & Anti-Overengineering | PASS | PASS | Only 5 runtime packages (`react`, `react-dom`, `recharts`, `react-is`, `@sqlite.org/sqlite-wasm`); no Redux/ORM/UI-kit/Express |

## Architecture & Technical Decisions

### 1. Layered Application Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Main Thread (React + Custom CSS + Recharts)                          │
│  ├── App Shell (Sidebar Navigation, Theme Token Provider, Toast/Alert│
│  │              Host, ErrorBoundary, Compatibility Gate)             │
│  ├── Pages (Dashboard, Income, Expenses, Analytics, Budgets,         │
│  │          Backup & Restore, Settings)                              │
│  ├── Reusable UI Primitives (Modal, ConfirmDialog, DataTable,        │
│  │                           SummaryCard, FilterBar, EmptyState...)  │
│  ├── State & Hooks (AppDataContext, useTransactions, useBudgets,     │
│  │                  useTheme, useRouter)                             │
│  ├── Domain Layer (currency.js, dates.js, validation.js,             │
│  │                 csvExport.js, analyticsCalc.js)                   │
│  └── Worker RPC Client (workerClient.js + BroadcastChannel tab lock) │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ postMessage (structured RPC + Transferables)
┌───────────────────────────────▼──────────────────────────────────────┐
│ Dedicated Web Worker (src/db/sqlite.worker.js)                       │
│  ├── @sqlite.org/sqlite-wasm + installOpfsSAHPoolVfs()               │
│  ├── Migration Runner (PRAGMA user_version + transactions)           │
│  ├── Repositories (transactionsRepo, categoriesRepo, budgetsRepo,    │
│  │                 settingsRepo, analyticsRepo)                      │
│  ├── Budget Alert Evaluator (budget_alert_state deduplication)       │
│  └── Backup Validator & Atomic Swap (sqlite3_deserialize + rollback) │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Synchronous FileSystemSyncAccessHandle
┌───────────────────────────────▼──────────────────────────────────────┐
│ Origin Private File System (OPFS) — Browser-Local Persistent Storage │
└──────────────────────────────────────────────────────────────────────┘
```

### 2. Selected Libraries & Rationale

| Library | Role | Why Chosen | Alternatives Considered & Rejected |
| --- | --- | --- | --- |
| `react` & `react-dom` | UI rendering | Required by architectural spec; clean component & hook model | N/A (mandated) |
| `vite` & `@vitejs/plugin-react` | Dev server & bundler | Required by architectural spec; native ES module Web Worker bundling | Webpack / Parcel (more config, not requested) |
| `@sqlite.org/sqlite-wasm` | Browser SQLite engine + OPFS | First-party SQLite team maintenance, Public Domain core, built-in `opfs-sahpool` VFS (no `COOP`/`COEP` needed), native `exportFile`/`importDb`/`sqlite3_deserialize` | `wa-sqlite` (requires custom VFS glue), `sql.js` (no native OPFS; full-blob rewrite) |
| `recharts` (+ `react-is`) | Charts (Bar, Pie/Donut, Line/Area) | Required by architectural spec; native SVG rendering accepts CSS custom properties (`var(--...)`) for seamless Light/Dark theming | Chart.js / ECharts (heavier canvas wrappers; not requested) |
| Custom CSS (CSS variables + modular files) | Styling & theming | Zero runtime overhead, direct `prefers-color-scheme` + `[data-theme="dark"]` token switching, full responsive control | Tailwind / MUI / Chakra (violates custom CSS requirement & minimal-deps principle) |

### 3. Key Technical Decisions & Trade-offs

1. **`opfs-sahpool` VFS vs. Standard `opfs` VFS**:
   - *Decision*: Use `opfs-sahpool` inside a Dedicated Web Worker.
   - *Benefit*: Requires **no `COOP`/`COEP` headers**, enabling frictionless static hosting anywhere (GitHub Pages, Netlify, Vercel, Cloudflare Pages, S3) with higher I/O throughput.
   - *Trade-off*: `opfs-sahpool` enforces an exclusive single-tab lock per browser profile. Mitigated by a `BroadcastChannel` + `navigator.locks` tab guard that warns users cleanly if another tab is open instead of throwing `SQLITE_BUSY`.
2. **Theme Anti-Flash Cache (`localStorage` hint + SQLite `app_settings` source of truth)**:
   - *Decision*: Store canonical `theme` in SQLite `app_settings` (included in `.db` backups) and mirror it synchronously to a single tiny `localStorage` key read by an inline pre-paint script in `index.html`.
   - *Benefit*: Prevents white screen flash in Dark Mode while SQLite WASM boots asynchronously.
   - *Trade-off*: One tiny local preference cache outside OPFS; safely reconciles with SQLite on DB init and restore.
3. **Database Backup Export & Atomic Restore Strategy**:
   - *Export*: Close active DB connection inside the queued worker, call `poolUtil.exportFile(DB_PATH)` to capture a clean flushed `Uint8Array`, and immediately reopen DB. Update `last_backup_at` only after download/save succeeds.
   - *Restore*: Validate magic header -> deserialize read-only in memory -> `PRAGMA integrity_check` -> schema & invariant SQL checks -> present backup summary + destructive warning modal -> on confirmation, snapshot current live bytes in RAM -> `poolUtil.importDb()` -> reopen + migrate -> rollback automatically from RAM snapshot if anything fails.
4. **No ORM / Direct Parameterized Repository Layer**:
   - *Decision*: Hand-crafted parameterized SQL repositories inside the worker using `@sqlite.org/sqlite-wasm` OO1 prepared statements (`db.prepare` / bound `bind` arrays).
   - *Benefit*: Full visibility over SQL queries, explicit `CHECK` constraints, `INTEGER` paise fidelity, and zero ORM bloat.

### 4. Database Schema & Relationships

Full SQLite DDL, constraints, indexes, triggers, seed data, and alert state machine are specified in [data-model.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/data-model.md):

- `categories` (`id`, `name`, `type`, `is_predefined`, `created_at`, `UNIQUE(type, name COLLATE NOCASE)`)
- `transactions` (`id`, `type`, `amount_paise`, `category_id -> categories.id`, `description`, `date`, `payment_method`, `notes`, `created_at`, `updated_at`) + triggers ensuring `transactions.type === categories.type`
- `budgets` (`id`, `scope`, `category_id -> categories.id ON DELETE CASCADE`, `limit_paise`, `created_at`, `updated_at`) + partial unique indexes for single `overall` budget and single budget per `category_id`
- `budget_alert_state` (`id`, `budget_id -> budgets.id ON DELETE CASCADE`, `period_month`, `threshold_percent IN (50, 80, 100)`, `triggered_at`, `UNIQUE(budget_id, period_month, threshold_percent)`)
- `app_settings` (`key`, `value`, `updated_at`)

## Project Structure

### Documentation (this feature)

```text
specs/001-personal-expense-tracker/
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 library & OPFS compatibility research
├── data-model.md        # Phase 1 SQLite schema, triggers, migrations, alert rules
├── quickstart.md        # Phase 1 validation scenarios & test commands
├── contracts/
│   ├── worker-protocol.md   # Main thread <-> Web Worker RPC contract
│   └── domain-services.md   # Currency, date, validation, CSV & backup contracts
└── checklists/
    └── requirements.md      # Spec quality checklist
```

### Source Code (repository root)

```text
index.html
vite.config.js
package.json
README.md
src/
├── main.jsx
├── App.jsx
├── styles/
│   ├── tokens.css           # Light & dark CSS custom properties, typography, spacing
│   ├── global.css           # Base resets, focus rings, utility layout classes
│   └── components.css       # Shared UI component & responsive shell styles
├── domain/
│   ├── currency.js          # parseRupeesToPaise, formatPaiseToInr (en-IN), formatPaiseDecimal
│   ├── dates.js             # ISO YYYY-MM-DD <-> DD-MM-YYYY formatting, calendar validation
│   ├── validation.js        # Transaction, category, budget, date-range validators
│   ├── csvExport.js         # RFC-4180 CSV serializer + formula-injection hardening
│   └── constants.js         # Predefined categories, payment methods, budget thresholds
├── db/
│   ├── sqlite.worker.js     # Dedicated Web Worker hosting @sqlite.org/sqlite-wasm + opfs-sahpool
│   ├── schema.js            # Versioned SQL DDL, seed queries, migration runner
│   ├── backupValidator.js   # 5-stage in-memory .db backup validation
│   ├── workerClient.js      # Serialized promise RPC bridge + tab-lock coordination
│   └── repositories/
│       ├── transactionsRepo.js
│       ├── categoriesRepo.js
│       ├── budgetsRepo.js   # Includes threshold evaluation & alert deduplication
│       ├── analyticsRepo.js
│       └── settingsRepo.js
├── context/
│   ├── AppContext.jsx       # Global DB readiness, active alerts/toasts, refresh signals
│   └── ThemeContext.jsx     # System/light/dark theme state synced with app_settings
├── hooks/
│   ├── useRouter.js         # Lightweight URL navigation across the 7 pages
│   ├── useDashboard.js
│   ├── useTransactions.js
│   ├── useCategories.js
│   ├── useAnalytics.js
│   └── useBudgets.js
├── components/
│   ├── layout/
│   │   ├── AppShell.jsx     # Responsive sidebar + mobile drawer + main content region
│   │   ├── Sidebar.jsx
│   │   └── PageHeader.jsx
│   ├── common/
│   │   ├── Button.jsx
│   │   ├── Card.jsx
│   │   ├── Modal.jsx        # Accessible focus-trapped dialog
│   │   ├── ConfirmDialog.jsx
│   │   ├── FormField.jsx
│   │   ├── EmptyState.jsx
│   │   ├── LoadingState.jsx
│   │   ├── ErrorBanner.jsx
│   │   ├── ErrorBoundary.jsx
│   │   ├── ToastHost.jsx    # Budget threshold & action notifications
│   │   └── CompatibilityScreen.jsx
│   ├── transactions/
│   │   ├── TransactionModal.jsx
│   │   ├── TransactionFilters.jsx
│   │   ├── TransactionTable.jsx
│   │   └── CategoryManagerModal.jsx
│   └── charts/
│       ├── IncomeExpenseBarChart.jsx
│       ├── CategoryBreakdownChart.jsx
│       └── DailySpendingTrendChart.jsx
└── pages/
    ├── DashboardPage.jsx
    ├── IncomePage.jsx
    ├── ExpensesPage.jsx
    ├── AnalyticsPage.jsx
    ├── BudgetsPage.jsx
    ├── BackupRestorePage.jsx
    └── SettingsPage.jsx

tests/
├── unit/
│   ├── currency.test.js
│   ├── dates.test.js
│   ├── validation.test.js
│   └── csvExport.test.js
├── integration/
│   ├── schemaAndMigrations.test.js
│   ├── transactionsAndCategories.test.js
│   ├── budgetsAndAlerts.test.js
│   ├── analyticsCalculations.test.js
│   └── backupValidationAndRestore.test.js
├── component/
│   ├── TransactionModal.test.jsx
│   ├── DashboardPage.test.jsx
│   └── BudgetsPage.test.jsx
└── e2e/
    └── expenseTracker.spec.js   # Playwright: real OPFS worker, reload, backup/restore, themes
```

**Structure Decision**: Single-project Vite + React client SPA (`src/` and `tests/` at repository root) with strict vertical layering separating React UI (`pages/`, `components/`), hooks/context, pure domain modules (`domain/`), and Web Worker SQLite persistence (`db/`).

## Technical Risks & Mitigation Strategies

| Risk | Severity | Impact | Mitigation |
| --- | --- | --- | --- |
| **OPFS blocked in Private Browsing or legacy browsers** | High | App cannot persist data | Startup capability probe surfaces `CompatibilityScreen` with clear explanation and guidance (Approved Decision #1) |
| **Multi-tab `opfs-sahpool` exclusive lock conflict (`SQLITE_BUSY`)** | Medium | Second tab fails to open DB | Coordinate active session via `BroadcastChannel` + `navigator.locks` to show an active-tab guard UI |
| **Vite bundling breaks `.wasm` asset path** | High | Worker fails to load SQLite WASM | Add `optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] }` and `worker: { format: 'es' }`, verified by `npm run build` + Playwright E2E |
| **Corrupted/incompatible `.db` restore destroys user data** | Critical | Permanent ledger loss | 5-stage isolated in-memory validation before user confirmation + in-RAM rollback snapshot during `importDb` swap |
| **Browser storage eviction or device loss** | High | Local-only data wiped by browser cleanup | Prominent Last Successful Backup indicator, periodic non-intrusive backup reminder on Settings/Backup page, and one-click `.db` + `.csv` export |
| **Floating-point rounding drift in currency or charts** | Critical | Financial inaccuracy | Strictly prohibit floats in storage/math; string-split paise parser + integer SQL aggregations + unit tests on edge decimals (`0.10 + 0.20`) |
| **Recharts SVG sizing or theme mismatch on mobile** | Medium | Clipped charts or unreadable labels | Wrap charts in bounded containers (`min-width: 0`, explicit heights) and bind SVG strokes/fills to Light/Dark CSS custom properties |

## Testing & Deployment Plan

### Testing Strategy

1. **Unit Tests (Vitest)**:
   - `currency.js`: edge decimals (`0.01`, `0.10 + 0.20`, `1,00,000.50`), rejection of `0`, negative, `12.345`, non-numeric, unsafe integers, Indian grouping formatting.
   - `dates.js`: `YYYY-MM-DD` <-> `DD-MM-YYYY`, leap years, invalid dates (`2026-02-30`), date range validation.
   - `validation.js` & `csvExport.js`: required field errors, RFC-4180 quoting, CSV formula-injection escaping.
2. **Database & Integration Tests (Vitest + SQLite WASM in-memory)**:
   - Schema constraints (`CHECK`, `FOREIGN KEY`, category-type triggers, case-insensitive category uniqueness).
   - Custom category rename and delete (reassignment to `Others` + budget cascade).
   - Cumulative all-time Available Balance vs. monthly Dashboard totals; Refunds counted as income.
   - Budget threshold alerts (`50%`, `80%`, `100%`), jump-to-100% single-alert rule, and same-month non-repetition after edits/deletes.
   - Analytics calculations (`savingsPercent = null` / `"—"` when income = `0`, custom date range, highest spending category, MoM comparison).
   - 5-stage `.db` backup validation rejecting corrupted bytes, missing tables, negative amounts, and orphan foreign keys.
3. **Component Tests (Vitest + `@testing-library/react`)**:
   - Transaction modal validation, confirmation dialogs on delete/restore, empty/error states, theme toggle, keyboard accessibility.
4. **End-to-End Browser Tests (Playwright against `vite preview`)**:
   - Real Dedicated Worker + OPFS persistence across full page reload.
   - `.db` export -> invalid file rejection -> valid restore restoring original transactions/categories/budgets.
   - Theme persistence and `360px` mobile / `1280px` desktop layout overflow checks.

### Deployment Considerations

- **Static Asset Hosting**: Production build (`npm run build`) outputs pure static assets (`dist/`) deployable to any HTTPS static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages, Nginx).
- **HTTPS Required**: Production deployment MUST serve over HTTPS so browser Secure Context and OPFS APIs remain enabled.
- **No `COOP`/`COEP` Required**: Using `opfs-sahpool` avoids `SharedArrayBuffer` header constraints; hosts may optionally add standard security headers (`Content-Security-Policy` allowing `'wasm-unsafe-eval'` if strict CSP is enabled, `X-Content-Type-Options: nosniff`).
- **Offline Caching (Optional Future Enhancement)**: Not required as a PWA/Service Worker unless desired; browser HTTP cache handles standard reloads, and zero backend calls are made during runtime. *(Note: CSP `'wasm-unsafe-eval'` is required only if a strict `Content-Security-Policy` header is configured by the host.)*

## Approved Technical Decisions

All 4 implementation decisions have been approved with the recommended options:

1. **Behavior When OPFS Is Unavailable (e.g., Safari Private Browsing or Unsupported Browser)**:
   - **Approved (Option A)**: Display a clear compatibility & troubleshooting screen explaining why local persistent storage is unavailable (e.g., Private Browsing mode or unsupported browser) and block entry so no unpersisted data can be silently lost.
2. **Multi-Tab Handling Under `opfs-sahpool` Exclusive Lock**:
   - **Approved (Option A)**: Keep `opfs-sahpool` (works on all static hosts without `COOP`/`COEP` headers) and add a `BroadcastChannel` / `navigator.locks` tab guard so opening a second tab shows a clean "App is already open in another tab" notice.
3. **Client-Side Navigation Mechanism**:
   - **Approved (Option A)**: Use a lightweight built-in URL/hash router hook (~40 lines, zero extra runtime dependency, adhering strictly to Constitution Principle X).
4. **CSV Export Column Scope & Date Format**:
   - **Approved (Option A)**: Export all transactions from Backup & Restore sorted by date descending with columns `Date (DD-MM-YYYY)`, `Type`, `Category`, `Description`, `Amount (INR)` (exact ungrouped `0.00` decimal for spreadsheets), `Payment Method`, and `Notes`.

## Complexity Tracking

> No Constitution violations; all architectural choices comply strictly with Principles I–X.
