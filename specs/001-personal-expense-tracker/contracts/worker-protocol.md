# Contract: Main-Thread ↔ SQLite/OPFS Web Worker RPC

**Feature**: `001-personal-expense-tracker` | **Date**: 2026-12-02

## 1. Transport & Concurrency Model

- **Channel**: Dedicated ES Module Web Worker (`src/db/sqlite.worker.js`) communicating via `postMessage` request/response correlation IDs.
- **Serialization Queue**: The worker client (`src/db/workerClient.js`) queues requests sequentially or assigns monotonic `requestId` values so database operations inside the worker execute deterministically without interleaved `close()` / `exportFile()` / `importDb()` races.
- **Transferables**: Binary `.db` `ArrayBuffer` / `Uint8Array` payloads are transferred cleanly between main thread and worker.

### Message Envelope

Request:
```js
{
  requestId: string,
  action: string,
  payload?: object
}
```

Response:
```js
{
  requestId: string,
  ok: boolean,
  data?: any,
  error?: {
    code: WorkerErrorCode,
    message: string,
    details?: string
  }
}
```

### Standardized Error Codes (`WorkerErrorCode`)

- `OPFS_UNSUPPORTED` — Browser lacks Secure Context, Web Workers, or OPFS `FileSystemSyncAccessHandle`.
- `PRIVATE_BROWSING_RESTRICTED` — Storage directory/sync handle denied by browser privacy mode.
- `TAB_LOCK_CONFLICT` — Exclusive `opfs-sahpool` lock already held by another tab.
- `STORAGE_QUOTA_EXCEEDED` — Browser storage quota exhausted during write/restore.
- `WASM_LOAD_FAILED` — SQLite WebAssembly binary failed to fetch or compile.
- `VALIDATION_ERROR` — Domain/input validation rejected payload prior to SQL write.
- `CONSTRAINT_ERROR` — SQLite `CHECK`, `UNIQUE`, or `FOREIGN KEY` constraint violation.
- `INVALID_BACKUP_FILE` — Uploaded `.db` file failed magic header, `PRAGMA integrity_check`, schema check, or data invariant verification.
- `RESTORE_FAILED_ROLLED_BACK` — Error during `importDb`/reopen; prior database bytes automatically restored.
- `INTERNAL_DB_ERROR` — Unexpected SQLite/worker exception.

---

## 2. Supported Worker Actions

| Action | Payload | Response `data` | Notes |
| --- | --- | --- | --- |
| `db:init` | `{}` | `{ schemaVersion, settings }` | Initializes WASM + `opfs-sahpool`, enables `PRAGMA foreign_keys = ON`, runs migrations & idempotent seeds |
| `dashboard:getSummary` | `{ year: number, month: number }` | `{ availableBalancePaise, monthIncomePaise, monthExpensePaise, recentTransactions, expenseByCategory, monthlySeries12 }` | `availableBalancePaise` is all-time cumulative; monthly figures reflect `(year, month)` |
| `transactions:list` | `{ type?, search?, categoryId?, dateFrom?, dateTo?, paymentMethod?, minPaise?, maxPaise?, sortBy?, sortDir? }` | `{ items: TransactionView[] }` | Uses parameterized dynamic `WHERE` clauses with allowlisted `ORDER BY` column mapping |
| `transactions:create` | `{ type, amountPaise, categoryId, description, date, paymentMethod, notes }` | `{ transaction, triggeredAlerts: BudgetAlert[] }` | Runs insert + budget threshold evaluation in one transaction |
| `transactions:update` | `{ id, type, amountPaise, categoryId, description, date, paymentMethod, notes }` | `{ transaction, triggeredAlerts: BudgetAlert[] }` | Re-evaluates budget thresholds for affected month(s) |
| `transactions:delete` | `{ id }` | `{ deletedId }` | Deletes transaction cleanly |
| `categories:list` | `{ type? }` | `{ items: Category[] }` | Ordered predefined-first or alphabetically |
| `categories:create` | `{ type, name }` | `{ category }` | Case-insensitive duplicate check + `UNIQUE` guard |
| `categories:rename` | `{ id, name }` | `{ category }` | Rejects if `is_predefined = 1` |
| `categories:delete` | `{ id }` | `{ deletedId, reassignedCount }` | Rejects if `is_predefined = 1`; reassigns transactions to `Others` and removes linked budget inside transaction |
| `analytics:getReport` | `{ dateFrom, dateTo, comparisonMonth }` | `{ incomeByCategory, expenseByCategory, monthlyComparison, dailyTrend, highestExpenseCategory, monthOverMonth, totalIncomePaise, totalExpensePaise, savingsPaise, savingsPercent }` | `savingsPercent` is `null` when `totalIncomePaise === 0` |
| `budgets:getForMonth` | `{ year, month }` | `{ overallBudget, categoryBudgets }` | Computes `spentPaise`, `remainingPaise`, `utilizationPercent` per budget for `YYYY-MM` |
| `budgets:upsert` | `{ scope, categoryId?, limitPaise, activeYear, activeMonth }` | `{ budget, triggeredAlerts: BudgetAlert[] }` | Updates/creates recurring budget and evaluates active month thresholds |
| `budgets:delete` | `{ id }` | `{ deletedId }` | Removes recurring budget and cascades alert state |
| `settings:get` | `{}` | `{ theme, lastBackupAt }` | Reads `app_settings` |
| `settings:updateTheme` | `{ theme }` | `{ theme }` | Persists `'light' | 'dark' | 'system'` |
| `backup:exportDb` | `{}` | `{ bytes: Uint8Array, filename: string }` | Closes active DB, reads clean `.db` via `poolUtil.exportFile()`, reopens DB |
| `backup:markSuccess` | `{ timestampIso }` | `{ lastBackupAt }` | Called ONLY after client download/save succeeds |
| `backup:exportCsv` | `{}` | `{ transactions: TransactionView[] }` | Queries full ledger ordered by `date DESC, id DESC` for RFC-4180 CSV formatting |
| `backup:validateFile` | `{ buffer: ArrayBuffer }` | `{ valid: true, summary: { transactionCount, categoryCount, budgetCount, earliestDate, latestDate } }` | Validates magic bytes, `PRAGMA integrity_check`, schema & monetary invariants in isolated in-memory DB; zero touch to OPFS |
| `backup:restoreFile` | `{ buffer: ArrayBuffer }` | `{ restored: true, settings }` | Re-validates in memory, snapshots live OPFS bytes in RAM, swaps via `poolUtil.importDb()`, migrates if needed, rolls back on failure |
