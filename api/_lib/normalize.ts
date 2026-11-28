/**
 * Pure helpers that turn Mono's responses into the small, stable shape the
 * Trackee app uses. Mono reports money in kobo; Trackee works in naira.
 * Kept free of any runtime imports so it can be unit tested and shared.
 */
export interface BankTransaction {
  id: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  date: string; // YYYY-MM-DD
  category?: string;
}
export interface BankAccountInfo { name: string; institution: string; accountNumberLast4?: string }
export interface BankSnapshot { balance: number; account: BankAccountInfo; transactions: BankTransaction[] }

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});

export const koboToNaira = (kobo: unknown): number => {
  const n = Number(kobo);
  return Number.isFinite(n) ? Math.round(n) / 100 : 0;
};

export function normalizeAccount(raw: unknown): BankAccountInfo {
  const top = obj(obj(raw).data);
  const a = obj(top.account ?? top);
  const inst = obj(a.institution);
  const number = String(a.accountNumber ?? a.account_number ?? "");
  return {
    name: String(a.name ?? "Bank account").trim() || "Bank account",
    institution: String(inst.name ?? a.institution ?? "Bank").trim() || "Bank",
    accountNumberLast4: number ? number.slice(-4) : undefined,
  };
}

export function normalizeBalance(raw: unknown): number {
  const d = obj(obj(raw).data);
  return koboToNaira(d.balance ?? d.available_balance);
}

export function normalizeTransactions(raw: unknown): BankTransaction[] {
  const top = obj(raw).data;
  const list: unknown[] = Array.isArray(top) ? top : Array.isArray(obj(top).data) ? (obj(top).data as unknown[]) : [];
  const out: BankTransaction[] = [];
  for (const item of list) {
    const t = obj(item);
    const id = String(t.id ?? t._id ?? "");
    const amount = Math.abs(koboToNaira(t.amount));
    const date = String(t.date ?? "").slice(0, 10);
    if (!id || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const kind = String(t.type ?? "").toLowerCase();
    out.push({
      id,
      description: String(t.narration ?? t.description ?? "Bank transaction").trim().slice(0, 120) || "Bank transaction",
      amount,
      type: kind === "credit" ? "income" : "expense",
      date,
      category: typeof t.category === "string" && t.category ? t.category : undefined,
    });
  }
  return out;
}
