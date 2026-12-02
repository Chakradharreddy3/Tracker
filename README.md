# Personal Expense Tracker

A modern, single-user, local-first Personal Expense Tracker web application built with React, Vite, JavaScript, custom CSS, Recharts, and SQLite WebAssembly (`@sqlite.org/sqlite-wasm`) persisted to the browser's Origin Private File System (OPFS).

## Key Features

- **Direct-to-Dashboard Single-User Experience**: No login, registration, PIN, or cloud accounts. Starts at `₹0.00` Available Balance (no opening balance).
- **Dashboard**: All-time cumulative Available Balance (`All-Time Income - All-Time Expenses`), selected Month & Year Income/Expenses summaries, 12-month Income vs. Expenses chart, Expense Category Breakdown, Recent Transactions, and Quick Add Transaction.
- **Income & Expense Ledgers**: Separate Income and Expenses views with modal add/edit, confirmation-protected delete, real-time search, multi-criteria filtering (category, date range, payment method, min/max amount), sorting, and custom category management (create, rename, delete with automatic reassignment to `Others`). Refunds are tracked as Income under `Refunds`.
- **Analytics & Reports**: Category-wise income/expense breakdowns, monthly comparisons, daily spending trend, highest spending category, month-over-month comparison, savings amount & savings percentage (`"—"` when income is zero), and validated custom date ranges.
- **Recurring Monthly Budgets & Threshold Alerts**: Overall monthly expense budget and category-wise monthly expense budgets with visual progress bars, remaining/over-budget amounts, and non-repeating `50%`, `80%`, and `100%` alerts per calendar month.
- **Backup, Restore & CSV Export**: Complete SQLite `.db` database backup export, RFC-4180 `.csv` transaction export, 5-stage in-memory `.db` validation, atomic restore with destructive confirmation warning and rollback protection, and `Last Successful Backup` timestamp tracking.
- **Themes & Accessibility**: Light, Dark, and System Default themes via CSS custom properties, responsive mobile drawer + desktop sidebar navigation, and keyboard-accessible controls.
- **Regional Formatting**: Indian Rupee (`₹`) with `en-IN` number grouping (`₹1,00,000.00`), internal integer-paise storage (`1 INR = 100 paise`), January–December calendar year, ISO `YYYY-MM-DD` internal dates, and `DD-MM-YYYY` display dates.

## Privacy & Local Data Expectations

- **100% Local-First**: All transactions, categories, budgets, and preferences live exclusively inside your browser profile on your device. There is no backend server, REST API, telemetry, or cloud synchronization.
- **Browser Profile Access**: Anyone with access to the same browser profile on your device can view and modify the stored records.
- **Device & Browser Isolation**: Opening the deployed URL on another device or browser starts an independent empty ledger (`₹0.00`). Data does not automatically synchronize across devices—use **Backup & Restore** (`.db` export/import) to transfer data manually.
- **Browser Compatibility**: Requires a modern browser supporting OPFS `FileSystemSyncAccessHandle` in Dedicated Web Workers over HTTPS or `localhost` (Chrome 102+, Edge 102+, Firefox 111+, Safari 15.2+ in standard non-private windows). Private/Incognito modes that restrict OPFS will display a clear compatibility notice instead of silently losing data.

## Local Development

### Prerequisites
- Node.js LTS (v20+) and `npm`

### Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run ESLint
npm run lint

# Run unit, database integration, and component tests (Vitest)
npm test

# Build production static assets into dist/
npm run build

# Preview production build locally (http://127.0.0.1:4173)
npm run preview

# Run real-browser OPFS end-to-end tests (Playwright)
npm run test:e2e
```

## Architecture & Database Notes

- **Layers**:
  - `src/domain/`: Pure integer-paise currency math (`currency.js`), calendar date helpers (`dates.js`), validation (`validation.js`), and CSV serializer (`csvExport.js`).
  - `src/db/`: Dedicated Web Worker (`sqlite.worker.js`), schema/migrations (`schema.js`), 5-stage in-memory backup validator (`backupValidator.js`), parameterized repositories (`src/db/repositories/`), and serialized RPC client (`workerClient.js`).
  - `src/context/` & `src/hooks/`: Application state, theme persistence, hash router, and worker query hooks.
  - `src/components/` & `src/pages/`: Reusable UI primitives, Recharts charts, and the 7 primary views.
- **Database Schema (`PRAGMA user_version = 1`)**: `categories`, `transactions`, `budgets`, `budget_alert_state`, `app_settings` with `PRAGMA foreign_keys = ON`, integer `*_paise` `CHECK` constraints, and category-type integrity triggers.

## Production Deployment Guide

This application compiles to static client-only files (`dist/`) with **no Node.js/Express backend**.

### Hosting Requirements
1. **HTTPS Required**: Production hosting **must** use HTTPS so browser Secure Context and OPFS (`navigator.storage.getDirectory`) APIs are available.
2. **No `COOP`/`COEP` Headers Needed**: Because the database uses `@sqlite.org/sqlite-wasm`'s `opfs-sahpool` VFS inside a Dedicated Web Worker (without `SharedArrayBuffer`), you do **not** need `Cross-Origin-Opener-Policy` or `Cross-Origin-Embedder-Policy` headers. It works out of the box on GitHub Pages, Netlify, Vercel, Cloudflare Pages, S3 + CloudFront, or Nginx.
3. **Optional Security Headers**:
   - `X-Content-Type-Options: nosniff`
   - If you configure a strict `Content-Security-Policy`, ensure `script-src 'self' 'wasm-unsafe-eval'` and `worker-src 'self'` are permitted so SQLite WebAssembly compiles and the ES module worker boots.
4. **MIME Types**: Ensure `.wasm` files are served as `application/wasm` and `.js`/`.mjs` as `application/javascript` (standard on all modern static hosts).

### Deployment Steps
1. Run `npm ci` (or `npm install`).
2. Run `npm run lint`, `npm test`, and `npm run build` to verify everything passes cleanly.
3. Upload the generated `dist/` directory to your HTTPS static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages, or Nginx web root).
4. Open the live HTTPS URL, verify the Dashboard opens at `₹0.00`, record a sample transaction, refresh the browser to verify OPFS persistence, and test `.db` backup export & restore.

## Backing Up Your Data

1. Open **Backup & Restore** from the sidebar.
2. Click **Export Database Backup (.db)** to download a complete portable snapshot of all transactions, custom categories, budgets, and settings.
3. Confirm **Last Successful Backup** updates with the current date and time.
4. Store `.db` backups safely (external drive or personal cloud drive). To restore on the same or another device, use **Select Backup File (.db) to Restore** and confirm the replacement dialog after validation succeeds.
