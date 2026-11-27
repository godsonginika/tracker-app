import Dexie, { type Table } from "dexie";
import type { LegacyAppState } from "../domain/models";

export const TRACKER_DATABASE_NAME = "tracker-finance-db";
export const TRACKER_DATABASE_VERSION = 2;
const CURRENT_STATE_ID = "current";
const NORMALIZED_SCHEMA_VERSION = "2";
const REVISION_KEY = "revision";
const COLLECTIONS = ["salaryHist", "expenses", "extras", "goals", "deposits", "budgets", "recurring", "skips", "places", "accounts", "accountTx"] as const;
type CollectionName = typeof COLLECTIONS[number];
interface StoredState { id: string; state: LegacyAppState; updatedAt: number }
interface StoredRoot { id: string; value: Record<string, unknown>; updatedAt: number }
interface OrderedRecord { order: number; value: unknown }
interface StoredMetadata { key: string; value: string }
interface StoredSnapshot { id: string; createdAt: number; state: LegacyAppState; reason: string }

class TrackerDatabase extends Dexie {
  state!: Table<StoredState, string>; // Phase 12 document upgrade source and full-state recovery mirror.
  root!: Table<StoredRoot, string>;
  metadata!: Table<StoredMetadata, string>;
  snapshots!: Table<StoredSnapshot, string>;
  salaryHist!: Table<OrderedRecord, number>;
  expenses!: Table<OrderedRecord, number>;
  extras!: Table<OrderedRecord, number>;
  goals!: Table<OrderedRecord, number>;
  deposits!: Table<OrderedRecord, number>;
  budgets!: Table<OrderedRecord, number>;
  recurring!: Table<OrderedRecord, number>;
  skips!: Table<OrderedRecord, number>;
  places!: Table<OrderedRecord, number>;
  accounts!: Table<OrderedRecord, number>;
  accountTx!: Table<OrderedRecord, number>;

  constructor() {
    super(TRACKER_DATABASE_NAME);
    this.version(1).stores({ state: "id", metadata: "key", snapshots: "id, createdAt" });
    this.version(TRACKER_DATABASE_VERSION).stores({
      state: "id", metadata: "key", snapshots: "id, createdAt", root: "id",
      salaryHist: "order", expenses: "order", extras: "order", goals: "order", deposits: "order",
      budgets: "order", recurring: "order", skips: "order", places: "order", accounts: "order", accountTx: "order",
    });
  }
}

export const trackerDatabase = new TrackerDatabase();

function getCollectionTable(name: CollectionName): Table<OrderedRecord, number> {
  return trackerDatabase.table(name) as Table<OrderedRecord, number>;
}

/** Read normalized collections; return undefined until a whole v2 state is committed. */
export interface DatabaseSnapshot { state: LegacyAppState; revision: number }

export async function readDatabaseSnapshot(): Promise<DatabaseSnapshot | undefined> {
  const tables = [trackerDatabase.metadata, trackerDatabase.root, ...COLLECTIONS.map(getCollectionTable)];
  return trackerDatabase.transaction("r", tables, async () => {
    const [schema, storedRoot, revisionRow] = await Promise.all([
      trackerDatabase.metadata.get("normalized-schema"), trackerDatabase.root.get("root"), trackerDatabase.metadata.get(REVISION_KEY),
    ]);
    if (schema?.value !== NORMALIZED_SCHEMA_VERSION || !storedRoot) return undefined;
    const state = { ...storedRoot.value } as LegacyAppState;
    const rows = await Promise.all(COLLECTIONS.map(async name => [name, (await getCollectionTable(name).orderBy("order").toArray()).map(row => row.value)] as const));
    rows.forEach(([name, values]) => { (state as Record<string, unknown>)[name] = values; });
    return { state, revision: Number(revisionRow?.value) || 0 };
  });
}

export async function readDatabaseState(): Promise<LegacyAppState | undefined> {
  return (await readDatabaseSnapshot())?.state;
}

function stableJson(value: unknown): string {
  const sort = (current: unknown): unknown => Array.isArray(current) ? current.map(sort) : current && typeof current === "object"
    ? Object.fromEntries(Object.entries(current).sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]) => [key, sort(entry)]))
    : current;
  return JSON.stringify(sort(value));
}
function splitRoot(state: LegacyAppState): Record<string, unknown> {
  const root = { ...(state as Record<string, unknown>) };
  COLLECTIONS.forEach(name => { delete root[name]; });
  return root;
}

/** Atomically persist the root preferences and each typed ledger collection. */
export async function writeDatabaseState(state: LegacyAppState, expectedRevision?: number, previousState?: LegacyAppState): Promise<number> {
  const rootValue = splitRoot(state);
  const updatedAt = Date.now();
  const changedCollections = previousState ? COLLECTIONS.filter(name => stableJson(state[name]) !== stableJson(previousState[name])) : [...COLLECTIONS];
  const rootChanged = !previousState || stableJson(rootValue) !== stableJson(splitRoot(previousState));
  const tableList = changedCollections.map(getCollectionTable);
  const transactionTables = [trackerDatabase.state, trackerDatabase.metadata, ...(rootChanged ? [trackerDatabase.root] : []), ...tableList];
  return trackerDatabase.transaction("rw", transactionTables, async () => {
    const currentRevision = Number((await trackerDatabase.metadata.get(REVISION_KEY))?.value) || 0;
    if (expectedRevision !== undefined && currentRevision !== expectedRevision) throw new Error("Tracker data changed in another tab.");
    await Promise.all(changedCollections.map(name => getCollectionTable(name).clear()));
    await Promise.all(changedCollections.map(name => {
      const values = Array.isArray((state as Record<string, unknown>)[name]) ? (state as Record<string, unknown>)[name] as unknown[] : [];
      if (!values.length) return Promise.resolve();
      return getCollectionTable(name).bulkPut(values.map((value, order) => ({ order, value })));
    }));
    if (rootChanged) await trackerDatabase.root.put({ id: "root", value: rootValue, updatedAt });
    await trackerDatabase.metadata.put({ key: "normalized-schema", value: NORMALIZED_SCHEMA_VERSION });
    const nextRevision = currentRevision + 1;
    await trackerDatabase.metadata.put({ key: REVISION_KEY, value: String(nextRevision) });
    // Keep a full-state recovery mirror; the active reads use the normalized tables above.
    await trackerDatabase.state.put({ id: CURRENT_STATE_ID, state: structuredClone(state), updatedAt });
    return nextRevision;
  });
}

export async function preserveDatabaseSnapshot(state: LegacyAppState, reason: string): Promise<void> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await trackerDatabase.snapshots.add({ id, createdAt: Date.now(), state: structuredClone(state), reason });
}

export async function clearTrackerDatabase(): Promise<void> {
  await trackerDatabase.delete();
}
