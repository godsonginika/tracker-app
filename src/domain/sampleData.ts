import type { Account, AccountActivity, LegacyAppState } from "./models";

/** Deterministic sample data so every screen has something realistic to show. */
export function buildSampleState(period: number, now: Date = new Date()): LegacyAppState {
  const year = Math.floor(period / 12), sel = period % 12;
  const stamp = now.getTime();
  const expenses: NonNullable<LegacyAppState["expenses"]> = [];
  const extras: NonNullable<LegacyAppState["extras"]> = [];
  const deposits: NonNullable<LegacyAppState["deposits"]> = [];
  const plan: [string, string, number][] = [
    ["Rent contribution", "Family", 90000], ["Groceries", "Food", 52000], ["Eating out", "Food", 18500],
    ["Bolt and fuel", "Transport", 36000], ["Electricity", "Bills", 21000], ["Internet", "Bills", 18000],
    ["Netflix", "Bills", 6500], ["Gym", "Health", 15000], ["Clothes", "Shopping", 28000], ["Church giving", "Church", 30000],
  ];
  for (let i = Math.max(sel, 5); i >= 0; i--) {
    const p = period - i, wobble = 1 + ((p * 7) % 9 - 4) / 40;
    plan.forEach(([n, c, a], k) => expenses.push({ p, a: Math.round(a * wobble / 100) * 100, n, c, t: stamp - i * 2592e6 + k }));
    if (i % 2 === 0) extras.push({ p, a: 80000 + (i % 4) * 15000, n: "Freelance design work", t: stamp - i * 2592e6 });
    deposits.push({ g: "g1", p, a: 100000, t: stamp - i * 2592e6 + 1 });
    if (i < 4) deposits.push({ g: "g2", p, a: 75000, t: stamp - i * 2592e6 + 2 });
    if (i < 3) deposits.push({ g: "g3", p, a: 50000, t: stamp - i * 2592e6 + 3 });
  }
  const day = (d: number, monthsBack = 0) => {
    const base = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
    const last = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    const limit = monthsBack === 0 ? Math.max(1, now.getDate()) : last;
    return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}-${String(Math.min(d, limit, last)).padStart(2, "0")}`;
  };
  const accounts: Account[] = [
    { id: "demo-gtb", name: "Amara Okafor", type: "bank", institution: "GTBank", opening: 0, createdAt: stamp - 9e8, mono: { id: "demo-gtb", balance: 842350.5, lastSync: stamp - 120000 } },
    { id: "demo-kuda", name: "Amara Okafor", type: "bank", institution: "Kuda", opening: 0, createdAt: stamp - 8e8, mono: { id: "demo-kuda", balance: 128900, lastSync: stamp - 120000 } },
    { id: "demo-opay", name: "Amara Okafor", type: "wallet", institution: "Opay", opening: 0, createdAt: stamp - 7e8, mono: { id: "demo-opay", balance: 23475.25, lastSync: stamp - 120000 } },
  ];
  const bank: [string, string, string, number, "income" | "expense", string?][] = [
    ["demo-gtb", "POS Shoprite Lekki", "Food", 24500, "expense"], ["demo-gtb", "Transfer from Chidi", "", 40000, "income"],
    ["demo-gtb", "Airtime and data", "Bills", 5000, "expense"], ["demo-kuda", "Uber trip", "Transport", 7800, "expense"],
    ["demo-kuda", "Bolt ride", "Transport", 4200, "expense"], ["demo-opay", "Chicken Republic", "Food", 6300, "expense"],
    ["demo-gtb", "Freelance payment: Brightside", "", 120000, "income"], ["demo-opay", "Pharmacy", "Health", 9400, "expense"],
  ];
  const accountTx: AccountActivity[] = [];
  [0, 1].forEach(back => bank.forEach(([accountId, description, category, amount, type], k) => accountTx.push({
    id: `bank-${accountId}-s${back}${k}`, externalId: `s${back}${k}`, type, amount: amount + back * 700, description, date: day(3 + k * 3, back),
    accountId, category: type === "expense" ? category || "Other" : undefined, createdAt: stamp - back * 2592e6 - k,
  })));
  return {
    name: "Amara Okafor", setupDone: true, salary: 650000, salaryHist: [{ p: year * 12, a: 650000 }], year, sel,
    expenses, extras, deposits,
    goals: [
      { id: "g1", n: "Emergency fund", t: 3000000, c: 0, p: "pl1" },
      { id: "g2", n: "New laptop", t: 900000, c: 0, p: "pl2" },
      { id: "g3", n: "Vacation in Zanzibar", t: 1500000, c: 0, p: "pl1" },
    ],
    places: [{ id: "pl1", name: "Cowrywise", plan: "Emergency vault", ic: "chart" }, { id: "pl2", name: "PiggyVest", plan: "Flex Naira", ic: "piggy" }],
    budgets: [
      { n: "Food", a: 90000, p: period, rollover: true }, { n: "Transport", a: 50000, p: period },
      { n: "Bills", a: 55000, p: period }, { n: "Health", a: 25000, p: period }, { n: "Shopping", a: 30000, p: period },
    ],
    recurring: [
      { id: "r1", kind: "exp", n: "Netflix", a: 6500, mode: "fixed", c: "Bills" },
      { id: "r2", kind: "exp", n: "Gym", a: 15000, mode: "fixed", c: "Health" },
      { id: "r3", kind: "dep", n: "Emergency fund", a: 100000, mode: "fixed", g: "g1" },
      { id: "r4", kind: "inc", n: "Freelance retainer", a: 80000, mode: "fixed", paused: true },
    ],
    skips: [], accounts, accountTx,
  };
}

const DEMO_KEYS = ["demo", "demoBackup"];
/** Replaces the data with sample data, keeping the real data safely inside `demoBackup`. */
export function enterDemo(real: LegacyAppState, period: number): LegacyAppState {
  if (real.demo === true && real.demoBackup && typeof real.demoBackup === "object") return { ...buildSampleState(period), demo: true, demoBackup: real.demoBackup };
  const backup: LegacyAppState = { ...real }; DEMO_KEYS.forEach(k => delete backup[k]);
  return { ...buildSampleState(period), demo: true, demoBackup: backup };
}
/** Returns the real data saved when demo started, or null when not in demo. */
export function exitDemo(s: LegacyAppState): LegacyAppState | null {
  const b = s.demoBackup; if (!s.demo || !b || typeof b !== "object") return null;
  return { ...(b as LegacyAppState) };
}
