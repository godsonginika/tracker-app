# Tracker 2.0 — Phase 13 structured IndexedDB

## Run locally

Requirements: Node.js 20.19+ (Node 22.12+ recommended) and npm.

```powershell
npm install
npm run typecheck
npm test
npm run build
npm run dev -- --port 5173 --strictPort
```

Open `http://localhost:5173/`. Use the same browser origin and port as the existing Tracker installation to read its local data.

## What migrated

React now owns Overview, Transactions, Accounts, Budgets, Goals, Reports, Insights and Settings. Typed finance and repository modules safely convert the established `money-planner-v3` LocalStorage document into Dexie IndexedDB domain tables, retain unknown fields, and derive account balances, monthly totals, budgets, rollover, goal progress and integrity warnings. The application keeps the existing `#34D399` accent, light-first presentation, optional dark theme, responsive CSS, service worker, offline status and local IndexedDB recovery snapshots.

The native screens support monthly navigation; expense and extra-income entry and editing; recurring expenses and income; repeat pausing and application; CSV export; budget creation, update and rollover; goal creation, editing, contributions and progress; account creation, income, expense and transfer activity; reports and month comparisons; JSON backup and restore; data integrity review; month clearing; and data erasure.

## Storage and accounting

- Dexie IndexedDB (`tracker-finance-db`, schema version 2) is the active database. On first launch it imports and verifies `money-planner-v3`; Phase 12 installs are upgraded from their committed IndexedDB document.
- The active ledger is stored in separate ordered domain tables for salary history, expenses, extra income, goals, deposits, budgets, recurring rules, skips, places, accounts and account activity. Preferences and unknown non-collection fields stay in the root record.
- Each database upgrade and state write is versioned and committed in a Dexie transaction. A full-state mirror remains inside IndexedDB for recovery, but active reads are assembled from the domain tables.
- Normal saves update only changed collections or root preferences and use revision checks to reject stale writes from another tab. Active tabs receive refresh notices over `BroadcastChannel`.
- The original `money-planner-v3` key is retained and updated as a compatibility recovery mirror. An unreadable or malformed source is left intact and editing is paused.
- Earlier LocalStorage shape conversions still run before import and keep the raw source in `tracker-pre-phase11-2-migration-backup`, downloadable from Settings.
- IndexedDB writes are serialized and committed before the LocalStorage mirror is refreshed. The mirror is not required for successful IndexedDB saves.
- Historical salary entries remain in the `salaryHist` table and full-state recovery mirror, and are applied by month.
- Transfers and opening account balances are excluded from income and expense totals.
- Goal deposits are reported once as savings and are not income.
- Account-ledger and legacy income/expense records are combined in monthly totals.
- Restore saves the current state in an IndexedDB recovery snapshot and `tracker-pre-restore-backup` before writing a valid backup.
- Erase everything removes the active IndexedDB database, LocalStorage mirror and local recovery snapshots.

## Migration boundary and known gaps

The Phase 11.1 screen controller, extracted HTML and React compatibility host have been removed. The migrated UI covers goal place assignment and management, the historical goal progress chart, first-use setup, recurring rule add/edit/delete, and account metadata editing. Visual inspection and acceptance against the user's populated browser storage remain outstanding, so exact visual parity has not been claimed.

## QA

See `PHASE-13-QA-RESULTS.txt` for exact checks and limitations. Automated finance, LocalStorage import, Phase 12 database upgrade, normalized persistence and React workflow tests run with `npm test`.
