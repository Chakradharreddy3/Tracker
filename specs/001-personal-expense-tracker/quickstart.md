# Quickstart & Validation Guide: Personal Expense Tracker

**Feature**: `001-personal-expense-tracker` | **Date**: 2026-12-02

This guide defines the verification workflow to validate the architecture, persistence, financial rules, and UI gates once implementation tasks are executed.

## 1. Prerequisites & Environment Checks

- **Node.js**: Active LTS (v20+ or v22+) with `npm`.
- **Supported Browsers for Verification**:
  - Chrome 102+ / Edge 102+ (Desktop & Android)
  - Firefox 111+ (Desktop & Android)
  - Safari 15.2+ (macOS & iOS, standard non-private mode)
- **Secure Context**: Run via `http://localhost` (Vite dev/preview) or `https://` in production so OPFS (`navigator.storage.getDirectory`) and Dedicated Web Workers are active.

## 2. Planned Commands

Once the project is scaffolded during `/speckit-implement`:

- **Development Server**: `npm run dev` (starts Vite dev server with `@sqlite.org/sqlite-wasm` excluded from `optimizeDeps` and ES module worker enabled)
- **Linting**: `npm run lint`
- **Unit & Component Tests (Vitest)**: `npm test`
- **Production Build**: `npm run build`
- **Production Preview**: `npm run preview`
- **Browser E2E Verification (Playwright)**: `npm run test:e2e` (validates real browser OPFS + Web Worker persistence across page reloads)

## 3. End-to-End Validation Scenarios

1. **Direct Dashboard & Zero Initial Balance**:
   - Open the app in a clean browser profile (`http://localhost:5173`).
   - Confirm immediate landing on `Dashboard` with `Available Balance = ₹0.00`, `Total Income = ₹0.00`, `Total Expenses = ₹0.00`, and empty-state guidance.
2. **Integer-Paise Precision & Refund Semantics**:
   - Record income `0.10` and `0.20` (and `Refunds` income) via Quick Add modal.
   - Verify exact display `₹0.30` (zero float drift) and verify `Available Balance` remains cumulative across Month/Year switches while monthly cards update.
3. **Custom Categories, Filtering & Deletion Safety**:
   - Create, rename, and delete a custom category on `Expenses`; verify affected transactions reassign to `Others` and predefined categories remain locked.
4. **Recurring Budgets & Non-Repeating Threshold Alerts**:
   - Set an overall monthly budget and a `Food` budget; cross `50%`, `80%`, and `100%+` in a single month.
   - Confirm each threshold alert fires at most once per month (even after page refresh or edits) and carries forward as the default limit into the next calendar month.
5. **Backup, Invalid-File Rejection & Atomic Restore**:
   - Export `.db` backup (confirm `Last Successful Backup` updates only on success) and `.csv` export.
   - Attempt restore with a `.txt`/corrupted file; confirm rejection and unchanged live ledger.
   - Modify data, restore the valid `.db` backup after confirmation warning, and verify full ledger restoration.
6. **Theme, Responsiveness & Browser Compatibility**:
   - Switch between `Light` and `Dark` themes on `Settings`, refresh browser, and confirm persistence without flash.
   - Verify `360px` mobile and `1280px` desktop widths have zero horizontal overflow and full keyboard navigation.
   - Verify Private Browsing / OPFS-blocked simulation displays an actionable compatibility/storage error screen without crashing.

## 4. Reference Artifacts

- Feature Specification: [spec.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/spec.md)
- Technical Plan: [plan.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/plan.md)
- Data Model & DDL: [data-model.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/data-model.md)
- Worker RPC Contract: [worker-protocol.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/contracts/worker-protocol.md)
- Domain Services Contract: [domain-services.md](file:///C:/Users/ChakradharReddyVanga/Documents/Expense_tracker/specs/001-personal-expense-tracker/contracts/domain-services.md)
