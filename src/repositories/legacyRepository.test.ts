// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { LEGACY_STORAGE_KEY, migrateLegacyState, readState } from "./legacyRepository";

describe("Phase 10 LocalStorage migration", () => {
  it("converts month-index records, older goal and budget fields, and preserves unknown data", () => {
    const input={
      name:"Test",salary:100000,salaryHist:[],year:2026,sel:10,start:3,
      expenses:[{m:2,a:500,n:"Food",c:"Food"}],extras:[{m:4,a:100,n:"Gift"}],deposits:[],
      goals:[],budgets:[{n:"Food",a:100}],living:[{n:"Food",a:200}],cats:["Travel"],
      rentT:1000,balRent:300,names:{r:"House"},customField:{keep:true},
    } as any;
    const {state,changed}=migrateLegacyState(input,new Date(2026,10,15));
    expect(changed).toBe(true);
    expect(state.salaryHist).toEqual([{p:0,a:100000}]);
    expect(state.expenses?.[0].p).toBe(2027*12+2);
    expect(state.extras?.[0].p).toBe(2026*12+4);
    expect(state.goals?.[0]).toMatchObject({n:"House",t:1000});
    expect(state.deposits?.[0]).toMatchObject({g:state.goals?.[0].id,p:2026*12+3,a:300});
    expect(state.budgets?.some(x=>x.n==="Food"&&x.a===300&&x.p===2027*12+2)).toBe(true);
    expect(state.budgets?.some(x=>x.n==="Travel"&&x.p===2026*12+10)).toBe(true);
    expect(state.customField).toEqual({keep:true});
    expect(input.rentT).toBe(1000);
  });

  it("backs up the original LocalStorage document before saving startup conversions", () => {
    localStorage.clear();
    const raw=JSON.stringify({name:"Test",salary:1000,start:2,expenses:[{m:1,a:25,c:"Food"}],extras:[],deposits:[],goals:[],budgets:[],accounts:[],accountTx:[]});
    localStorage.setItem(LEGACY_STORAGE_KEY,raw);
    const result=readState();
    expect(result.locked).toBe(false);
    expect(localStorage.getItem("tracker-pre-phase11-2-migration-backup")).toBe(raw);
    expect(JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY)||"{}").expenses[0].p).toBe((new Date().getFullYear()+1)*12+1);
  });
});
