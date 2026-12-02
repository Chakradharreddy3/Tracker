<!--
Sync Impact Report
- Version change: template (unratified) → 1.0.0
- Modified principles:
  - [PRINCIPLE_1_NAME] → I. Single-User Personal Finance Scope
  - [PRINCIPLE_2_NAME] → II. Local-First Privacy & Data Ownership
  - [PRINCIPLE_3_NAME] → III. Proposed Stack & Compatibility Validation
  - [PRINCIPLE_4_NAME] → IV. Integer-Paise Monetary Precision (NON-NEGOTIABLE)
  - [PRINCIPLE_5_NAME] → V. Clean Architecture & Modular Design
  - Added: VI. Database Security & Strict Input Validation
  - Added: VII. Responsive, Accessible UI & Dual Themes
  - Added: VIII. Reliable Backup, Restore & Data Export
  - Added: IX. Testing, Error Handling & Documentation
  - Added: X. Minimal Dependencies & Anti-Overengineering
- Added sections:
  - Development Standards (replaces [SECTION_2_NAME])
  - Quality Gates (replaces [SECTION_3_NAME])
- Removed sections: None (all template placeholder sections populated)
- Templates requiring updates:
  - ✅ aligned (no changes required): .specify/templates/plan-template.md
  - ✅ aligned (no changes required): .specify/templates/spec-template.md
  - ✅ updated: .specify/templates/tasks-template.md (aligned test discipline with Principle IX)
  - ✅ aligned (no changes required): .specify/templates/checklist-template.md
- Follow-up TODOs: None
-->

# Personal Expense Tracker Constitution

## Core Principles

### I. Single-User Personal Finance Scope

The application MUST be designed exclusively for a single user tracking personal expenses and income. Multi-user accounts, authentication servers, role-based access control, and collaborative or shared-ledger workflows MUST NOT be introduced. All workflows MUST prioritize fast, unambiguous entry, categorization, review, and summarization of personal financial transactions.

*Rationale*: Constraining scope to single-user personal finance eliminates identity and multi-tenancy complexity while keeping everyday tracking fast and focused.

### II. Local-First Privacy & Data Ownership

All transaction records, categories, budgets, and user preferences MUST be stored locally on the user's device, and the application MUST operate fully offline after initial static asset loading. The application MUST NOT transmit financial data, usage telemetry, analytics, or error payloads to external servers or third-party services. Users MUST retain complete ownership and portability of their stored data without proprietary lock-in.

*Rationale*: Personal financial history is sensitive; local-first execution guarantees privacy, offline resilience, and full user control over personal records.

### III. Proposed Stack & Compatibility Validation

The proposed technology stack is React, Vite, JavaScript (ES modules), plain CSS, SQLite compiled to WebAssembly, and the Origin Private File System (OPFS) for durable browser-side persistence. During `/speckit-plan` (before implementation), the team MUST validate target browser compatibility, Cross-Origin Isolation headers (`COOP`/`COEP`) and Web Worker requirements for OPFS synchronous access handles, and define explicit behavior for unsupported environments.

*Rationale*: SQLite WebAssembly with OPFS relies on specific browser APIs and security headers whose constraints must be verified during technical planning to prevent late-stage architectural rework.

### IV. Integer-Paise Monetary Precision (NON-NEGOTIABLE)

All monetary values MUST be represented, persisted in SQLite, passed across module boundaries, and computed strictly as safe integers in paise (`1 INR = 100 paise`, enforced with `Number.isSafeInteger`). Floating-point numbers MUST NOT be used to store, accumulate, split, or persist monetary amounts. Conversion between user-facing rupee strings and integer paise MUST occur solely inside dedicated, unit-tested currency utilities.

*Rationale*: IEEE-754 floating-point arithmetic introduces rounding drift that breaks financial accuracy and reconciliation.

### V. Clean Architecture & Modular Design

The codebase MUST enforce clear separation of concerns across UI presentation (pages and reusable components), application state/hooks, domain logic (currency utilities, input validation, business rules), and persistence repositories (SQLite/OPFS worker boundary). React components MUST NOT execute raw SQL statements or manage low-level OPFS/WASM handles directly. Shared UI primitives MUST be modular, single-responsibility, and reusable across features.

*Rationale*: Strict architectural boundaries keep domain rules testable independently of browser storage and ensure long-term maintainability.

### VI. Database Security & Strict Input Validation

All SQLite statements MUST use parameterized bindings (`?` or named parameters); concatenating or interpolating user or imported input into SQL strings is strictly prohibited. Data integrity MUST be enforced both by strict domain validation prior to persistence and by SQLite schema constraints (`NOT NULL`, `CHECK`, `FOREIGN KEY`, integer enforcement). User-supplied or imported text MUST NOT be injected into raw HTML (e.g., `dangerouslySetInnerHTML` is prohibited for user data).

*Rationale*: Defense-in-depth validation and parameterized queries protect against malformed data, corrupted imports, and injection defects even in a local database.

### VII. Responsive, Accessible UI & Dual Themes

The interface MUST be responsive across mobile and desktop viewports without horizontal overflow on standard small screens and MUST satisfy WCAG 2.1 AA accessibility practices, including semantic HTML landmarks, full keyboard operability, visible focus indicators, accessible labels, and compliant color contrast. Light and dark themes MUST be implemented via CSS custom properties, respect `prefers-color-scheme` by default, and honor an explicit user-persisted theme selection.

*Rationale*: Accessibility and reliable light/dark theming ensure comfortable, inclusive daily use across devices and lighting environments.

### VIII. Reliable Backup, Restore & Data Export

The application MUST provide reliable full-data backup creation, safe restore from backup, and portable transaction export in standard open formats (such as CSV and JSON or raw SQLite snapshots). Every restore operation MUST validate schema compatibility, structural integrity, and monetary constraints before modifying live data, and MUST execute atomically (or retain a rollback snapshot) so a failed or canceled restore never corrupts the existing database.

*Rationale*: Browser-hosted local storage can be cleared or tied to a single profile; dependable backup, restore, and export prevent permanent data loss.

### IX. Testing, Error Handling & Documentation

Critical domain modules (integer-paise currency math, validation, SQLite repository operations, migrations, backup/restore, and data export) MUST be covered by automated unit and integration tests, complemented by component tests for core interactive flows. Storage, OPFS, WASM initialization, quota, and import errors MUST be caught explicitly and presented via clear, recoverable user-facing messages and React Error Boundaries rather than silent failures. Setup steps, database schema conventions, and backup/export workflows MUST be documented in repository documentation.

*Rationale*: Financial reliability requires automated regression protection, transparent failure handling, and clear documentation for ongoing maintenance.

### X. Minimal Dependencies & Anti-Overengineering

Every runtime dependency MUST be justified against built-in web platform APIs, React, CSS, and SQLite WebAssembly capabilities. Heavy UI component libraries, redundant state-management frameworks, ORMs, and speculative abstractions MUST NOT be added unless a concrete, documented requirement cannot be met cleanly without them. Implementations MUST solve verified user requirements directly rather than building premature extensibility layers.

*Rationale*: Keeping the dependency footprint and architecture lean reduces bundle size, maintenance burden, security exposure, and cognitive complexity.

## Development Standards

- **Module & Code Conventions**: Use modern ES modules with consistent naming, small single-purpose functions, and JSDoc comments on domain utilities, repository interfaces, and worker message contracts. Configure linting and formatting checks early and keep them passing.
- **Database & Migration Discipline**: Track schema versions explicitly in SQLite (e.g., `PRAGMA user_version` or a dedicated migrations table). Multi-statement writes, migrations, and restore operations MUST run inside explicit SQLite transactions (`BEGIN ... COMMIT / ROLLBACK`).
- **Date & Currency Representation**: Store calendar dates in unambiguous ISO 8601 format (`YYYY-MM-DD`) and audit timestamps (if used) in UTC ISO 8601 strings; store all monetary amounts as integer `paise` with explicit sign or transaction-type (`income` / `expense`) semantics enforced by schema `CHECK` constraints.
- **CSS Architecture**: Organize styles with global design-token stylesheets (light/dark palette tokens, typography, spacing, radii) and modular component stylesheets using plain CSS, avoiding runtime CSS-in-JS dependencies.

## Quality Gates

1. **Planning & Architecture Gate**: Every `/speckit-plan` deliverable MUST pass a Constitution Check verifying single-user scope, zero external data egress, validated browser/OPFS/WASM compatibility, integer-paise storage, and explicit justification for any added dependency.
2. **Security & Data Integrity Gate**: Code reviews and automated checks MUST verify parameterized SQL queries across all repositories, boundary input validation, schema constraints, and absence of floating-point currency math.
3. **Accessibility & Theme Gate**: UI changes MUST be verified across desktop and mobile viewport widths in both light and dark themes, confirming keyboard navigation, focus visibility, semantic controls, and contrast.
4. **Testing, Error Handling & Build Gate**: Before a feature is marked complete, automated tests covering affected domain logic, persistence, and core UI flows MUST pass, production build and lint checks MUST succeed without errors, and failure paths (including invalid restore files and storage errors) MUST degrade gracefully.

## Governance

- **Authority**: This Constitution supersedes ad-hoc design choices, convenience shortcuts, and conflicting template defaults across all specifications, plans, tasks, and implementations.
- **Amendment Procedure**: Amendments MUST be made by editing `.specify/memory/constitution.md` with a clear rationale, updating the Sync Impact Report, incrementing the version per Semantic Versioning rules, and propagating any changed constraints to affected templates and active feature docs.
- **Versioning Policy**: Constitution versions follow `MAJOR.MINOR.PATCH`:
  - `MAJOR`: Backward-incompatible removal or fundamental redefinition of an existing principle or non-negotiable constraint.
  - `MINOR`: Addition of a new principle or section, or material expansion of enforceable rules and quality gates.
  - `PATCH`: Clarifications, wording refinements, or typo fixes that do not alter normative obligations.
- **Compliance Review**: Every `/speckit-plan` execution MUST evaluate all Quality Gates prior to research and again after design. Any temporary or unavoidable exception MUST be documented in the plan's Complexity Tracking table with justification and rejected simpler alternatives.

**Version**: 1.0.0 | **Ratified**: 2026-12-02 | **Last Amended**: 2026-12-02
