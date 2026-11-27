// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initializeRepository, LEGACY_STORAGE_KEY, saveState } from "./legacyRepository";
import { preserveDatabaseSnapshot, readDatabaseState, trackerDatabase, TRACKER_DATABASE_VERSION, writeDatabaseState } from "../storage/trackerDatabase";

beforeEach(async () => { await trackerDatabase.delete(); await trackerDatabase.open(); localStorage.clear(); });

describe("Phase 12 IndexedDB repository migration", () => {
  it("imports the existing LocalStorage document, verifies the copy, and retains the source", async () => {
    const raw = JSON.stringify({ name: "Ayo", salary: 90000, setupDone: true, year: 2026, sel: 2, expenses: [{ p: 24314, a: 4200, n: "Food", c: "Groceries" }], extras: [], deposits: [], goals: [], budgets: [], accounts: [], accountTx: [], unknownField: { keep: true } });
    localStorage.setItem(LEGACY_STORAGE_KEY, raw);

    const result = await initializeRepository();

    expect(result.locked).toBe(false);
    expect(result.state.name).toBe("Ayo");
    expect(result.state.expenses?.[0]).toMatchObject({ a: 4200, c: "Groceries" });
    expect(result.state.unknownField).toEqual({ keep: true });
    expect(await readDatabaseState()).toEqual(result.state);
    expect(localStorage.getItem(LEGACY_STORAGE_KEY)).not.toBeNull();
  });

  it("uses the committed IndexedDB record after migration and writes changes durably", async () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ name: "Original", salary: 0, expenses: [], extras: [], deposits: [], goals: [], budgets: [], accounts: [], accountTx: [] }));
    await initializeRepository();
    localStorage.setItem(LEGACY_STORAGE_KEY, "{broken stale mirror");

    const opened = await initializeRepository();
    expect(opened.state.name).toBe("Original");
    const changed = { ...opened.state, name: "Updated" };
    expect(await saveState(changed)).toBe(true);
    expect((await readDatabaseState())?.name).toBe("Updated");
  });

  it("upgrades the Phase 12 document into ordered domain tables without losing history", async () => {
    expect(TRACKER_DATABASE_VERSION).toBe(2);
    await trackerDatabase.state.put({ id: "current", updatedAt: 10, state: {
      name: "Phase 12", salary: 90000, salaryHist: [{ p: 24310, a: 80000 }, { p: 24311, a: 90000 }],
      expenses: [{ p: 24310, a: 1200, n: "Food" }, { p: 24311, a: 1400, n: "Rent" }], extras: [], deposits: [], goals: [], budgets: [], recurring: [], skips: [], places: [], accounts: [], accountTx: [], privateExtension: ["preserve", "this"],
    } });

    const result = await initializeRepository();

    expect(result.message).toMatch(/Phase 12 database record was upgraded/);
    expect(await trackerDatabase.expenses.count()).toBe(2);
    expect(await trackerDatabase.salaryHist.count()).toBe(2);
    expect((await trackerDatabase.root.get("root"))?.value).not.toHaveProperty("expenses");
    expect(result.state.expenses?.map(row => row.n)).toEqual(["Food", "Rent"]);
    expect(result.state.privateExtension).toEqual(["preserve", "this"]);
  });

  it("rejects a stale tab write and keeps the newer committed ledger", async () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ name: "Shared", salary: 0, expenses: [], extras: [], deposits: [], goals: [], budgets: [], accounts: [], accountTx: [] }));
    const opened = await initializeRepository();
    const remote = { ...opened.state, name: "Edited in other tab" };
    await writeDatabaseState(remote); // Simulates the other tab committing first.
    expect(await saveState({ ...opened.state, name: "Stale edit" })).toBe(false);
    expect((await readDatabaseState())?.name).toBe("Edited in other tab");
  });

  it("writes only the root or collection that changed", async () => {
    localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ name: "Targeted", salary: 0, expenses: [{ p: 24310, a: 50, n: "Tea" }], extras: [], deposits: [], goals: [], budgets: [], accounts: [], accountTx: [] }));
    const opened = await initializeRepository();
    const tableSpy = vi.spyOn(trackerDatabase, "table");
    expect(await saveState({ ...opened.state, name: "Root-only update" })).toBe(true);
    expect(tableSpy).not.toHaveBeenCalled();
    const afterRoot = (await readDatabaseState())!;
    tableSpy.mockClear();
    expect(await saveState({ ...afterRoot, expenses: [...(afterRoot.expenses||[]), { p: 24310, a: 10, n: "Fruit" }] })).toBe(true);
    const touchedTables = tableSpy.mock.calls.map(call => String(call[0]));
    expect(touchedTables).toContain("expenses");
    expect(touchedTables).not.toContain("budgets");
    tableSpy.mockRestore();
  });

  it("keeps a point-in-time database snapshot across a later replacement", async () => {
    const original = { name: "Before restore", salary: 0, expenses: [{ p: 24310, a: 50, n: "Tea" }], extras: [], deposits: [], goals: [], budgets: [], accounts: [], accountTx: [] } as any;
    await preserveDatabaseSnapshot(original, "before-restore");
    await writeDatabaseState({ ...original, name: "Restored" });
    const snapshots = await trackerDatabase.snapshots.toArray();
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]).toMatchObject({ reason: "before-restore", state: original });
    expect((await readDatabaseState())?.name).toBe("Restored");
  });
});
