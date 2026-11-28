import { describe, expect, it } from "vitest";
import { applyBankSync, accountBalance } from "./finance";
import { normalizeAccount, normalizeBalance, normalizeTransactions } from "../../api/_lib/normalize";
import type { LegacyAppState } from "./models";

const base = (): LegacyAppState => ({ salary: 0, accounts: [{ id: "a1", name: "GTB", type: "bank", opening: 0, mono: { id: "m1" } }], accountTx: [] } as unknown as LegacyAppState);
const snap = { balance: 123456.78, syncedAt: 5, transactions: [
  { id: "t1", description: "POS Shoprite", amount: 5000, type: "expense" as const, date: "2026-11-03" },
  { id: "t2", description: "Salary", amount: 650000, type: "income" as const, date: "2026-11-25" },
] };

describe("bank normalisation", () => {
  it("converts kobo to naira and maps debit/credit", () => {
    const tx = normalizeTransactions({ data: [
      { id: "x1", narration: "Transfer to Ada", amount: 250050, type: "debit", date: "2026-11-02T10:00:00.000Z" },
      { id: "x2", narration: "Salary", amount: 65000000, type: "credit", date: "2026-11-25T00:00:00.000Z" },
      { id: "", amount: 1, type: "debit", date: "2026-11-02" },
      { id: "bad", amount: 100, type: "debit", date: "not-a-date" },
    ] });
    expect(tx).toHaveLength(2);
    expect(tx[0]).toMatchObject({ amount: 2500.5, type: "expense", date: "2026-11-02" });
    expect(tx[1]).toMatchObject({ amount: 650000, type: "income" });
  });
  it("reads balance and account info defensively", () => {
    expect(normalizeBalance({ data: { balance: 1234567 } })).toBe(12345.67);
    expect(normalizeBalance({})).toBe(0);
    expect(normalizeAccount({ data: { account: { name: "Ada", accountNumber: "0123456789", institution: { name: "GTBank" } } } })).toEqual({ name: "Ada", institution: "GTBank", accountNumberLast4: "6789" });
    expect(normalizeTransactions(null)).toEqual([]);
  });
});

describe("applyBankSync", () => {
  it("imports once, uses the bank balance, and never double counts", () => {
    const s = base();
    expect(applyBankSync(s, "a1", snap)).toBe(2);
    expect(applyBankSync(s, "a1", snap)).toBe(0);
    expect(s.accountTx).toHaveLength(2);
    expect(accountBalance(s, "a1")).toBe(123456.78);
    expect(s.accounts![0].mono!.lastSync).toBe(5);
  });
  it("skips transactions the user deleted and ignores unlinked accounts", () => {
    const s = base(); s.accounts![0].mono!.ignored = ["t1"];
    expect(applyBankSync(s, "a1", snap)).toBe(1);
    s.accounts![0].mono = undefined;
    expect(applyBankSync(s, "a1", snap)).toBe(0);
  });
});

import { accountsDueForSync, unlinkBankAccount } from "./finance";
describe("unlink and auto sync", () => {
  it("keeps the same balance and history after unlinking", () => {
    const s = base(); applyBankSync(s, "a1", snap);
    expect(accountBalance(s, "a1")).toBe(123456.78);
    expect(unlinkBankAccount(s, "a1")).toBe(true);
    expect(s.accounts![0].mono).toBeUndefined();
    expect(accountBalance(s, "a1")).toBeCloseTo(123456.78, 2);
    expect(s.accountTx).toHaveLength(2);
    expect(unlinkBankAccount(s, "a1")).toBe(false);
  });
  it("finds linked accounts that are due", () => {
    const s = base(); s.accounts![0].mono!.lastSync = 1000;
    expect(accountsDueForSync(s, 1000 + 20 * 60000, 15 * 60000)).toHaveLength(1);
    expect(accountsDueForSync(s, 1000 + 5 * 60000, 15 * 60000)).toHaveLength(0);
    expect(accountsDueForSync({ ...s, accounts: [{ id: "c", name: "Cash", type: "cash", opening: 0 }] } as never, 9e12, 1)).toHaveLength(0);
  });
});
