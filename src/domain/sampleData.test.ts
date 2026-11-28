import { describe, expect, it } from "vitest";
import { buildSampleState, enterDemo, exitDemo } from "./sampleData";
import { accountBalance, auditState, monthlyTotals } from "./finance";
import { currentPeriod } from "./period";

describe("sample data", () => {
  const p = currentPeriod();
  it("is internally consistent and fills every area", () => {
    const s = buildSampleState(p);
    expect(auditState(s)).toEqual([]);
    expect(s.goals!.length).toBeGreaterThan(1);
    expect(monthlyTotals(s, p).expenses).toBeGreaterThan(0);
    expect(monthlyTotals(s, p - 3).income).toBeGreaterThan(0);
    expect(accountBalance(s, "demo-gtb")).toBe(842350.5);
    expect(s.budgets!.every(b => b.p === p)).toBe(true);
  });
  it("keeps the real data and restores it exactly on exit", () => {
    const real = { name: "Real", salary: 123, goals: [], accounts: [], customKey: { a: 1 } } as never;
    const demo = enterDemo(real, p);
    expect(demo.demo).toBe(true);
    expect(demo.name).toBe("Amara Okafor");
    const back = exitDemo(demo)!;
    expect(back).toEqual(real);
    expect(back.demo).toBeUndefined();
    expect(exitDemo(back)).toBeNull();
  });
  it("does not nest backups if demo is entered twice", () => {
    const real = { name: "Real", salary: 1 } as never;
    const again = enterDemo(enterDemo(real, p), p);
    expect(again.demoBackup).toEqual(real);
  });
});
