// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "fake-indexeddb/auto";
import { trackerDatabase } from "./storage/trackerDatabase";
import App from "./App";

vi.mock("./pwa/legacy-pwa.js", () => ({ startPwaFeatures: vi.fn() }));
vi.mock("./storage/migrationVault", () => ({ startMigrationVault: vi.fn() }));
vi.mock("./platform/runtimeStatus", () => ({ startRuntimeDiagnostics: vi.fn() }));

beforeEach(async () => { await trackerDatabase.delete(); });
afterEach(async () => { cleanup(); localStorage.clear(); location.hash=""; await trackerDatabase.delete(); });
async function renderApp() { render(<App/>); await screen.findAllByRole("link",{name:"Overview"}); }

describe("Tracker screen workflows", () => {
  it("adds a monthly expense from Transactions and saves it under the existing key", async () => {
    const year=2026, month=10, period=year*12+month;
    localStorage.setItem("money-planner-v3", JSON.stringify({name:"Test",setupDone:true,salary:100000,salaryHist:[{p:period,a:100000}],year,sel:month,expenses:[],extras:[],deposits:[],goals:[],budgets:[],accounts:[],accountTx:[]}));
    await renderApp();
    location.hash="#spend";window.dispatchEvent(new HashChangeEvent("hashchange"));
    fireEvent.click(await screen.findByRole("button",{name:"Add expense"}));
    fireEvent.change(screen.getByLabelText("Description"),{target:{value:"Market"}});
    fireEvent.click(screen.getByRole("button",{name:"Food"}));
    fireEvent.change(screen.getByLabelText("Amount (₦)"),{target:{value:"12500"}});
    expect((screen.getByLabelText("Amount (₦)") as HTMLInputElement).value).toBe("12,500");
    fireEvent.click(screen.getByRole("button",{name:"Save expense"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").expenses).toHaveLength(1));
    expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").expenses[0]).toMatchObject({p:period,n:"Market",c:"Food",a:12500});
    expect(screen.getAllByText("₦12,500").length).toBeGreaterThan(0);
    const transaction=await screen.findByRole("button",{name:"Show transaction details for Market"});
    fireEvent.click(transaction);
    expect(screen.getByRole("button",{name:"Edit"})).toBeTruthy();
    expect(screen.getByRole("button",{name:"Delete"})).toBeTruthy();
  });

  it("adds extra income as a percentage of monthly salary, including a repeating one", async () => {
    const year=2026, month=10, period=year*12+month;
    localStorage.setItem("money-planner-v3", JSON.stringify({name:"Test",setupDone:true,salary:650000,salaryHist:[{p:period,a:650000}],year,sel:month,expenses:[],extras:[],deposits:[],goals:[],budgets:[],accounts:[],accountTx:[],recurring:[]}));
    await renderApp();
    location.hash="#spend";window.dispatchEvent(new HashChangeEvent("hashchange"));
    fireEvent.click(await screen.findByRole("button",{name:"Add extra income"}));
    fireEvent.change(screen.getByLabelText("Source"),{target:{value:"13th month salary"}});
    fireEvent.click(screen.getByRole("button",{name:"Percentage of monthly salary"}));
    fireEvent.change(screen.getByRole("textbox",{name:/Amount|Contribution/}) ,{target:{value:"20"}});
    expect(screen.getByText(/20% of your monthly salary/).textContent).toContain("₦130,000");
    fireEvent.click(screen.getByLabelText("Repeat every month"));
    fireEvent.click(screen.getByRole("button",{name:"Save income"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").extras).toHaveLength(1));
    const saved=JSON.parse(localStorage.getItem("money-planner-v3")||"{}");
    expect(saved.extras[0]).toMatchObject({p:period,n:"13th month salary",a:130000});
    expect(saved.recurring[0]).toMatchObject({kind:"inc",mode:"pct",pct:20});
  });

  it("runs first-use setup and saves the initial name and salary history", async () => {
    await renderApp();
    await screen.findByLabelText("Your name");
    fireEvent.change(screen.getByLabelText("Your name"),{target:{value:"Amara"}});
    fireEvent.change(screen.getByLabelText("Monthly take-home (₦)"),{target:{value:"250000"}});
    fireEvent.click(screen.getByRole("button",{name:"Continue"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").setupDone).toBe(true));
    const saved=JSON.parse(localStorage.getItem("money-planner-v3")||"{}");
    expect(saved.name).toBe("Amara");
    expect(saved.salaryHist.at(-1).a).toBe(250000);
  });

  it("edits account metadata without changing its opening balance", async () => {
    localStorage.setItem("money-planner-v3", JSON.stringify({name:"Test",setupDone:true,salary:0,year:2026,sel:10,expenses:[],extras:[],deposits:[],goals:[],budgets:[],accounts:[{id:"a",name:"Main",type:"bank",opening:750}],accountTx:[]}));
    await renderApp();
    location.hash="#accounts";window.dispatchEvent(new HashChangeEvent("hashchange"));
    fireEvent.click(await screen.findByRole("button",{name:"Edit"}));
    fireEvent.change(screen.getByLabelText("Account name"),{target:{value:"Everyday"}});
    fireEvent.change(screen.getByLabelText("Institution"),{target:{value:"Example Bank"}});
    fireEvent.click(screen.getByRole("button",{name:"Save changes"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").accounts[0].name).toBe("Everyday"));
    expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").accounts[0]).toMatchObject({institution:"Example Bank",opening:750});
  });

  it("creates a savings place, assigns a goal, and renders goal history", async () => {
    localStorage.setItem("money-planner-v3", JSON.stringify({name:"Test",setupDone:true,salary:0,year:2026,sel:10,expenses:[],extras:[],deposits:[],goals:[],budgets:[],places:[],accounts:[],accountTx:[]}));
    await renderApp();
    location.hash="#goals";window.dispatchEvent(new HashChangeEvent("hashchange"));
    fireEvent.click((await screen.findAllByRole("button",{name:"Add place"}))[0]);
    fireEvent.change(screen.getByLabelText("Place name"),{target:{value:"My Bank"}});
    fireEvent.click(screen.getAllByRole("button",{name:"Add place"}).at(-1)!);
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").places).toHaveLength(1));
    fireEvent.click(screen.getByRole("button",{name:"New goal"}));
    fireEvent.change(screen.getByLabelText("Goal name"),{target:{value:"Emergency fund"}});
    fireEvent.change(screen.getByLabelText("Target amount (₦)"),{target:{value:"500000"}});
    fireEvent.change(screen.getByLabelText("Savings place"),{target:{value:JSON.parse(localStorage.getItem("money-planner-v3")||"{}").places[0].id}});
    fireEvent.click(screen.getByRole("button",{name:"Create goal"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").goals[0].p).toBe(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").places[0].id));
    location.hash="#overview";window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(await screen.findByRole("img",{name:/Monthly savings balances and targets/})).toBeTruthy();
    location.hash="#goals";window.dispatchEvent(new HashChangeEvent("hashchange"));
    const goalCard=await screen.findByRole("button",{name:/Emergency fund: 0% saved/});
    fireEvent.click(goalCard);
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(goalCard.getAttribute("aria-expanded")).toBeNull();
    expect(screen.getByRole("textbox",{name:"Contribution to Emergency fund"})).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox",{name:"Contribution to Emergency fund"}),{target:{value:"300000"}});
    fireEvent.click(screen.getByRole("button",{name:"Add money"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").deposits).toHaveLength(1));
    location.hash="#spend";window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(await screen.findByText("Savings for Emergency fund")).toBeTruthy();
  });

  it("creates and applies a reoccurring expense once per month", async () => {
    const year=2026,month=10,period=year*12+month;
    localStorage.setItem("money-planner-v3", JSON.stringify({name:"Test",setupDone:true,salary:1000,salaryHist:[{p:period,a:1000}],year,sel:month,expenses:[],extras:[],deposits:[],goals:[],budgets:[],recurring:[],skips:[],accounts:[],accountTx:[]}));
    await renderApp();
    location.hash="#spend";window.dispatchEvent(new HashChangeEvent("hashchange"));
    fireEvent.click(await screen.findByRole("button",{name:"Add"}));
    fireEvent.click(screen.getByRole("button",{name:"Expense"}));
    expect(screen.getByRole("listbox",{name:"Reoccurring expense type"})).toBeTruthy();
    fireEvent.click(screen.getByRole("option",{name:"Extra income"}));
    fireEvent.click(screen.getByRole("button",{name:"Extra income"}));
    fireEvent.click(screen.getByRole("option",{name:"Expense"}));
    fireEvent.change(screen.getByLabelText("Description"),{target:{value:"Rent"}});
    fireEvent.click(screen.getByRole("button",{name:"New"}));
    fireEvent.change(screen.getByLabelText("New category name"),{target:{value:"Housing"}});
    fireEvent.click(screen.getByRole("button",{name:"Add category"}));
    fireEvent.change(screen.getByLabelText("Amount each month"),{target:{value:"400"}});
    fireEvent.click(screen.getByRole("button",{name:"Add reoccurring expense"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").recurring).toHaveLength(1));
    const repeatRow=await screen.findByRole("button",{name:"Show reoccurring expense details for Rent"});
    expect(screen.queryByRole("button",{name:"Pause"})).toBeNull();
    fireEvent.click(repeatRow);
    expect(screen.getByRole("button",{name:"Pause"})).toBeTruthy();
    expect(screen.getByRole("button",{name:"Edit"})).toBeTruthy();
    expect(screen.getByRole("button",{name:"Delete"})).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Add reoccurring expenses to this month"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").expenses).toHaveLength(1));
    expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").extras).toHaveLength(0);
    fireEvent.click(screen.getByRole("button",{name:"Add reoccurring expenses to this month"}));
    expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").expenses).toHaveLength(1);
  });

  it("edits a reoccurring rule without rewriting an already-recorded copy", async () => {
    const period=2026*12+10;
    localStorage.setItem("money-planner-v3", JSON.stringify({name:"Test",setupDone:true,salary:1000,year:2026,sel:10,expenses:[{p:period,a:400,n:"Rent",c:"Housing",rid:"repeat-1",t:1}],extras:[],deposits:[],goals:[],budgets:[],recurring:[{id:"repeat-1",kind:"exp",n:"Rent",c:"Housing",a:400,mode:"fixed"}],skips:[],accounts:[],accountTx:[]}));
    await renderApp();
    location.hash="#spend";window.dispatchEvent(new HashChangeEvent("hashchange"));
    fireEvent.click(await screen.findByRole("button",{name:"Show reoccurring expense details for Rent"}));
    fireEvent.click(await screen.findByRole("button",{name:"Edit"}));
    fireEvent.change(screen.getByLabelText("Description"),{target:{value:"Apartment rent"}});
    fireEvent.change(screen.getByLabelText("Amount each month"),{target:{value:"450"}});
    fireEvent.click(screen.getByRole("button",{name:"Save changes"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").recurring[0].a).toBe(450));
    expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").expenses[0]).toMatchObject({n:"Rent",a:400});
  });

  it("shows Connect bank, explains read-only linking, and syncs a linked account", async () => {
    const period=2026*12+10;
    localStorage.setItem("money-planner-v3", JSON.stringify({name:"Test",setupDone:true,salary:0,salaryHist:[],year:2026,sel:10,expenses:[],extras:[],deposits:[],goals:[],budgets:[],accounts:[{id:"a",name:"GTB",type:"bank",institution:"GTBank",opening:0,createdAt:1,mono:{id:"mono123",balance:1000,lastSync:Date.now()}}],accountTx:[]}));
    const fetchMock=vi.fn(async()=>new Response(JSON.stringify({balance:2500,account:{name:"GTB",institution:"GTBank"},transactions:[{id:"t1",description:"Lunch",amount:1500,type:"expense",date:"2026-11-03"}],syncedAt:Date.now()}),{status:200,headers:{"content-type":"application/json"}}));
    vi.stubGlobal("fetch",fetchMock);
    await renderApp();
    location.hash="#accounts";window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(await screen.findByText(/Linked \(read-only\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Connect bank"}));
    expect(await screen.findByText(/Read-only: Trackee can never move money/)).toBeTruthy();
    expect((screen.getByRole("button",{name:"Continue"}) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
    fireEvent.click(screen.getByRole("button",{name:"Sync"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").accountTx).toHaveLength(1));
    const saved=JSON.parse(localStorage.getItem("money-planner-v3")||"{}");
    expect(saved.accounts[0].mono.balance).toBe(2500);
    expect(saved.accountTx[0]).toMatchObject({externalId:"t1",amount:1500,type:"expense",accountId:"a"});
    vi.unstubAllGlobals();
  });

  it("auto-syncs a stale linked account on open and unlinks while keeping the balance", async () => {
    localStorage.setItem("money-planner-v3", JSON.stringify({name:"Test",setupDone:true,salary:0,salaryHist:[],year:2026,sel:10,expenses:[],extras:[],deposits:[],goals:[],budgets:[],accounts:[{id:"a",name:"GTB",type:"bank",institution:"GTBank",opening:0,createdAt:1,mono:{id:"mono123",balance:1000,lastSync:1}}],accountTx:[]}));
    const fetchMock=vi.fn(async(url:string)=>String(url).includes("unlink")?new Response("{\"ok\":true}",{status:200,headers:{"content-type":"application/json"}}):new Response(JSON.stringify({balance:4000,account:{name:"GTB",institution:"GTBank"},transactions:[],syncedAt:Date.now()}),{status:200,headers:{"content-type":"application/json"}}));
    vi.stubGlobal("fetch",fetchMock); vi.stubGlobal("confirm",()=>true);
    await renderApp();
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").accounts[0].mono.balance).toBe(4000));
    location.hash="#accounts";window.dispatchEvent(new HashChangeEvent("hashchange"));
    fireEvent.click(await screen.findByRole("button",{name:"Edit"}));
    fireEvent.click(await screen.findByRole("button",{name:"Unlink bank"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").accounts[0].mono).toBeUndefined());
    const saved=JSON.parse(localStorage.getItem("money-planner-v3")||"{}");
    expect(saved.accounts[0].opening).toBe(4000);
    expect(fetchMock.mock.calls.some(c=>String(c[0]).includes("mono-unlink"))).toBe(true);
    vi.unstubAllGlobals();
  });

  it("loads sample data from Settings and restores the real data on exit", async () => {
    const period=2026*12+10;
    localStorage.setItem("money-planner-v3", JSON.stringify({name:"Real Person",setupDone:true,salary:111000,salaryHist:[{p:period,a:111000}],year:2026,sel:10,expenses:[],extras:[],deposits:[],goals:[],budgets:[],accounts:[],accountTx:[]}));
    await renderApp();
    location.hash="#settings";window.dispatchEvent(new HashChangeEvent("hashchange"));
    fireEvent.click(await screen.findByRole("button",{name:"Load sample data"}));
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").demo).toBe(true));
    expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").name).toBe("Amara Okafor");
    fireEvent.click((await screen.findAllByRole("button",{name:"Exit sample data"}))[0]);
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").name).toBe("Real Person"));
    const saved=JSON.parse(localStorage.getItem("money-planner-v3")||"{}");
    expect(saved.demo).toBeUndefined(); expect(saved.salary).toBe(111000);
  });

  it("opens straight into sample data for a fresh visitor using ?demo=1, but never replaces real data", async () => {
    window.history.replaceState({},"","/?demo=1");
    await renderApp();
    await waitFor(()=>expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").demo).toBe(true));
    expect(screen.queryByRole("dialog",{name:"Set up your money"})).toBeNull();
    cleanup(); localStorage.clear(); await trackerDatabase.delete();
    localStorage.setItem("money-planner-v3", JSON.stringify({name:"Real Person",setupDone:true,salary:5,salaryHist:[],year:2026,sel:10,expenses:[],extras:[],deposits:[],goals:[],budgets:[],accounts:[],accountTx:[]}));
    await renderApp();
    await new Promise(r=>setTimeout(r,300));
    expect(JSON.parse(localStorage.getItem("money-planner-v3")||"{}").name).toBe("Real Person");
    window.history.replaceState({},"","/");
  });

  it("opens the header menu with Insights, Settings and Sample data", async () => {
    localStorage.setItem("money-planner-v3", JSON.stringify({name:"Zara",setupDone:true,salary:1,salaryHist:[],year:2026,sel:10,expenses:[],extras:[],deposits:[],goals:[],budgets:[],accounts:[],accountTx:[]}));
    await renderApp();
    const button=await screen.findByRole("button",{name:"Menu"});
    expect(button.textContent).toBe("Z");
    fireEvent.click(button);
    expect(screen.getByRole("menuitem",{name:"Insights"})).toBeTruthy();
    expect(screen.getByRole("menuitem",{name:"Settings"})).toBeTruthy();
    expect(screen.getByRole("menuitem",{name:"Sample data"})).toBeTruthy();
    fireEvent.keyDown(window,{key:"Escape"});
    await waitFor(()=>expect(screen.queryByRole("menu")).toBeNull());
  });
});
