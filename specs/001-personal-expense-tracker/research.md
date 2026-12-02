# Technical Research: Personal Expense Tracker

**Feature**: `001-personal-expense-tracker` | **Date**: 2026-12-02

## 1. SQLite WebAssembly Library Evaluation

### Candidates Evaluated

| Criterion | `@sqlite.org/sqlite-wasm` (Selected) | `wa-sqlite` | `sql.js` |
| --- | --- | --- | --- |
| **Maintenance** | First-party, maintained by the SQLite core team in lockstep with SQLite C releases | Community/indie project (Roy Hashimoto), actively researched | Legacy community port; low/maintenance-only activity |
| **Licensing** | Public Domain (SQLite C core) + permissive wrapper | MIT + Public Domain SQLite | MIT |
| **Native OPFS Support** | Built-in `opfs` and `opfs-sahpool` VFS | Built-in custom OPFS VFS (`OPFSCoopSyncVFS`, `IDBBatchAtomicVFS`) | None (in-memory `Uint8Array` only) |
| **Persistence Model** | Page-level byte I/O directly against OPFS files | Page-level I/O via custom VFS classes | Full-DB serialize/rewrite on every mutation |
| **Export / Import `.db`** | `poolUtil.exportFile()`, `poolUtil.importDb()`, `sqlite3_js_db_export()`, `sqlite3_deserialize()` | Custom VFS file read/write or `sqlite3_serialize` | `db.export()` / `new SQL.Database(uint8Array)` |
| **Vite Integration** | Works cleanly with `optimizeDeps.exclude` and ES module Web Worker | Requires custom VFS wiring and Vite asset glue | Simple for memory, unsuitable for OPFS |

### Decision: `@sqlite.org/sqlite-wasm` with `opfs-sahpool` VFS

- **Rationale**:
  1. Official SQLite team maintenance ensures long-term stability, SQLite feature parity (`CHECK`, `FOREIGN KEY`, `PRAGMA integrity_check`, `PRAGMA user_version`, triggers), and zero licensing risk.
  2. Built-in **`opfs-sahpool`** (Sync Access Handle Pool) VFS uses `FileSystemSyncAccessHandle` inside a Dedicated Web Worker **without requiring `SharedArrayBuffer` or `COOP`/`COEP` HTTP headers**.
  3. Provides direct `poolUtil.exportFile(path)` and `poolUtil.importDb(path, arrayBuffer)` primitives for safe `.db` backup export and atomic restore, alongside `sqlite3_deserialize()` for isolated in-memory validation of uploaded backup files before touching OPFS.
- **Alternatives Rejected**:
  - `sql.js`: Rejected because it has no native OPFS VFS and requires serializing the entire database on writes, creating high memory/I/O overhead and crash-corruption risk.
  - `wa-sqlite`: Rejected because `@sqlite.org/sqlite-wasm` provides first-party maintenance and out-of-the-box `opfs-sahpool` + `importDb`/`exportFile` without custom VFS assembly.

---

## 2. OPFS Persistence Modes & Hosting Header Requirements

### `opfs-sahpool` vs. Standard `opfs` VFS

| Aspect | `opfs-sahpool` (Recommended) | Standard `opfs` VFS |
| --- | --- | --- |
| **HTTP Headers Required** | **None** (no `SharedArrayBuffer`) | Mandatory `Cross-Origin-Opener-Policy: same-origin` & `Cross-Origin-Embedder-Policy: require-corp` |
| **Static Host Compatibility** | Works on GitHub Pages, Cloudflare Pages, Netlify, Vercel, S3, local Vite | Fails on static hosts that disallow custom response headers |
| **Performance** | Very fast (pre-allocated sync access handle pool) | Fast, slight Atomics/lock overhead |
| **Multi-Tab Concurrency** | **Single-tab exclusive lock** (second tab gets `SQLITE_BUSY` unless coordinated) | Multi-tab supported via Web Locks / `SharedArrayBuffer` |

### Decision & Trade-off

- **Decision**: Use **`opfs-sahpool`** inside a Dedicated Web Worker, paired with a `BroadcastChannel` + `navigator.locks` single-tab coordination guard so a second open tab displays a clean active-session notice instead of encountering `SQLITE_BUSY`.
- **Secure Context Requirement**: Both OPFS modes require a **Secure Context** (`https://` in production, or `http://localhost` / `127.0.0.1` in local development).
- **Vite Bundler Requirement**: Exclude `@sqlite.org/sqlite-wasm` from Vite dependency pre-bundling (`optimizeDeps.exclude: ['@sqlite.org/sqlite-wasm']`) and configure ES module workers (`worker: { format: 'es' }`) so `.wasm` binary resolution works in both `vite dev` and `vite build`.

---

## 3. Browser Compatibility Matrix (OPFS `FileSystemSyncAccessHandle`)

| Browser / Platform | Minimum Supported Version | Notes |
| --- | --- | --- |
| Google Chrome (Desktop) | 102+ | Full OPFS + `FileSystemSyncAccessHandle` in Workers |
| Microsoft Edge (Desktop) | 102+ | Chromium-based; full support |
| Chrome for Android | 109+ | Full support |
| Mozilla Firefox (Desktop & Android) | 111+ | Full support |
| Apple Safari (macOS & iOS/iPadOS) | 15.2+ | Full support in standard mode; **Private Browsing may restrict OPFS** |

### Compatibility Detection & Fallback Strategy

On worker startup, execute explicit capability checks before opening the ledger:
1. Verify `isSecureContext === true` and `typeof Worker !== 'undefined'`.
2. Verify `navigator.storage && typeof navigator.storage.getDirectory === 'function'`.
3. Initialize `@sqlite.org/sqlite-wasm` and `installOpfsSAHPoolVfs()` inside a `try/catch`.
4. Surface typed initialization error codes (`OPFS_UNSUPPORTED`, `PRIVATE_BROWSING_RESTRICTED`, `TAB_LOCK_CONFLICT`, `STORAGE_QUOTA_EXCEEDED`, `WASM_LOAD_FAILED`) to a dedicated recovery/compatibility UI rather than failing silently. (Whether Private Browsing should block vs. offer an explicit temporary in-memory mode is flagged in `plan.md` for user approval.)

---

## 4. Charting Library Evaluation (`Recharts`)

- **Decision**: Use `recharts` (v3.x latest stable) alongside matching `react-is` peer dependency as specified.
- **React & CSS Integration**:
  - Recharts v3.x supports React 18 and React 19 natively, renders charts via standard SVG elements (`<svg>`, `<path>`, `<rect>`), and accepts CSS custom properties (`var(--chart-income)`, `var(--chart-expense)`, `var(--text-muted)`) in stroke/fill props so Light and Dark themes switch seamlessly without rebuilding chart configs.
  - Responsive sizing via `<ResponsiveContainer width="100%" height={...}>` inside CSS containers with explicit min-height and `aspect-ratio` rules prevents zero-height or mobile overflow bugs.
- **Bundle Discipline**: Import only needed Recharts primitives (`ResponsiveContainer`, `BarChart`, `Bar`, `PieChart`, `Pie`, `Cell`, `AreaChart` / `LineChart`, `XAxis`, `YAxis`, `CartesianGrid`, `Tooltip`, `Legend`) for effective Vite tree-shaking (~104–110 KB gzipped).

---

## 5. Testing Strategy Research

- **Why Two Test Tiers Are Mandatory**:
  - `jsdom` (used by Vitest for fast unit/component tests) does **not** implement browser OPFS (`FileSystemSyncAccessHandle`).
  - Therefore:
    1. **Tier 1 (Vitest + `@testing-library/react`)**: Tests pure domain logic (integer-paise currency parser/formatter, date `DD-MM-YYYY` ↔ `YYYY-MM-DD` utilities, CSV RFC-4180 generator, input validators, budget alert evaluator), plus SQL/repository/migration/backup-validation tests against SQLite WASM in-memory or Node-compatible test adapter, and React component tests with mocked worker RPC.
    2. **Tier 2 (Playwright Browser E2E)**: Runs against the real `vite build` / `vite preview` server in headless Chromium to verify true **Dedicated Web Worker + `@sqlite.org/sqlite-wasm` + OPFS persistence across page reloads**, `.db` backup export -> invalid-file rejection -> atomic valid restore, theme persistence across reload, and mobile (`360px`) / desktop (`1280px`) layouts.
