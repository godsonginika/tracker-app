import type { Account, AccountActivity, LegacyAppState } from "./models";
import { periodFromDate } from "./period";

export type TxRow = { id: string; kind: "expense" | "income" | "goal" | "transfer"; title: string; category: string; amount: number; period: number; date?: string; rid?: string; source: "legacy" | "account" };
export type MonthlyTotals = { period: number; income: number; expenses: number; goals: number; available: number; categories: Record<string, number>; expenseCategories: Record<string, number> };
export function salaryAt(s: LegacyAppState, period: number): number {
  const history = (s.salaryHist || []).slice().sort((a,b) => a.p-b.p);
  let amount = history.length ? history[0].a : Number(s.salary || 0);
  history.forEach(x => { if (x.p <= period) amount = x.a; });
  return Number(amount) || 0;
}
export function transactions(s: LegacyAppState): TxRow[] {
  const rows: TxRow[] = [];
  (s.expenses || []).forEach((x, i) => rows.push({ id: `e-${i}-${x.p}`, kind: "expense", title: x.n || x.c || "Expense", category: x.c || "Other", amount: Number(x.a)||0, period: Number(x.p), rid:x.rid, source: "legacy" }));
  (s.extras || []).forEach((x, i) => rows.push({ id: `i-${i}-${x.p}`, kind: "income", title: x.n || "Extra income", category: "Income", amount: Number(x.a)||0, period: Number(x.p), rid:x.rid, source: "legacy" }));
  (s.deposits || []).forEach((x, i) => { const g=(s.goals||[]).find(y=>y.id===x.g); if(g) rows.push({ id:`g-${i}-${x.p}`,kind:"goal",title:g.n,category:"Goal contribution",amount:Number(x.a)||0,period:Number(x.p),rid:x.rid,source:"legacy" }); });
  (s.accountTx || []).forEach((x,i) => { const p=periodFromDate(x.date); if(p===null)return; const a=(s.accounts||[]).find(y=>y.id===x.accountId); rows.push({id:x.id||`a-${i}`,kind:x.type,title:x.description||x.type,category:x.type==="expense"?(x.category||"Other"):x.type==="transfer"?`${(s.accounts||[]).find(y=>y.id===x.fromId)?.name||"Account"} → ${(s.accounts||[]).find(y=>y.id===x.toId)?.name||"Account"}`:a?.name||"Income",amount:Number(x.amount)||0,period:p,date:x.date,source:"account"}); });
  return rows.sort((a,b)=>b.period-a.period||b.id.localeCompare(a.id));
}
export function monthlyTotals(s: LegacyAppState, period: number): MonthlyTotals {
  let income=salaryAt(s,period), expenses=0, goals=0; const categories: Record<string,number>={}, expenseCategories: Record<string,number>={};
  (s.extras||[]).forEach(x=>{if(x.p===period)income+=Number(x.a)||0;});
  (s.expenses||[]).forEach(x=>{if(x.p===period){const a=Number(x.a)||0;expenses+=a;const c=x.c||"Other";categories[c]=(categories[c]||0)+a;expenseCategories[c]=(expenseCategories[c]||0)+a;}});
  (s.deposits||[]).forEach(x=>{if(x.p!==period)return;const goal=(s.goals||[]).find(g=>g.id===x.g);if(!goal)return;const a=Number(x.a)||0;goals+=a;const c=`Savings for ${goal.n}`;categories[c]=(categories[c]||0)+a;});
  (s.accountTx||[]).forEach(x=>{if(periodFromDate(x.date)!==period)return; if(x.type==="income")income+=Number(x.amount)||0; if(x.type==="expense"){const a=Number(x.amount)||0;expenses+=a;const c=x.category||"Other";categories[c]=(categories[c]||0)+a;expenseCategories[c]=(expenseCategories[c]||0)+a;}});
  return {period,income,expenses,goals,available:income-expenses-goals,categories,expenseCategories};
}
export function accountBalance(s: LegacyAppState, id: string): number {
  const account=(s.accounts||[]).find(a=>a.id===id); if(!account)return 0; if(account.mono&&typeof account.mono.balance==="number")return account.mono.balance; let balance=Number(account.opening)||0;
  (s.accountTx||[]).forEach(x=>{const n=Number(x.amount)||0;if(x.type==="income"&&x.accountId===id)balance+=n;else if(x.type==="expense"&&x.accountId===id)balance-=n;else if(x.type==="transfer"&&x.fromId===id)balance-=n;else if(x.type==="transfer"&&x.toId===id)balance+=n;}); return balance;
}
export interface BankSnapshotInput { balance: number | null; transactions: { id: string; description: string; amount: number; type: "income" | "expense"; date: string; category?: string }[]; syncedAt?: number }
/** Applies a read-only bank sync to a state draft. Returns how many new transactions were imported. */
export function applyBankSync(s: LegacyAppState, accountId: string, snap: BankSnapshotInput): number {
  const account=(s.accounts||[]).find(a=>a.id===accountId); if(!account||!account.mono)return 0;
  const ignored=new Set(account.mono.ignored||[]); const have=new Set((s.accountTx||[]).filter(x=>x.accountId===accountId&&x.externalId).map(x=>x.externalId));
  let added=0; s.accountTx=s.accountTx||[];
  for(const t of snap.transactions){ if(have.has(t.id)||ignored.has(t.id))continue; have.add(t.id); added++;
    s.accountTx.push({id:`bank-${accountId}-${t.id}`,externalId:t.id,type:t.type,amount:t.amount,description:t.description,date:t.date,accountId,category:t.type==="expense"?"Other":undefined,createdAt:Date.now()}); }
  if(typeof snap.balance==="number")account.mono.balance=snap.balance; account.mono.lastSync=snap.syncedAt||Date.now(); return added;
}
/** Stops syncing an account but keeps its history and its current balance. */
export function unlinkBankAccount(s: LegacyAppState, id: string): boolean {
  const account=(s.accounts||[]).find(a=>a.id===id); if(!account?.mono)return false;
  const balance=accountBalance(s,id); delete account.mono;
  let net=0; (s.accountTx||[]).forEach(x=>{const n=Number(x.amount)||0;if(x.type==="income"&&x.accountId===id)net+=n;else if(x.type==="expense"&&x.accountId===id)net-=n;else if(x.type==="transfer"&&x.fromId===id)net-=n;else if(x.type==="transfer"&&x.toId===id)net+=n;});
  account.opening=Math.round((balance-net)*100)/100; return true;
}
/** Linked accounts whose last sync is older than maxAgeMs (or never). */
export function accountsDueForSync(s: LegacyAppState, now: number, maxAgeMs: number): Account[] {
  return (s.accounts||[]).filter(a=>a.mono&&now-(a.mono.lastSync||0)>=maxAgeMs);
}
export function goalBalance(s: LegacyAppState, id: string, period = Infinity): number { return (s.deposits||[]).filter(x=>x.g===id&&x.p<=period).reduce((n,x)=>n+(Number(x.a)||0),0); }
export function budgetRows(s: LegacyAppState, period: number) {
  const spend=monthlyTotals(s,period).expenseCategories; const budgets=(s.budgets||[]).filter(x=>x.p===period); const names=new Set([...budgets.map(x=>x.n.trim()),...Object.keys(spend)]);
  return [...names].filter(Boolean).map(name=>{const b=budgets.find(x=>x.n.trim().toLowerCase()===name.toLowerCase());let carry=0;if(b?.rollover){const prev=(s.budgets||[]).find(x=>x.p===period-1&&x.n.trim().toLowerCase()===name.toLowerCase());carry=prev?Math.max(0,Number(prev.a||0)-(monthlyTotals(s,period-1).expenseCategories[name]||0)):0;}return {name,budget:Number(b?.a||0)+carry,base:Number(b?.a||0),carry,spent:spend[name]||0,rollover:!!b?.rollover};}).sort((a,b)=>b.spent/Math.max(1,b.budget)-a.spent/Math.max(1,a.budget));
}
export function auditState(s: LegacyAppState): string[] {
  const issues:string[]=[]; const ids=new Set<string>(); (s.goals||[]).forEach(g=>{if(!g.id||ids.has(g.id))issues.push("Goal IDs must be present and unique.");ids.add(g.id);if(!Number.isFinite(Number(g.t))||g.t<0)issues.push(`Goal “${g.n||"Unnamed"}” has an invalid target.`);});
  (s.expenses||[]).forEach(x=>{if(!Number.isFinite(Number(x.a))||x.a<0||!Number.isInteger(Number(x.p)))issues.push("An expense has an invalid amount or month.");});
  (s.extras||[]).forEach(x=>{if(!Number.isFinite(Number(x.a))||x.a<0||!Number.isInteger(Number(x.p)))issues.push("An extra income entry has an invalid amount or month.");});
  (s.deposits||[]).forEach(x=>{if(!ids.has(x.g))issues.push("A goal contribution refers to a missing goal.");if(!Number.isFinite(Number(x.a))||x.a<0||!Number.isInteger(Number(x.p)))issues.push("A goal contribution has an invalid amount or month.");});
  const accounts=new Set((s.accounts||[]).map(a=>a.id)); (s.accountTx||[]).forEach(x=>{if(periodFromDate(x.date)===null)issues.push("An account activity has an invalid date.");if(!Number.isFinite(Number(x.amount))||x.amount<=0)issues.push("An account activity has an invalid amount.");if(x.type==="transfer"&&(!accounts.has(x.fromId||"")||!accounts.has(x.toId||"")||x.fromId===x.toId))issues.push("A transfer has invalid or matching accounts.");if(x.type!=="transfer"&&!accounts.has(x.accountId||""))issues.push("An account activity refers to a missing account.");});
  const seen=new Set<string>(); (s.budgets||[]).forEach(x=>{const k=`${x.p}|${x.n.toLowerCase()}`;if(seen.has(k))issues.push("A category has duplicate budgets in one month.");seen.add(k);if(!Number.isFinite(Number(x.a))||x.a<0||!Number.isInteger(Number(x.p)))issues.push("A budget has an invalid amount or month.");}); return issues;
}
export function parseBackup(text: string): LegacyAppState { const x:unknown=JSON.parse(text);if(!x||typeof x!=="object"||Array.isArray(x)||!("salary" in x))throw new Error("This file is not a Tracker backup.");return x as LegacyAppState; }
export function makeId(): string { return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
export function activityPeriod(tx: AccountActivity): number | null { return periodFromDate(tx.date); }
export type { Account, AccountActivity };
