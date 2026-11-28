/** Domain types for Tracker's local financial data. */
export type AccountType = "bank" | "cash" | "savings" | "wallet" | "investment" | "other";
export type AccountActivityType = "income" | "expense" | "transfer";

export interface SalaryHistoryEntry { p: number; a: number }
export interface Account {
  id: string;
  name: string;
  type: AccountType;
  institution?: string;
  opening: number;
  createdAt?: number;
  /** Present when the account is linked read-only to a bank through Mono. */
  mono?: { id: string; balance?: number; lastSync?: number; ignored?: string[] };
}
export interface AccountActivity {
  id: string;
  type: AccountActivityType;
  amount: number;
  description?: string;
  date: string;
  accountId?: string;
  fromId?: string;
  toId?: string;
  category?: string;
  createdAt?: number;
  /** Bank transaction id when imported from a linked account. */
  externalId?: string;
}
export interface LegacyExpense { p: number; a: number; n?: string; c?: string; t?: number; rid?: string }
export interface ExtraIncome { p: number; a: number; n?: string; t?: number; rid?: string }
export interface Goal { id: string; n: string; t: number; p?: string; c?: number }
export interface Place { id: string; name: string; plan?: string; ic?: string; logo?: string }
export interface GoalDeposit { g: string; p: number; a: number; t?: number; rid?: string }
export interface MonthlyBudget { n: string; a: number; p: number; rollover?: boolean }
export interface RecurringEntry {
  id: string; kind: "inc" | "exp" | "dep"; n?: string; a?: number;
  mode?: "fixed" | "pct"; pct?: number; g?: string; c?: string; paused?: boolean;
}

/**
 * Compatibility shape for money-planner-v3. Unknown legacy keys are retained
 * so this typed boundary never strips fields it does not yet understand.
 */
export interface LegacyAppState {
  name?: string;
  salary?: number;
  salaryHist?: SalaryHistoryEntry[];
  expenses?: LegacyExpense[];
  extras?: ExtraIncome[];
  goals?: Goal[];
  deposits?: GoalDeposit[];
  budgets?: MonthlyBudget[];
  recurring?: RecurringEntry[];
  skips?: { r: string; p: number }[];
  places?: Place[];
  setupDone?: boolean;
  accounts?: Account[];
  accountTx?: AccountActivity[];
  [key: string]: unknown;
}
