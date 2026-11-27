import { describe, expect, it } from "vitest";
import { accountBalance, auditState, budgetRows, goalBalance, monthlyTotals, parseBackup, transactions } from "./finance";
import { createEmptyState } from "../repositories/legacyRepository";

describe("Tracker finance domain", () => {
  it("preserves historical salary and combines legacy and account income and expenses", () => {
    const s=createEmptyState(); s.salary=900; s.salaryHist=[{p:24000,a:700},{p:24001,a:900}];
    s.extras=[{p:24000,a:50}]; s.expenses=[{p:24000,a:120,c:"Food"}];
    s.accounts=[{id:"a",name:"Bank",type:"bank",opening:500}];
    s.accountTx=[{id:"i",type:"income",amount:30,date:"2000-01-10",accountId:"a"},{id:"e",type:"expense",amount:20,date:"2000-01-11",accountId:"a",category:"Food"},{id:"t",type:"transfer",amount:200,date:"2000-01-12",fromId:"a",toId:"b"}];
    expect(monthlyTotals(s,24000)).toMatchObject({income:780,expenses:140,available:640,categories:{Food:140}});
    expect(accountBalance(s,"a")).toBe(310);
    expect(transactions(s).find(x=>x.id==="t")?.kind).toBe("transfer");
  });
  it("does not count opening balances or transfers as income and tracks goal contributions once", () => {
    const s=createEmptyState(); s.salary=1000; s.goals=[{id:"g",n:"Trip",t:500}]; s.deposits=[{g:"g",p:25000,a:125}];
    s.accounts=[{id:"a",name:"A",type:"bank",opening:800},{id:"b",name:"B",type:"cash",opening:50}];
    s.accountTx=[{id:"x",type:"transfer",amount:200,date:"2083-05-01",fromId:"a",toId:"b"}];
    expect(monthlyTotals(s,25000)).toMatchObject({income:1000,expenses:0,goals:125,available:875});
    expect(monthlyTotals(s,25000).categories).toEqual({"Savings for Trip":125});
    expect(monthlyTotals(s,25000).expenseCategories).toEqual({});
    expect(budgetRows(s,25000)).toEqual([]);
    expect(goalBalance(s,"g",25000)).toBe(125);
    expect(accountBalance(s,"a")+accountBalance(s,"b")).toBe(850);
  });
  it("carries only positive unused rollover and reports budget spend", () => {
    const s=createEmptyState(); s.budgets=[{n:"Food",a:500,p:25000,rollover:true},{n:"Food",a:300,p:25001,rollover:true}]; s.expenses=[{p:25000,a:150,c:"Food"},{p:25001,a:200,c:"Food"}];
    expect(budgetRows(s,25001)).toEqual([{name:"Food",budget:650,base:300,carry:350,spent:200,rollover:true}]);
  });
  it("validates backup shape and detects invalid ledger links without mutating the state", () => {
    expect(()=>parseBackup('{"noSalary":true}')).toThrow();
    const s=createEmptyState(); s.accounts=[{id:"a",name:"A",type:"bank",opening:0}]; s.accountTx=[{id:"bad",type:"transfer",amount:10,date:"2026-02-30",fromId:"a",toId:"missing"}];
    expect(auditState(s).length).toBeGreaterThanOrEqual(2);
    expect(s.accountTx).toHaveLength(1);
  });
});
