import type { LegacyAppState } from "../domain/models";
import { readDatabaseSnapshot, readDatabaseState, trackerDatabase, writeDatabaseState } from "../storage/trackerDatabase";

export const LEGACY_STORAGE_KEY = "money-planner-v3";

export function createEmptyState(): LegacyAppState {
  const now = new Date();
  return { name: "", salary: 0, salaryHist: [], recurring: [], skips: [], year: now.getFullYear(), sel: now.getMonth(), budgets: [], expenses: [], extras: [], goals: [], deposits: [], places: [], accounts: [], accountTx: [], setupDone: false };
}

export type RepositoryReadResult = { state: LegacyAppState; locked: boolean; message?: string };

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]) => [key, stableValue(entry)]));
  return value;
}
function sameState(a: LegacyAppState, b: LegacyAppState): boolean { return JSON.stringify(stableValue(a)) === JSON.stringify(stableValue(b)); }
let activeRevision = 0;
let activeState: LegacyAppState | undefined;
let databaseChannel: BroadcastChannel | undefined;
function ensureDatabaseChannel(): void {
  if (typeof BroadcastChannel === "undefined" || databaseChannel) return;
  databaseChannel = new BroadcastChannel("tracker-finance-db:changes");
  databaseChannel.onmessage = event => {
    const revision = Number(event.data?.revision);
    if (Number.isInteger(revision) && revision > activeRevision) window.dispatchEvent(new CustomEvent("tracker:remote-change", { detail: { revision } }));
  };
}

/** IndexedDB is canonical after the first successful import; LocalStorage stays as a recoverable source and mirror. */
export async function initializeRepository(): Promise<RepositoryReadResult> {
  try {
    await trackerDatabase.open();
    ensureDatabaseChannel();
    const snapshot = await readDatabaseSnapshot();
    const existing = snapshot?.state;
    if (snapshot) { activeRevision = snapshot.revision; activeState = existing; }
    const phase12Document = existing ? undefined : (await trackerDatabase.state.get("current"))?.state;
    const storedState = existing || phase12Document;
    if (storedState) {
      const migration = migrateLegacyState(storedState);
      if (migration.changed || !existing) activeRevision = await writeDatabaseState(migration.state);
      activeState = migration.state;
      try { localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(migration.state)); } catch { /* IndexedDB remains authoritative. */ }
      return { state: migration.state, locked: false, message: !existing ? "Your Phase 12 database record was upgraded into the versioned Tracker collections." : migration.changed ? "An older IndexedDB record was upgraded safely." : undefined };
    }
    const legacy = readState();
    if (legacy.locked) return legacy;
    activeRevision = await writeDatabaseState(legacy.state);
    activeState = legacy.state;
    const verified = await readDatabaseState();
    if (!verified || !sameState(verified, legacy.state)) throw new Error("The imported data could not be verified.");
    await trackerDatabase.table("metadata").put({ key: "migration", value: "money-planner-v3-to-indexeddb-v2" });
    return { ...legacy, message: legacy.message ? `${legacy.message} It is now stored in IndexedDB.` : "Your existing data was safely copied to IndexedDB. The original LocalStorage copy is retained." };
  } catch {
    const legacy = readState();
    return { state: legacy.state, locked: true, message: "Tracker could not open or verify its local database. Your original LocalStorage data has been left intact and editing is paused." };
  }
}

type LegacyRecord = Record<string, unknown>;
function isRecord(value: unknown): value is LegacyRecord { return !!value && typeof value === "object" && !Array.isArray(value); }
function asRows<T>(value: unknown): T[] { return Array.isArray(value) ? value as T[] : []; }

/** Apply the Phase 10 startup conversions before the React screens use the data. */
export function migrateLegacyState(input: LegacyAppState, now = new Date()): { state: LegacyAppState; changed: boolean } {
  const state = JSON.parse(JSON.stringify(input)) as LegacyAppState;
  const original = JSON.stringify(state);
  const defaults = createEmptyState();
  Object.entries(defaults).forEach(([key, value]) => {
    if ((state as LegacyRecord)[key] === undefined) (state as LegacyRecord)[key] = value;
  });
  if (!Array.isArray(state.accounts)) state.accounts = [];
  if (!Array.isArray(state.accountTx)) state.accountTx = [];
  if (!Array.isArray(state.goals)) state.goals = [];
  if (!Array.isArray(state.deposits)) state.deposits = [];
  if (!Array.isArray(state.budgets)) state.budgets = [];
  if (!Array.isArray(state.expenses)) state.expenses = [];
  if (!Array.isArray(state.extras)) state.extras = [];
  if (!Array.isArray(state.recurring)) state.recurring = [];
  if (!Array.isArray(state.skips)) state.skips = [];
  if (!Array.isArray(state.places)) state.places = [];
  if (!Array.isArray(state.salaryHist)) state.salaryHist = [];
  if (!state.salaryHist.length && Number(state.salary) > 0) state.salaryHist = [{ p: 0, a: Number(state.salary) }];

  const record = state as LegacyRecord;
  const id = () => `g${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const oldFunds: [string, string, string, string][] = [
    ["r", "rentT", "Rent fund", "balRent"], ["m", "movT", "Moving fund", ""],
    ["e", "emT", "Emergency fund", "balEm"], ["s", "savT", "Savings", ""],
  ];
  if (oldFunds.some(([, key]) => record[key] !== undefined)) {
    oldFunds.forEach(([short, key, label, balanceKey]) => {
      const target = Number(record[key]) || 0;
      if (target <= 0) return;
      const names = isRecord(record.names) ? record.names : {};
      const destinations = isRecord(record.destId) ? record.destId : {};
      const goal = { id: id(), n: String(names[short] || label).trim() || label, t: target, p: String(destinations[short] || ""), c: state.goals!.length % 8 };
      state.goals!.push(goal);
      const amount = balanceKey ? Number(record[balanceKey]) || 0 : 0;
      if (amount > 0) {
        const month = Number(record.start) || 0;
        const year = now.getFullYear() + (month < (Number(record.start) || 0) ? 1 : 0);
        state.deposits!.push({ g: goal.id, p: year * 12 + month, a: amount });
      }
    });
    ["rentT", "movT", "emT", "savT", "balRent", "balEm", "names", "dest", "destId", "tdone", "buffer", "oneoffs"].forEach(key => delete record[key]);
  }

  if (record.living || record.cats) {
    asRows<{ n?: string; a?: number }>(record.living).forEach(row => {
      const name = String(row.n || "").trim(); if (!name) return;
      const found = state.budgets!.find(b => String(b.n || "").trim() === name);
      if (found) found.a = (Number(found.a) || 0) + (Number(row.a) || 0);
      else state.budgets!.push({ n: name, a: Number(row.a) || 0, p: undefined as unknown as number });
    });
    asRows<unknown>(record.cats).forEach(value => {
      const name = String(value || "").trim(); if (name && !state.budgets!.some(b => String(b.n || "").trim() === name)) state.budgets!.push({ n: name, a: 0, p: undefined as unknown as number });
    });
    delete record.living; delete record.cats;
  }

  const baseYear = now.getFullYear();
  const startMonth = Number(record.start) || 0;
  const convertMonths = (rows: Array<{ p?: number; m?: number }>) => rows.forEach(row => {
    if (row.p === undefined) {
      const month = Number(row.m) || 0;
      row.p = (baseYear + (month < startMonth ? 1 : 0)) * 12 + month;
      delete row.m;
    }
  });
  convertMonths(state.expenses as unknown as Array<{p?:number;m?:number}>);
  convertMonths(state.extras as unknown as Array<{p?:number;m?:number}>);
  convertMonths(state.deposits as unknown as Array<{p?:number;m?:number}>);
  if (state.budgets!.some(b => b.p === undefined)) {
    const nowPeriod = baseYear * 12 + now.getMonth();
    const expanded: NonNullable<LegacyAppState["budgets"]> = [];
    state.budgets!.forEach(budget => {
      if (budget.p !== undefined) { expanded.push(budget); return; }
      const name = String(budget.n || "").trim();
      const periods = new Set<number>([nowPeriod]);
      state.expenses!.forEach(expense => { if (String(expense.c || "").trim() === name && Number.isInteger(expense.p)) periods.add(expense.p); });
      periods.forEach(p => expanded.push({ n: budget.n, a: budget.a || 0, p }));
    });
    state.budgets = expanded;
  }
  delete record.start; delete record.months;
  return { state, changed: JSON.stringify(state) !== original };
}

/** Reads money-planner-v3 without normalizing, migrating or dropping unknown fields. */
export function readState(): RepositoryReadResult {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw === null) return { state: createEmptyState(), locked: false };
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value) || !("salary" in value)) {
      return { state: createEmptyState(), locked: true, message: "Saved data has an unrecognised format. It has been left untouched." };
    }
    const migration = migrateLegacyState(value as LegacyAppState);
    if (!migration.changed) return { state: migration.state, locked: false };
    const safetyKey = "tracker-pre-phase11-2-migration-backup";
    try {
      if (localStorage.getItem(safetyKey) === null) localStorage.setItem(safetyKey, raw);
      localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(migration.state));
      window.dispatchEvent(new Event("tracker:data-saved"));
      return { state: migration.state, locked: false, message: "Older Tracker fields were converted and a local pre-migration copy was kept." };
    } catch {
      return { state: value as LegacyAppState, locked: true, message: "Tracker could not safely save the required data update. The original data has been left untouched." };
    }
  } catch {
    return { state: createEmptyState(), locked: true, message: "Saved data could not be read. It has been left untouched." };
  }
}

let saveQueue: Promise<boolean> = Promise.resolve(true);
export function saveState(state: LegacyAppState): Promise<boolean> {
  const snapshot = structuredClone(state);
  const operation = saveQueue.then(async () => {
    try {
      const revision = await writeDatabaseState(snapshot, activeRevision, activeState);
      activeRevision = revision;
      activeState = snapshot;
      try { localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(snapshot)); } catch { /* IndexedDB remains authoritative. */ }
      window.dispatchEvent(new Event("tracker:data-saved"));
      ensureDatabaseChannel();
      databaseChannel?.postMessage({ revision });
      return true;
    } catch {
      return false;
    }
  });
  saveQueue = operation.catch(() => false);
  return operation;
}
